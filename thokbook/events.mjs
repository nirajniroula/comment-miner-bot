// The fixed list of things that can happen in a video. Each event says what viewers see and how it
// changes the shop. The AI picks events; the pictures always come from here. The text on screen is
// the narrator's voice, so it tells the story over these pictures and stays silent when they are clear.
export const MAX = { stock: 8, cash: 6, slips: 6 };
export const LEVELS = { goods: { none: 0, some: 4, full: 8 }, cash: { none: 0, some: 3, full: 6 } };

const cap = (n, max) => Math.max(0, Math.min(max, n));
const sell = (s) => ({ stock: cap(s.stock - 4, MAX.stock), customers: 3, crowd: '', action: 'serve', mood: 'happy' });
const truck = (to) => ({ customers: 0, truck: to });

/**
 * sees: what viewers see. good / bad: may end the new / old idea.
 * needs: returns a problem, or nothing. to: the changes to the shop.
 */
export const EVENTS = {
  show_sign: { sees: 'the owner points at the sign on his shop, which states the idea', to: () => ({ action: 'sign', mood: 'calm' }) },
  customers_come: { good: true, sees: 'three customers walk up to the shop', to: () => ({ customers: 3, action: 'wave', mood: 'happy' }) },
  customers_leave: { bad: true, sees: 'the customers walk away and the owner is left alone', needs: (s) => !s.customers && 'customers must have come in an earlier beat', to: () => ({ customers: 0, crowd: '', action: 'shrug', mood: 'worried' }) },
  no_customers: { bad: true, sees: 'the shop is empty and the owner waits, thinking of a clock', to: () => ({ customers: 0, thought: 'clock', action: 'think', mood: 'sad' }) },
  sell_cash: { good: true, sees: 'customers take goods from the shelf and banknotes go into the cash box', needs: (s) => !s.stock && 'there are no goods left to sell', to: (s) => ({ ...sell(s), cash: cap(s.cash + 3, MAX.cash) }) },
  sell_udharo: { sees: 'customers take goods from the shelf, and only udharo slips are left, no cash', needs: (s) => !s.stock && 'there are no goods left to sell', to: (s) => ({ ...sell(s), slips: cap(s.slips + 3, MAX.slips) }) },
  collect_udharo: { good: true, sees: 'customers come back, udharo slips go away and banknotes go into the cash box', needs: (s) => !s.slips && 'there are no udharo slips to collect', to: (s) => ({ slips: 0, cash: cap(s.cash + 3, MAX.cash), customers: 2, action: 'idle', mood: 'happy' }) },
  count_empty: { bad: true, sees: 'the owner opens the cash box and it is empty', needs: (s) => s.cash > 0 && 'the cash box is not empty', to: () => ({ customers: 0, action: 'count', mood: 'shocked' }) },
  count_full: { good: true, sees: 'the owner opens the cash box and it is full of banknotes', needs: (s) => s.cash < 3 && 'the cash box does not have enough cash', to: () => ({ customers: 0, action: 'count', mood: 'proud' }) },
  truck_unpaid: { bad: true, sees: "the supplier's truck arrives and asks for money, but the cash box is empty", needs: (s) => s.cash > 0 && 'the cash box is not empty', to: () => ({ ...truck('asks'), action: 'count', mood: 'shocked' }) },
  truck_delivers: { good: true, sees: "the owner pays cash, and the supplier's truck puts a small lot of new goods on the shelf", needs: (s) => (s.cash < 2 ? 'there is not enough cash to pay' : s.stock > 4 && 'the shelf has no room'), to: (s) => ({ ...truck('unloads'), cash: s.cash - 2, stock: s.stock + 4, action: 'idle', mood: 'happy' }) },
  overbuy: { sees: 'the owner spends all his cash, and a truck brings so many goods that they also pile up on the floor', needs: (s) => s.cash < 3 && 'there is not enough cash to buy a lot', to: () => ({ ...truck('unloads'), cash: 0, stock: MAX.stock, pile: 4, action: 'idle', mood: 'calm' }) },
  goods_unsold: { bad: true, sees: 'the goods stay on the shelf, nobody buys, and the owner thinks of a calendar', needs: (s) => s.stock < 4 && 'there are too few goods on the shelf', to: () => ({ customers: 0, thought: 'calendar', action: 'think', mood: 'worried' }) },
  goods_break: { bad: true, sees: 'goods fall from the shelf and lie broken on the floor', needs: (s) => s.stock < 2 && 'there are too few goods on the shelf', to: (s) => ({ stock: s.stock - 2, broken: true, customers: 0, action: 'panic', mood: 'shocked' }) },
  goods_packed: { sees: 'every item on the shelf gets a neat gold strap', needs: (s) => s.stock < 4 && 'there are too few goods on the shelf', to: () => ({ strapped: true, action: 'idle', mood: 'calm' }) },
  machine_runs: { good: true, sees: 'the machine beside the shop runs well and new goods go onto the shelf', needs: (s) => s.stock > 4 && 'the shelf has no room', to: (s) => ({ machine: 'runs', stock: s.stock + 4, action: 'idle', mood: 'happy' }) },
  machine_breaks: { bad: true, sees: 'the machine beside the shop stops and smokes', to: () => ({ machine: 'broken', customers: 0, action: 'panic', mood: 'shocked' }) },
  machine_care: { sees: 'drops of oil fall on the machine and its light turns green', to: () => ({ machine: 'care', customers: 0, action: 'idle', mood: 'calm' }) },
  send_half_truck: { bad: true, sees: "the owner's delivery truck drives off almost empty", needs: (s) => s.stock < 2 && 'there are too few goods to send', to: (s) => ({ ...truck('half'), stock: s.stock - 2, action: 'shrug', mood: 'worried' }) },
  send_full_truck: { good: true, sees: "the owner's delivery truck drives off full", needs: (s) => s.stock < 4 && 'there are too few goods to fill a truck', to: () => ({ ...truck('full'), stock: 0, action: 'wave', mood: 'happy' }) },
  crowd_pushes: { bad: true, sees: 'four customers push each other at the counter and the owner panics', to: () => ({ customers: 4, crowd: 'push', action: 'panic', mood: 'shocked' }) },
  customers_queue: { good: true, sees: 'four customers stand calmly in a line', to: () => ({ customers: 4, crowd: 'line', action: 'serve', mood: 'happy' }) },
  gives_sample: { sees: 'the owner gives one item from the shelf to two customers, free', needs: (s) => !s.stock && 'there are no goods on the shelf', to: (s) => ({ stock: s.stock - 1, customers: 2, action: 'serve', mood: 'happy' }) },
  big_customer: { sees: 'one single customer takes a lot of goods and pays cash', needs: (s) => s.stock < 4 && 'there are too few goods on the shelf', to: (s) => ({ ...sell(s), customers: 1, cash: cap(s.cash + 3, MAX.cash) }) },
  more_customers: { good: true, sees: 'more customers come than before, four in all', needs: (s) => (!s.customers || s.customers > 3) && 'one to three customers must be there in the beat before', to: () => ({ customers: 4, action: 'wave', mood: 'happy' }) },
  helper_joins: { sees: 'a helper comes to stand beside the owner behind the counter', to: () => ({ helper: true, action: 'idle', mood: 'happy' }) },
  waste_piles: { bad: true, sees: 'grey factory waste piles up on the floor', to: () => ({ waste: true, customers: 0, action: 'shrug', mood: 'worried' }) },
  waste_sold: { good: true, sees: 'a truck takes the factory waste away and banknotes go into the cash box', to: (s) => ({ ...truck('takes'), waste: false, cash: cap(s.cash + 3, MAX.cash), action: 'wave', mood: 'happy' }) },
};

