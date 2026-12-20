import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { Agent } from '../data/schema';
import { floorPlan, isWaiting, zoneOf, type Room, type Zone } from '../domain/hub';
import { furFor, type Fur, type Mood } from './hubArt';
import type { FloorTarget } from './hubFloor';

const moodOf = (agent: Agent): Mood => (isWaiting(agent) ? 'waiting' : agent.status === 'En pausa' ? 'paused' : agent.status === 'Terminado' ? 'done' : 'working');

const WALL_H = 0.3;
const WALL_T = 0.04;

type Palette = { floor: string; plank: string; wall: string; cap: string; slab: string; rug: string };
const PALETTES: Record<'light' | 'dark', Palette> = {
  light: { floor: '#ead9bf', plank: '#dcc7a6', wall: '#f4ebdd', cap: '#fffaf2', slab: '#c9b293', rug: '#d9c7a8' },
  dark: { floor: '#4b3b37', plank: '#3f312e', wall: '#5e4c4e', cap: '#75605f', slab: '#2a2022', rug: '#5a4740' },
};

const ACCENT: Record<Zone, string> = {
  Navidad: '#8a9a7b',
  Deporte: '#7d9cb5',
  'Redes sociales': '#d9a3b0',
  Viajes: '#c8a46a',
  Idiomas: '#c97b63',
  Rutina: '#9fb08f',
  Estudios: '#8b7bb0',
  Negocios: '#c8a46a',
  Moda: '#d6a2a8',
  General: '#b9a58c',
};

const WINE = '#6b2236';
const GOLD = '#c8a46a';
const SAGE = '#8a9a7b';
const INK = '#3a2a24';
const WOOD = '#a77a5a';
const WOOD_DARK = '#7a5640';

/** Materiales compartidos: uno por color, para no repetirlos en cada mueble. */
function materials() {
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  return (color: string, opts: { rough?: number; metal?: number; emissive?: string } = {}) => {
    const key = `${color}|${opts.rough ?? 0.8}|${opts.metal ?? 0}|${opts.emissive ?? ''}`;
    let m = cache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8, metalness: opts.metal ?? 0, emissive: opts.emissive ?? '#000000' });
      cache.set(key, m);
    }
    return m;
  };
}
type Mat = ReturnType<typeof materials>;

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** Insignia redonda con texto (!, z, ★) que siempre mira a la cámara. */
function badge(text: string, bg: string, fg: string, size = 0.12) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  if (bg !== 'transparent') {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = fg;
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 70);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false, transparent: true }));
  sprite.scale.set(size, size, size);
  sprite.renderOrder = 10;
  return sprite;
}

type CatRig = { root: THREE.Group; body: THREE.Group; head: THREE.Group; paws: THREE.Mesh[]; tail: THREE.Group; mood: Mood; extra?: THREE.Object3D; seed: number };

