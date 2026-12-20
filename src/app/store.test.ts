import { describe, expect, it } from 'vitest';
import type { Repository } from '../data/repository';
import { normalizeSnapshot } from '../data/normalize';
import { Store } from './store';

// Cada Store escucha el canal entre pestañas y recarga al oír a otro: `load` hace falta aunque la prueba no lo use.
const load = async () => snapshot();

/** Repositorio en memoria cuyas escrituras terminan cuando la prueba lo decide. */
function slowRepo() {
  const pending: (() => void)[] = [];
  const repo = {
    load,
    putRecord: () => new Promise<void>((resolve) => pending.push(resolve)),
  } as unknown as Repository;
  return { repo, finishAll: () => pending.splice(0).forEach((r) => r()) };
}

const snapshot = () =>
  normalizeSnapshot({
    agents: [
      { id: 'luna', name: 'Luna', status: 'Trabajando' },
      { id: 'miel', name: 'Miel', status: 'Trabajando' },
    ],
  }).snapshot;
const status = (store: Store, id: string) => store.getSnapshot().agents.find((a) => a.id === id)?.status;

describe('guardar registros a la vez', () => {
  it('un cambio instantáneo hecho mientras se guarda un formulario no se pierde', async () => {
    const { repo, finishAll } = slowRepo();
    const store = new Store(repo, snapshot());
    const form = store.saveRecord('agents', { status: 'Necesita tu permiso', request: 'Hotel' }, 'luna');
    const quick = store.saveRecord('agents', { status: 'En pausa' }, 'miel', { instant: true });
    expect(status(store, 'miel')).toBe('En pausa');
    finishAll();
    await Promise.all([form, quick]);
    expect(status(store, 'luna')).toBe('Necesita tu permiso');
    expect(status(store, 'miel')).toBe('En pausa');
  });

  it('si falla una escritura instantánea, solo se revierte ese registro', async () => {
    let fail = true;
    const repo = { load, putRecord: async () => (fail ? Promise.reject(new Error('sin espacio')) : undefined) } as unknown as Repository;
    const store = new Store(repo, snapshot());
    const failing = store.saveRecord('agents', { status: 'Terminado' }, 'luna', { instant: true });
    fail = false;
    await store.saveRecord('agents', { status: 'En pausa' }, 'miel', { instant: true });
    await expect(failing).rejects.toThrow('sin espacio');
    expect(status(store, 'luna')).toBe('Trabajando');
    expect(status(store, 'miel')).toBe('En pausa');
  });
});

describe('añadir mis proyectos', () => {
  const repo = { load, putRecord: async () => undefined } as unknown as Repository;

  it('crea los que faltan y pone al día los de la primera versión sin pisar lo que Lia cambió', async () => {
    const store = new Store(
      repo,
      normalizeSnapshot({
        agents: [
          { id: 'c', name: 'Canela', project: 'Venta de Navidad (wishlist)', status: 'Trabajando' },
          { id: 'o', name: 'Oreo', project: 'Maestría en mercadeo', status: 'En pausa', duetUrl: 'https://claude.ai/mio' },
        ],
      }).snapshot,
    );
    const result = await store.addHubTemplates();
    const agents = store.getSnapshot().agents;
    expect(agents).toHaveLength(11);
    expect(result).toEqual({ added: 9, updated: 2 });
    expect(agents.find((a) => a.id === 'c')).toMatchObject({
      project: 'Venta de Navidad con entrega inmediata',
      status: 'Necesita tu respuesta',
      duetUrl: 'aibo://task/u41bf500bc1e1cfdeceb6f5c2d888aa0b',
    });
    expect(agents.find((a) => a.id === 'o')).toMatchObject({ project: 'Maestría en Mercadeo', status: 'En pausa', duetUrl: 'https://claude.ai/mio' });
    expect(await store.addHubTemplates()).toEqual({ added: 0, updated: 0 });
  });
});
