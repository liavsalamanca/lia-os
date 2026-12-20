import { Building2, LayoutGrid, MessageCircle, Plug, Plus, Sparkles } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getStore, useData } from '../app/store';
import { useUI } from '../app/ui';
import type { Agent } from '../data/schema';
import { Button, Chip, Dialog, EmptyState, Note, PageHeader, Progress, Section } from '../design';
import { agentProgress, duetLink, isWaiting, NEEDS_ANSWER, NEEDS_PERMISSION, STATUSES, zoneOf } from '../domain/hub';
import { furFor, Playground, WaitingCat } from './hubArt';
import { ConnectDuet, CopyButton, duetInstruction, useHubKey } from './hubConnect';
import { moodOf, OfficeFloor, type FloorTarget } from './hubFloor';
import { RowActions } from './shared';

// Three.js solo se descarga al entrar al piso en 3D.
const Floor3D = lazy(() => import('./hub3d'));

/**
 * ¿Hay tarjeta gráfica para el 3D? Sin ella (dibujo por software) la escena
 * iría lenta y gastaría batería: se muestra el piso dibujado.
 */
function supports3D() {
  try {
    const choice = localStorage.getItem('lia-os.hub-3d');
    if (choice === 'force') return true;
    if (choice === 'off') return false;
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software/i.test(renderer);
  } catch {
    return false;
  }
}

/** Tema y movimiento reducido actuales, para la escena 3D. */
function useLook() {
  const read = () => ({ dark: document.documentElement.dataset.theme === 'dark', reduced: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false });
  const [look, setLook] = useState(read);
  useEffect(() => {
    const update = () => setLook(read());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    media?.addEventListener('change', update);
    return () => {
      observer.disconnect();
      media?.removeEventListener('change', update);
    };
  }, []);
  return look;
}

type View = 'office' | 'list';
const VIEW_KEY = 'lia-os.hub-view';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'office';
  } catch {
    return 'office';
  }
}