/** Gatito de juguete: cabeza grande, orejas, gafas redondas. Mira hacia +z. */
function makeCat(fur: Fur, mood: Mood, mat: Mat, seed: number): CatRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const furMat = mat(fur.base, { rough: 0.9 });
  const chest = mat(fur.chest, { rough: 0.9 });
  const stripe = mat(fur.stripe, { rough: 0.9 });
  const dark = mat('#2b1f1b', { rough: 0.4 });

  const torso = mesh(new THREE.SphereGeometry(0.085, 24, 16), furMat, 0, 0.09, 0);
  torso.scale.set(1, 1.05, 0.95);
  body.add(torso);
  const belly = mesh(new THREE.SphereGeometry(0.06, 20, 12), chest, 0, 0.085, 0.04);
  belly.scale.set(1, 1.1, 0.6);
  body.add(belly);

  const head = new THREE.Group();
  head.position.set(0, 0.215, 0.01);
  body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.095, 28, 20), furMat);
  skull.scale.set(1.12, 0.95, 1);
  head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.045, 20, 12), chest, 0, -0.028, 0.072);
  muzzle.scale.set(1.25, 0.8, 0.7);
  head.add(muzzle);
  // Rayas en la frente
  for (const x of [-0.025, 0, 0.025]) {
    const s = mesh(box(0.008, 0.03, 0.01), stripe, x, 0.07, 0.06, false);
    s.rotation.x = -0.7;
    head.add(s);
  }
  // Orejas
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.035, 0.06, 4), furMat, side * 0.062, 0.085, 0);
    ear.rotation.z = -side * 0.35;
    head.add(ear);
    const inner = mesh(new THREE.ConeGeometry(0.02, 0.035, 4), mat('#f2a7a7'), side * 0.06, 0.08, 0.012, false);
    inner.rotation.z = -side * 0.35;
    head.add(inner);
  }
  // Ojos: cerrados en pausa o terminado, abiertos con brillo si no.
  for (const side of [-1, 1]) {
    if (mood === 'paused' || mood === 'done') {
      const lid = mesh(new THREE.TorusGeometry(0.014, 0.004, 6, 12, Math.PI), dark, side * 0.036, 0.008, 0.088, false);
      lid.rotation.z = mood === 'paused' ? Math.PI : 0;
      head.add(lid);
    } else {
      const eye = mesh(new THREE.SphereGeometry(0.017, 14, 10), dark, side * 0.036, mood === 'waiting' ? 0.012 : 0.004, 0.085, false);
      head.add(eye);
      head.add(mesh(new THREE.SphereGeometry(0.006, 8, 6), mat('#ffffff', { emissive: '#ffffff' }), side * 0.036 - 0.005, 0.012 + (mood === 'waiting' ? 0.008 : 0), 0.1, false));
    }
    // Gafas redondas
    const rim = mesh(new THREE.TorusGeometry(0.026, 0.0035, 8, 24), mat('#4a3a33', { rough: 0.3, metal: 0.4 }), side * 0.036, 0.006, 0.095, false);
    head.add(rim);
    const blush = mesh(new THREE.SphereGeometry(0.012, 10, 8), mat('#f2a7a7', { rough: 1 }), side * 0.068, -0.03, 0.07, false);
    blush.scale.set(1, 0.6, 0.4);
    head.add(blush);
  }
  head.add(mesh(box(0.012, 0.0035, 0.004), mat('#4a3a33'), 0, 0.008, 0.098, false));
  const nose = mesh(new THREE.SphereGeometry(0.009, 10, 8), mat('#e88f9a'), 0, -0.02, 0.105, false);
  nose.scale.set(1.2, 0.8, 0.8);
  head.add(nose);

  // Patas delanteras
  const paws: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const paw = mesh(new THREE.SphereGeometry(0.022, 12, 10), chest, side * 0.04, 0.03, 0.075);
    paw.scale.set(1, 0.75, 1.2);
    body.add(paw);
    paws.push(paw);
  }

  // Cola: un tubo curvo que sale por detrás.
  const tail = new THREE.Group();
  tail.position.set(0.04, 0.04, -0.07);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 0.02, -0.04), new THREE.Vector3(0.09, 0.1, -0.03), new THREE.Vector3(0.07, 0.17, 0)]);
  tail.add(mesh(new THREE.TubeGeometry(curve, 20, 0.016, 8, false), furMat));
  body.add(tail);

  let extra: THREE.Object3D | undefined;
  if (mood === 'paused') {
    extra = badge('z', 'transparent', INK, 0.09);
    extra.position.set(0.09, 0.36, 0);
  } else if (mood === 'done') {
    extra = badge('★', 'transparent', '#f2c14e', 0.11);
    extra.position.set(0.09, 0.37, 0);
  } else if (mood === 'waiting') {
    extra = badge('!', WINE, '#fffdf9', 0.09);
    extra.position.set(0.08, 0.36, 0);
  }
  if (extra) root.add(extra);
  return { root, body, head, paws, tail, mood, extra, seed };
}

