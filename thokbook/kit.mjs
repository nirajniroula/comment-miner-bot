// The artwork: plain functions that return SVG. Based on the figures in ThokBook's TikTok videos.
export const W = 1080, H = 1920;
export const GOLD = '#F6C85F', CREAM = '#F7F2E4', INK = '#3A2717', GREEN = '#047857', TROUBLE = '#E5533D';

// ---------- motion ----------
const clamp = (p) => Math.min(1, Math.max(0, p));
export const ease = (t, a, b) => { const p = clamp((t - a) / (b - a)); return p * p * (3 - 2 * p); };
export const pop = (t, a, d = 0.35) => { const p = clamp((t - a) / d); return p === 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
export const wave = (t, period, size, shift = 0) => size * Math.sin(2 * Math.PI * (t / period + shift));
export const lerp = (a, b, p) => a + (b - a) * p;
export const mix = (a, b, p) => a.map(([x, y], i) => [lerp(x, b[i][0], p), lerp(y, b[i][1], p)]);
const r1 = (n) => Math.round(n * 10) / 10;

// ---------- basics ----------
export const at = (x, y, inner, { s = 1, rot = 0, o = 1 } = {}) =>
  o <= 0 || s <= 0.001 ? '' : `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)}) scale(${s.toFixed(3)})"${o < 1 ? ` opacity="${o.toFixed(3)}"` : ''}>${inner}</g>`;
export const rect = (x, y, w, h, fill, rx = 0, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}" fill="${fill}" ${extra}/>`;
export const circle = (x, y, r, fill, extra = '') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}" ${extra}/>`;
export const line = (points, color = CREAM, width = 28) =>
  `<polyline points="${points.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const path = (d, fill = 'none', stroke = '', width = 0) => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const escape = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** `max` is the widest the text may be; the page shrinks longer text to fit (see render.mjs). */
export const text = (x, y, s, size, color = CREAM, { weight = 600, anchor = 'middle', max = 0 } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}"${max ? ` data-max="${max}"` : ''}>${escape(s)}</text>`;

// ---------- people ----------
const rest = (s) => [[s * 52, 0], [s * 92, 88], [s * 74, 175]];

/** Joint positions for both arms. dir: 1 if the other owner stands to the right, -1 if to the left. */
export function armsFor(action, t, dir, brush = null) {
  const other = [[dir * 52, 0], [dir * 122, -12], [dir * 190, -44 + wave(t, 0.5, 10)]];
  const pair = (near, far) => (dir === 1 ? [far, near] : [near, far]);
  const both = (f) => [f(-1), f(1)];
  switch (action) {
    case 'wave': return pair([[dir * 52, 0], [dir * 122, -40], [dir * 120 + wave(t, 0.7, 26), -140]], rest(-dir));
    case 'serve': return both((s) => [[s * 52, 0], [s * 92, 70], [s * 70, 120 - 46 * Math.max(0, wave(t, 1.2, 1, s * 0.25))]]);
    case 'laugh': return pair(other, [[-dir * 52, 0], [-dir * 108, 70], [-dir * 34, 118]]);
    case 'point': return pair(other, rest(-dir));
    case 'think': return [rest(-1), [[52, 0], [112, 62], [34, -42 + wave(t, 1.6, 4)]]];
    case 'count': return [[[-52, 0], [-116, 62], [-166, 92 + wave(t, 0.35, 9)]], [[52, 0], [44, 96], [-96, 108 + wave(t, 0.35, 9, 0.5)]]];
    case 'paint': return brush ? [rest(-1), [[52, 0], [104, -46], [lerp(60, brush[0] * 0.5, 0.6), -128]]] : both(rest);
    case 'cheer': return both((s) => [[s * 52, 0], [s * 122, -58], [s * 94, -168 + wave(t, 0.5, 10)]]);
    case 'shrug': return both((s) => [[s * 52, 0], [s * 104, 66], [s * 168, 24 + wave(t, 1.2, 8)]]);
    case 'panic': return both((s) => [[s * 52, 0], [s * 130, -30 + wave(t, 0.4, 7, s * 0.2)], [s * 66, -112]]);
    default: return both(rest).map((arm, i) => mix(arm, arm.map(([x, y]) => [x, y + 5]), 0.5 + 0.5 * Math.sin(t * 2 + i)));
  }
}

