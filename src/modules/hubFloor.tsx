import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Agent } from '../data/schema';
import { floorPlan, isWaiting, zoneOf, type Room, type Zone } from '../domain/hub';
import { Cat, furFor, PROPS, type Mood } from './hubArt';

/** Media anchura de una casilla en pantalla; la altura es la mitad (isometría 2:1). */
const T = 100;
const WALL = 38;
const SLAB = 12;
const LINE = '#5b3d31';

type Pt = { x: number; y: number };
const iso = (i: number, j: number): Pt => ({ x: (i - j) * T, y: ((i + j) * T) / 2 });
const pts = (...list: Pt[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
const up = (p: Pt, h: number): Pt => ({ x: p.x, y: p.y - h });
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Color de la alfombra y el cuadro de cada zona. */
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

export const moodOf = (agent: Agent): Mood => (isWaiting(agent) ? 'waiting' : agent.status === 'En pausa' ? 'paused' : agent.status === 'Terminado' ? 'done' : 'working');

function corners(r: Room) {
  return { b: iso(r.i, r.j), l: iso(r.i, r.j + r.d), rt: iso(r.i + r.w, r.j), f: iso(r.i + r.w, r.j + r.d) };
}

/** Punto del suelo dentro de la habitación: u a lo ancho (i), v a lo hondo (j), de 0 a 1. */
const spot = (r: Room, u: number, v: number) => iso(r.i + r.w * u, r.j + r.d * v);

/** Paredes, suelo y losa de una habitación, con ventana si da a la calle. */
function Shell({ room, accent, outside }: { room: Room; accent?: string; outside: { left: boolean; right: boolean } }) {
  const { b, l, rt, f } = corners(room);
  const planks = Array.from({ length: room.w * 4 - 1 }, (_, k) => (k + 1) / (room.w * 4));
  // Un hueco en la pared: entre u0 y u1 a lo largo, entre h0 y h1 de alto.
  const pane = (a: Pt, c: Pt, u0: number, u1: number, h0: number, h1: number) => pts(up(lerp(a, c, u0), h0), up(lerp(a, c, u1), h0), up(lerp(a, c, u1), h1), up(lerp(a, c, u0), h1));
  return (
    <g>
      {/* Losa: solo se ven las caras delanteras */}
      <polygon points={pts(l, f, up(f, -SLAB), up(l, -SLAB))} fill="var(--iso-slab-l)" />
      <polygon points={pts(f, rt, up(rt, -SLAB), up(f, -SLAB))} fill="var(--iso-slab-r)" />
      <polygon points={pts(b, rt, f, l)} fill="var(--iso-floor)" />
      <g stroke="var(--iso-plank)" strokeWidth="1">
        {planks.map((t) => {
          const a = lerp(b, rt, t);
          const c = lerp(l, f, t);
          return <line key={t} x1={a.x} y1={a.y} x2={c.x} y2={c.y} />;
        })}
      </g>
      {/* Paredes del fondo */}
      <polygon points={pts(b, l, up(l, WALL), up(b, WALL))} fill="var(--iso-wall-l)" />
      <polygon points={pts(b, rt, up(rt, WALL), up(b, WALL))} fill="var(--iso-wall-r)" />
      {outside.left && <polygon points={pane(b, l, 0.3, 0.7, 14, 34)} fill="var(--iso-glass)" stroke="var(--iso-edge)" strokeWidth="1" />}
      {outside.right ? (
        <polygon points={pane(b, rt, room.w > 1 ? 0.6 : 0.3, room.w > 1 ? 0.85 : 0.7, 14, 34)} fill="var(--iso-glass)" stroke="var(--iso-edge)" strokeWidth="1" />
      ) : (
        accent && <polygon points={pane(b, rt, 0.4, 0.62, 16, 32)} fill={accent} opacity="0.85" />
      )}
      <polyline points={pts(up(l, WALL), up(b, WALL), up(rt, WALL))} fill="none" stroke="var(--iso-wall-top)" strokeWidth="3" strokeLinejoin="round" />
      <polyline points={pts(up(l, WALL), l, f, rt, up(rt, WALL))} fill="none" stroke="var(--iso-edge)" strokeWidth="0.8" opacity="0.5" />
    </g>
  );
}

/** Alfombra ovalada en el suelo: un círculo visto en isometría. */
function Rug({ at, size, color }: { at: Pt; size: number; color: string }) {
  return <ellipse cx={at.x} cy={at.y} rx={size} ry={size / 2} fill={color} opacity="0.55" />;
}

/** La decoración de la zona, de pie junto a cada pared del fondo. */
function Decor({ room, zone, clip }: { room: Room; zone: Zone; clip: string }) {
  const left = spot(room, 0.2, 0.62);
  const right = spot(room, 0.62, 0.2);
  const s = 0.62;
  return (
    <g>
      <g transform={`translate(${left.x} ${left.y}) scale(${s}) translate(-50 -122)`} clipPath={`url(#${clip}-l)`}>
        {PROPS[zone]}
      </g>
      <g transform={`translate(${right.x} ${right.y}) scale(${s}) translate(-160 -122)`} clipPath={`url(#${clip}-r)`}>
        {PROPS[zone]}
      </g>
    </g>
  );
}

/** Mesa de la sala de juntas: una caja isométrica. */
function Table({ i, j }: { i: number; j: number }) {
  const h = 16;
  // Mesa alargada a lo ancho de la sala: de i-0.45 a i+0.45 y de j-0.16 a j+0.16.
  const b = up(iso(i - 0.45, j - 0.16), h);
  const r = up(iso(i + 0.45, j - 0.16), h);
  const f = up(iso(i + 0.45, j + 0.16), h);
  const l = up(iso(i - 0.45, j + 0.16), h);
  return (
    <g stroke={LINE} strokeWidth="1" strokeLinejoin="round">
      <polygon points={pts(l, f, up(f, -h), up(l, -h))} fill="#8a6248" />
      <polygon points={pts(f, r, up(r, -h), up(f, -h))} fill="#6f4d38" />
      <polygon points={pts(b, r, f, l)} fill="#b08463" />
    </g>
  );
}

function Alert({ at }: { at: Pt }) {
  return (
    <g>
      <circle className="cat-alert" cx={at.x} cy={at.y} r="8" fill="var(--wine)" />
      <text x={at.x} y={at.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--wine-ink)" fontFamily="sans-serif">
        !
      </text>
    </g>
  );
}

/** Habitación que se puede tocar o abrir con el teclado. */
function Hit({ label, onOpen, onFocus, children }: { label: string; onOpen: () => void; onFocus: (on: boolean) => void; children: ReactNode }) {
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen();
    }
  };
  return (
    <g role="button" tabIndex={0} aria-label={label} onClick={onOpen} onKeyDown={key} onFocus={() => onFocus(true)} onBlur={() => onFocus(false)} className="cursor-pointer outline-none">
      {children}
    </g>
  );
}