/** Escritorio con laptop, silla y el gatito; el frente mira hacia +z. */
function workstation(cat: CatRig | null, accent: string, mat: Mat) {
  const g = new THREE.Group();
  const top = mat(WOOD, { rough: 0.6 });
  g.add(mesh(box(0.46, 0.025, 0.2), top, 0, 0.15, 0.08));
  for (const [x, z] of [
    [-0.21, 0],
    [0.21, 0],
    [-0.21, 0.16],
    [0.21, 0.16],
  ] as const)
    g.add(mesh(box(0.02, 0.15, 0.02), mat(WOOD_DARK), x, 0.075, z));
  // Laptop: teclado hacia el gatito, tapa de espaldas a la cámara con su huella.
  const metal = mat('#9aa0a6', { rough: 0.35, metal: 0.6 });
  g.add(mesh(box(0.16, 0.008, 0.1), metal, 0, 0.167, 0.05));
  const lid = new THREE.Group();
  lid.position.set(0, 0.17, 0.1);
  lid.rotation.x = -0.25;
  lid.add(mesh(box(0.16, 0.1, 0.006), metal, 0, 0.05, 0));
  lid.add(mesh(box(0.14, 0.085, 0.002), mat('#cfe3ff', { emissive: '#6f8fb8', rough: 0.2 }), 0, 0.05, -0.004, false));
  lid.add(mesh(new THREE.CircleGeometry(0.014, 16), mat('#f4f4f6', { emissive: '#bbbbbb' }), 0, 0.05, 0.0035, false));
  g.add(lid);
  // Taza y libreta del color de la zona
  g.add(mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.03, 16), mat(accent), 0.17, 0.178, 0.1));
  g.add(mesh(box(0.06, 0.006, 0.08), mat('#fffaf2'), -0.15, 0.166, 0.07));
  // Silla
  const seat = mat(WINE, { rough: 0.7 });
  g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 20), seat, 0, 0.1, -0.13));
  g.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8), mat('#5b5f63', { metal: 0.6, rough: 0.4 }), 0, 0.045, -0.13));
  g.add(mesh(box(0.13, 0.13, 0.025), seat, 0, 0.18, -0.2));
  if (cat) {
    cat.root.position.set(0, 0.11, -0.12);
    g.add(cat.root);
  }
  return g;
}

