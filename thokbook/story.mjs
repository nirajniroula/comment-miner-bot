// Writes a new story plan with AI, then checks it. The AI only fills in this plan; our code draws it.
import OpenAI from 'openai';
import { resolveAiProvider } from '../src/config.mjs';
import { EXAMPLE } from './example-story.mjs';

export const OPTIONS = {
  setting: ['bazaar', 'godown', 'factory', 'port'],
  goods: ['cartons', 'sacks', 'bottles', 'cloth', 'tins'],
  mood: ['happy', 'proud', 'calm', 'thinking', 'worried', 'shocked', 'sad'],
  action: ['idle', 'wave', 'serve', 'laugh', 'think', 'count', 'paint', 'point', 'cheer', 'shrug', 'panic'],
  thought: ['none', 'cash', 'slip', 'clock', 'calendar', 'truck', 'box', 'machine', 'broken_machine', 'container', 'lamp', 'question', 'idea', 'lock', 'up', 'down', 'customer'],
  focus: ['both', 'usual', 'creative'],
  music: ['uneasy', 'bright', 'hush'],
  truckAt: ['none', 'usual', 'creative'],
  truckWants: ['none', 'cash'],
};
const LIMITS = { stock: 12, cash: 6, slips: 6, customers: 4 };
const ATTEMPTS = 5;

const segmenter = new Intl.Segmenter('ne', { granularity: 'grapheme' });
export const letters = (s) => [...segmenter.segment(s)].length;
const words = (s) => s.trim().split(/\s+/).filter(Boolean);
const str = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** Numbers written in a text, with Nepali digits and thousands commas understood. */
export function numbersIn(s) {
  const ascii = s.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d))).replace(/(\d),(?=\d)/g, '$1');
  return (ascii.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** Works out a plain sum such as "200 * 50 - 1000" without running it as code. */
export function calculate(formula) {
  const tokens = formula.replace(/,/g, '').match(/\d+(?:\.\d+)?|[-+*/()]/g) ?? [];
  if (tokens.join('') !== formula.replace(/[\s,]/g, '')) return NaN;
  let i = 0;
  const atom = () => {
    if (tokens[i] !== '(') return Number(tokens[i++]);
    i++;
    const v = sum();
    return tokens[i++] === ')' ? v : NaN;
  };
  const product = () => {
    let v = atom();
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * atom() : v / atom();
    return v;
  };
  const sum = () => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  };
  const value = sum();
  return i === tokens.length ? value : NaN;
}