/** Cartel con el nombre, siempre encima de todo para que se lea. */
function Plaque({ at, title, sub, alert = false, highlight = false }: { at: Pt; title: string; sub?: string; alert?: boolean; highlight?: boolean }) {
  const width = Math.max(title.length * 6.6, (sub?.length ?? 0) * 4.9) + 14;
  const height = sub ? 26 : 18;
  return (
    <g pointerEvents="none">
      <rect
        x={at.x - width / 2}
        y={at.y - height / 2}
        width={width}
        height={height}
        rx="5"
        fill="var(--surface)"
        stroke={highlight ? 'var(--wine)' : 'var(--line-strong)'}
        strokeWidth={highlight ? 2 : 1}
        opacity="0.95"
      />
      <text x={at.x} y={at.y + (sub ? -1.5 : 4)} textAnchor="middle" fontSize="11.5" fill="var(--ink)" fontFamily="'Playfair Display', serif">
        {title}
      </text>
      {sub && (
        <text x={at.x} y={at.y + 9} textAnchor="middle" fontSize="8" fill="var(--muted)" fontFamily="'DM Sans', sans-serif">
          {sub}
        </text>
      )}
      {alert && <Alert at={{ x: at.x + width / 2 - 2, y: at.y - height / 2 - 2 }} />}
    </g>
  );
}