/** Decoración de cada zona: dos piezas junto a las paredes del fondo. */
function zoneProps(zone: Zone, mat: Mat): [THREE.Object3D, THREE.Object3D] {
  const a = new THREE.Group();
  const b = new THREE.Group();
  switch (zone) {
    case 'Navidad': {
      for (const [y, r] of [
        [0.1, 0.09],
        [0.19, 0.07],
        [0.27, 0.05],
      ] as const)
        a.add(mesh(new THREE.ConeGeometry(r, 0.13, 16), mat(SAGE), 0, y, 0));
      a.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.05, 8), mat(WOOD_DARK), 0, 0.02, 0));
      a.add(mesh(new THREE.OctahedronGeometry(0.025), mat(GOLD, { emissive: '#6b5420', metal: 0.5 }), 0, 0.35, 0));
      b.add(mesh(box(0.1, 0.08, 0.1), mat(WINE), 0, 0.04, 0));
      b.add(mesh(box(0.105, 0.085, 0.02), mat(GOLD), 0, 0.04, 0));
      b.add(mesh(box(0.07, 0.06, 0.07), mat(SAGE), 0.09, 0.03, 0.05));
      break;
    }
    case 'Deporte': {
      a.add(mesh(new THREE.IcosahedronGeometry(0.06, 1), mat('#f4f1ea', { rough: 0.6 }), 0, 0.06, 0));
      a.add(mesh(new THREE.IcosahedronGeometry(0.061, 0), mat(INK, { rough: 0.6 }), 0, 0.06, 0, false)).scale.setScalar(0.55);
      b.add(mesh(box(0.07, 0.4, 0.16), mat('#5b6f80'), 0, 0.2, 0));
      for (const y of [0.12, 0.25]) b.add(mesh(box(0.08, 0.05, 0.12), mat('#f4f1ea'), 0.01, y, 0));
      break;
    }
    case 'Redes sociales': {
      a.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 8), mat('#5b5f63', { metal: 0.6 }), 0, 0.15, 0));
      const ring = mesh(new THREE.TorusGeometry(0.06, 0.01, 10, 32), mat('#ffffff', { emissive: '#ffe7d6' }), 0, 0.32, 0);
      ring.rotation.y = Math.PI / 4;
      a.add(ring);
      b.add(mesh(box(0.06, 0.11, 0.01), mat(INK), 0, 0.06, 0));
      b.add(mesh(box(0.05, 0.095, 0.002), mat('#d9a3b0', { emissive: '#7a4552' }), 0, 0.06, 0.006, false));
      b.add(mesh(box(0.1, 0.05, 0.12), mat('#fffaf2'), 0.08, 0.025, 0.05));
      break;
    }
    case 'Viajes': {
      a.add(mesh(box(0.14, 0.18, 0.07), mat(WINE), 0, 0.1, 0));
      a.add(mesh(box(0.145, 0.015, 0.075), mat(GOLD), 0, 0.12, 0));
      a.add(mesh(new THREE.TorusGeometry(0.025, 0.006, 8, 16, Math.PI), mat(INK), 0, 0.19, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.01, 0.03, 0.12, 12), mat(WOOD_DARK), 0, 0.06, 0));
      b.add(mesh(new THREE.SphereGeometry(0.06, 24, 16), mat('#7d9cb5', { rough: 0.5 }), 0, 0.18, 0));
      break;
    }
    case 'Idiomas': {
      [WINE, SAGE, GOLD, '#7d9cb5'].forEach((c, k) => a.add(mesh(box(0.14 - k * 0.01, 0.03, 0.1), mat(c), 0, 0.015 + k * 0.03, 0)));
      b.add(mesh(box(0.14, 0.012, 0.14), mat(GOLD, { metal: 0.5, rough: 0.3 }), 0, 0.006, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.05, 12), mat('#ffffff', { rough: 0.2 }), 0, 0.037, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 12), mat('#a0522d'), 0, 0.06, 0, false));
      break;
    }
    case 'Rutina': {
      a.add(mesh(box(0.5, 0.008, 0.16), mat(SAGE), 0, 0.004, 0));
      a.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 16), mat('#9fb08f'), 0.25, 0.03, 0)).rotation.x = Math.PI / 2;
      b.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 16), mat('#c97b63'), 0, 0.04, 0));
      for (let k = 0; k < 5; k++) {
        const leaf = mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(SAGE), Math.cos(k * 1.3) * 0.03, 0.13 + (k % 2) * 0.04, Math.sin(k * 1.3) * 0.03);
        leaf.scale.set(0.6, 1.4, 0.6);
        b.add(leaf);
      }
      break;
    }
    case 'Estudios': {
      a.add(mesh(box(0.08, 0.36, 0.3), mat(WOOD_DARK), 0, 0.18, 0));
      [WINE, SAGE, GOLD, '#8b7bb0', WINE, GOLD].forEach((c, k) => a.add(mesh(box(0.06, 0.09, 0.03), mat(c), 0.015, 0.07 + Math.floor(k / 3) * 0.15, -0.09 + (k % 3) * 0.06)));
      b.add(mesh(box(0.14, 0.012, 0.14), mat(INK), 0, 0.09, 0)).rotation.y = Math.PI / 4;
      b.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 16), mat(INK), 0, 0.06, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), mat(GOLD), 0.06, 0.07, 0));
      break;
    }
    case 'Negocios': {
      [0.08, 0.15, 0.24].forEach((h, k) => a.add(mesh(box(0.04, h, 0.04), mat([SAGE, GOLD, WINE][k]!), -0.05 + k * 0.05, h / 2, 0)));
      for (let k = 0; k < 4; k++) b.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 20), mat(GOLD, { metal: 0.7, rough: 0.3 }), 0, 0.007 + k * 0.015, 0));
      break;
    }
    case 'Moda': {
      a.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.32, 8), mat('#5b5f63', { metal: 0.6 }), 0, 0.16, 0));
      const torso = mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.16, 16), mat('#d6a2a8'), 0, 0.26, 0);
      a.add(torso);
      a.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 16), mat('#5b5f63'), 0, 0.005, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.3, 8), mat('#5b5f63', { metal: 0.6 }), -0.1, 0.15, 0));
      b.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.3, 8), mat('#5b5f63', { metal: 0.6 }), 0.1, 0.15, 0));
      b.add(mesh(box(0.21, 0.008, 0.008), mat('#5b5f63', { metal: 0.6 }), 0, 0.3, 0));
      [WINE, '#d6a2a8', SAGE].forEach((c, k) => b.add(mesh(box(0.05, 0.14, 0.012), mat(c), -0.06 + k * 0.06, 0.22, 0)));
      break;
    }
    default: {
      b.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 16), mat('#c97b63'), 0, 0.04, 0));
      b.add(mesh(new THREE.SphereGeometry(0.07, 12, 10), mat(SAGE), 0, 0.15, 0));
      a.add(mesh(box(0.02, 0.18, 0.24), mat('#fffaf2'), 0, 0.18, 0));
    }
  }
  return [a, b];
}