function face(mood, t, seed, y) {
  const blink = (t + seed * 1.7) % 3.1 < 0.12;
  const wide = mood === 'shocked' ? 11 : 7;
  const eye = (s) => (blink || mood === 'proud'
    ? path(`M${s * 24 - 10} ${y + 2} q10 ${mood === 'proud' ? -12 : 5} 20 0`, 'none', INK, 6)
    : circle(s * 24 + (mood === 'thinking' ? 4 : 0), y + (mood === 'thinking' ? -4 : 0), wide, INK));
  const tilt = { worried: -7, sad: -8, shocked: -3, thinking: 3 }[mood] ?? 0; // + = inner ends low
  const brow = (s) => path(`M${s * 13} ${y - 18 + tilt} L${s * 36} ${y - 18 - tilt}`, 'none', INK, 6);
  const mouth = {
    happy: path(`M-24 ${y + 20} Q0 ${y + 54} 24 ${y + 20} Z`, '#7F1D1D', INK, 5),
    proud: path(`M-22 ${y + 24} Q0 ${y + 46} 22 ${y + 24}`, 'none', INK, 6),
    calm: path(`M-15 ${y + 29} Q0 ${y + 37} 15 ${y + 29}`, 'none', INK, 6),
    thinking: path(`M-8 ${y + 31} L16 ${y + 27}`, 'none', INK, 6),
    worried: path(`M-18 ${y + 35} q9 -11 18 0 t18 0`, 'none', INK, 6),
    shocked: `<ellipse cx="0" cy="${y + 33}" rx="12" ry="${r1(16 + wave(t, 0.5, 2))}" fill="#7F1D1D" stroke="${INK}" stroke-width="5"/>`,
    sad: path(`M-18 ${y + 38} Q0 ${y + 20} 18 ${y + 38}`, 'none', INK, 6),
  }[mood];
  const drop = (t * 0.8) % 1;
  const sweat = mood === 'worried' || mood === 'shocked' ? `<g opacity="${(1 - drop).toFixed(2)}">${path(`M50 ${r1(y - 26 + drop * 46)} q-11 17 0 23 q11 -6 0 -23 Z`, '#7DD3FC')}</g>` : '';
  return eye(-1) + eye(1) + brow(-1) + brow(1) + mouth + sweat;
}

/** A person with the hip at 0,0. look: { vest, seam, hat: 'topi' | 'hair' | 'bun', hair } */
export function person(look, { arms, mood = 'calm', tilt = 0, t = 0, seed = 0, step = 0, behind = false } = {}) {
  const leg = (s) => line([[s * 14, 0], [s * 34 + step * s * 16, 110], [s * 38 + step * s * 34, 222 - Math.max(0, step * s) * 18]], CREAM, 34);
  const body = (behind ? '' : leg(-1) + leg(1)) + line([[0, -245], [0, 0]], CREAM, 34)
    + path('M-58 -211 Q0 -237 58 -211 L48 8 Q0 22 -48 8 Z', look.vest) + path('M-20 -223 L0 -137 L20 -223 Z', CREAM) + path('M0 -137 V14', 'none', look.seam, 5);
  const limbs = (arms ?? [rest(-1), rest(1)]).map((arm) => line(arm.map(([x, y]) => [x, y - 201]))).join('');
  const y = -307;
  const hat = look.hat === 'topi'
    ? path(`M-62 ${y - 20} L-46 ${y - 92} Q6 ${y - 112} 52 ${y - 80} L62 ${y - 20} Q0 ${y - 38} -62 ${y - 20} Z`, 'url(#dhaka)', '#3A1712', 4)
    : path(`M-63 ${y - 2} Q-66 ${y - 76} 0 ${y - 76} Q66 ${y - 76} 63 ${y - 2} Q44 ${y - 40} 0 ${y - 36} Q-44 ${y - 40} -63 ${y - 2} Z`, look.hair ?? '#2E2622');
  const bun = look.hat === 'bun' ? circle(0, y - 84, 28, look.hair ?? '#2E2622') : '';
  const head = `<g transform="rotate(${r1(tilt)} 0 -245)">${bun}${circle(0, y, 62, CREAM)}${face(mood, t, seed, y)}${hat}</g>`;
  return body + limbs + head;
}

