import { describe, expect, it } from 'vitest';
import { handleHubUpdate, stateFor, type AgentRow, type HubDeps } from './hub.ts';
import { newToken, sha256Hex } from './token.ts';

const key = newToken();
const NOW = new Date('2026-12-20T15:00:00.000Z');

async function setup(agents: AgentRow[] = [{ id: 'g1', data: { id: 'g1', name: 'Simit', project: 'Turco', status: 'Trabajando', request: '', duetUrl: 'aibo://task/x' } }]) {
  const hash = await sha256Hex(key);
  const saved: { userId: string; id: string; data: Record<string, unknown>; at: string }[] = [];
  const deps: HubDeps = {
    userForKeyHash: async (h) => (h === hash ? 'user-a' : null),
    agentsFor: async (userId) => (userId === 'user-a' ? agents : []),
    saveAgent: async (userId, id, data, at) => void saved.push({ userId, id, data, at }),
    now: () => NOW,
  };
  return { deps, saved };
}

const post = (body: unknown, headers: Record<string, string> = { 'x-hub-key': key }) =>
  new Request('https://x.supabase.co/functions/v1/hub-update', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

describe('buzón del Hub', () => {
  it('un agente pide permiso: su gatito pasa a la sala de juntas con el pedido', async () => {
    const { deps, saved } = await setup();
    const res = await handleHubUpdate(post({ gatito: 'SIMÍT', estado: 'permiso', pedido: '  Aprobar el plan de la semana  ' }), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, gatito: 'Simit', estado: 'Necesita tu permiso' });
    expect(saved).toEqual([
      {
        userId: 'user-a',
        id: 'g1',
        at: NOW.toISOString(),
        data: { id: 'g1', name: 'Simit', project: 'Turco', status: 'Necesita tu permiso', request: 'Aprobar el plan de la semana', duetUrl: 'aibo://task/x', updatedAt: NOW.toISOString() },
      },
    ]);
  });

  it('al terminar o volver a trabajar, el pedido se borra', async () => {
    const { deps, saved } = await setup([{ id: 'g1', data: { name: 'Simit', status: 'Necesita tu permiso', request: 'Algo' } }]);
    await handleHubUpdate(post({ gatito: 'Simit', estado: 'Terminado', pedido: 'ignorado' }), deps);
    expect(saved[0]!.data).toMatchObject({ status: 'Terminado', request: '' });
  });

  it('sin clave válida no hace nada y no dice si la clave existe', async () => {
    const { deps, saved } = await setup();
    const missing = await handleHubUpdate(post({ gatito: 'Simit', estado: 'pausa' }, {}), deps);
    const wrong = await handleHubUpdate(post({ gatito: 'Simit', estado: 'pausa' }, { 'x-hub-key': newToken() }), deps);
    expect([missing.status, wrong.status]).toEqual([401, 401]);
    expect(await missing.json()).toEqual(await wrong.json());
    expect(saved).toEqual([]);
  });

  it('valida el estado, el pedido, el tamaño y el método', async () => {
    const { deps, saved } = await setup();
    expect((await handleHubUpdate(post({ gatito: 'Simit', estado: 'borrar' }), deps)).status).toBe(400);
    expect((await handleHubUpdate(post({ gatito: 'Simit', estado: 'respuesta' }), deps)).status).toBe(400);
    expect((await handleHubUpdate(post({ gatito: 'Simit', estado: 'respuesta', pedido: 'x'.repeat(601) }), deps)).status).toBe(400);
    expect((await handleHubUpdate(post('no es json'), deps)).status).toBe(400);
    expect((await handleHubUpdate(post({ gatito: 'Simit', estado: 'pausa', notas: 'x'.repeat(5000) }), deps)).status).toBe(413);
    expect((await handleHubUpdate(new Request('https://x/', { method: 'GET', headers: { 'x-hub-key': key } }), deps)).status).toBe(405);
    expect(saved).toEqual([]);
  });

  it('un gatito que no existe responde con los nombres que sí hay', async () => {
    const { deps } = await setup();
    const res = await handleHubUpdate(post({ gatito: 'Garfield', estado: 'pausa' }), deps);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ gatitos: ['Simit'] });
  });

  it('entiende la palabra corta o el estado completo', () => {
    expect(stateFor('Necesita tu respuesta')).toBe('Necesita tu respuesta');
    expect(stateFor(' PAUSA ')).toBe('En pausa');
    expect(stateFor('otro')).toBeNull();
  });
});