/** Suelo, losa y paredes bajas de una habitación. Devuelve el suelo para tocarlo. */
function shell(room: Room, pal: Palette, mat: Mat, outside: { left: boolean; back: boolean }) {
  const g = new THREE.Group();
  g.position.set(room.i, 0, room.j);
  const floor = mesh(box(room.w - 0.02, 0.03, room.d - 0.02), mat(pal.floor, { rough: 0.7 }), room.w / 2, -0.015, room.d / 2, false);
  g.add(floor);
  for (let k = 1; k < room.w * 5; k++) g.add(mesh(box(0.006, 0.002, room.d - 0.04), mat(pal.plank), k / 5, 0.001, room.d / 2, false));
  g.add(mesh(box(room.w, 0.08, room.d), mat(pal.slab), room.w / 2, -0.07, room.d / 2, false));
  const wall = mat(pal.wall, { rough: 0.9 });
  const cap = mat(pal.cap);
  // Paredes al fondo (lado -x y lado -z); las de fuera son más altas y tienen ventana.
  const addWall = (alongX: boolean, tall: boolean) => {
    const h = tall ? WALL_H * 1.25 : WALL_H;
    const len = alongX ? room.w : room.d;
    const w = mesh(alongX ? box(len, h, WALL_T) : box(WALL_T, h, len), wall, alongX ? len / 2 : 0, h / 2, alongX ? 0 : len / 2);
    g.add(w);
    g.add(mesh(alongX ? box(len, 0.012, WALL_T + 0.01) : box(WALL_T + 0.01, 0.012, len), cap, alongX ? len / 2 : 0, h + 0.006, alongX ? 0 : len / 2, false));
    if (tall) {
      const glass = mesh(
        alongX ? box(len * 0.4, h * 0.45, 0.005) : box(0.005, h * 0.45, len * 0.4),
        mat('#cfe3ec', { emissive: '#7a98a6', rough: 0.1, metal: 0.2 }),
        alongX ? len * 0.5 : WALL_T / 2 + 0.003,
        h * 0.55,
        alongX ? WALL_T / 2 + 0.003 : len * 0.5,
        false,
      );
      g.add(glass);
    }
  };
  addWall(true, outside.back);
  addWall(false, outside.left);
  return { group: g, floor };
}

type Built = { scene: THREE.Scene; cats: CatRig[]; floors: { mesh: THREE.Mesh; target: FloorTarget }[]; center: THREE.Vector3; radius: number; labels: CSS2DObject[] };

