import { describe, expect, it } from 'vitest';
import { normalizeSnapshot } from '../data/normalize';
import { collections, formSchema } from '../modules/collections';
import { agentProgress, duetLink, floorPlan, HUB_TEMPLATES, isWaiting, zoneOf, type FloorPlan, type Room } from './hub';

const data = normalizeSnapshot({
  projects: [{ id: 'p1', name: 'Catálogo', progress: 0 }],
  tasks: [
    { id: 't1', title: 'Foto 1', projectId: 'p1', status: 'Hecho' },
    { id: 't2', title: 'Foto 2', projectId: 'p1', status: 'Pendiente' },
    {
      id: 't3',
      title: 'Maleta',
      status: 'Pendiente',
      subtasks: [
        { id: 'a', title: 'Ropa', done: true },
        { id: 'b', title: 'Pasaporte', done: false },
        { id: 'c', title: 'Cargador', done: false },
      ],
    },
  ],
  agents: [
    { id: 'g1', name: 'Sprint', project: 'Catálogo', zone: 'Deporte', status: 'Trabajando', projectId: 'p1' },
    { id: 'g2', name: 'Luna', project: 'Viaje', zone: 'Zona inventada', status: 'Necesita tu permiso', taskId: 't3' },
    { id: 'g3', name: 'Miel', project: 'Rutina', status: 'En pausa', projectId: 'borrado' },
  ],
}).snapshot;
const [sprint, luna, miel] = data.agents as [(typeof data.agents)[number], (typeof data.agents)[number], (typeof data.agents)[number]];

describe('gatitos del Hub', () => {
  it('los datos guardados son tolerantes: lo que falta queda vacío', () => {
    expect(miel).toMatchObject({ duetUrl: '', request: '', zone: '' });
  });

  it('solo los que esperan permiso o respuesta van a la sala de juntas', () => {
    expect(data.agents.filter(isWaiting).map((a) => a.name)).toEqual(['Luna']);
    expect(isWaiting({ status: 'Necesita tu respuesta' })).toBe(true);
  });

  it('una zona desconocida usa la general', () => {
    expect(zoneOf(sprint)).toBe('Deporte');
    expect(zoneOf(luna)).toBe('General');
  });

  it('el avance sale del proyecto o de las subtareas vinculadas', () => {
    expect(agentProgress(sprint, data)).toEqual({ percent: 50, label: 'Proyecto: Catálogo' });
    expect(agentProgress(luna, data)).toEqual({ percent: 33, label: 'Tarea: Maleta · 1/3 pasos' });
    expect(agentProgress(miel, data)).toBeNull();
  });

  it('las plantillas no repiten proyectos ni nombres', () => {
    expect(new Set(HUB_TEMPLATES.map((t) => t.project)).size).toBe(HUB_TEMPLATES.length);
    expect(new Set(HUB_TEMPLATES.map((t) => t.name)).size).toBe(HUB_TEMPLATES.length);
  });

  it('las plantillas que esperan a Lia dicen qué necesitan, y sus enlaces son válidos', () => {
    expect(HUB_TEMPLATES.filter(isWaiting).every((t) => t.request.length > 0)).toBe(true);
    expect(HUB_TEMPLATES.every((t) => !t.duetUrl || duetLink(t.duetUrl)?.app)).toBe(true);
  });

  it('el chat acepta tareas de Duet y páginas https, nada más', () => {
    expect(duetLink('aibo://task/u41bf500bc1e1cfdeceb6f5c2d888aa0b')).toEqual({ href: 'aibo://task/u41bf500bc1e1cfdeceb6f5c2d888aa0b', app: true });
    expect(duetLink('https://claude.ai/duet/x')).toEqual({ href: 'https://claude.ai/duet/x', app: false });
    expect(duetLink('aibo://task/x"onclick')).toBeNull();
    expect(duetLink('aibo://settings')).toBeNull();
    expect(duetLink('javascript:alert(1)')).toBeNull();
  });
});

describe('ficha del gatito', () => {
  const schema = formSchema(collections.agents.fields, collections.agents.check);
  const base = { name: 'Luna', zone: 'Viajes', project: 'Viaje', duetUrl: '', status: 'Trabajando', request: '', projectId: '', taskId: '', notes: '' };

  it('si necesita algo de Lia, exige escribir qué', () => {
    const result = schema.safeParse({ ...base, status: 'Necesita tu permiso' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['request']);
    expect(schema.safeParse({ ...base, status: 'Necesita tu permiso', request: 'Aprobar el hotel' }).success).toBe(true);
  });

  it('el enlace de Duet debe ser una dirección web segura', () => {
    expect(schema.safeParse({ ...base, duetUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(schema.safeParse({ ...base, duetUrl: 'https://claude.ai/tarea/123' }).success).toBe(true);
  });
});

describe('plano del piso de oficinas', () => {
  const overlaps = (a: Room, b: Room) => a.i < b.i + b.w && b.i < a.i + a.w && a.j < b.j + b.d && b.j < a.j + a.d;
  const allRooms = (p: FloorPlan) => [p.meeting, ...p.offices, ...p.free];

  it('con columnas: una oficina por gatito, sin solaparse, y el resto libres', () => {
    const plan = floorPlan(7, 4);
    expect(plan.offices).toHaveLength(7);
    expect(plan.free.map((r) => [r.i, r.j])).toEqual([
      [1, 2],
      [2, 2],
      [3, 2],
    ]);
    const rooms = allRooms(plan);
    rooms.forEach((a, x) => rooms.slice(x + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
    expect(rooms.every((r) => r.i + r.w <= 4)).toBe(true);
  });

  it('en zigzag: dos por fila, cada oficina junto a la anterior', () => {
    const plan = floorPlan(5, 'stairs');
    expect(plan.offices.map((r) => [r.i, r.j])).toEqual([
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 2],
      [3, 3],
    ]);
    expect(plan.free).toEqual([]);
    const rooms = allRooms(plan);
    rooms.forEach((a, x) => rooms.slice(x + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
  });

  it('sin gatitos queda la sala de juntas y dos oficinas libres', () => {
    expect(floorPlan(0, 4).free).toHaveLength(2);
    expect(floorPlan(0, 'stairs').offices).toEqual([]);
  });
});

describe('instrucción para Duet', async () => {
  const { duetInstruction } = await import('../modules/hubConnect');
  const text = duetInstruction('Simit', { key: 'k'.repeat(43), endpoint: 'https://x.supabase.co/functions/v1/hub-update' });

  it('lleva el nombre del gatito, la dirección y la clave', () => {
    expect(text).toContain('eres el gatito «Simit»');
    expect(text).toContain(`'x-hub-key: ${'k'.repeat(43)}'`);
    expect(text).toContain('"gatito": "Simit"');
    expect(text).toContain("curl -s -X POST 'https://x.supabase.co/functions/v1/hub-update'");
  });
});
