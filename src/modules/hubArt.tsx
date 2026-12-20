import { useId, type ReactNode } from 'react';
import type { Zone } from '../domain/hub';

export type Fur = { base: string; shade: string; stripe: string; chest: string };

/** Pelajes de gatito atigrado, crema, gris, negro y canela; se leen bien en modo claro y oscuro. */
const FURS: Fur[] = [
  { base: '#e9a96a', shade: '#c98447', stripe: '#b8672f', chest: '#fffaf2' },
  { base: '#bdbcc2', shade: '#96959d', stripe: '#77767e', chest: '#fbfbfd' },
  { base: '#4b4346', shade: '#332d2f', stripe: '#3c3538', chest: '#f4efe9' },
  { base: '#f2e3cc', shade: '#d9c3a2', stripe: '#c7a679', chest: '#fffdf8' },
  { base: '#cfa585', shade: '#ab8161', stripe: '#86613f', chest: '#fff8f0' },
  { base: '#f0c08e', shade: '#d79b62', stripe: '#c27c3f', chest: '#fffaf2' },
];

export function furFor(id: string): Fur {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return FURS[hash % FURS.length]!;
}

export type Mood = 'working' | 'paused' | 'done' | 'waiting';

const SAGE = '#8a9a7b';
const GOLD = '#c8a46a';
const STAR = '#f2c14e';
const LINE = '#5b3d31';
const INK = 'var(--ink)';
const WINE = 'var(--wine)';
const ROSE = 'var(--rose)';
const PAPER = 'var(--surface)';