export const OWNERS = {
  usual: { vest: '#9A3B2C', seam: '#5E1F16', hat: 'hair', hair: '#2E2622' },
  creative: { vest: '#0B7A59', seam: '#064E3B', hat: 'topi' },
};
export const CUSTOMERS = [
  { vest: '#1D5F8A', seam: '#123B57', hat: 'hair', hair: '#2E2622' }, { vest: '#8A6A1F', seam: '#574312', hat: 'bun', hair: '#3B2A24' },
  { vest: '#5B4A8A', seam: '#392E59', hat: 'hair', hair: '#4A3A30' }, { vest: '#2F6F57', seam: '#1B4535', hat: 'topi' },
];

// ---------- things ----------
const note = rect(-32, -18, 64, 36, '#34D399', 5, 'stroke="#065F46" stroke-width="4"') + circle(0, 0, 9, '#065F46');
const slip = rect(-22, -28, 44, 56, '#FFF3CF', 4, 'stroke="#B89B5E" stroke-width="3"') + [-12, 0, 12].map((y) => path(`M-12 ${y} H12`, 'none', '#B3402F', 4)).join('');
export const THINGS = {
  cash: note, slip,
  cartons: rect(-20, -44, 40, 44, '#C08A4B', 3, 'stroke="#7A5631" stroke-width="3"') + rect(-5, -44, 10, 44, '#E6C88F'),
  sacks: path('M-18 0 Q-24 -24 -12 -40 H12 Q24 -24 18 0 Z', '#E4D3A7', '#9C8350', 3) + path('M-12 -38 L-16 -47 M12 -38 L16 -47', 'none', '#9C8350', 5),
  bottles: [-11, 11].map((x) => rect(x - 9, -32, 18, 32, '#2FA084', 5) + rect(x - 4, -45, 8, 15, '#F6C85F', 2)).join(''),
  cloth: ['#B23A2E', '#F6C85F', '#1D7A8A'].map((c, i) => rect(-21, -14 * (i + 1), 42, 13, c, 5)).join(''),
  tins: rect(-17, -44, 34, 44, '#9DB4C0', 5, 'stroke="#5D7482" stroke-width="3"') + rect(-17, -32, 34, 18, '#C7402D'),
};

const gear = (color) => Array.from({ length: 8 }, (_, i) => `<rect x="-6" y="-34" width="12" height="16" fill="${color}" transform="rotate(${i * 45})"/>`).join('') + circle(0, 0, 24, color) + circle(0, 0, 9, '#FFFDF5');
const ICONS = {
  cash: at(0, 0, note, { s: 1.05, rot: -8 }), slip: at(0, 0, slip, { s: 1.1, rot: 6 }),
  box: at(0, 30, THINGS.cartons, { s: 1.35 }),
  clock: circle(0, 0, 32, '#FFF3CF', `stroke="${INK}" stroke-width="6"`) + line([[0, 0], [0, -20]], INK, 6) + line([[0, 0], [14, 8]], INK, 6),
  calendar: rect(-30, -28, 60, 58, '#fff', 6, `stroke="${INK}" stroke-width="5"`) + rect(-30, -28, 60, 17, TROUBLE, 4) + [-16, 0, 16].map((x) => circle(x, 2, 4, INK) + circle(x, 17, 4, INK)).join(''),
  truck: rect(-36, -20, 42, 36, '#1D7A8A', 4) + path('M8 -8 H24 L36 6 V16 H8 Z', GOLD) + circle(-20, 19, 9, INK) + circle(20, 19, 9, INK),
  machine: gear('#5D7482'),
  broken_machine: gear('#9A8F80') + path('M-6 -38 L8 -12 L-8 4 L8 36', 'none', TROUBLE, 8),
  container: rect(-38, -20, 76, 40, '#B7791F', 3) + [-24, -12, 0, 12, 24].map((x) => path(`M${x} -14 V14`, 'none', '#7C4F10', 5)).join(''),
  lamp: path('M-32 2 Q0 42 32 2 Z', '#B7633A') + path('M0 -34 Q20 -10 0 2 Q-20 -10 0 -34 Z', GOLD),
  question: text(0, 26, '?', 74, TROUBLE),
  idea: circle(0, -8, 24, GOLD) + rect(-11, 16, 22, 17, '#8A7B5C', 4) + line([[-7, -6], [0, 4], [7, -6]], INK, 4),
  lock: path('M-15 -4 V-18 Q0 -42 15 -18 V-4', 'none', INK, 8) + rect(-25, -6, 50, 38, GOLD, 6) + circle(0, 12, 6, INK),
  up: path('M0 -32 L28 2 H11 V32 H-11 V2 H-28 Z', GREEN), down: path('M0 32 L28 -2 H11 V-32 H-11 V-2 H-28 Z', TROUBLE),
  customer: circle(0, -14, 17, '#1D5F8A') + path('M-28 32 Q-26 4 0 4 Q26 4 28 32 Z', '#1D5F8A'),
};

