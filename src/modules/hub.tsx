import { MessageCircle, Plus, Sparkles } from 'lucide-react';
import { getStore, useData } from '../app/store';
import { useUI } from '../app/ui';
import type { Agent } from '../data/schema';
import { Button, Chip, EmptyState, Note, PageHeader, Progress, Section } from '../design';
import { agentProgress, isWaiting, NEEDS_ANSWER, NEEDS_PERMISSION, STATUSES, zoneOf } from '../domain/hub';
import { safeUrl } from '../domain/url';
import { furFor, Playground, WaitingCat, type Mood } from './hubArt';
import { RowActions } from './shared';

const moodOf = (agent: Agent): Mood => (isWaiting(agent) ? 'waiting' : agent.status === 'En pausa' ? 'paused' : agent.status === 'Terminado' ? 'done' : 'working');

/** Abre la tarea del gatito en Claude Duet, donde trabaja su agente. */
function DuetButton({ agent, primary = false }: { agent: Agent; primary?: boolean }) {
  const { openForm } = useUI();
  const url = safeUrl(agent.duetUrl);
  if (!url) {
    return (
      <Button size="sm" onClick={() => openForm('agents', agent.id)}>
        Añadir enlace de Duet
      </Button>
    );
  }
  const tone = primary ? 'border-wine bg-wine text-wine-ink hover:opacity-90' : 'border-line-strong text-wine hover:bg-wine-soft';
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-medium ${tone}`}>
      <MessageCircle size={14} aria-hidden /> Abrir chat de {agent.name}
    </a>
  );
}

/** Lo que espera el permiso o la respuesta de Lia. */
function MeetingRoom({ agents }: { agents: Agent[] }) {
  const { attempt } = useUI();
  return (
    <Section title={`Sala de juntas · ${agents.length}`} className="mb-10">
      <p className="mt-2 mb-3 text-[13px] text-muted">Estos gatitos esperan tu permiso o tu respuesta. Ábrelos en Duet y, cuando lo resuelvas, márcalo aquí.</p>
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
    </Section>
  );
}

function AgentCard({ agent }: { agent: Agent }) {
  const data = useData();
  const { openForm, attempt } = useUI();
  const progress = agentProgress(agent, data);
  const mood = moodOf(agent);

  // Pedir permiso o respuesta abre la ficha para escribir qué necesita.
  const changeStatus = (status: string) => {
    if (status === NEEDS_PERMISSION || status === NEEDS_ANSWER) openForm('agents', agent.id, { status });
    else void attempt(() => getStore().saveRecord('agents', { status, request: '' }, agent.id, { instant: true }), `${agent.name}: ${status.toLowerCase()}`);
  };

  return (
    <li className="overflow-hidden rounded-lg border border-line bg-surface">
      <Playground zone={zoneOf(agent)} fur={furFor(agent.id)} mood={mood} label={`${agent.name}, ${agent.status.toLowerCase()}, en la zona ${zoneOf(agent)}`} />
      <div className="grid gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-serif text-lg leading-tight">{agent.name}</p>
            <p className="text-[13px] text-muted [overflow-wrap:anywhere]">{agent.project}</p>
          </div>
          <Chip>{agent.status}</Chip>
        </div>
        {progress && (
          <div>
            <p className="mb-1 text-[12px] text-muted">
              {progress.label} · {progress.percent}%
            </p>
            <Progress value={progress.percent} label={`Avance de ${agent.name}`} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <DuetButton agent={agent} />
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
      </div>
    </li>
  );
}

export default function Hub() {
  const { agents } = useData();
  const { openForm, attempt, toast } = useUI();
  const waiting = agents.filter(isWaiting);
  const addTemplates = () =>
    attempt(async () => {
      const added = await getStore().addHubTemplates();
      toast(added ? `${added} gatitos llegaron al Hub` : 'Tus proyectos ya tienen gatito');
    });

  return (
    <>
      <PageHeader
        eyebrow="Tu equipo"
        title="Hub"
        subtitle="Cada gatito trabaja en uno de tus proyectos en Claude Duet."
        action={
          <>
            <Button onClick={addTemplates}>
              <Sparkles size={16} aria-hidden /> Añadir mis proyectos
            </Button>
            <Button variant="primary" onClick={() => openForm('agents')}>
              <Plus size={16} aria-hidden /> Nuevo gatito
            </Button>
          </>
        }
      />
      {waiting.length > 0 && <MeetingRoom agents={waiting} />}
      {agents.length ? (
        <ul aria-label="Gatitos" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {agents.map((a) => (
            <AgentCard key={a.id} agent={a} />
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Tu equipo de gatitos te espera"
          hint="Añade tus proyectos abiertos en Claude Duet o crea un gatito para cualquier tarea."
          action={<Button onClick={addTemplates}>Añadir mis proyectos</Button>}
        />
      )}
      <Note>LIA OS no lee Claude Duet por su cuenta: cuando un agente te pida algo allí, cambia el estado de su gatito para que pase a la sala de juntas.</Note>
    </>
  );
}