/** Abre la tarea del gatito en Claude Duet, donde trabaja su agente. */
function DuetButton({ agent, primary = false }: { agent: Agent; primary?: boolean }) {
  const { openForm } = useUI();
  const link = duetLink(agent.duetUrl);
  if (!link) {
    return (
      <Button size="sm" onClick={() => openForm('agents', agent.id)}>
        Añadir enlace de Duet
      </Button>
    );
  }
  const tone = primary ? 'border-wine bg-wine text-wine-ink hover:opacity-90' : 'border-line-strong text-wine hover:bg-wine-soft';
  return (
    // Una tarea de Duet abre la app de escritorio; una página web, en otra pestaña.
    <a
      href={link.href}
      {...(link.app ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-medium ${tone}`}
    >
      <MessageCircle size={14} aria-hidden /> Abrir chat de {agent.name}
    </a>
  );
}

/** Lo que espera el permiso o la respuesta de Lia. */
function MeetingList({ agents }: { agents: Agent[] }) {
  const { attempt } = useUI();
  return (
    <ul aria-label="Sala de juntas" className="grid gap-3 md:grid-cols-2">
      {agents.map((a) => (
        <li key={a.id} className="flex gap-3 rounded-lg border border-warn/40 bg-surface p-3">
          <WaitingCat fur={furFor(a.id)} label={`${a.name} espera`} />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {a.name} <span className="font-normal text-muted">· {a.project}</span>
            </p>
            <p className="text-[12px] font-medium tracking-wide text-warn uppercase">{a.status}</p>
            <p className="mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-line">{a.request}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <DuetButton agent={a} primary />
              <Button size="sm" onClick={() => attempt(() => getStore().resolveAgent(a.id), `${a.name} vuelve a trabajar`)}>
                Resuelto
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const MEETING_HINT = 'Estos gatitos esperan tu permiso o tu respuesta. Ábrelos en Duet y, cuando lo resuelvas, márcalo aquí.';

function MeetingRoom({ agents }: { agents: Agent[] }) {
  return (
    <Section title={`Sala de juntas · ${agents.length}`} className="mb-10">
      <p className="mt-2 mb-3 text-[13px] text-muted">{MEETING_HINT}</p>
      <MeetingList agents={agents} />
    </Section>
  );
}

/** Proyecto, avance, chat en Duet y estado de un gatito. */
function AgentDetails({ agent }: { agent: Agent }) {
  const data = useData();
  const { openForm, attempt } = useUI();
  const progress = agentProgress(agent, data);
  const hubKey = useHubKey();

  // Pedir permiso o respuesta abre la ficha para escribir qué necesita.
  const changeStatus = (status: string) => {
    if (status === NEEDS_PERMISSION || status === NEEDS_ANSWER) openForm('agents', agent.id, { status });
    else void attempt(() => getStore().saveRecord('agents', { status, request: '' }, agent.id, { instant: true }), `${agent.name}: ${status.toLowerCase()}`);
  };

  return (
    <div className="grid gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-serif text-lg leading-tight">{agent.name}</p>
          <p className="text-[13px] text-muted [overflow-wrap:anywhere]">{agent.project}</p>
        </div>
        <Chip>{agent.status}</Chip>
      </div>
      {isWaiting(agent) && agent.request && <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-line">{agent.request}</p>}
      {progress && (
        <div>
          <p className="mb-1 text-[12px] text-muted">
            {progress.label} · {progress.percent}%
          </p>
          <Progress value={progress.percent} label={`Avance de ${agent.name}`} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <DuetButton agent={agent} primary={isWaiting(agent)} />
        <label className="block">
          <span className="sr-only">Estado de {agent.name}</span>
          <select value={agent.status} onChange={(e) => changeStatus(e.target.value)} className="control !min-h-0 py-1.5 text-[13px]">
            {(STATUSES.includes(agent.status) ? STATUSES : [agent.status, ...STATUSES]).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <RowActions collection="agents" id={agent.id} />
      </div>
      {hubKey && (
        <div>
          <CopyButton text={duetInstruction(agent.name, hubKey)} label="Copiar instrucción para Duet" done={`Pega la instrucción en la tarea de ${agent.name} en Duet`} />
        </div>
      )}
    </div>
  );
}

function AgentCard({ agent }: { agent: Agent }) {
  return (
    <li className="overflow-hidden rounded-lg border border-line bg-surface">
      <Playground zone={zoneOf(agent)} fur={furFor(agent.id)} mood={moodOf(agent)} label={`${agent.name}, ${agent.status.toLowerCase()}, en la zona ${zoneOf(agent)}`} />
      <AgentDetails agent={agent} />
    </li>
  );
}

/** Ancho disponible: decide cuántas oficinas caben por fila. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1024 : window.innerWidth));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Entre 3 y 4 columnas, las que dejen menos oficinas vacías. */
const bestColumns = (count: number) => ((count + 2) % 3 === 0 && (count + 2) % 4 !== 0 ? 3 : 4);

function Office({ agents }: { agents: Agent[] }) {
  const { openForm } = useUI();
  const [ref, width] = useWidth();
  const [open, setOpen] = useState<FloorTarget | null>(null);
  const [threeD] = useState(supports3D);
  const look = useLook();
  const waiting = agents.filter(isWaiting);
  const layout = width < 560 ? 'stairs' : width < 900 ? 3 : bestColumns(agents.length);
  const agent = open?.kind === 'agent' ? agents.find((a) => a.id === open.id) : undefined;

  // Si el gatito se elimina con la ficha abierta, la ficha se cierra.
  useEffect(() => {
    if (open?.kind === 'agent' && !agent) setOpen(null);
  }, [open, agent]);

  const selectedKey = open?.kind === 'agent' ? open.id : open?.kind === 'meeting' ? 'meeting' : null;
  const show = (target: FloorTarget) => (target.kind === 'free' ? openForm('agents') : setOpen(target));

  return (
    <div ref={ref}>
      {waiting.length > 0 && (
        <button type="button" onClick={() => setOpen({ kind: 'meeting' })} className="mb-4 w-full rounded-lg border border-warn/40 bg-surface px-4 py-3 text-left text-sm hover:bg-sunken">
          <span className="font-medium text-warn">{waiting.length === 1 ? '1 gatito te espera' : `${waiting.length} gatitos te esperan`} en la sala de juntas</span>
          <span className="text-muted"> · Toca para verlos</span>
        </button>
      )}
      <p className="mb-2 text-[13px] text-muted">{threeD ? 'Gira el piso con el dedo, acércate con dos y toca una oficina para ver a su gatito.' : 'Toca una oficina para ver a su gatito.'}</p>
      {threeD ? (
        <Suspense fallback={<OfficeFloor agents={agents} layout={layout} selected={selectedKey} onOpen={show} />}>
          <Floor3D agents={agents} cols={width < 900 ? 3 : bestColumns(agents.length)} selected={selectedKey} onOpen={show} reducedMotion={look.reduced} dark={look.dark} />
        </Suspense>
      ) : (
        <OfficeFloor agents={agents} layout={layout} selected={selectedKey} onOpen={show} />
      )}
      {agent && (
        <Dialog title={`Oficina de ${agent.name}`} onClose={() => setOpen(null)} size="sm">
          <AgentDetails agent={agent} />
        </Dialog>
      )}
      {open?.kind === 'meeting' && (
        <Dialog title="Sala de juntas" onClose={() => setOpen(null)}>
          <div className="p-4">
            {waiting.length ? (
              <>
                <p className="mb-3 text-[13px] text-muted">{MEETING_HINT}</p>
                <MeetingList agents={waiting} />
              </>
            ) : (
              <p className="text-sm text-muted">Nadie te espera por ahora. Cuando un gatito necesite tu permiso o tu respuesta, se sentará aquí.</p>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

function ViewSwitch({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const option = (value: View, label: string, Icon: typeof Building2) => (
    <button
      type="button"
      aria-pressed={view === value}
      onClick={() => onChange(value)}
      className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium ${view === value ? 'bg-wine text-wine-ink' : 'text-muted hover:text-ink'}`}
    >
      <Icon size={14} aria-hidden /> {label}
    </button>
  );
  return (
    <div role="group" aria-label="Vista del Hub" className="mb-4 inline-flex rounded-md border border-line bg-surface p-0.5">
      {option('office', 'Oficina', Building2)}
      {option('list', 'Lista', LayoutGrid)}
    </div>
  );
}

export default function Hub() {
  const { agents } = useData();
  const { openForm, attempt, toast } = useUI();
  const [view, setView] = useState<View>(readView);
  const [connecting, setConnecting] = useState(false);
  const hubKey = useHubKey();
  const waiting = agents.filter(isWaiting);
  const addTemplates = () =>
    attempt(async () => {
      const { added, updated } = await getStore().addHubTemplates();
      const parts = [added && `${added} ${added === 1 ? 'gatito llegó' : 'gatitos llegaron'} al Hub`, updated && `${updated} ${updated === 1 ? 'se puso' : 'se pusieron'} al día`].filter(Boolean);
      toast(parts.length ? parts.join(' y ') : 'Tus proyectos ya tienen gatito');
    });
  const changeView = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Sin almacenamiento la vista se recuerda solo en esta visita.
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Tu equipo"
        title="Hub"
        subtitle="Cada gatito trabaja en uno de tus proyectos en Claude Duet."
        action={
          <>
            <Button onClick={() => setConnecting(true)}>
              <Plug size={16} aria-hidden /> {hubKey ? 'Duet conectado' : 'Conectar con Duet'}
            </Button>
            <Button onClick={addTemplates}>
              <Sparkles size={16} aria-hidden /> Añadir mis proyectos
            </Button>
            <Button variant="primary" onClick={() => openForm('agents')}>
              <Plus size={16} aria-hidden /> Nuevo gatito
            </Button>
          </>
        }
      />
      {agents.length ? (
        <>
          <ViewSwitch view={view} onChange={changeView} />
          {view === 'office' ? (
            <Office agents={agents} />
          ) : (
            <>
              {waiting.length > 0 && <MeetingRoom agents={waiting} />}
              <ul aria-label="Gatitos" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {agents.map((a) => (
                  <AgentCard key={a.id} agent={a} />
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <EmptyState
          title="Tu equipo de gatitos te espera"
          hint="Añade tus proyectos abiertos en Claude Duet o crea un gatito para cualquier tarea."
          action={<Button onClick={addTemplates}>Añadir mis proyectos</Button>}
        />
      )}
      {connecting && <ConnectDuet onClose={() => setConnecting(false)} firstName={agents[0]?.name ?? 'Canela'} />}
      <Note>
        {hubKey
          ? 'Tus agentes de Duet avisan a su gatito con la instrucción que pegaste en cada tarea. También puedes cambiar el estado a mano.'
          : 'Conecta Duet para que tus agentes avisen solos a su gatito. Mientras tanto, cambia el estado a mano cuando un agente te pida algo.'}
      </Note>
    </>
  );
}