function build(agents: Agent[], cols: number, pal: Palette, onOpen: (t: FloorTarget) => void): Built {
  const scene = new THREE.Scene();
  const mat = materials();
  const plan = floorPlan(agents.length, cols);
  const cats: CatRig[] = [];
  const floors: Built['floors'] = [];
  const labels: CSS2DObject[] = [];
  const waiting = agents.filter(isWaiting);
  const outside = (r: Room) => ({ left: r.i === 0, back: r.j === 0 });

  const label = (room: Room, text: string, sub: string, aria: string, target: FloorTarget, alert = false) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'hub3d-label';
    el.setAttribute('aria-label', aria);
    el.innerHTML = `<span class="hub3d-name"></span><span class="hub3d-sub"></span>${alert ? '<span class="hub3d-alert" aria-hidden="true">!</span>' : ''}`;
    el.querySelector('.hub3d-name')!.textContent = text;
    el.querySelector('.hub3d-sub')!.textContent = sub;
    el.addEventListener('click', () => onOpen(target));
    const obj = new CSS2DObject(el);
    obj.position.set(room.i + room.w * 0.5, 0.8, room.j + room.d * 0.5);
    obj.center.set(0.5, 1);
    scene.add(obj);
    labels.push(obj);
  };

  // Sala de juntas
  {
    const room = plan.meeting;
    const { group, floor } = shell(room, pal, mat, outside(room));
    scene.add(group);
    floors.push({ mesh: floor, target: { kind: 'meeting' } });
    const rug = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.004, 48), mat(pal.rug, { rough: 1 }), room.w / 2, 0.002, room.d * 0.58, false);
    rug.scale.set(1.3, 1, 0.55);
    group.add(rug);
    const table = new THREE.Group();
    table.position.set(room.w / 2, 0, room.d * 0.6);
    table.add(mesh(box(1.0, 0.03, 0.3), mat(WOOD, { rough: 0.5 }), 0, 0.16, 0));
    for (const x of [-0.42, 0.42]) table.add(mesh(box(0.05, 0.15, 0.2), mat(WOOD_DARK), x, 0.075, 0));
    group.add(table);
    const seated = waiting.slice(0, 5);
    seated.forEach((agent, k) => {
      const cat = makeCat(furFor(agent.id), 'waiting', mat, k);
      const x = room.w / 2 + (k - (seated.length - 1) / 2) * 0.22;
      group.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), mat(WINE), x, 0.1, room.d * 0.6 - 0.25));
      cat.root.position.set(x, 0.11, room.d * 0.6 - 0.24);
      cat.root.scale.setScalar(1.3);
      group.add(cat.root);
      cats.push(cat);
    });
    label(
      room,
      'Sala de juntas',
      waiting.length ? `${waiting.length} ${waiting.length === 1 ? 'te espera' : 'te esperan'}` : 'Sin pendientes',
      waiting.length ? `Sala de juntas: ${waiting.length} ${waiting.length === 1 ? 'gatito espera' : 'gatitos esperan'} tu respuesta` : 'Sala de juntas: nadie espera',
      { kind: 'meeting' },
      waiting.length > 0,
    );
  }

  agents.forEach((agent, k) => {
    const room = plan.offices[k]!;
    const zone = zoneOf(agent);
    const mood = moodOf(agent);
    const { group, floor } = shell(room, pal, mat, outside(room));
    scene.add(group);
    floors.push({ mesh: floor, target: { kind: 'agent', id: agent.id } });
    const rug = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.004, 40), mat(ACCENT[zone], { rough: 1 }), 0.56, 0.002, 0.56, false);
    group.add(rug);
    const cat = mood === 'waiting' ? null : makeCat(furFor(agent.id), mood, mat, k + 3);
    if (cat) cats.push(cat);
    const station = workstation(cat, ACCENT[zone], mat);
    station.position.set(0.56, 0, 0.56);
    station.rotation.y = Math.PI / 4;
    station.scale.setScalar(1.35);
    group.add(station);
    const [a, b] = zoneProps(zone, mat);
    a.position.set(0.16, 0, 0.62);
    a.rotation.y = Math.PI / 2;
    b.position.set(0.62, 0, 0.16);
    group.add(a, b);
    // Cuadro del color de la zona en la pared
    group.add(mesh(box(0.22, 0.12, 0.01), mat(ACCENT[zone]), 0.3, 0.2, WALL_T / 2 + 0.006, false));
    label(
      room,
      agent.name,
      mood === 'waiting' ? 'En la sala de juntas' : agent.status,
      `Oficina de ${agent.name}: ${agent.project}, ${agent.status.toLowerCase()}`,
      { kind: 'agent', id: agent.id },
      mood === 'waiting',
    );
  });

  plan.free.forEach((room) => {
    const { group, floor } = shell(room, pal, mat, outside(room));
    scene.add(group);
    floors.push({ mesh: floor, target: { kind: 'free' } });
    const pot = new THREE.Group();
    pot.position.set(0.5, 0, 0.5);
    pot.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 16), mat('#c97b63'), 0, 0.04, 0));
    pot.add(mesh(new THREE.SphereGeometry(0.07, 12, 10), mat(SAGE), 0, 0.15, 0));
    group.add(pot);
    label(room, 'Oficina libre', 'Toca para añadir', 'Oficina libre: añadir un gatito', { kind: 'free' });
  });

  const maxI = Math.max(...[plan.meeting, ...plan.offices, ...plan.free].map((r) => r.i + r.w));
  const maxJ = Math.max(...[plan.meeting, ...plan.offices, ...plan.free].map((r) => r.j + r.d));
  const center = new THREE.Vector3(maxI / 2, 0, maxJ / 2);
  return { scene, cats, floors, center, radius: Math.hypot(maxI, maxJ) / 2, labels };
}