/** Thought bubble at 0,0. dir: which way the dots go, back to the head. */
export const thoughtBubble = (name, dir) => circle(dir * 62, 46, 9, '#FFFDF5') + circle(dir * 50, 30, 13, '#FFFDF5') + circle(0, 0, 56, '#FFFDF5', `stroke="${GOLD}" stroke-width="5"`) + (ICONS[name] ?? '');

export function cashBox(count, open) {
  const notes = Array.from({ length: count }, (_, i) => at((i % 2 ? 7 : -7), -34 - i * 11 * open - 4, note, { rot: i % 2 ? 5 : -4, s: 0.95 })).join('');
  const lid = `<g transform="translate(-48 -46) rotate(${r1(-105 * open)})">${rect(0, -12, 96, 14, '#7A8C98', 4)}</g>`;
  return lid + (open > 0.05 ? notes : '') + rect(-48, -46, 96, 46, '#566975', 6, 'stroke="#33434D" stroke-width="4"') + circle(0, -23, 7, GOLD);
}

export const slipSpike = (count, t) => line([[0, 0], [0, -104]], '#9DB4C0', 6) + rect(-30, -9, 60, 9, '#6B4A2C', 3)
  + Array.from({ length: count }, (_, i) => at((i % 2 ? 5 : -5), -30 - i * 14, slip, { rot: (i * 37) % 30 - 15 + wave(t, 1.8, 2, i * 0.2), s: 0.9 })).join('');

/** Supplier's truck, facing right, wheels on y = 0, centred on x = 0. */
export function truck(t, moving, load, wants, goods) {
  const spin = (x) => at(x, -26, circle(0, 0, 28, '#1B1512') + circle(0, 0, 13, '#C9CDD0') + line([[-9, 0], [9, 0]], '#1B1512', 5), { rot: moving ? t * 500 : 0 });
  const cargo = Array.from({ length: load }, (_, i) => at(-136 + (i % 4) * 46, -72 - Math.floor(i / 4) * 44, THINGS[goods])).join('');
  const puff = moving ? [0, 0.33, 0.66].map((o) => { const p = (t * 1.6 + o) % 1; return circle(-190 - p * 60, -34 - p * 26, 9 + p * 16, '#CFD8D3', `opacity="${(0.5 * (1 - p)).toFixed(2)}"`); }).join('') : '';
  const bubble = wants === 'cash' && !moving ? at(118, -236 + wave(t, 0.9, 6), circle(0, 0, 54, '#FFFDF5', `stroke="${TROUBLE}" stroke-width="6"`) + path('M-14 48 L0 74 L14 48 Z', '#FFFDF5') + at(0, -6, note) + text(0, 40, 'Rs ?', 26, INK)) : '';
  return puff + cargo + rect(-170, -72, 210, 34, '#1D7A8A', 5) + [-120, -60, 0].map((x) => path(`M${x} -66 V-44`, 'none', GOLD, 5)).join('')
    + path('M44 -38 V-150 H112 Q128 -150 134 -132 L150 -92 H164 V-38 Z', '#D9772B') + path('M64 -96 V-134 H106 L122 -96 Z', '#BFE3EA') + rect(44, -52, 120, 9, GOLD) + circle(158, -62, 8, '#FFF3CF')
    + spin(-116) + spin(104) + bubble;
}

// ---------- places ----------
export const SHOP = { top: 530, signH: 100, interior: 700, counterY: 1060, floor: 1310, hip: 1100, size: 0.8 };
const AWNING = { usual: ['#9A3B2C', '#F1DCC0'], creative: ['#047857', '#F1DCC0'] };
/** Shelf places for up to 12 goods, filled from the bottom row up. */
export const shelfSpot = (i) => { const row = Math.floor(i / 6), col = i % 6; return [(col < 3 ? -212 + col * 46 : 120 + (col - 3) * 46), row === 0 ? 920 : 805]; };

