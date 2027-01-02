// Turns a checked story into moving pictures and a list of sound cues.
import * as K from './kit.mjs';
import { plan } from './events.mjs';

const { at, ease, lerp, pop, wave } = K;
const START = 1.1; // the one action of a beat starts just after its text appears
const WALK = 1.4; // seconds a customer or a truck takes to arrive
const FLY = 0.8; // seconds one item spends in the air
const CLOSED = 0.9; // when the shutter is fully down between the two ideas
const OPEN = 2; // when it is up again

export function seedFrom(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

const arc = ([x0, y0], [x1, y1], p, height) => [lerp(x0, x1, p), lerp(y0, y1, p) - Math.sin(Math.PI * p) * height];

/** When each item that appears or leaves starts to move. */
function starts(from, to, seconds) {
  const n = Math.abs(to - from), gap = n > 1 ? Math.min(0.5, (seconds - START - 0.4 - FLY - 0.6) / (n - 1)) : 0;
  return Array.from({ length: n }, (_, i) => START + 0.4 + i * gap);
}

/** How many items rest in place at time t, and which are in the air. */
function counted(from, to, seconds, t) {
  const begins = starts(from, to, seconds), up = to > from;
  return {
    up,
    rest: up ? from + begins.filter((b) => t >= b + FLY).length : from - begins.filter((b) => t > b).length,
    flying: begins.map((b, i) => ({ i, p: (t - b) / FLY })).filter(({ p }) => p > 0 && p < 1),
  };
}

const SPACING = { push: 78, line: 150 };
/** x positions of the customers standing at the counter. */
function standing(s) {
  const gap = SPACING[s.crowd] ?? 140;
  return [0, 1, 2, 3].map((i) => (i < s.customers ? (i - (s.customers - 1) / 2) * gap : null));
}

export function direct(story) {
  const { scenes } = plan(story);
  const begin = scenes.map((_, i) => scenes.slice(0, i).reduce((n, s) => n + s.seconds, 0));
  const seconds = begin.at(-1) + scenes.at(-1).seconds;
  const usesSlips = scenes.some((s) => s.to.slips);
  const goods = K.THINGS[story.goods];

  function customers(i, t) {
    const now = standing(scenes[i].to), old = i ? standing(scenes[i - 1].to) : now;
    return now.map((to, n) => {
      const from = old[n];
      if (from === null && to === null) return '';
      const edge = n % 2 ? 560 : -560, x0 = from ?? edge, x1 = to ?? edge;
      const p = ease(t, 0.2 + n * 0.1, 0.2 + n * 0.1 + WALK), walking = x0 !== x1 && p > 0 && p < 1;
      const pushing = scenes[i].to.crowd === 'push' && to !== null;
      const x = lerp(x0, x1, p) + (pushing ? wave(t, 0.9, 14, n * 0.3) : 0), stride = Math.sin(t * 7 + n);
      return at(x, 1310 - (walking ? 7 * Math.abs(stride) : 0), K.person(K.CUSTOMERS[n], { t, seed: n + 2, mood: pushing ? 'worried' : to === null ? 'calm' : 'happy', step: walking ? stride : 0, tilt: pushing ? wave(t, 0.9, 7, n * 0.3) : 0 }), { s: 0.56 });
    }).join('');
  }

  /** Trucks arrive in the beat where they matter and leave at its end or in the next beat. */
  function truck(i, t) {
    const draw = (kind, x, moving, load, asks) => at(x, 1436, K.truck(t, moving, load, asks ? 'cash' : 'none', story.goods) + (kind === 'takes' && load ? at(-66, -70, K.waste, { s: 0.9 }) : ''), { s: 0.92 });
    const { to, seconds: d } = scenes[i], before = i ? scenes[i - 1].to.truck : '';
    const stays = (kind) => kind === 'asks' || kind === 'unloads';
    let out = '';
    if (stays(before)) {
      const p = ease(t, 0, WALK);
      if (p < 1) out += draw(before, lerp(170, 680, p), true, before === 'asks' ? 8 : 0, false);
    }
    if (stays(to.truck)) {
      const p = ease(t, 0, WALK), left = to.truck === 'asks' ? 8 : Math.round(8 * (1 - ease(t, START + 0.4, d - 0.6)));
      out += draw(to.truck, lerp(-680, 170, p), p < 1, left, to.truck === 'asks');
    } else if (to.truck === 'takes') {
      const arrive = ease(t, 0, WALK), go = ease(t, d - 1.7, d - 0.1);
      out += draw('takes', lerp(lerp(-680, 170, arrive), 680, go), arrive < 1 || go > 0, 0, false) + (arrive === 1 ? at(lerp(170, 680, go) - 60, 1368, K.waste, { s: 0.8 * pop(t, WALK + 0.3) }) : '');
    } else if (to.truck) { // the owner's own truck: it stands there from the start, then drives off
      const arrive = ease(t, 0, WALK), go = ease(t, d - 2, d - 0.1);
      out += draw(to.truck, lerp(lerp(-680, 170, arrive), 680, go), arrive < 1 || go > 0, Math.round((to.truck === 'full' ? 8 : 1) * ease(t, WALK, d - 2.2)), false);
    }
    return out;
  }

  /** Goods, cash and slips, and everything inside the shop. */
  function shop(from, to, d, t, { event, last, isNew }) {
    const stock = counted(from.stock, to.stock, d, t), cash = counted(from.cash, to.cash, d, t), slips = counted(from.slips, to.slips, d, t);
    const strapAt = from.strapped ? 1 : to.strapped ? null : 0;
    const item = (k) => goods + (strapAt === null ? at(0, 0, K.strap, { s: pop(t, START + k * 0.25) }) : strapAt ? K.strap : '');
    const shelf = Array.from({ length: stock.rest }, (_, k) => at(...K.shelfSpot(k), item(k), { s: 1.25 })).join('');
    const source = to.truck === 'unloads' ? [90, 1360] : to.machine === 'runs' ? [-330, 1180] : [0, 1230];
    const breaking = event === 'goods_break', floorSpot = (k) => [290 + k * 74, 1304];
    const outTo = (k) => (breaking ? floorSpot(k) : to.truck ? [110, 1370] : [((k % 3) - 1) * 120, 1210]);
    const air = [
      ...stock.flying.map(({ i: k, p }) => {
        const spot = K.shelfSpot(stock.up ? from.stock + k : from.stock - 1 - k);
        return at(...(stock.up ? arc(source, spot, p, 120) : arc(spot, outTo(k), p, 90)), goods, { s: 1.25, rot: breaking ? p * 80 : 0 });
      }),
      ...[[cash, [-165, 1010], 'cash'], [slips, [170, 990], 'slip']].flatMap(([c, home, thing]) => c.flying.map(({ i: k, p }) => {
        const away = to.truck ? [150, 1330] : [((k % 3) - 1) * 120, 1190];
        return at(...(c.up ? arc(away, home, p, 110) : arc(home, away, p, 110)), K.THINGS[thing], { s: 1.15 });
      })),
    ].join('');

    // The owner reacts after the action has been seen, not before it.
    const reacted = t > START + 0.5, pleased = last && isNew && t > d - 1.9;
    const mood = pleased ? 'proud' : reacted ? to.mood : from.mood;
    const action = pleased && to.action !== 'count' ? 'cheer' : t > START - 0.5 ? to.action : from.action === 'count' ? 'idle' : from.action;
    const owner = at(0, 1100, K.person(K.OWNER, { arms: K.armsFor(action, t), mood, t, tilt: wave(t, 2.8, 2), behind: true }), { s: 0.8 });
    const helper = to.helper ? at(from.helper ? 112 : lerp(420, 112, ease(t, START, START + 1.4)), 1100, K.person(K.HELPER, { arms: K.armsFor('serve', t), mood: 'happy', t, seed: 3, behind: true }), { s: 0.72 }) : '';
    const lid = Math.max(to.action === 'count' ? ease(t, START, START + 0.5) : 0, from.action === 'count' ? 1 - ease(t, 0, 0.4) : 0);

    // Things on the floor beside the shop.
    const shows = (was, is) => (was && is ? 1 : is ? pop(t, START, 0.5) : was ? 1 - ease(t, START + 0.6, START + 1.1) : 0);
    const fallen = starts(from.stock, to.stock, d);
    const floor = (to.machine ? at(-335, 1310, K.machine(from.machine && t < START ? from.machine : to.machine, t), { s: from.machine ? 1 : ease(t, 0.1, 0.5) }) : '')
      + [0, 1, 2, 3].map((k) => at(300 + (k % 2) * 70, 1310 - Math.floor(k / 2) * 62, goods, { s: 1.35 * (from.pile > k ? 1 : to.pile > k ? pop(t, START + 1.2 + k * 0.4) : 0) })).join('')
      + at(330, 1310, K.waste, { s: shows(from.waste, to.waste) })
      + (to.broken ? [0, 1].map((k) => (from.broken || t >= fallen[k] + FLY ? at(...floorSpot(k), goods + K.crack, { s: 1.25, rot: 80 }) : '')).join('') : '');
    const thought = to.thought ? at(150, 768, K.thoughtBubble(to.thought, -1), { s: pop(t, START) }) : '';
    const pulse = event === 'show_sign' ? 1 + 0.05 * Math.sin(Math.PI * ease(t, d - 3, d - 2)) : 1;
    return K.shopBack + shelf + K.awning + at(0, 587, at(0, -587, K.signBoard(to.sign)), { s: pulse }) + helper + owner + K.counter(usesSlips)
      + at(-165, 1056, K.cashBox(cash.rest, lid)) + (usesSlips ? at(170, 1056, K.slipSpike(slips.rest, t)) : '') + thought + floor + air;
  }

  /** The SVG inside the stage at time T. */
  function frame(T) {
    let i = scenes.length - 1;
    while (i > 0 && begin[i] > T + 1e-6) i--;
    const t = T - begin[i], s = scenes[i], isNew = s.part === 'newIdea';
    const meta = (x) => ({ event: x.event, last: x.last, isNew: x.part === 'newIdea' });
    let inside, closed = 0;
    if (s.reopen && t < CLOSED) { // still the old idea, while the shutter comes down
      const old = scenes[i - 1];
      inside = shop(old.to, { ...old.to, thought: '' }, old.seconds, t, { ...meta(old), event: '' });
      closed = ease(t, 0, CLOSED);
    } else {
      inside = shop(s.from, s.to, s.seconds, t, meta(s));
      if (s.reopen) closed = 1 - ease(t, CLOSED + 0.15, OPEN);
    }
    const world = `<g transform="${K.sceneTransform}">${inside}${K.shutter(closed)}${truck(i, t)}${customers(i, t)}</g>`;

    const enter = s.reopen ? CLOSED + 0.2 : 0.1, leave = i === scenes.length - 1 ? 0 : ease(t, s.seconds - 0.25, s.seconds);
    const show = ease(t, enter, enter + 0.35) * (1 - leave);
    let words;
    if (s.part === 'intro') words = K.title(s.line, 1 - leave); // in the first frame too, as Facebook may use it as the cover
    else {
      const mark = s.last ? pop(t, s.seconds - 1.9) : 0;
      const label = s.reopen || i === 1 ? ease(t, enter, enter + 0.35) : 1;
      words = K.ideaLabel(isNew, mark, label) + (s.line ? K.narration(s.line, show) : '');
    }
    return K.background(story.setting) + world + words + K.brand;
  }

  /** Sound effects, timed from the same numbers as the pictures. */
  function cues() {
    const list = [];
    scenes.forEach((s, i) => {
      if (!i) return;
      const T = begin[i], { from, to, seconds: d } = s, add = (after, type) => list.push({ at: T + after, type });
      if (s.reopen) { add(0.1, 'shutter'); add(CLOSED + 0.3, 'shutter'); }
      if (scenes[i - 1].to.customers !== to.customers) add(0.3, 'steps');
      if (to.truck) add(0.1, 'truck');
      if (to.action === 'count') add(START, 'drawer');
      if (to.mood === 'shocked') add(START + 0.5, 'shock');
      if (to.thought) add(START, 'pop');
      for (const b of starts(from.cash, to.cash, d)) add(b + (to.cash > from.cash ? FLY : 0), 'coin');
      for (const b of starts(from.slips, to.slips, d)) add(b + (to.slips > from.slips ? FLY : 0), 'paper');
      for (const b of starts(from.stock, to.stock, d)) add(b + (to.stock > from.stock || s.event === 'goods_break' ? FLY : 0), to.stock > from.stock || s.event === 'goods_break' ? 'thud' : 'pop');
      if (s.last) add(d - 1.9, s.part === 'newIdea' ? 'bell' : 'cricket');
    });
    return list.sort((a, b) => a.at - b.at);
  }

  const mood = (s) => (s.part === 'newIdea' ? 'bright' : s.last ? 'hush' : 'uneasy');
  return { seconds, frame, cues: cues(), seed: seedFrom(story.title), music: scenes.map((s, i) => ({ from: begin[i], to: begin[i] + s.seconds, type: mood(s) })) };
}
