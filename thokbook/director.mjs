// Turns a checked story plan into moving pictures and a list of sound cues.
import * as K from './kit.mjs';

const { ease, pop, wave, lerp, at } = K;
const WALK = 1.6; // seconds a customer or the truck takes to arrive
const FLY = 0.8; // seconds one item spends in the air

const START = 1.8; // goods and money move only after viewers have had time to read the text

export function seedFrom(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

/** When each of the |to - from| items starts to move, in seconds from the start of the beat. */
function starts(from, to, seconds) {
  const n = Math.abs(to - from);
  const gap = n > 1 ? Math.min(0.45, (seconds - START - FLY - 0.4) / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => START + i * gap);
}

/** How many items rest in place at time t, and which are in the air. */
function counted(from, to, seconds, t) {
  const begins = starts(from, to, seconds), up = to > from;
  const flying = begins.map((b, i) => ({ i, p: (t - b) / FLY })).filter(({ p }) => p > 0 && p < 1);
  const landed = begins.filter((b) => t >= b + FLY).length, left = begins.filter((b) => t > b).length;
  return { rest: up ? from + landed : from - left, flying, up };
}

const RESULT = 1; // when the won and lost ribbons appear in the last beat

const ARC = ([x0, y0], [x1, y1], p, height) => [lerp(x0, x1, p), lerp(y0, y1, p) - Math.sin(Math.PI * p) * height];

export function direct(story) {
  const { beats } = story;
  const seed = seedFrom(story.title);
  const flip = seed % 2 === 1; // some videos put the creative owner on the left
  const cx = { usual: flip ? 802 : 278, creative: flip ? 278 : 802 };
  const begin = beats.map((_, i) => beats.slice(0, i).reduce((n, b) => n + b.seconds, 0));
  const seconds = begin.at(-1) + beats.at(-1).seconds;

  // Who stands where in each beat. People stay put if they can, so the crowd visibly moves across.
  let where = [null, null, null, null];
  const places = beats.map((b) => {
    const room = { usual: b.usual.customers, creative: b.creative.customers };
    const next = where.map((side) => (side && room[side] > 0 ? (room[side]--, side) : null));
    for (const wasHere of [true, false]) {
      where.forEach((old, i) => {
        if (next[i] || Boolean(old) !== wasHere) return;
        const side = room.usual > 0 ? 'usual' : room.creative > 0 ? 'creative' : null;
        if (side) { room[side]--; next[i] = side; }
      });
    }
    where = next;
    const slot = { usual: 0, creative: 0 };
    return next.map((side) => {
      if (!side) return null;
      const n = b[side].customers, k = slot[side]++;
      const spread = b.truck.at === side ? 205 * (cx[side] < 540 ? -1 : 1) : (k - (n - 1) / 2) * (n > 3 ? 118 : 140);
      return cx[side] + spread;
    });
  });
  const usesSlips = beats.some((b) => b.usual.slips || b.creative.slips);
  const edge = (i) => (i % 2 ? K.W + 130 : -130);

  function customers(i, t) {
    const b = beats[i];
    return CUSTOMER_ORDER.map((n) => {
      const from = i ? places[i - 1][n] : places[0][n], to = places[i][n];
      if (from === null && to === null) return '';
      const x0 = from ?? edge(n), x1 = to ?? edge(n), delay = n * 0.12;
      const p = ease(t, delay, delay + WALK), walking = x0 !== x1 && p > 0 && p < 1;
      const side = Math.abs(x1 - cx.usual) < Math.abs(x1 - cx.creative) ? 'usual' : 'creative';
      const served = to !== null && p === 1 && ['serve', 'laugh', 'wave'].includes(b[side].action);
      const arms = served ? [-1, 1].map((s) => [[s * 52, 0], [s * 112, -24], [s * 96, -112 + wave(t, 0.7, 16, n * 0.3 + s * 0.2)]]) : undefined;
      const hop = walking ? -12 * Math.abs(Math.sin(t * 6.5 + n)) : served ? -7 * Math.abs(wave(t, 0.8, 1, n * 0.2)) : 0;
      return at(lerp(x0, x1, p), 1400 + (n % 2) * 16 + hop, K.person(K.CUSTOMERS[n], { arms, t, seed: n + 2, mood: served || walking ? 'happy' : 'calm', step: walking ? Math.sin(t * 6.5 + n) : 0, tilt: wave(t, 2.2, 2, n * 0.3) }), { s: 0.6 });
    }).join('');
  }

  function shop(kind, i, t) {
    const b = beats[i], now = b[kind], old = i ? beats[i - 1][kind] : now, d = b.seconds;
    const dir = cx[kind] < 540 ? 1 : -1;
    const goods = K.THINGS[story.goods];
    const mood = t < 0.35 ? old.mood : now.mood, action = t < 0.35 ? old.action : now.action;

    // Sign: painted over from left to right, or swapped with a small bounce.
    const changed = old.sign !== now.sign, painting = changed && now.action === 'paint';
    const wipe = painting ? ease(t, START, d - 0.5) : 1;
    let sign = K.signBoard(kind, now.sign);
    if (painting) {
      const id = `wipe-${kind}`;
      sign = K.signBoard(kind, old.sign) + `<clipPath id="${id}"><rect x="-245" y="520" width="${(490 * wipe).toFixed(1)}" height="120"/></clipPath><g clip-path="url(#${id})">${sign}</g>`;
    } else if (changed) {
      sign = t < 0.5 ? K.signBoard(kind, old.sign) : `<g transform="translate(0 580) scale(1 ${Math.max(0.01, pop(t, 0.5)).toFixed(3)}) translate(0 -580)">${sign}</g>`;
    }

    // Goods, cash and slips travel between shelf, customers, truck and counter.
    const stock = counted(old.stock, now.stock, d, t), cash = counted(old.cash, now.cash, d, t), slips = counted(old.slips, now.slips, d, t);
    const shelf = Array.from({ length: stock.rest }, (_, k) => at(...K.shelfSpot(k), goods)).join('');
    const truckHere = b.truck.at === kind, out = [(truckHere ? 1 : 0) * 20, 1240];
    const air = [
      ...stock.flying.map(({ i: k, p }) => {
        const spot = K.shelfSpot(stock.up ? old.stock + k : old.stock - 1 - k);
        const [x, y] = stock.up ? ARC(truckHere ? [-60, 1380] : [spot[0], 560], spot, p, truckHere ? 220 : 0) : ARC(spot, [out[0] + ((k % 3) - 1) * 90, out[1]], p, 130);
        return at(x, y, goods, { s: 1.1, rot: (1 - p) * 40 * (k % 2 ? 1 : -1) });
      }),
      ...[[cash, [-165, 1010], 'cash'], [slips, [170, 990], 'slip']].flatMap(([c, home, thing]) => c.flying.map(({ i: k, p }) => {
        const away = [((k % 3) - 1) * 80, 1240], [x, y] = c.up ? ARC(away, home, p, 150) : ARC(home, away, p, 150);
        return at(x, y, K.THINGS[thing], { rot: p * 300 * (k % 2 ? 1 : -1) });
      })),
    ].join('');

    // The owner.
    const S = K.SHOP, tip = [lerp(-220, 220, wipe), 590];
    const brush = action === 'paint' ? [tip[0] / S.size, (tip[1] - S.hip) / S.size] : null;
    const arms = K.armsFor(action, t, dir, brush);
    const hand = arms[1].at(-1);
    const pole = brush && wipe < 1 ? K.line([[hand[0], hand[1] - 201], brush], '#8A6238', 12) + K.rect(brush[0] - 26, brush[1] - 12, 52, 30, K.GOLD, 6) : '';
    const shake = { laugh: wave(t, 0.34, 5), panic: wave(t, 0.5, 8), cheer: wave(t, 1, 5) }[action] ?? wave(t, 2.4, 2);
    const lift = action === 'cheer' ? -20 * Math.abs(wave(t, 0.9, 1)) : action === 'laugh' ? -7 * Math.abs(wave(t, 0.34, 1)) : 0;
    const owner = at(0, S.hip + lift, K.person(K.OWNERS[kind], { arms, mood, t, seed: kind === 'usual' ? 0 : 1, tilt: shake + (action === 'laugh' ? dir * 5 : 0), behind: true }) + pole, { s: S.size });

    const opens = now.action === 'count' ? ease(t, 0.5, 0.9) : 0, wasOpen = old.action === 'count' && i ? 1 - ease(t, 0.1, 0.5) : 0;
    const open = Math.max(opens, wasOpen, 0.3 * (cash.flying.length > 0));
    const front = K.shopFront(kind);
    const sameBadge = old.badge === now.badge && i > 0;
    const tag = now.badge ? at(0, 1145, at(0, -1145, K.badge(now.badge, !['worried', 'shocked', 'sad'].includes(now.mood))), { s: sameBadge ? 1 : pop(t, i ? 0.7 : 0.1) }) : '';
    const sameThought = old.thought === now.thought && i > 0;
    const thought = now.thought !== 'none' ? at(-dir * 158, 766 + wave(t, 2, 5), K.thoughtBubble(now.thought, dir), { s: sameThought ? 1 : pop(t, i ? 0.8 : 0.1) }) : '';
    const last = i === beats.length - 1, won = kind === 'creative';
    const result = last ? (won ? K.confetti(t - RESULT) : K.shade(0.38 * ease(t, RESULT, RESULT + 0.5)))
      + at(0, 672, K.ribbon(won), { s: pop(t, RESULT, 0.45), rot: won ? -4 : 4 }) : '';
    return at(cx[kind], 0, K.shopBack(kind) + shelf + front.awning + sign + owner + front.counter
      + at(-165, 1056, K.cashBox(cash.rest, open)) + (usesSlips ? at(170, 1056, K.slipSpike(slips.rest, t)) : '') + tag + thought + result) + at(cx[kind], 0, air && `<g>${air}</g>`);
  }

  function supplier(i, t) {
    const now = beats[i].truck, old = i ? beats[i - 1].truck : now;
    const left = -260, right = K.W + 260;
    const x0 = old.at === 'none' ? left : cx[old.at], x1 = now.at === 'none' ? right : cx[now.at];
    if (old.at === 'none' && now.at === 'none') return '';
    const p = ease(t, 0, WALK), moving = x0 !== x1 && p < 1;
    const load = (k) => {
      if (k.at === 'none') return 0;
      const b = beats[i][k.at], from = i ? beats[i - 1][k.at].stock : b.stock;
      return k === now && b.stock > from ? Math.max(0, 8 - Math.round(8 * ease(t, START, beats[i].seconds - 0.4))) : 8;
    };
    return at(lerp(x0, x1, p), 1500 + (moving ? wave(t, 0.2, 2) : 0), K.truck(t, moving, load(now.at === 'none' ? old : now), now.wants, story.goods));
  }

  const CAMERA = { both: [1, 540], usual: [1.16, cx.usual], creative: [1.16, cx.creative] };
  function camera(i, t) {
    const view = (n) => CAMERA[n === beats.length - 1 ? 'both' : beats[n].focus]; // always end on both shops
    const [s1, x1] = view(i), [s0, x0] = view(Math.max(0, i - 1));
    const p = ease(t, 0, 1.2), s = lerp(s0, s1, p), half = 540 / s;
    const x = Math.min(K.W - half, Math.max(half, lerp(x0, x1, p)));
    return `translate(540 1000) scale(${s.toFixed(4)}) translate(${(-x).toFixed(1)} -1000)`;
  }

  /** The SVG inside the stage at time T. */
  function frame(T) {
    let i = beats.length - 1;
    while (i > 0 && begin[i] > T + 1e-6) i--;
    const t = T - begin[i], b = beats[i];
    const world = `<g transform="${camera(i, t)}">${K.background(story.setting, T)}${shop('usual', i, t)}${shop('creative', i, t)}${supplier(i, t)}${customers(i, t)}</g>`;
    // The title is already there in the first frame, because Facebook may use it as the cover.
    const headline = K.captionPanel(b.caption, { title: i === 0 ? story.title : '', tone: b.focus, show: i === 0 ? 1 : ease(t, 0, 0.35) });
    const soon = story.mentionApp ? pop(T, seconds - 2) : 0;
    return world + headline + K.brand(soon);
  }

  /** Sound effects, timed from the same numbers as the pictures. */
  function cues() {
    const list = [{ at: 0, type: 'shutter' }];
    beats.forEach((b, i) => {
      const T = begin[i], old = i ? beats[i - 1] : b;
      if (i && b.caption) list.push({ at: T + 0.3, type: 'pop' });
      if (i && places[i].some((x, n) => x !== places[i - 1][n])) list.push({ at: T + 0.1, type: 'steps' });
      if (b.truck.at !== old.truck.at) list.push({ at: T + 0.1, type: 'truck' });
      if (b.music === 'hush') list.push({ at: T + 1, type: 'cricket' });
      for (const kind of ['usual', 'creative']) {
        const was = old[kind], now = b[kind];
        if (i && now.badge && now.badge !== was.badge) list.push({ at: T + 0.7, type: 'pop' });
        if (now.action === 'paint' && was.sign !== now.sign) list.push({ at: T + START, type: 'brush' });
        if (now.action === 'count') list.push({ at: T + 0.6, type: 'drawer' });
        if (i && now.mood === 'shocked' && was.mood !== 'shocked') list.push({ at: T + 0.4, type: 'shock' });
        for (const s of starts(was.cash, now.cash, b.seconds)) list.push({ at: T + s + (now.cash > was.cash ? FLY : 0), type: 'coin' });
        for (const s of starts(was.slips, now.slips, b.seconds)) list.push({ at: T + s, type: 'paper' });
        for (const s of starts(was.stock, now.stock, b.seconds)) list.push({ at: T + s + (now.stock > was.stock ? FLY : 0), type: now.stock > was.stock ? 'thud' : 'pop' });
      }
    });
    list.push({ at: begin.at(-1) + RESULT, type: 'bell' });
    return list.sort((a, b) => a.at - b.at);
  }

  return { seconds, frame, cues: cues(), seed, music: beats.map((b, i) => ({ from: begin[i], to: begin[i] + b.seconds, type: b.music })) };
}

const CUSTOMER_ORDER = [0, 2, 1, 3]; // those standing lower are drawn last