/** What the AI must know before using an event. Our code checks the same things in `needs`. */
export const NEEDS = {
  customers_leave: 'customers in an earlier beat of the same idea',
  gives_sample: 'goods on the shelf', big_customer: 'goods on the shelf', more_customers: 'one to three customers in the beat before',
  sell_cash: 'goods on the shelf', sell_udharo: 'goods on the shelf',
  collect_udharo: 'sell_udharo in an earlier beat of the same idea',
  count_empty: 'an empty cash box, so no cash came in earlier in the same idea', truck_unpaid: 'an empty cash box, so no cash came in earlier in the same idea',
  count_full: 'cash in the box', truck_delivers: 'cash in the box and room on the shelf', overbuy: 'cash in the box',
  goods_unsold: 'goods on the shelf', goods_break: 'goods on the shelf', goods_packed: 'goods on the shelf',
  machine_runs: 'room on the shelf', send_half_truck: 'goods on the shelf', send_full_truck: 'goods on the shelf',
};

const SECONDS = { intro: 2.6, normal: 5, silent: 4.4, reopen: 5.6 };
const passing = { truck: '', thought: '', crowd: '' }; // these last for one beat only

/** Works out the state of the shop before and after each beat. */
export function plan(story) {
  const problems = [];
  const fresh = (sign) => ({
    sign, stock: LEVELS.goods[story.start.goods], cash: LEVELS.cash[story.start.cash], slips: 0, customers: 0, mood: 'calm', action: 'idle',
    pile: 0, broken: false, strapped: false, machine: '', helper: false, waste: false, ...passing,
  });
  const opening = fresh(story.oldIdea.sign);
  const scenes = [{ part: 'intro', event: 'intro', line: story.title, seconds: SECONDS.intro, from: opening, to: opening }];
  let now = opening;
  for (const part of ['oldIdea', 'newIdea']) {
    const beats = story[part].beats;
    beats.forEach((b, i) => {
      const event = EVENTS[b.event], reopen = part === 'newIdea' && i === 0;
      if (reopen) now = fresh(story.newIdea.sign);
      const problem = event.needs?.(now);
      if (problem) problems.push(`${part}.beats[${i}] "${b.event}" cannot happen here: ${problem}`);
      const waste = b.event === 'waste_sold' ? { ...now, waste: true } : now;
      const to = { ...waste, ...passing, ...event.to(waste) };
      const last = i === beats.length - 1;
      scenes.push({ part, event: b.event, line: b.line, seconds: reopen ? SECONDS.reopen : b.line ? SECONDS.normal : SECONDS.silent, from: waste, to, reopen, last });
      now = to;
    });
  }
  return { scenes, problems };
}

/** Finds the starting goods and cash that make every event possible in both ideas. */
export function chooseStart(story) {
  let best;
  for (const goods of ['some', 'full', 'none']) for (const cash of ['some', 'none', 'full']) {
    const start = { goods, cash }, { problems } = plan({ ...story, start });
    if (!best || problems.length < best.problems.length) best = { start, problems };
  }
  return best;
}