const outlineOf = (r: Room) => {
  const { b, l, rt, f } = corners(r);
  return pts(b, rt, f, l);
};

export type FloorTarget = { kind: 'meeting' } | { kind: 'agent'; id: string } | { kind: 'free' };

/**
 * El piso de oficinas en isometría: la sala de juntas al fondo y una oficina
 * por gatito. Los que esperan a Lia se sientan a la mesa de la sala.
 */
export function OfficeFloor({ agents, layout, selected, onOpen }: { agents: Agent[]; layout: number | 'stairs'; selected: string | null; onOpen: (target: FloorTarget) => void }) {
  const clip = `decor-${useId().replace(/:/g, '')}`;
  const [focused, setFocused] = useState<string | null>(null);
  const plan = floorPlan(agents.length, layout);
  const waiting = agents.filter(isWaiting);
  const rooms = [plan.meeting, ...plan.offices, ...plan.free];
  const maxI = Math.max(...rooms.map((r) => r.i + r.w));
  const maxJ = Math.max(...rooms.map((r) => r.j + r.d));
  const xs = rooms.flatMap((r) => [iso(r.i, r.j + r.d).x, iso(r.i + r.w, r.j).x]);
  const ys = rooms.flatMap((r) => [iso(r.i, r.j).y, iso(r.i + r.w, r.j + r.d).y]);
  const box = { x: Math.min(...xs) - 6, y: Math.min(...ys) - WALL - 22, w: Math.max(...xs) - Math.min(...xs) + 12, h: Math.max(...ys) - Math.min(...ys) + WALL + SLAB + 30 };
  // Paredes con ventana: las que dan al exterior del piso.
  const outside = (r: Room) => ({ left: r.i === 0, right: r.j === 0 });
  const hot = (key: string) => selected === key || focused === key;
  const focus = (key: string) => (on: boolean) => setFocused((cur) => (on ? key : cur === key ? null : cur));

  type Item = { room: Room; key: string; node: ReactNode; plaque: ReactNode };
  const items: Item[] = [];

  // Sala de juntas
  {
    const room = plan.meeting;
    const c = spot(room, 0.5, 0.55);
    const mid = { i: room.i + room.w / 2, j: room.j + room.d * 0.58 };
    const seated = Math.min(waiting.length, 4);
    // Sentados en fila detrás de la mesa, centrados.
    const seats = Array.from({ length: seated }, (_, k) => (k - (seated - 1) / 2) * 0.3);
    items.push({
      room,
      key: 'meeting',
      node: (
        <Hit
          label={waiting.length ? `Sala de juntas: ${waiting.length} ${waiting.length === 1 ? 'gatito espera' : 'gatitos esperan'} tu respuesta` : 'Sala de juntas: nadie espera'}
          onOpen={() => onOpen({ kind: 'meeting' })}
          onFocus={focus('meeting')}
        >
          <Shell room={room} outside={outside(room)} />
          <Rug at={c} size={T * 0.78} color="#d9c7a8" />
          {seats.map((u, k) => {
            const a = waiting[k]!;
            const at = iso(mid.i + u, mid.j - 0.28);
            return (
              <g key={a.id}>
                <Cat fur={furFor(a.id)} mood="waiting" x={at.x - 104 * 0.42} y={at.y - 122 * 0.42} scale={0.42} />
                <Alert at={{ x: at.x + 14, y: at.y - 46 }} />
              </g>
            );
          })}
          <Table i={mid.i} j={mid.j} />
          {waiting.length > 4 && (
            <text x={c.x} y={c.y + 34} textAnchor="middle" fontSize="11" fill="var(--ink)" fontFamily="sans-serif">
              +{waiting.length - 4}
            </text>
          )}
        </Hit>
      ),
      plaque: (
        <Plaque
          key="p-meeting"
          at={up(spot(room, 0.15, 0), WALL * 0.55)}
          title="Sala de juntas"
          sub={waiting.length ? `${waiting.length} ${waiting.length === 1 ? 'te espera' : 'te esperan'}` : 'Sin pendientes'}
          alert={waiting.length > 0}
          highlight={hot('meeting')}
        />
      ),
    });
  }

  agents.forEach((agent, k) => {
    const room = plan.offices[k]!;
    const zone = zoneOf(agent);
    const mood = moodOf(agent);
    const c = spot(room, 0.55, 0.55);
    const scale = 0.6;
    items.push({
      room,
      key: agent.id,
      node: (
        <Hit label={`Oficina de ${agent.name}: ${agent.project}, ${agent.status.toLowerCase()}`} onOpen={() => onOpen({ kind: 'agent', id: agent.id })} onFocus={focus(agent.id)}>
          <Shell room={room} accent={ACCENT[zone]} outside={outside(room)} />
          <Rug at={c} size={T * 0.42} color={ACCENT[zone]} />
          <Decor room={room} zone={zone} clip={clip} />
          {mood === 'waiting' ? (
            <g>
              {/* Silla vacía: el gatito está en la sala de juntas */}
              <g stroke={LINE} strokeWidth="1.2" strokeLinecap="round">
                <path d={`M${c.x} ${c.y - 6} v6 M${c.x - 12} ${c.y + 2} L${c.x + 12} ${c.y - 2} M${c.x - 8} ${c.y - 3} L${c.x + 8} ${c.y + 3}`} />
              </g>
              <ellipse cx={c.x} cy={c.y - 8} rx="13" ry="6.5" fill="var(--wine)" stroke={LINE} strokeWidth="1" />
              <rect x={c.x - 10} y={c.y - 30} width="20" height="18" rx="6" fill="var(--wine)" stroke={LINE} strokeWidth="1" />
            </g>
          ) : (
            <Cat fur={furFor(agent.id)} mood={mood} x={c.x - 104 * scale} y={c.y - 118 * scale} scale={scale} />
          )}
        </Hit>
      ),
      plaque: (
        <Plaque
          key={`p-${agent.id}`}
          at={spot(room, 0.86, 0.86)}
          title={agent.name}
          sub={mood === 'waiting' ? 'En la sala de juntas' : agent.status}
          alert={mood === 'waiting'}
          highlight={hot(agent.id)}
        />
      ),
    });
  });

  plan.free.forEach((room, k) => {
    const key = `free-${k}`;
    const c = spot(room, 0.5, 0.5);
    items.push({
      room,
      key,
      node: (
        <Hit label="Oficina libre: añadir un gatito" onOpen={() => onOpen({ kind: 'free' })} onFocus={focus(key)}>
          <Shell room={room} outside={outside(room)} />
          <ellipse cx={c.x} cy={c.y} rx={T * 0.3} ry={T * 0.15} fill="none" stroke="var(--iso-edge)" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.6" />
          <text x={c.x} y={c.y + 6} textAnchor="middle" fontSize="18" fill="var(--muted)" fontFamily="sans-serif">
            +
          </text>
        </Hit>
      ),
      plaque: <Plaque key={`p-${key}`} at={spot(room, 0.86, 0.86)} title="Oficina libre" highlight={hot(key)} />,
    });
  });

  // De atrás hacia adelante, para que lo de delante tape lo de atrás.
  items.sort((a, b) => a.room.i + a.room.j - (b.room.i + b.room.j) || a.room.i - b.room.i);
  const hotItem = items.find((it) => hot(it.key));

  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} role="group" aria-label={`Piso de oficinas: ${agents.length} gatitos`} className="h-auto w-full" data-cols={maxI} data-rows={maxJ}>
      <defs>
        {/* La decoración de cada zona se parte en dos: un lado por pared. */}
        <clipPath id={`${clip}-l`}>
          <rect x="-40" y="0" width="140" height="140" />
        </clipPath>
        <clipPath id={`${clip}-r`}>
          <rect x="100" y="0" width="140" height="140" />
        </clipPath>
      </defs>
      {items.map((it) => (
        <g key={it.key}>{it.node}</g>
      ))}
      {hotItem && <polygon points={outlineOf(hotItem.room)} fill="none" stroke="var(--wine)" strokeWidth="3" strokeLinejoin="round" pointerEvents="none" />}
      {items.map((it) => it.plaque)}
    </svg>
  );
}