/** Estrella de cuatro puntas, como un destello. */
const sparkle = (x: number, y: number, r: number) => `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;

function Face({ mood }: { mood: Mood }) {
  const eyes = { left: 95, right: 112, y: 66 };
  if (mood === 'paused' || mood === 'done') {
    // Dormido: arcos hacia abajo. Contento: hacia arriba.
    const d = mood === 'paused' ? 'q4 3 8 0' : 'q4 -4 8 0';
    return (
      <g stroke={LINE} strokeWidth="1.8" fill="none" strokeLinecap="round">
        <path d={`M${eyes.left - 4} ${eyes.y} ${d}`} />
        <path d={`M${eyes.right - 4} ${eyes.y} ${d}`} />
      </g>
    );
  }
  // Trabajando mira concentrado a la pantalla; esperando, hacia arriba.
  const look = mood === 'waiting' ? { x: 0, y: -1.2 } : { x: -1, y: 0.6 };
  return (
    <g>
      {[eyes.left, eyes.right].map((cx) => (
        <g key={cx}>
          <circle cx={cx + look.x} cy={eyes.y + look.y} r="4.8" fill="#3a2a24" />
          <circle cx={cx + look.x - 1.6} cy={eyes.y + look.y - 1.8} r="1.6" fill="#fff" />
          <circle cx={cx + look.x + 1.4} cy={eyes.y + look.y + 1.5} r="0.7" fill="#fff" opacity="0.8" />
        </g>
      ))}
      {mood === 'working' && (
        <g stroke={LINE} strokeWidth="1.6" strokeLinecap="round">
          <path d="M89 57.5 L98 59.5" />
          <path d="M118 57.5 L109 59.5" />
        </g>
      )}
    </g>
  );
}

/**
 * Gatito al estilo ilustración tierna: cabeza grande, rayas, gafas redondas.
 * Trabajando teclea tan rápido que las patas se ven borrosas; en pausa
 * duerme; terminado sonríe; esperando mira hacia arriba.
 */
export function Cat({ fur, mood, x = 0, y = 0, scale = 1 }: { fur: Fur; mood: Mood; x?: number; y?: number; scale?: number }) {
  const id = useId().replace(/:/g, '');
  const working = mood === 'working';
  const laptop = mood !== 'waiting';
  return (
    // La animación usa transform de CSS, que reemplazaría al atributo: van en grupos distintos.
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <defs>
        <radialGradient id={`fur-${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor={fur.base} />
          <stop offset="70%" stopColor={fur.base} />
          <stop offset="100%" stopColor={fur.shade} />
        </radialGradient>
        <linearGradient id={`lid-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#b3b8bd" />
          <stop offset="100%" stopColor="#8a9096" />
        </linearGradient>
      </defs>
      <ellipse cx="102" cy="124" rx="50" ry="6" fill={INK} opacity="0.08" />
      {laptop && <ellipse cx="104" cy="118" rx="54" ry="11" fill="#ecd9b9" opacity="0.75" />}
      <g className={working ? 'cat-bob' : undefined}>
        {/* Cola */}
        <path className={mood === 'paused' ? undefined : 'cat-tail'} d="M128 112 C156 112 158 84 144 76" stroke={LINE} strokeWidth="10" fill="none" strokeLinecap="round" />
        <path className={mood === 'paused' ? undefined : 'cat-tail'} d="M128 112 C156 112 158 84 144 76" stroke={fur.base} strokeWidth="7.2" fill="none" strokeLinecap="round" />
        {/* Cuerpo */}
        <ellipse cx="106" cy="104" rx="30" ry="21" fill={`url(#fur-${id})`} stroke={LINE} strokeWidth="1.4" />
        <ellipse cx="102" cy="106" rx="15" ry="13" fill={fur.chest} />
        {/* Orejas detrás de la cabeza */}
        <path d="M84 56 Q80 30 100 44 Z" fill={fur.base} stroke={LINE} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M118 44 Q134 30 128 58 Z" fill={fur.base} stroke={LINE} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M87 50 Q85 37 96 45 Z" fill="#f2a7a7" />
        <path d="M121 45 Q130 38 126 52 Z" fill="#f2a7a7" />
        {/* Cabeza */}
        <ellipse cx="104" cy="66" rx="26" ry="23" fill={`url(#fur-${id})`} stroke={LINE} strokeWidth="1.4" />
        <ellipse cx="102" cy="76" rx="14" ry="9" fill={fur.chest} />
        <g stroke={fur.stripe} strokeWidth="2.6" strokeLinecap="round" opacity="0.85">
          <path d="M97 47 L98 53" />
          <path d="M104 45.5 L104 52.5" />
          <path d="M111 47 L110 53" />
          <path d="M126 62 L131 60.5" />
          <path d="M126 67 L131 66.5" />
          <path d="M81 62 L77 60.5" />
        </g>
        <ellipse cx="88" cy="75" rx="4" ry="2.4" fill="#f2a7a7" opacity="0.5" />
        <ellipse cx="119" cy="75" rx="4" ry="2.4" fill="#f2a7a7" opacity="0.5" />
        <Face mood={mood} />
        {/* Gafas redondas */}
        <g stroke="#4a3a33" strokeWidth="1.6" fill="none">
          <circle cx="95" cy="66" r="8" fill="#fff" fillOpacity="0.12" />
          <circle cx="112" cy="66" r="8" fill="#fff" fillOpacity="0.12" />
          <path d="M103 65.5 Q103.5 63.5 104 65.5" />
          <path d="M120 65 L130 62.5" />
        </g>
        <path d="M101.5 73.5 L105.5 73.5 L103.5 76 Z" fill="#e88f9a" />
        <path d="M100 77.5 q1.8 1.6 3.5 0 q1.7 1.6 3.5 0" stroke={LINE} strokeWidth="1" fill="none" strokeLinecap="round" />
        <g stroke={LINE} strokeWidth="0.7" opacity="0.6">
          <path d="M84 77 L92 77.5" />
          <path d="M84 80.5 L92 79.5" />
          <path d="M124 77 L116 77.5" />
          <path d="M124 80.5 L116 79.5" />
        </g>
      </g>

      {laptop && (
        <g>
          {/* Teclado hacia el gatito y la tapa de espaldas, con una huella */}
          <path d="M100 113 L148 108 L152 117 L104 121 Z" fill="#7b8187" stroke={LINE} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M58 88 L104 81 L108 117 L62 122 Z" fill={`url(#lid-${id})`} stroke={LINE} strokeWidth="1.4" strokeLinejoin="round" />
          <g fill="#f4f4f6" opacity="0.9">
            <ellipse cx="83" cy="104" rx="4.2" ry="3.4" />
            <circle cx="78" cy="98.5" r="1.6" />
            <circle cx="82" cy="96.5" r="1.6" />
            <circle cx="86.5" cy="97" r="1.6" />
            <circle cx="89.5" cy="100" r="1.6" />
          </g>
        </g>
      )}

      {working && (
        <g>
          {/* Patas: la real y dos estelas que dan la sensación de velocidad */}
          {[
            { cx: 120, cy: 111, late: false },
            { cx: 137, cy: 109, late: true },
          ].map((p) => (
            <g key={p.cx} className={`cat-paw ${p.late ? 'cat-paw-late' : ''}`}>
              <ellipse cx={p.cx - 4} cy={p.cy - 5} rx="6.5" ry="4.2" fill={fur.base} opacity="0.18" />
              <ellipse cx={p.cx - 2} cy={p.cy - 2.5} rx="6.5" ry="4.2" fill={fur.base} opacity="0.38" />
              <ellipse cx={p.cx} cy={p.cy} rx="6.5" ry="4.2" fill={fur.chest} stroke={LINE} strokeWidth="1.1" />
            </g>
          ))}
          <g stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.45">
            <path d="M146 98 l7 -4" />
            <path d="M149 104 l8 -1.5" />
            <path d="M113 99 l-5 -4" />
          </g>
          <path className="cat-star" d={sparkle(155, 92, 4.5)} fill={STAR} />
          <path className="cat-star cat-star-late" d={sparkle(60, 80, 4)} fill={STAR} />
          <path className="cat-star" d={sparkle(128, 97, 3)} fill={STAR} />
        </g>
      )}
      {!working && (
        <g fill={fur.chest} stroke={LINE} strokeWidth="1.1">
          <ellipse cx="96" cy="121" rx="6.5" ry="4" />
          <ellipse cx="114" cy="121" rx="6.5" ry="4" />
        </g>
      )}
      {mood === 'paused' && (
        <text className="cat-zz" x="138" y="40" fontSize="13" fill={INK} opacity="0.6" fontFamily="serif">
          z z
        </text>
      )}
      {mood === 'done' && <path className="cat-star" d={sparkle(134, 42, 7)} fill={STAR} />}
    </g>
  );
}

/** Decoración de cada zona: a la izquierda y a la derecha del gatito. */
export const PROPS: Record<Zone, ReactNode> = {
  Navidad: (
    <g>
      <path d="M38 118 L52 84 L66 118 Z" fill={SAGE} />
      <path d="M42 100 L52 72 L62 100 Z" fill={SAGE} opacity="0.85" />
      <rect x="49" y="118" width="6" height="7" fill="#7a5b44" />
      <path d="M52 64 l2 4 4 .5 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -.5 z" fill={GOLD} />
      <rect x="150" y="104" width="20" height="18" fill={WINE} />
      <rect x="158" y="104" width="4" height="18" fill={GOLD} />
      <rect x="148" y="100" width="24" height="5" fill={WINE} />
    </g>
  ),
  Deporte: (
    <g>
      <path d="M30 116 q2 -14 14 -14 l8 6 q12 2 18 8 z" fill={PAPER} stroke={INK} strokeWidth="1.5" />
      <path d="M30 116 h40 v4 h-40 z" fill={INK} opacity="0.7" />
      <circle cx="160" cy="110" r="12" fill={PAPER} stroke={INK} strokeWidth="1.5" />
      <path d="M160 102 l6 4 -2 7 h-8 l-2 -7 z" fill={INK} opacity="0.75" />
    </g>
  ),
  'Redes sociales': (
    <g>
      <rect x="38" y="78" width="24" height="42" rx="4" fill={INK} opacity="0.85" />
      <rect x="41" y="83" width="18" height="30" rx="1" fill={PAPER} />
      <path d="M50 102 c-6 -4 -6 -9 -2 -10 c1.5 0 2 1 2 2 c0 -1 .5 -2 2 -2 c4 1 4 6 -2 10 z" fill={WINE} />
      <rect x="148" y="98" width="26" height="18" rx="3" fill={INK} opacity="0.85" />
      <circle cx="161" cy="107" r="6" fill={PAPER} />
      <circle cx="161" cy="107" r="3" fill={INK} opacity="0.8" />
      <rect x="153" y="94" width="8" height="4" rx="1" fill={INK} opacity="0.85" />
    </g>
  ),
  Viajes: (
    <g>
      <rect x="34" y="92" width="30" height="28" rx="3" fill={WINE} />
      <rect x="43" y="86" width="12" height="7" rx="2" fill="none" stroke={WINE} strokeWidth="2.5" />
      <path d="M34 104 h30" stroke={GOLD} strokeWidth="2" />
      <path d="M146 56 l30 -8 -2 5 -12 6 4 10 -4 1 -6 -9 -9 4 -1 5 -3 1 1 -7 z" fill={INK} opacity="0.7" />
      <path d="M140 66 q14 6 30 2" stroke={INK} strokeWidth="1" strokeDasharray="2 3" fill="none" opacity="0.5" />
    </g>
  ),
  Idiomas: (
    <g>
      <rect x="30" y="108" width="34" height="7" fill={WINE} />
      <rect x="33" y="101" width="30" height="7" fill={SAGE} />
      <rect x="31" y="94" width="32" height="7" fill={GOLD} />
      <path d="M154 104 q-4 8 2 16 h10 q6 -8 2 -16 z" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <path d="M156 110 q-1 4 2 8 h6 q3 -4 2 -8 z" fill="#a0522d" opacity="0.8" />
      <rect x="138" y="62" width="48" height="18" rx="9" fill={PAPER} stroke={INK} strokeWidth="1" />
      <text x="162" y="75" textAnchor="middle" fontSize="9" fill={INK} fontFamily="serif">
        Merhaba
      </text>
    </g>
  ),
  Rutina: (
    <g>
      <rect x="26" y="114" width="44" height="7" rx="3.5" fill={SAGE} />
      <circle cx="68" cy="117.5" r="5" fill={SAGE} opacity="0.8" />
      <circle cx="160" cy="68" r="13" fill={PAPER} stroke={INK} strokeWidth="1.5" />
      <path d="M160 60 v8 l5 3" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M156 120 h10 l2 -12 h-14 z" fill={ROSE} />
      <path d="M161 108 q-6 -10 -2 -16 q6 6 2 16 q4 -9 10 -10 q-2 8 -10 10" fill={SAGE} />
    </g>
  ),
  Estudios: (
    <g>
      <path d="M28 82 l22 -8 22 8 -22 8 z" fill={INK} opacity="0.85" />
      <path d="M38 86 v8 q12 6 24 0 v-8 l-12 4 z" fill={INK} opacity="0.7" />
      <path d="M72 82 v12" stroke={GOLD} strokeWidth="1.5" />
      <rect x="146" y="110" width="30" height="8" fill={WINE} />
      <rect x="148" y="102" width="28" height="8" fill={SAGE} />
      <rect x="145" y="94" width="30" height="8" fill={GOLD} />
    </g>
  ),
  Negocios: (
    <g>
      <rect x="32" y="104" width="8" height="16" fill={SAGE} />
      <rect x="44" y="94" width="8" height="26" fill={GOLD} />
      <rect x="56" y="84" width="8" height="36" fill={WINE} />
      <ellipse cx="160" cy="118" rx="10" ry="3.5" fill={GOLD} />
      <ellipse cx="160" cy="113" rx="10" ry="3.5" fill={GOLD} opacity="0.85" />
      <ellipse cx="160" cy="108" rx="10" ry="3.5" fill={GOLD} opacity="0.7" />
    </g>
  ),
  Moda: (
    <g>
      <path d="M48 74 q-4 -6 2 -8 q6 0 4 6 l18 10 h-44 z" fill="none" stroke={INK} strokeWidth="1.5" />
      <path d="M36 82 l-6 38 h40 l-6 -38 z" fill={ROSE} opacity="0.85" />
      <g stroke={INK} strokeWidth="1.5" fill="none">
        <circle cx="152" cy="114" r="4" />
        <circle cx="166" cy="114" r="4" />
        <path d="M155 111 l14 -16" />
        <path d="M163 111 l-14 -16" />
      </g>
    </g>
  ),
  General: (
    <g>
      <path d="M40 120 h14 l2 -14 h-18 z" fill={ROSE} />
      <path d="M47 106 q-8 -12 -2 -20 q8 8 2 20 q6 -12 14 -12 q-4 10 -14 12" fill={SAGE} />
      <rect x="142" y="52" width="34" height="28" rx="2" fill={PAPER} stroke={INK} strokeWidth="1.2" />
      <path d="M159 52 v28 M142 66 h34" stroke={INK} strokeWidth="1" />
    </g>
  ),
};

/** Escena completa de una zona. Sin gatito cuando está en la sala de juntas. */
export function Playground({ zone, fur, mood, label }: { zone: Zone; fur: Fur; mood: Mood; label: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="-28 0 256 140" role="img" aria-label={label} className="h-auto w-full">
      <defs>
        {/* La decoración se parte por la mitad y cada lado se aparta, para dejar sitio al gatito. */}
        <clipPath id={`left-${id}`}>
          <rect x="-40" y="0" width="140" height="140" />
        </clipPath>
        <clipPath id={`right-${id}`}>
          <rect x="100" y="0" width="140" height="140" />
        </clipPath>
      </defs>
      <rect x="-28" width="256" height="140" fill="var(--sunken)" />
      <rect x="-28" y="122" width="256" height="18" fill="var(--line)" />
      <g transform="translate(-24 0)" clipPath={`url(#left-${id})`}>
        {PROPS[zone]}
      </g>
      <g transform="translate(24 0)" clipPath={`url(#right-${id})`}>
        {PROPS[zone]}
      </g>
      {mood === 'waiting' ? (
        <g>
          <rect x="72" y="84" width="56" height="26" rx="3" fill={PAPER} stroke={INK} strokeWidth="1" />
          <text x="100" y="95" textAnchor="middle" fontSize="7.5" fill={INK} fontFamily="sans-serif">
            En la sala
          </text>
          <text x="100" y="104" textAnchor="middle" fontSize="7.5" fill={INK} fontFamily="sans-serif">
            de juntas
          </text>
          <path d="M100 110 v12" stroke={INK} strokeWidth="1.5" />
        </g>
      ) : (
        <Cat fur={fur} mood={mood} x={-12.5} y={-10} scale={1.08} />
      )}
    </svg>
  );
}

/** Gatito pequeño en la sala de juntas, con su globo de aviso. */
export function WaitingCat({ fur, label }: { fur: Fur; label: string }) {
  return (
    <svg viewBox="60 30 100 100" role="img" aria-label={label} className="size-16 shrink-0">
      <Cat fur={fur} mood="waiting" />
      <circle className="cat-alert" cx="132" cy="46" r="9" fill={WINE} />
      <text x="132" y="50.5" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--wine-ink)" fontFamily="sans-serif">
        !
      </text>
    </svg>
  );
}