/** Share of words two texts have in common, 0 to 1. */
export function similarity(a, b) {
  const set = (s) => new Set(s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').split(/\s+/).filter((w) => letters(w) > 1));
  const x = set(a), y = set(b);
  const both = [...x].filter((w) => y.has(w)).length;
  return both ? both / (x.size + y.size - both) : 0;
}

/** Returns { story, problems }. The story is safe to draw only when problems is empty. */
export function checkStory(raw, { posted = [], mentionApp = false } = {}) {
  const problems = [];
  const bad = (s) => problems.push(s);
  const pick = (value, name, where) => {
    if (OPTIONS[name].includes(value)) return value;
    bad(`${where} must be one of: ${OPTIONS[name].join(', ')}`);
    return OPTIONS[name][0];
  };
  const whole = (value, name, where) => {
    if (Number.isInteger(value) && value >= 0 && value <= LIMITS[name]) return value;
    bad(`${where}.${name} must be a whole number from 0 to ${LIMITS[name]}`);
    return 0;
  };
  const shown = []; // every text a viewer sees in the video
  const screenText = (value, max, where, required = false) => {
    const s = str(value);
    if (!s && required) bad(`${where} is missing`);
    if (letters(s) > max) bad(`${where} "${s}" is too long (at most ${max} letters)`);
    if (/[<>&]/.test(s)) bad(`${where} must not contain <, > or &`);
    if (s) shown.push(s);
    return s;
  };

  const src = raw && typeof raw === 'object' ? raw : {};
  const story = {
    title: screenText(src.title, 24, 'title', true),
    lesson: str(src.lesson), suits: str(src.suits), notFor: str(src.notFor),
    setting: pick(src.setting, 'setting', 'setting'),
    goods: pick(src.goods, 'goods', 'goods'),
    numbers: [], beats: [], post: {}, mentionApp,
  };
  if (!/\p{Script=Devanagari}/u.test(story.title)) bad('title must be in Nepali (Devanagari)');
  for (const k of ['lesson', 'suits', 'notFor']) if (!story[k]) bad(`${k} is missing`);

  const beats = Array.isArray(src.beats) ? src.beats : [];
  if (beats.length < 5 || beats.length > 6) bad('beats must have 5 or 6 items');
  beats.slice(0, 6).forEach((b, i) => {
    const at = `beats[${i}]`;
    const side = (name) => {
      const s = b?.[name] ?? {}, where = `${at}.${name}`;
      const sign = screenText(s.sign, 18, `${where}.sign`, true);
      if (sign && !/\p{Script=Devanagari}/u.test(sign)) bad(`${where}.sign must be in Nepali (Devanagari)`);
      return {
        sign,
        mood: pick(s.mood, 'mood', `${where}.mood`), action: pick(s.action, 'action', `${where}.action`),
        stock: whole(s.stock, 'stock', where), cash: whole(s.cash, 'cash', where),
        slips: whole(s.slips, 'slips', where), customers: whole(s.customers, 'customers', where),
        badge: screenText(s.badge, 14, `${where}.badge`), thought: pick(s.thought ?? 'none', 'thought', `${where}.thought`),
      };
    };
    const seconds = Number(b?.seconds);
    if (!(seconds >= 4 && seconds <= 7)) bad(`${at}.seconds must be from 4 to 7`);
    const beat = {
      seconds: seconds || 5,
      caption: screenText(b?.caption, 36, `${at}.caption`, true),
      focus: pick(b?.focus, 'focus', `${at}.focus`), music: pick(b?.music, 'music', `${at}.music`),
      truck: { at: pick(b?.truck?.at ?? 'none', 'truckAt', `${at}.truck.at`), wants: pick(b?.truck?.wants ?? 'none', 'truckWants', `${at}.truck.wants`) },
      usual: side('usual'), creative: side('creative'),
    };
    if (words(beat.caption).length > 7) bad(`${at}.caption must have at most 7 words`);
    if (beat.caption && !/\p{Script=Devanagari}/u.test(beat.caption)) bad(`${at}.caption must be in Nepali (Devanagari)`);
    if (beat.usual.customers + beat.creative.customers > LIMITS.customers) bad(`${at} has more than 4 customers in total`);
    if (beat.truck.at !== 'none' && beat[beat.truck.at].customers > 1) bad(`${at}: at most 1 customer on the side where the truck stops`);
    story.beats.push(beat);
  });

  if (story.beats.length) {
    const total = story.beats.reduce((n, b) => n + b.seconds, 0);
    if (total < 24 || total > 32) bad(`the beats add up to ${total} seconds; the total must be 24 to 32`);
    if (story.beats[0].usual.sign === story.beats[0].creative.sign) bad('the two signs in the first beat must be different');
    const { usual: loser, creative: winner } = story.beats.at(-1);
    if (!['happy', 'proud'].includes(winner.mood)) bad('in the last beat the creative owner is the winner, so the mood must be happy or proud');
    if (!['sad', 'worried', 'shocked'].includes(loser.mood)) bad('in the last beat the usual owner is the loser, so the mood must be sad, worried or shocked');
    if (winner.cash <= loser.cash) bad('in the last beat the creative owner must have more cash than the usual owner');
    if (winner.customers < loser.customers) bad('in the last beat the creative owner must not have fewer customers than the usual owner');
    for (let i = 1; i < story.beats.length; i++) {
      const state = ({ usual, creative, truck }) => JSON.stringify([usual, creative, truck]);
      if (state(story.beats[i]) === state(story.beats[i - 1])) bad(`beats[${i}] shows nothing new`);
      if (story.beats[i].caption === story.beats[i - 1].caption) bad(`beats[${i}].caption repeats the one before`);
      // One thing at a time: viewers get lost when goods and money move at both shops at once.
      const { focus } = story.beats[i], other = { usual: 'creative', creative: 'usual' }[focus];
      if (other && ['stock', 'cash', 'slips'].some((k) => story.beats[i][other][k] !== story.beats[i - 1][other][k])) {
        bad(`beats[${i}] focuses on ${focus}, so ${other}'s stock, cash and slips must stay the same as in the beat before`);
      }
    }
  }

  const post = src.post ?? {};
  const list = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
  story.post = {
    hook: str(post.hook), body: str(post.body), checklist: list(post.checklist), question: str(post.question),
    hashtags: list(post.hashtags).map((h) => (h.startsWith('#') ? h : `#${h}`).replace(/\s+/g, '')),
  };
  for (const k of ['hook', 'body', 'question']) {
    if (!/\p{Script=Devanagari}/u.test(story.post[k])) bad(`post.${k} must be written in Nepali`);
    if (letters(story.post[k]) > 320) bad(`post.${k} is too long`);
  }
  if (story.post.checklist.length !== 3) bad('post.checklist must have exactly 3 items');
  if (story.post.hashtags.length < 4 || story.post.hashtags.length > 5) bad('post.hashtags must have 4 or 5 items');

  // Every figure a viewer sees must be explained, and every sum must be right.
  const known = new Set();
  for (const n of Array.isArray(src.numbers) ? src.numbers : []) {
    const value = Number(n?.value), formula = str(n?.formula);
    if (!Number.isFinite(value) || !str(n?.meaning)) { bad('each item in numbers needs a value and a meaning'); continue; }
    if (formula && !(Math.abs(calculate(formula) - value) < 0.01)) bad(`numbers: ${formula} is ${calculate(formula)}, not ${value}`);
    known.add(value);
    story.numbers.push({ value, meaning: str(n.meaning), formula });
  }
  const postText = [story.post.hook, story.post.body, ...story.post.checklist, story.post.question].join('\n');
  for (const n of new Set([...shown, postText].flatMap(numbersIn))) {
    if (n > 10 && !known.has(n)) bad(`the number ${n} is shown to viewers but is not explained in "numbers"`);
  }

  const everything = [...shown, postText, ...story.post.hashtags].join('\n');
  if (/https?:|www\.|\.(com|np|app|io|net)\b/i.test(everything)) bad('do not write any website address');
  if (/thok\s?book|थोकबुक/i.test(everything)) bad('do not write the name ThokBook; the code adds it when needed');

  for (const old of [{ title: EXAMPLE.title, lesson: EXAMPLE.lesson }, ...posted.slice(0, 120)]) {
    if (similarity(story.title, old.title ?? '') > 0.6) bad(`title is too close to an earlier video: "${old.title}"`);
    if (similarity(story.lesson, old.lesson ?? '') > 0.6) bad(`lesson is too close to an earlier video: "${old.lesson}"`);
  }
  return { story, problems: [...new Set(problems)] };
}

/** The Facebook text, in Nepali. */
export function postCaption(story) {
  const { hook, body, checklist, question, hashtags } = story.post;
  return [
    hook, body,
    `आजै गर्नुस्:\n${checklist.map((c) => `✅ ${c}`).join('\n')}`,
    `${question} 👇`,
    ...(story.mentionApp ? ['अर्डर र उधारोको हिसाब दुवै पक्षले एउटै देख्ने ThokBook छिट्टै आउँदैछ।'] : []),
    'यो कथा र यसका रकम काल्पनिक हुन्।',
    hashtags.join(' '),
  ].join('\n\n');
}

const RULES = `
- The idea must really work for a business that sells in bulk in Nepal.
- The "usual" owner clearly loses at the end, because his METHOD loses. He is sensible but misses one thing. Never mock him as a person. Many viewers work the same way.
- Never make retailers look like thieves or cheats. No jokes about caste, region, gender, religion or body size.
- No tricks that cheat customers, avoid tax, fix prices between shops or hide defects.
- Everything is made up. Do not claim a real case, a statistic, or a legal or customs rule.
- Every sum must be right.`.trim();

function storyPrompt({ topic, business, posted }) {
  const o = OPTIONS;
  return `
You write 24 to 32 second silent animated shorts for owners of wholesale shops, import businesses and factories in Nepal.
Each short teaches ONE useful business idea through a funny or surprising comparison of two owners standing side by side:
"usual" does it the common way, "creative" does it a cleverer way. One idea WINS and the other LOSES, and that must be obvious at the end. There is no speech. A busy shop owner watching once, without sound, must understand everything from the short line of text in each beat, the signs, the faces, the goods, the money and the customers.

TODAY'S TOPIC: ${topic.text}
BUSINESS TYPE: ${business}

STORY SHAPE
beat 1: what each owner does. The contrast is clear at once from the two signs.
beat 2: the usual way seems to win. The creative owner stays calm.
beat 3: the hidden cost of the usual way appears.
beat 4: the creative owner's idea, and why it works. A surprise, but a fair one.
beat 5: the result of that idea.
beat 6: the final result side by side. The creative owner has won and is happy or proud, with more cash. The usual owner has lost and is sad, worried or shocked. The code puts a "won" and a "lost" ribbon on the shops. The caption says the lesson.
(You may join beats 4 and 5 if the story is simple.)

PACE
Slow and easy to follow. Each beat is 4 to 7 seconds and shows ONE new thing. When the focus is on one owner, the other owner's stock, cash and slips stay exactly the same as in the beat before. Give beats with more change more seconds.

RULES
${RULES}

WHAT OUR CODE CAN DRAW. Each beat gives the state at the END of that beat, and the code animates the change from the beat before.
- setting: ${o.setting.join(' | ')}
- goods: ${o.goods.join(' | ')}
- per owner: sign (Nepali, at most 18 letters), mood: ${o.mood.join(' | ')}
- action: ${o.action.join(' | ')}. "laugh" points at the other owner, "count" opens the cash box, "paint" repaints the sign (use it only when the sign changes).
- stock: 0 to 12 goods on the shelf. cash: 0 to 6 banknotes in the cash box. slips: 0 to 6 udharo slips on the spike. They are pictures, not exact amounts.
- customers: 0 to 4 on that side, and at most 4 on both sides together. They walk across when the numbers change.
- badge: optional price or result tag (Nepali, at most 14 letters) or "".
- thought: a picture in a thought bubble: ${o.thought.join(' | ')}
- truck: at ${o.truckAt.join(' | ')}, wants ${o.truckWants.join(' | ')}. The supplier's truck (the caption must make clear why it came). At most 1 customer on the side where it stops.
- focus: where the camera looks: ${o.focus.join(' | ')}
- music: uneasy | bright | hush (hush = music stops and a cricket is heard; use it once, when the hidden cost appears)
- caption: needed in EVERY beat. One short, complete line, at most 7 words and 36 letters, in natural spoken Nepali, that says plainly what is happening in that beat and why it matters. Say which shop you mean. No riddles or clever wordplay. Someone who reads only the captions, in order, must understand the whole story.

NUMBERS
List every number that viewers see (signs, badges, captions, post) in "numbers" with its meaning. If it is worked out from others, give the sum in "formula", for example "200 * 50". Otherwise "formula" is "". Few numbers are better than many.

LANGUAGE
title, sign, badge, caption and post: simple, correct, everyday Nepali in Devanagari, the way a shop owner in Nepal speaks. Not Hindi, and not a word-for-word translation. lesson, suits, notFor and meaning: simple English.
Do not write any website address or the name of any app or real company.

DO NOT REPEAT THESE EARLIER VIDEOS
${[EXAMPLE, ...posted.slice(0, 40)].map((p) => `- ${p.title}: ${p.lesson}`).join('\n')}

EXAMPLE OF THE FORMAT AND LEVEL (never copy its story or wording)
${JSON.stringify(EXAMPLE)}

First think of 3 different ideas, then write out the one that is most useful and surprising.
Return only JSON: the same keys as the example, with one extra key placed first: "ideas" (3 short English sentences).`.trim();
}

function reviewPrompt(story) {
  return `
You are a strict editor for short silent business videos in Nepal. This one is posted automatically, with no person checking it, so reject it if you have a real doubt.

RULES
${RULES}

CHECK
1. Read only the captions in order. Do they tell the whole story clearly to a shop owner who sees it once? Does each caption match what its beat shows? Is it clear which idea won, which lost, and why?
2. Do the states make sense from beat to beat? (For example, stock must not grow without a truck or another clear reason, and cash must not appear from nowhere.)
3. Is the advice true and useful for a bulk seller?
4. Is all the Nepali correct, natural and free of spelling mistakes? Is it Nepali and not Hindi?
5. Does it follow every rule? Does the post match the video?

VIDEO
${JSON.stringify(story)}

Return only JSON: {"approved": true or false, "problems": ["short, specific English sentence", ...]}. Small matters of taste are not a reason to reject.`.trim();
}

function createAsk() {
  const { apiKey, baseURL, model } = resolveAiProvider();
  const client = new OpenAI({ apiKey, baseURL, maxRetries: 5, timeout: 120_000 });
  return async (messages, temperature) => {
    const res = await client.chat.completions.create({ model, messages, temperature, response_format: { type: 'json_object' } });
    return res.choices[0]?.message?.content ?? '';
  };
}

const parse = (text) => JSON.parse(text.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, ''));

