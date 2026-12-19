import type { ReactNode } from 'react';
import type { Zone } from '../domain/hub';

/** Pelajes tranquilos que se leen bien en modo claro y oscuro. */
const FURS = [
  { body: '#c98b55', dark: '#a86c3c' },
  { body: '#9a9a9e', dark: '#77777c' },
  { body: '#3b3436', dark: '#241f21' },
  { body: '#efe6d8', dark: '#a8977c' },
  { body: '#d9894a', dark: '#b46a31' },
  { body: '#b9a089', dark: '#957d67' },
];

export function furFor(id: string) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return FURS[hash % FURS.length]!;
}

export type Mood = 'working' | 'paused' | 'done' | 'waiting';

const SAGE = '#8a9a7b';
const GOLD = '#c8a46a';
const INK = 'var(--ink)';
const WINE = 'var(--wine)';
const ROSE = 'var(--rose)';
const PAPER = 'var(--surface)';

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'paused') {
    return (
      <g stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M91 69 q3 2 6 0" />
        <path d="M103 69 q3 2 6 0" />
      </g>
    );
  }
  if (mood === 'done') {
    return (
      <g stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M91 70 q3 -3 6 0" />
        <path d="M103 70 q3 -3 6 0" />
      </g>
    );
  }
  return (
    <g fill={INK}>
      <ellipse cx="94" cy="69" rx="2" ry="2.6" />
      <ellipse cx="106" cy="69" rx="2" ry="2.6" />
    </g>
  );
}

/** Gatito sentado. Trabajando teclea en su portátil; en pausa duerme; terminado sonríe. */
export function Cat({ fur, mood, x = 0, y = 0, scale = 1 }: { fur: { body: string; dark: string }; mood: Mood; x?: number; y?: number; scale?: number }) {
  const working = mood === 'working';
  return (
    // La animación usa transform de CSS, que reemplazaría al atributo: van en grupos distintos.
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={working ? 'cat-bob' : undefined}>
        <path className={mood === 'paused' ? undefined : 'cat-tail'} d="M122 110 C142 108 148 92 140 80" stroke={fur.dark} strokeWidth="6" fill="none" strokeLinecap="round" />
        <ellipse cx="100" cy="102" rx="25" ry="20" fill={fur.body} stroke={fur.dark} strokeWidth="1.2" />
        <ellipse cx="100" cy="106" rx="13" ry="11" fill={fur.dark} opacity="0.25" />
        <path d="M85 62 L83 47 L95 56 Z" fill={fur.body} stroke={fur.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M115 62 L117 47 L105 56 Z" fill={fur.body} stroke={fur.dark} strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="100" cy="70" r="17" fill={fur.body} stroke={fur.dark} strokeWidth="1.2" />
        <path d="M86 59 L85 51 L91 56 Z" fill={ROSE} opacity="0.6" />
        <path d="M114 59 L115 51 L109 56 Z" fill={ROSE} opacity="0.6" />
        <Eyes mood={mood} />
        <path d="M98 75 L102 75 L100 77.5 Z" fill={ROSE} />
        <g stroke={fur.dark} strokeWidth="0.8" opacity="0.8">
          <path d="M84 75 L93 76" />
          <path d="M84 79 L93 78" />
          <path d="M116 75 L107 76" />
          <path d="M116 79 L107 78" />
        </g>
        {working && (
          <g>
            <rect x="80" y="88" width="40" height="22" rx="2" fill={INK} opacity="0.85" />
            <rect x="83" y="91" width="34" height="15" rx="1" fill={PAPER} opacity="0.9" />
            <rect x="74" y="109" width="52" height="5" rx="2" fill={INK} opacity="0.7" />
            <ellipse className="cat-paw" cx="90" cy="108" rx="5" ry="3.5" fill={fur.body} />
            <ellipse className="cat-paw cat-paw-late" cx="110" cy="108" rx="5" ry="3.5" fill={fur.body} />
          </g>
        )}
        {!working && (
          <g fill={fur.body}>
            <ellipse cx="90" cy="120" rx="6" ry="4" />
            <ellipse cx="110" cy="120" rx="6" ry="4" />
          </g>
        )}
        {mood === 'paused' && (
          <text className="cat-zz" x="122" y="52" fontSize="12" fill={INK} opacity="0.6" fontFamily="serif">
            z z
          </text>
        )}
        {mood === 'done' && <path d="M126 50 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1 z" fill={GOLD} />}
      </g>
    </g>
  );
}

/** Decoración de cada zona: a la izquierda y a la derecha del gatito. */
const PROPS: Record<Zone, ReactNode> = {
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
export function Playground({ zone, fur, mood, label }: { zone: Zone; fur: { body: string; dark: string }; mood: Mood; label: string }) {
  return (
    <svg viewBox="0 0 200 140" role="img" aria-label={label} className="h-auto w-full">
      <rect width="200" height="140" fill="var(--sunken)" />
      <rect y="122" width="200" height="18" fill="var(--line)" />
      {PROPS[zone]}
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
        <Cat fur={fur} mood={mood} />
      )}
    </svg>
  );
}

/** Gatito pequeño en la sala de juntas, con su globo de aviso. */
export function WaitingCat({ fur, label }: { fur: { body: string; dark: string }; label: string }) {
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
