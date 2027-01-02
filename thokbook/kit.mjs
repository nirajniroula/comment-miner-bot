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

/** Joint positions for both arms. dir: the side he waves to. */
export function armsFor(action, t, dir = 1) {
  const pair = (near, far) => (dir === 1 ? [far, near] : [near, far]);
  const both = (f) => [f(-1), f(1)];
  switch (action) {
    case 'wave': return pair([[dir * 52, 0], [dir * 122, -40], [dir * 120 + wave(t, 0.7, 26), -140]], rest(-dir));
    case 'serve': return both((s) => [[s * 52, 0], [s * 92, 70], [s * 70, 120 - 46 * Math.max(0, wave(t, 1.2, 1, s * 0.25))]]);
    case 'think': return [rest(-1), [[52, 0], [112, 62], [34, -42 + wave(t, 1.6, 4)]]];
    case 'count': return [[[-52, 0], [-116, 62], [-166, 92 + wave(t, 0.35, 9)]], [[52, 0], [44, 96], [-96, 108 + wave(t, 0.35, 9, 0.5)]]];
    case 'sign': return [rest(-1), [[52, 0], [112, -58], [96, -166 + wave(t, 1.6, 5)]]];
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

export const OWNER = { vest: '#0B7A59', seam: '#064E3B', hat: 'topi' };
export const HELPER = { vest: '#0B7A59', seam: '#064E3B', hat: 'hair', hair: '#2E2622' };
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
  clock: circle(0, 0, 32, '#FFF3CF', `stroke="${INK}" stroke-width="6"`) + line([[0, 0], [0, -20]], INK, 6) + line([[0, 0], [14, 8]], INK, 6),
  calendar: rect(-30, -28, 60, 58, '#fff', 6, `stroke="${INK}" stroke-width="5"`) + rect(-30, -28, 60, 17, TROUBLE, 4) + [-16, 0, 16].map((x) => circle(x, 2, 4, INK) + circle(x, 17, 4, INK)).join(''),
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

/** A machine standing on y = 0. state: 'runs' | 'broken' | 'care' */
export function machine(state, t) {
  const bad = state === 'broken';
  const smoke = bad ? [0, 0.5].map((o) => { const p = (t * 0.5 + o) % 1; return circle(18 + p * 16, -196 - p * 90, 14 + p * 20, '#9AA8A2', `opacity="${(0.55 * (1 - p)).toFixed(2)}"`); }).join('') : '';
  const oil = state === 'care' ? [0, 0.5].map((o) => { const p = (t * 0.7 + o) % 1; return at(0, -250 + p * 80, path('M0 -16 Q14 6 0 12 Q-14 6 0 -16 Z', GOLD), { o: 1 - p * 0.6 }); }).join('') : '';
  return smoke + oil + rect(4, -196, 28, 40, '#3F5560', 4) + rect(-74, -160, 148, 160, '#566975', 12) + at(-8, -76, gear(bad ? '#8C8378' : '#C9D3D8'), { s: 1.35, rot: bad ? 12 : t * 70 }) + circle(54, -138, 9, bad ? TROUBLE : '#34D399');
}

export const waste = [[-58, 0, 12], [-10, 0, -8], [42, 0, 20], [-32, -30, -14], [18, -30, 9], [-6, -56, 4]].map(([x, y, rot]) => at(x, y - 15, rect(-28, -15, 56, 30, '#7D8A85', 4), { rot })).join('');
export const crack = path('M-16 -40 L-2 -26 L-10 -14 L6 -2', 'none', TROUBLE, 6);
export const strap = rect(-24, -27, 48, 8, GOLD, 2) + circle(0, -23, 7, GOLD);

// ---------- the shop ----------
/** Shelf places for up to 8 goods: two on each side of the owner, in two rows, the lower row first. */
export const shelfSpot = (i) => [[-196, -132, 132, 196][i % 4], i < 4 ? 920 : 800];
export const shopBack = rect(-240, 640, 480, 670, '#2B1D12', 10) + rect(-226, 690, 452, 380, '#38291A')
  + [800, 920].map((y) => rect(-232, y, 140, 9, '#8A6238', 3) + rect(92, y, 140, 9, '#8A6238', 3)).join('');
export const awning = Array.from({ length: 8 }, (_, i) => path(`M${-256 + i * 64} 634 H${-192 + i * 64} V680 Q${-224 + i * 64} 708 ${-256 + i * 64} 680 Z`, i % 2 ? '#F1DCC0' : '#0B6B4F')).join('');
/** Small labels tell viewers which side is cash and which is udharo; they appear only in udharo stories. */
export const counter = (labels) => rect(-236, 1060, 472, 250, '#4A3320') + rect(-250, 1054, 500, 28, '#8A6238', 6)
  + (labels ? text(-165, 1076, 'नगद', 22, '#FFF3CF') + text(170, 1076, 'उधारो', 22, '#FFF3CF') : '');
export const signBoard = (s) => rect(-215, 548, 430, 78, '#0B3B2D', 12, `stroke="${GOLD}" stroke-width="3"`) + text(0, 601, s, 40, CREAM, { max: 390 });
/** Rolling shutter; closed goes from 0 to 1. */
export const shutter = (closed) => (closed <= 0 ? '' : rect(-240, 690, 480, 620 * closed, '#5D7482') + Array.from({ length: Math.floor(closed * 15) }, (_, i) => rect(-240, 690 + 620 * closed - (i + 1) * 40, 480, 4, '#43565F')).join(''));

export const sceneTransform = 'translate(540 -197.5) scale(1.25)'; // puts the shop in the middle, with its floor at y = 1440

export function background(setting) {
  const c = '#0A3226';
  const far = {
    factory: rect(120, 760, 46, 400, c) + rect(914, 760, 46, 400, c) + path('M0 1440 V1000 L180 920 V1000 L360 920 V1440 Z M720 1440 V1000 L900 920 V1000 L1080 920 V1440 Z', c),
    port: [[0, 1290], [0, 1140], [0, 990], [910, 1290], [910, 1140]].map(([x, y]) => rect(x, y, 170, 142, c, 4)).join(''),
    godown: path('M-40 1440 V900 L540 640 L1120 900 V1440 Z', c),
    bazaar: [[0, 1060, 130], [130, 1160, 110], [850, 1120, 110], [960, 1020, 120]].map(([x, y, w]) => rect(x, y, w, 1440 - y, c)).join(''),
  }[setting];
  return rect(0, 0, W, H, 'url(#wall)') + far + rect(0, 1440, W, H - 1440, 'url(#floor)');
}

// ---------- words on screen ----------
export const brand = at(430, 176, rect(0, 0, 120, 120, GREEN, 28) + path('M24 38 Q60 52 96 38', 'none', '#fff', 11) + path('M30 44 Q60 56 90 44', 'none', '#C9A96E', 3) + path('M60 45 V84', 'none', '#fff', 11), { s: 0.36 })
  + text(486, 209, 'ThokBook', 32, CREAM, { anchor: 'start' });

/** Which idea we are watching. mark (0 to 1) brings in the cross or the tick at the end of it. */
export function ideaLabel(isNew, mark, o = 1) {
  const color = isNew ? '#34D399' : '#F07A5F';
  const sign = isNew ? line([[-12, 1], [-3, 10], [13, -10]], '#04170F', 6) : line([[-9, -9], [9, 9]], '#04170F', 6) + line([[9, -9], [-9, 9]], '#04170F', 6);
  return at(540, 300, rect(-130, -29, 260, 58, 'none', 29, `stroke="${color}" stroke-width="3"`) + text(0, 11, isNew ? 'नयाँ तरिका' : 'पुरानो तरिका', 32, color, { max: 220 })
    + at(168, 0, circle(0, 0, 26, color) + sign, { s: mark }), { o });
}
/** The narrator's line: one short line in small, plain type. */
export const narration = (s, o) => at(540, 400, text(0, 0, s, 48, CREAM, { max: 940 }), { o });
export const title = (s, o) => at(540, 385, text(0, 0, s, 68, GOLD, { max: 940 }), { o });

export const DEFS = `<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020B08"/><stop offset=".3" stop-color="#04170F"/><stop offset=".75" stop-color="#0A3A2C"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F3B2D"/><stop offset=".5" stop-color="#062018"/><stop offset="1" stop-color="#010604"/></linearGradient>
<pattern id="dhaka" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#B23A2E"/><path d="M13 2 L24 13 L13 24 L2 13 Z" fill="${GOLD}"/><path d="M13 8 L18 13 L13 18 L8 13 Z" fill="#14532D"/></pattern></defs>`;
