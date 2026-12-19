import type { Agent, Snapshot } from '../data/schema';
import { projectProgress } from './projects';
import { subtaskProgress } from './tasks';

/** Zona de juego del gatito: decide la decoración de su espacio. */
export const ZONES = ['Navidad', 'Deporte', 'Redes sociales', 'Viajes', 'Idiomas', 'Rutina', 'Estudios', 'Negocios', 'Moda', 'General'] as const;
export type Zone = (typeof ZONES)[number];

export const WORKING = 'Trabajando';
export const NEEDS_PERMISSION = 'Necesita tu permiso';
export const NEEDS_ANSWER = 'Necesita tu respuesta';
export const STATUSES = [WORKING, NEEDS_PERMISSION, NEEDS_ANSWER, 'En pausa', 'Terminado'];

/** Los que esperan algo de Lia van a la sala de juntas. */
export const isWaiting = (agent: Pick<Agent, 'status'>) => agent.status === NEEDS_PERMISSION || agent.status === NEEDS_ANSWER;

export const zoneOf = (agent: Pick<Agent, 'zone'>): Zone => ((ZONES as readonly string[]).includes(agent.zone) ? (agent.zone as Zone) : 'General');

/** Avance desde el proyecto o la tarea de LIA OS vinculados; null si no hay vínculo. */
export function agentProgress(agent: Agent, data: Pick<Snapshot, 'projects' | 'tasks'>): { percent: number; label: string } | null {
  const project = agent.projectId ? data.projects.find((p) => p.id === agent.projectId) : undefined;
  if (project) return { percent: projectProgress(project, data.tasks), label: `Proyecto: ${project.name}` };
  const task = agent.taskId ? data.tasks.find((t) => t.id === agent.taskId) : undefined;
  if (task) {
    const { done, total } = subtaskProgress(task);
    const percent = task.status === 'Hecho' ? 100 : total ? Math.round((done / total) * 100) : 0;
    return { percent, label: total ? `Tarea: ${task.title} · ${done}/${total} pasos` : `Tarea: ${task.title}` };
  }
  return null;
}

/** Proyectos abiertos en Claude Duet a diciembre de 2026; nombres generales porque el repositorio es público. */
export const HUB_TEMPLATES: { name: string; project: string; zone: Zone }[] = [
  { name: 'Canela', project: 'Venta de Navidad (wishlist)', zone: 'Navidad' },
  { name: 'Sprint', project: 'Catálogo deportivo para cliente', zone: 'Deporte' },
  { name: 'Mochi', project: 'Taikinsa: posts de Navidad e informe oct–dic', zone: 'Redes sociales' },
  { name: 'Luna', project: 'Viaje de fin de año', zone: 'Viajes' },
  { name: 'Simit', project: 'Plan de turco', zone: 'Idiomas' },
  { name: 'Miel', project: 'Rutina diaria', zone: 'Rutina' },
  { name: 'Oreo', project: 'Maestría en mercadeo', zone: 'Estudios' },
];