export function shopBack(kind) {
  const [a] = AWNING[kind];
  const shelf = (x, y) => rect(x, y, 142, 11, '#8A6238', 3);
  return rect(-240, 640, 480, 670, '#2B1D12', 10) + rect(-226, 690, 452, 380, '#3D2B1C') + rect(-226, 690, 452, 380, a, 0, 'opacity=".16"')
    + [805, 920].map((y) => shelf(-236, y) + shelf(96, y)).join('');
}

export function shopFront(kind) {
  const [a, b] = AWNING[kind];
  const stripes = Array.from({ length: 8 }, (_, i) => path(`M${-256 + i * 64} 634 H${-192 + i * 64} V684 Q${-224 + i * 64} 716 ${-256 + i * 64} 684 Z`, i % 2 ? b : a)).join('');
  return { awning: stripes, counter: rect(-236, 1060, 472, 250, '#4A3320') + [-212, -62, 88].map((x) => rect(x, 1100, 124, 186, '#3A2717', 6, 'stroke="#6B4A2C" stroke-width="3"')).join('') + rect(-250, 1054, 500, 26, '#8A6238', 6) };
}

export const signBoard = (kind, s) => rect(-238, 530, 476, 100, AWNING[kind][0], 14, `stroke="${GOLD}" stroke-width="5"`) + text(0, 598, s, 54, '#fff', { max: 436 });
export const badge = (s, good) => rect(-150, 1112, 300, 66, good ? '#D1FAE5' : '#FEE2E2', 33, `stroke="${good ? GREEN : TROUBLE}" stroke-width="4"`) + text(0, 1157, s, 40, good ? '#065F46' : '#7F1D1D', { max: 262 });

function skyline(setting, t) {
  const c = '#0D3A2C', lit = '#F6C85F';
  if (setting === 'factory') {
    const smoke = (x, o) => [0, 0.5].map((k) => { const p = (t * 0.25 + k + o) % 1; return circle(x + p * 50, 440 - p * 120, 18 + p * 30, '#5F7A70', `opacity="${(0.3 * (1 - p)).toFixed(2)}"`); }).join('');
    return smoke(190, 0) + smoke(880, 0.3) + rect(165, 450, 50, 300, c) + rect(855, 450, 50, 300, c) + path('M0 760 V600 L180 520 V600 L360 520 V600 L540 520 V600 L720 520 V600 L900 520 V600 L1080 520 V760 Z', c);
  }
  if (setting === 'port') {
    const boxes = ['#14503D', '#4A3A17', '#4A221B'];
    return Array.from({ length: 21 }, (_, i) => rect((i % 7) * 156 + 4, 690 - Math.floor(i / 7) * 74, 148, 68, boxes[(i * 5) % 3], 3)).join('') + rect(520, 440, 18, 320, c) + rect(330, 440, 440, 16, c) + path(`M${r1(420 + wave(t, 6, 60))} 456 V540`, 'none', '#2B6A55', 6);
  }
  if (setting === 'godown') return path('M-40 620 L540 440 L1120 620 V800 H-40 Z', c) + [90, 300, 780, 990].map((x) => rect(x - 24, 640, 48, 30, lit, 4, 'opacity=".25"')).join('');
  return path('M0 620 L170 470 L300 570 L470 430 L640 580 L800 460 L950 560 L1080 490 V800 H0 Z', '#0A3024')
    + [[0, 150], [150, 110], [470, 140], [610, 120], [940, 160]].map(([x, w], i) => rect(x, 560 + (i % 2) * 40, w, 260, c) + rect(x + 24, 590 + (i % 2) * 40, 24, 30, lit, 2, 'opacity=".4"') + rect(x + 70, 590 + (i % 2) * 40, 24, 30, lit, 2, 'opacity=".2"')).join('');
}

export function background(setting, t) {
  const bulbs = Array.from({ length: 15 }, (_, i) => circle(i * 78 - 6, 486 + 16 * Math.sin(i * 1.3), 7, i % 3 ? GOLD : '#F2A65F', `opacity="${(0.65 + wave(t, 1.6, 0.3, i * 0.37)).toFixed(2)}"`)).join('');
  return rect(-200, -200, W + 400, H + 400, 'url(#wall)') + skyline(setting, t) + bulbs + rect(-200, 1310, W + 400, 900, 'url(#floor)') + path('M-200 1310 H1280', 'none', '#C9A96E', 6)
    + path('M-200 1560 H1280', 'none', '#1B5A46', 6) + Array.from({ length: 9 }, (_, i) => rect(i * 150 - 90, 1640, 80, 10, '#C9A96E', 5, 'opacity=".35"')).join('');
}