/**
 * Piso de oficinas en 3D: se gira con un dedo (o el ratón) y se acerca con
 * dos. Cada oficina se abre tocándola o con su letrero, que es un botón.
 */
export default function Floor3D({
  agents,
  cols,
  selected,
  onOpen,
  reducedMotion,
  dark,
}: {
  agents: Agent[];
  cols: number;
  selected: string | null;
  onOpen: (t: FloorTarget) => void;
  reducedMotion: boolean;
  dark: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  // Solo se reconstruye cuando cambia lo que se ve, no en cada render.
  const signature = JSON.stringify([cols, dark, agents.map((a) => [a.id, a.name, a.project, a.status, a.zone])]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const pal = PALETTES[dark ? 'dark' : 'light'];
    const built = build(agents, cols, pal, (t) => openRef.current(t));
    const { scene, cats, floors, center, radius } = built;

    scene.add(new THREE.HemisphereLight(dark ? '#cbb8c8' : '#fff6ea', dark ? '#2a2022' : '#b9a58c', dark ? 1.1 : 1.6));
    const sun = new THREE.DirectionalLight(dark ? '#ffd9b0' : '#ffffff', dark ? 1.6 : 2.2);
    sun.position.set(center.x + 3, 6, center.z + 2);
    sun.target.position.copy(center);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = radius + 1.5;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 20 });
    sun.shadow.bias = -0.0008;
    scene.add(sun, sun.target);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'block h-full w-full touch-none';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    el.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.domElement.className = 'hub3d-labels';
    el.appendChild(labelRenderer.domElement);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(center);
    controls.enableDamping = !reducedMotion;
    controls.enablePan = false;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = 1.2;

    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      // La distancia que hace caber el piso entero según el ancho o el alto.
      const vfov = (camera.fov * Math.PI) / 180;
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
      // En vertical el piso se ve de frente y llena el ancho; en horizontal, desde una esquina.
      const dist = (radius * (camera.aspect < 0.9 ? 0.86 : 0.82)) / Math.sin(Math.min(vfov, hfov) / 2);
      controls.minDistance = dist * 0.35;
      controls.maxDistance = dist * 1.6;
      renderer.setSize(w, h, false);
      labelRenderer.setSize(w, h);
      camera.updateProjectionMatrix();
      return dist;
    };
    const dist = fit() ?? 8;
    const dir = (camera.aspect < 0.9 ? new THREE.Vector3(0.12, 1.3, 1) : new THREE.Vector3(1, 1.15, 1)).normalize();
    camera.position.copy(center).addScaledVector(dir, dist);
    controls.update();

    // Resalta la oficina elegida.
    const highlight = () => {
      for (const f of floors) {
        const key = f.target.kind === 'agent' ? f.target.id : f.target.kind;
        const on = key === selectedRef.current;
        const m = f.mesh.material as THREE.MeshStandardMaterial;
        if (on && !f.mesh.userData.own) {
          f.mesh.material = m.clone();
          f.mesh.userData.own = true;
        }
        if (f.mesh.userData.own) (f.mesh.material as THREE.MeshStandardMaterial).emissive.set(on ? '#5c1a2e' : '#000000');
      }
    };

    let visible = true;
    let frame = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      if (!reducedMotion) {
        for (const c of cats) {
          const phase = t + c.seed * 0.7;
          if (c.mood === 'working') {
            c.paws[0]!.position.y = 0.03 + Math.max(0, Math.sin(phase * 22)) * 0.018;
            c.paws[1]!.position.y = 0.03 + Math.max(0, Math.sin(phase * 22 + Math.PI)) * 0.018;
            c.body.position.y = Math.sin(phase * 3) * 0.003;
            c.head.rotation.z = Math.sin(phase * 1.7) * 0.05;
          } else if (c.mood === 'paused') {
            c.body.scale.y = 1 + Math.sin(phase * 1.5) * 0.015;
            c.head.rotation.x = 0.25;
            if (c.extra) c.extra.position.y = 0.36 + ((phase * 0.08) % 0.08);
          } else if (c.mood === 'done') {
            if (c.extra) c.extra.position.y = 0.37 + Math.sin(phase * 2) * 0.01;
          } else if (c.extra) {
            c.extra.scale.setScalar(0.09 * (1 + Math.max(0, Math.sin(phase * 4)) * 0.15));
          }
          c.tail.rotation.y = Math.sin(phase * (c.mood === 'working' ? 3 : 1.2)) * 0.35;
        }
      }
      controls.update();
      highlight();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    const loop = () => {
      frame = 0;
      if (!visible) return;
      animate();
      if (!reducedMotion) frame = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (reducedMotion) animate();
      else if (!frame) frame = requestAnimationFrame(loop);
    };
    controls.addEventListener('change', () => reducedMotion && animate());
    kick();

    // Tocar el suelo de una oficina la abre; arrastrar para girar, no.
    const raycaster = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        // Sube por los grupos hasta dar con la habitación tocada.
        let o: THREE.Object3D | null = hit.object;
        while (o && !floors.some((f) => f.mesh.parent === o)) o = o.parent;
        const room = o && floors.find((f) => f.mesh.parent === o);
        if (room) {
          openRef.current(room.target);
          return;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    const resize = new ResizeObserver(() => {
      fit();
      kick();
    });
    resize.observe(el);
    const seen = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) kick();
    });
    seen.observe(el);
    const onSelect = () => kick();
    el.addEventListener('hub3d-select', onSelect);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      el.removeEventListener('hub3d-select', onSelect);
      controls.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) m.dispose();
        }
        if (o instanceof THREE.Sprite) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, reducedMotion]);

  // Con movimiento reducido no hay bucle: se vuelve a dibujar al cambiar la selección.
  useEffect(() => {
    host.current?.dispatchEvent(new Event('hub3d-select'));
  }, [selected]);

  return (
    <div
      ref={host}
      role="group"
      aria-label={`Piso de oficinas: ${agents.length} gatitos`}
      className="hub3d relative h-[min(60vh,620px)] sm:h-[min(64vh,620px)] w-full overflow-hidden rounded-lg border border-line bg-sunken"
    />
  );
}