/** Keeps asking until a story passes our checks and the editor's review. Throws if none does. */
export async function writeStory(brief, ask = createAsk()) {
  const first = { role: 'user', content: storyPrompt(brief) };
  let messages = [first];
  for (let n = 1; n <= ATTEMPTS; n++) {
    const answer = await ask(messages, 0.9);
    let story, problems;
    try {
      ({ story, problems } = checkStory(parse(answer), brief));
    } catch {
      problems = ['the answer was not valid JSON'];
    }
    if (!problems.length) {
      try {
        const review = parse(await ask([{ role: 'user', content: reviewPrompt(story) }], 0.1));
        if (review.approved === true) return story;
        problems = (Array.isArray(review.problems) ? review.problems : []).map(String);
        if (!problems.length) problems = ['the editor rejected the story'];
      } catch (err) {
        if (!(err instanceof SyntaxError)) throw err;
        problems = ['the review could not be read'];
      }
    }
    console.log(`Story attempt ${n}/${ATTEMPTS} was not good enough:\n  - ${problems.join('\n  - ')}`);
    messages = [first, { role: 'assistant', content: answer }, { role: 'user', content: `Fix these problems and return the full JSON again:\n- ${problems.join('\n- ')}` }];
  }
  throw new Error(`No story passed the checks in ${ATTEMPTS} attempts, so nothing was posted.`);
}