/** Splits a line in two near the middle when it is too long to read at a good size. */
export function twoLines(s, most = 20) {
  const all = s.split(' ');
  if ([...new Intl.Segmenter('ne').segment(s)].length <= most || all.length < 2) return [s];
  const size = (list) => [...new Intl.Segmenter('ne').segment(list.join(' '))].length;
  let best = 1;
  for (let k = 1; k < all.length; k++) if (Math.max(size(all.slice(0, k)), size(all.slice(k))) < Math.max(size(all.slice(0, best)), size(all.slice(best)))) best = k;
  return [all.slice(0, best).join(' '), all.slice(best).join(' ')];
}

/** The line that explains the scene. Its edge colour shows which shop it is about. */
export function captionPanel(s, { title = '', tone = 'both', show = 1 }) {
  const edge = { both: GOLD, usual: '#F07A5F', creative: '#34D399' }[tone];
  const lines = title ? [s] : twoLines(s);
  const body = title
    ? text(0, 352, title, 84, GOLD, { max: 940 }) + text(0, 426, s, 52, CREAM, { max: 940 })
    : lines.length === 1 ? text(0, 394, s, 76, CREAM, { max: 940 }) : text(0, 350, lines[0], 68, CREAM, { max: 940 }) + text(0, 430, lines[1], 68, CREAM, { max: 940 });
  return at(540, 0, rect(-510, 272, 1020, 182, '#020B08', 26, `fill-opacity=".82" stroke="${edge}" stroke-width="5"`) + at(0, 14 * (1 - show), body, { o: show }));
}

// ---------- the result ----------
export const ribbon = (won) => rect(-170, -44, 340, 88, won ? GREEN : '#B3321F', 18, `stroke="${won ? GOLD : CREAM}" stroke-width="6"`)
  + circle(-112, 0, 29, won ? GOLD : CREAM) + (won ? line([[-126, 1], [-115, 13], [-97, -12]], '#065F46', 9) : line([[-123, -11], [-101, 11]], '#B3321F', 9) + line([[-101, -11], [-123, 11]], '#B3321F', 9))
  + text(28, 20, won ? 'जित्यो' : 'हार्\u200dयो', 58, '#fff', { max: 220 });
export const shade = (o) => rect(-256, 524, 512, 790, '#020B08', 14, `opacity="${o.toFixed(3)}"`);
export const confetti = (t) => (t <= 0 ? '' : Array.from({ length: 16 }, (_, i) => {
  const p = (t * 0.42 + i * 0.37) % 1;
  return at(-230 + (i * 97) % 460 + wave(t, 1.6, 14, i * 0.3), 540 + p * 620, rect(-7, -11, 14, 22, [GOLD, '#34D399', '#F07A5F', '#7DD3FC'][i % 4], 3), { rot: t * 160 + i * 50, o: 1 - p });
}).join(''));

export const brand = (soon = 0) => (soon < 1 ? at(540 - 112, 196, rect(0, 0, 120, 120, GREEN, 28) + path('M24 38 Q60 52 96 38', 'none', '#fff', 11) + path('M30 44 Q60 56 90 44', 'none', '#C9A96E', 3) + path('M60 45 V84', 'none', '#fff', 11), { s: 0.42 })
  + text(490, 235, 'ThokBook', 36, CREAM, { anchor: 'start' }) : '') + at(540, 222, rect(-280, -36, 560, 72, GREEN, 36) + text(0, 13, 'ThokBook छिट्टै आउँदैछ', 38, '#fff', { max: 510 }), { s: soon });

export const DEFS = `<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020B08"/><stop offset=".3" stop-color="#04170F"/><stop offset=".75" stop-color="#0A3A2C"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F3B2D"/><stop offset=".5" stop-color="#062018"/><stop offset="1" stop-color="#010604"/></linearGradient>
<pattern id="dhaka" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#B23A2E"/><path d="M13 2 L24 13 L13 24 L2 13 Z" fill="${GOLD}"/><path d="M13 8 L18 13 L13 18 L8 13 Z" fill="#14532D"/></pattern></defs>`;
