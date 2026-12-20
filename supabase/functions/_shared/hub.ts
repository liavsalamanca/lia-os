import { sha256Hex, TOKEN_PATTERN } from './token.ts';

export const AGENTS_COLLECTION = 'agents';

/** Palabra que usa el agente → estado del gatito en LIA OS. */
export const HUB_STATES: Record<string, string> = {
  trabajando: 'Trabajando',
  permiso: 'Necesita tu permiso',
  respuesta: 'Necesita tu respuesta',
  pausa: 'En pausa',
  terminado: 'Terminado',
};
const WAITING = new Set(['Necesita tu permiso', 'Necesita tu respuesta']);
export const MAX_REQUEST = 600;
const MAX_BODY = 4096;

export type AgentRow = { id: string; data: Record<string, unknown> };

export type HubDeps = {
  userForKeyHash(hash: string): Promise<string | null>;
  /** Gatitos no borrados del usuario. */
  agentsFor(userId: string): Promise<AgentRow[]>;
  saveAgent(userId: string, id: string, data: Record<string, unknown>, modifiedAt: string): Promise<void>;
  now?: () => Date;
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

/** Sin tildes ni mayúsculas, para que «MOCHI» o «Simít» encuentren a su gatito. */
export const plain = (value: unknown) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/** Acepta la palabra corta («permiso») o el estado completo («Necesita tu permiso»). */
export function stateFor(value: unknown): string | null {
  const key = plain(value);
  if (HUB_STATES[key]) return HUB_STATES[key];
  return Object.values(HUB_STATES).find((s) => plain(s) === key) ?? null;
}

/**
 * POST con la cabecera x-hub-key y { gatito, estado, pedido }: un agente de
 * Claude Duet cambia el estado de su gatito. La clave solo sirve para esto.
 * Una clave desconocida responde igual que una mal escrita.
 */
export async function handleHubUpdate(request: Request, deps: HubDeps): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'Usa POST.' });
  const key = request.headers.get('x-hub-key') ?? '';
  if (!TOKEN_PATTERN.test(key)) return json(401, { error: 'Falta la clave del Hub o no es válida.' });
  const userId = await deps.userForKeyHash(await sha256Hex(key));
  if (!userId) return json(401, { error: 'Falta la clave del Hub o no es válida.' });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'El mensaje es demasiado largo.' });
  let body: { gatito?: unknown; estado?: unknown; pedido?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'Envía JSON: { "gatito": "...", "estado": "...", "pedido": "..." }' });
  }
  const status = stateFor(body.estado);
  if (!status) return json(400, { error: `Estado no válido. Usa: ${Object.keys(HUB_STATES).join(', ')}.` });
  const request_ = String(body.pedido ?? '').trim();
  if (WAITING.has(status) && !request_) return json(400, { error: 'Con permiso o respuesta, escribe en "pedido" qué necesitas de Lia.' });
  if (request_.length > MAX_REQUEST) return json(400, { error: `El pedido no puede pasar de ${MAX_REQUEST} caracteres.` });

  const agents = await deps.agentsFor(userId);
  const name = plain(body.gatito);
  const agent = name ? agents.find((a) => plain(a.data.name) === name) : undefined;
  if (!agent) return json(404, { error: 'No hay un gatito con ese nombre.', gatitos: agents.map((a) => String(a.data.name ?? '')).filter(Boolean) });

  const at = (deps.now?.() ?? new Date()).toISOString();
  const data = { ...agent.data, status, request: WAITING.has(status) ? request_ : '', updatedAt: at };
  await deps.saveAgent(userId, agent.id, data, at);
  return json(200, { ok: true, gatito: agent.data.name, estado: status });
}
