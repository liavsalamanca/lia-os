import { safeUrl } from './url';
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

export type HubTemplate = { name: string; project: string; zone: Zone; status: string; request: string; duetUrl: string; aliases?: string[] };

const task = (id: string) => `aibo://task/${id}`;
const DONE = 'Terminado';

/**
 * Proyectos de Lia en Claude Duet y su estado al 19 de diciembre de 2026.
 * Nombres generales porque el repositorio es público. `aliases` son los
 * nombres de la primera versión, para poner al día a los gatitos que ya existen.
 */
export const HUB_TEMPLATES: HubTemplate[] = [
  {
    name: 'Canela',
    project: 'Venta de Navidad con entrega inmediata',
    zone: 'Navidad',
    status: NEEDS_ANSWER,
    request: '¿Qué 5 piezas quieres vender hasta el martes?',
    duetUrl: task('u41bf500bc1e1cfdeceb6f5c2d888aa0b'),
    aliases: ['Venta de Navidad (wishlist)'],
  },
  {
    name: 'Sprint',
    project: 'Catálogo deportivo para un cliente',
    zone: 'Deporte',
    status: NEEDS_PERMISSION,
    request: 'Activar GitHub Pages en el repositorio del catálogo y revisar los precios.',
    duetUrl: task('uae3938c00bfba73dcbe2a01fb9ea6d26'),
    aliases: ['Catálogo deportivo para cliente'],
  },
  {
    name: 'Mochi',
    project: 'Informe de Taikinsa oct–dic',
    zone: 'Redes sociales',
    status: NEEDS_ANSWER,
    request: 'Enviar las cifras de Instagram de octubre a diciembre.',
    duetUrl: task('uc7f6c735e0e747d2ea6e0dfe6d160368'),
    aliases: ['Taikinsa: posts de Navidad e informe oct–dic'],
  },
  { name: 'Nube', project: 'Entrega de la cuenta de Taikinsa', zone: 'Redes sociales', status: DONE, request: '', duetUrl: task('ua3dbba47a861627fa054e738a58ab665') },
  { name: 'Luna', project: 'Viaje de fin de año', zone: 'Viajes', status: DONE, request: '', duetUrl: task('u97fddc48c25aa604c35a43ed1e096266') },
  { name: 'Simit', project: 'Plan de turco para hablar desde ya', zone: 'Idiomas', status: DONE, request: '', duetUrl: task('u20de82f26221a5c211d82b55753caaaa'), aliases: ['Plan de turco'] },
  { name: 'Miel', project: 'Mi rutina diaria y de autocuidado', zone: 'Rutina', status: DONE, request: '', duetUrl: task('u9b91111cc0300bc8950a33de53f21464'), aliases: ['Rutina diaria'] },
  { name: 'Pepa', project: 'Elegir el proyecto que dé plata más rápido', zone: 'Negocios', status: DONE, request: '', duetUrl: task('u187607aecec775d39c9b5eb470be9c1c') },
  { name: 'Coco', project: 'Licorera 24/7', zone: 'Negocios', status: DONE, request: '', duetUrl: task('u9de086b51df9a8081eb74b5538b157bc') },
  { name: 'Gala', project: 'App de reventa de ropa', zone: 'Moda', status: DONE, request: '', duetUrl: task('u41ddfa052bad9b2ddfde0ae998a28589') },
  { name: 'Oreo', project: 'Maestría en Mercadeo', zone: 'Estudios', status: WORKING, request: '', duetUrl: '', aliases: ['Maestría en mercadeo'] },
];

/**
 * Enlace del chat de un gatito: una tarea de Duet (aibo://task/…), que abre
 * la app de escritorio, o una página https. Cualquier otra cosa se descarta.
 */
export function duetLink(value: string): { href: string; app: boolean } | null {
  const trimmed = value.trim();
  if (/^aibo:\/\/task\/[A-Za-z0-9_-]+$/.test(trimmed)) return { href: trimmed, app: true };
  const url = safeUrl(trimmed);
  return url ? { href: url, app: false } : null;
}

/** Una habitación del piso, en coordenadas isométricas: empieza en (i, j) y mide w × d casillas. */
export type Room = { i: number; j: number; w: number; d: number };

export type FloorPlan = { meeting: Room; offices: Room[]; free: Room[] };

/**
 * Plano del piso de oficinas. La sala de juntas ocupa dos casillas al fondo.
 * Con columnas, el piso es un rectángulo y las casillas sobrantes quedan como
 * oficinas libres; en 'stairs' (pantallas angostas) las oficinas bajan en
 * zigzag, dos por fila, para recorrerlas con el dedo hacia abajo.
 */
export function floorPlan(count: number, layout: number | 'stairs'): FloorPlan {
  const meeting: Room = { i: 0, j: 0, w: 2, d: 1 };
  if (layout === 'stairs') {
    const offices = Array.from({ length: count }, (_, k) => ({ i: 1 + Math.floor((k + 1) / 2), j: 1 + Math.floor(k / 2), w: 1, d: 1 }));
    return { meeting, offices, free: [] };
  }
  const cols = Math.max(2, Math.floor(layout));
  const rows = Math.max(1, Math.ceil((count + 2) / cols));
  const cells: Room[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (!(j === 0 && i < 2)) cells.push({ i, j, w: 1, d: 1 });
  return { meeting, offices: cells.slice(0, count), free: cells.slice(count) };
}
