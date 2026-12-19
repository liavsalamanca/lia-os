import { describe, expect, it } from 'vitest';
import { normalizeSnapshot } from '../data/normalize';
import { collections, formSchema } from '../modules/collections';
import { agentProgress, HUB_TEMPLATES, isWaiting, zoneOf } from './hub';

const data = normalizeSnapshot({
  projects: [{ id: 'p1', name: 'Catálogo', progress: 0 }],
  tasks: [
    { id: 't1', title: 'Foto 1', projectId: 'p1', status: 'Hecho' },
    { id: 't2', title: 'Foto 2', projectId: 'p1', status: 'Pendiente' },
    { id: 't3', title: 'Maleta', status: 'Pendiente', subtasks: [{ id: 'a', title: 'Ropa', done: true }, { id: 'b', title: 'Pasaporte', done: false }, { id: 'c', title: 'Cargador', done: false }] },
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
