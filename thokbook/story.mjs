// Writes a new story plan with AI, then checks it. The AI only fills in this plan; our code draws it.
import OpenAI from 'openai';
import { resolveAiProvider } from '../src/config.mjs';
import { EXAMPLES } from './example-story.mjs';
import { IDEAS } from './ideas.mjs';
import { chooseStart, EVENTS, NEEDS, plan } from './events.mjs';

export const OPTIONS = {
  setting: ['bazaar', 'godown', 'factory', 'port'],
  goods: ['cartons', 'sacks', 'bottles', 'cloth', 'tins'],
  event: Object.keys(EVENTS),
};
const IDEAS_TO_TRY = 3;
const ATTEMPTS = 3; // for each idea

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
export function checkStory(raw, { posted = [] } = {}) {
  const problems = [];
  const bad = (s) => problems.push(s);
  const pick = (value, name, where) => {
    if (OPTIONS[name].includes(value)) return value;
    bad(`${where} must be one of: ${OPTIONS[name].join(', ')}`);
    return OPTIONS[name][0];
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
    oldIdea: { sign: '', beats: [] }, newIdea: { sign: '', beats: [] }, numbers: [], post: {},
  };
  if (!/\p{Script=Devanagari}/u.test(story.title)) bad('title must be in Nepali (Devanagari)');
  for (const k of ['lesson', 'suits', 'notFor']) if (!story[k]) bad(`${k} is missing`);

  for (const part of ['oldIdea', 'newIdea']) {
    const sign = screenText(src[part]?.sign, 18, `${part}.sign`, true);
    if (sign && !/\p{Script=Devanagari}/u.test(sign)) bad(`${part}.sign must be in Nepali (Devanagari)`);
    const beats = Array.isArray(src[part]?.beats) ? src[part].beats.slice(0, 4) : [];
    if (beats.length < 3 || src[part].beats.length > 4) bad(`${part}.beats must have 3 or 4 items`);
    story[part] = { sign, beats: beats.map((b, i) => {
      const where = `${part}.beats[${i}]`;
      const event = pick(b?.event, 'event', `${where}.event`), line = screenText(b?.line, 34, `${where}.line`);
      if (words(line).length > 7) bad(`${where}.line must have at most 7 words`);
      if (line && !/\p{Script=Devanagari}/u.test(line)) bad(`${where}.line must be in Nepali (Devanagari)`);
      if ((event === 'show_sign') !== (i === 0)) bad(`${where}: "show_sign" must be the first beat of each idea, and only the first`);
      return { event, line };
    }) };
  }
  if (story.oldIdea.sign && story.oldIdea.sign === story.newIdea.sign) bad('the two signs must be different');
  const beats = [...story.oldIdea.beats, ...story.newIdea.beats], lines = beats.map((b) => b.line).filter(Boolean);
  if (new Set(lines).size < lines.length) bad('every line must be different');
  for (const part of ['oldIdea', 'newIdea']) {
    if (story[part].beats.length && (!story[part].beats[0].line || !story[part].beats.at(-1).line)) bad(`${part}: the first and the last beat need a line`);
  }
  if (beats.length > 5 && beats.length - lines.length < 2) bad('at least 2 beats must have an empty line, where the picture speaks for itself');
  const ending = (part, kind) => {
    const last = story[part].beats.at(-1)?.event;
    if (last && !EVENTS[last][kind]) bad(`${part} must end with one of: ${OPTIONS.event.filter((e) => EVENTS[e][kind]).join(', ')}`);
  };
  ending('oldIdea', 'bad');
  ending('newIdea', 'good');
  if (!problems.length) {
    const { start, problems: impossible } = chooseStart(story);
    story.start = start;
    problems.push(...impossible.map((p) => `${p}. Both ideas start with the same goods and cash. Choose a different event here, or change the events before it`));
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
  if (/thok\s?book|थोकबुक/i.test(everything)) bad('do not write the name ThokBook');

  for (const old of [...EXAMPLES, ...posted.slice(0, 120)]) {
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
    'यो कथा र यसका रकम काल्पनिक हुन्।',
    hashtags.join(' '),
  ].join('\n\n');
}

const RULES = `
- The idea must really work for a business that sells in bulk in Nepal.
- The old idea is a common, sensible one that misses one thing. Never mock the owner. Many viewers work the same way.
- Never make retailers look like thieves or cheats. No jokes about caste, region, gender, religion or body size.
- No tricks that cheat customers, avoid tax, fix prices between shops or hide defects.
- Everything is made up. Do not claim a real case, a statistic, or a legal or customs rule.
- Every sum must be right.`.trim();

const eventList = () => OPTIONS.event.map((name) => {
  const e = EVENTS[name], tags = [e.bad && 'may end the old idea', e.good && 'may end the new idea'].filter(Boolean);
  return `- ${name}: ${e.sees}.${NEEDS[name] ? ` Needs ${NEEDS[name]}.` : ''}${tags.length ? ` (${tags.join('; ')})` : ''}`;
}).join('\n');
const earlier = (posted) => [...EXAMPLES, ...posted.slice(0, 60)].map((p) => `- ${p.title}: ${p.lesson}`).join('\n');

function ideasPrompt({ topic, angle, business, posted }) {
  return `
You know the daily life of wholesalers, importers and factory owners in Nepal, and you collect clever, honest business moves from all over the world.
Think of 8 very different ideas for a 30 second silent story. In each, an owner first does the OLD thing that most owners do, and it fails for a reason he did not see. Then he makes ONE clever change, and it works.

TOPIC: ${topic.text}
BUSINESS: ${business}
TRY THIS WAY OF THINKING for at least 4 of the ideas: ${angle}.

A GREAT IDEA
- makes an owner with 20 years in the market say "I never thought of that", and then "I could try that this week".
- is one specific action, not general advice. Weak: "manage stock better", "give good service", "do maintenance on time", "keep records", "set a limit". Strong: "a wholesaler gives each retailer a free display rack, so nobody else's goods fit on it".
- works because of a clear reason about people, time, space or money.
- is really about the topic above, and the new idea fixes exactly the reason the old one failed.
- costs little and is honest and legal.
- is about udharo or credit ONLY if the topic above says so. Business is much wider than udharo.

RULES
${RULES}

THE STORY IS SHOWN WITH ONLY THESE PICTURES, plus a shop sign and a few short lines of text:
${eventList()}

ALREADY USED, do not repeat:
${earlier(posted)}

Return only JSON: {"ideas": [{"old": "what he does first", "fails": "the hidden reason it fails", "new": "the one clever change", "why": "why it works", "pictures": "which events would show it"}]}, in simple English.`.trim();
}

function judgePrompt(ideas, { topic, business }) {
  return `
You have run a large wholesale and import business in Nepal for 25 years. You are busy and hard to impress. Someone shows you ideas for short videos about "${topic.text}" (${business}).

${ideas.map((x, i) => `${i + 1}. OLD: ${x.old} FAILS BECAUSE: ${x.fails} NEW: ${x.new} WHY: ${x.why} PICTURES: ${x.pictures}`).join('\n')}

Score each from 0 to 10 on:
- fresh: would it surprise an experienced owner? General advice that everyone knows gets 3 or less.
- useful: would it really work here and make or save money, and could he try it soon? Anything unrealistic, dishonest or illegal gets 0.
- clear: is it really about the topic, does the new idea fix the exact reason the old one failed, and can the listed pictures show it so that a stranger understands?

Return only JSON: {"scores": [{"id": 1, "fresh": 0, "useful": 0, "clear": 0}]}, with every idea.`.trim();
}

/** Returns the ideas with the best first. Exported for the tests. */
export function rankIdeas(ideas, scores) {
  const points = (i) => {
    const s = (Array.isArray(scores) ? scores : []).find((x) => Number(x?.id) === i + 1);
    const [fresh, useful, clear] = ['fresh', 'useful', 'clear'].map((k) => Number(s?.[k]) || 0);
    return Math.min(fresh, useful, clear) * 3 + fresh + useful + clear; // one weak side spoils an idea
  };
  return ideas.map((idea, i) => ({ ...idea, points: points(i) })).sort((a, b) => b.points - a.points);
}

function storyPrompt({ topic, business, posted, idea }) {
  const o = OPTIONS;
  return `
You write short, silent, minimalist animated videos for owners of wholesale shops, import businesses and factories in Nepal.
Each video shows ONE owner in ONE shop. First he tries an OLD IDEA and it does not work. Then the shutter closes and opens again, he tries a NEW IDEA, and it works. The viewer learns one clever, useful business idea.

TOPIC: ${topic.text}
BUSINESS TYPE: ${business}
TELL THIS IDEA. Keep its clever point; do not water it down to general advice.
- Old: ${idea.old}
- Why it fails: ${idea.fails}
- New: ${idea.new}
- Why it works: ${idea.why}
${idea.oldEvents ? `USE EXACTLY THESE EVENTS, in this order. They are already chosen for this idea:
- oldIdea: ${idea.oldEvents.join(', ')}
- newIdea: ${idea.newEvents.join(', ')}` : `- Possible pictures: ${idea.pictures}`}

STORY SHAPE
oldIdea, 3 or 4 beats: show_sign (what he tries), then what happens, then why it fails.
newIdea, 3 or 4 beats: show_sign (what he changes), then what happens, then the good result.
Both ideas start from the same shop, with the same goods and the same cash, so the comparison is fair. Each beat must cause the next one.
Our code chooses the starting goods and cash so that the events are possible. A sale moves 4 goods and brings 3 banknotes or 3 udharo slips. A small delivery costs 2 banknotes and adds 4 goods.

RULES
${RULES}

EVENTS. Our code draws exactly these pictures and nothing else. Choose the events first, so that the pictures make sense in order. Then write the narrator's lines over them.
${eventList()}

LINES (the narrator's voice)
There is no voice in the video, so the text on screen is the storyteller. Imagine someone telling this story aloud to a friend over tea, and write down only what he would need to say.
- Each beat has "line". Leave it "" when the picture is clear by itself. At least 2 beats must be silent. The first and the last beat of each idea need a line.
- Do not label the picture ("customers came", "the truck arrived"). Say what the picture cannot show: why he did it, what went wrong, what changed, what it means.
- A line must still fit its picture. Never talk about a thing or a result that the viewer is not seeing or has not just seen.
- Read one after another, the lines must flow as one spoken story, joined with words such as तर, त्यसपछि, अब.
- At most 7 words and 34 letters. Short, warm, plain spoken Nepali. No slogans and no advice; the last line gives the result.
- The storyteller is the owner himself, so use the first person all the way through (गरेँ, राखेँ, दिएँ).
- The lines after the new sign must make the clever point clear: what exactly he changed, and why people reacted to it.

OTHER FIELDS
- title: a short question or contradiction, at most 24 letters.
- sign: at most 18 letters. What a real shop would write to its customers, so that the idea is clear from the sign alone. Not a heading such as "all prices" or "new plan".
- setting: ${o.setting.join(' | ')}. goods: ${o.goods.join(' | ')}.
- numbers: every number viewers see (signs, lines, post) with its meaning. If it is worked out from others, give the sum in "formula", for example "200 * 50". Otherwise "formula" is "". Use as few numbers as you can.

LANGUAGE
title, sign, line and post: simple, correct, everyday Nepali in Devanagari, the way a shop owner in Nepal speaks. Not Hindi, and not a word-for-word translation. Prefer short spoken words to formal ones ("पैसा उठ्यो", not "पैसा संकलन भयो"). Say it aloud in your head; if a shop owner would not say it that way, change it. lesson, suits, notFor and meaning: simple English.
Do not write any website address or the name of any app or real company.

DO NOT REPEAT THESE EARLIER VIDEOS
${earlier(posted)}

TWO EXAMPLES OF THE FORMAT AND LEVEL (never copy their stories or wording)
${EXAMPLES.map((e) => JSON.stringify(e)).join('\n')}

Return only JSON with the same keys as the examples.`.trim();
}

function reviewPrompt(story) {
  const seen = plan(story).scenes.slice(1).map((s) => `${s.part === 'oldIdea' ? 'OLD' : 'NEW'} | picture: ${s.to.sign ? `sign "${s.to.sign}"; ` : ''}${EVENTS[s.event].sees} | narrator: ${s.line || '(silent)'}`);
  return `
You are a strict editor for short silent business videos in Nepal. This one is posted automatically, with no person checking it, so reject it if you have a real doubt.

RULES
${RULES}

WHAT VIEWERS SEE, IN ORDER
title: ${story.title}
${seen.join('\n')}

CHECK
1. Read the narrator's lines in order. Do they flow as one spoken story, as if someone were telling it aloud? Do they add the reason or meaning instead of only labelling the picture?
2. Does each line fit the picture it is shown with? Does every picture, also each silent one, belong in this story and follow from the one before? Reject a picture that shows something the story is not about. With the silent pictures in between, is it clear what the old idea was, why it failed, what changed and why that worked?
3. Is the idea true, useful and specific for a bulk seller? Reject it if it is only general advice that every owner already knows, or if the clever point is not clear from the lines, signs and pictures.
4. Is all the Nepali correct, natural and free of spelling mistakes? Is it Nepali and not Hindi?
5. Does it follow every rule? Does the Facebook post match the video?

FACEBOOK POST AND DETAILS
${JSON.stringify({ lesson: story.lesson, suits: story.suits, notFor: story.notFor, numbers: story.numbers, post: story.post })}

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

/** Returns the first story that passes every check. Throws if none does. */
export async function writeStory(brief, ask = createAsk()) {
  // The first time a topic comes up, tell the idea we wrote for it. Later the AI thinks of new ones.
  const ours = brief.posted.some((p) => p.topicId === brief.topic.id) ? null : IDEAS[brief.topic.id];
  if (ours) {
    console.log(`Telling our own idea: ${ours.new}`);
    const story = await writeFrom(ours, brief, ask);
    if (story) return story;
  }
  const list = parse(await ask([{ role: 'user', content: ideasPrompt(brief) }], 1)).ideas;
  const ideas = (Array.isArray(list) ? list : []).filter((x) => x?.old && x.new);
  if (!ideas.length) throw new Error('No ideas came back, so nothing was posted.');
  const { scores } = parse(await ask([{ role: 'user', content: judgePrompt(ideas, brief) }], 0.2));
  const best = rankIdeas(ideas, scores).slice(0, IDEAS_TO_TRY);
  for (const idea of best) {
    console.log(`Trying the idea (${idea.points} of 60 points): ${idea.new}`);
    const story = await writeFrom(idea, brief, ask);
    if (story) return story;
  }
  throw new Error(`No story passed the checks for the best ${best.length} ideas, so nothing was posted.`);
}

/** Writes one idea, and sends it back with the problems until it passes. Returns null if it never does. */
async function writeFrom(idea, brief, ask) {
  const first = { role: 'user', content: storyPrompt({ ...brief, idea }) };
  let messages = [first];
  for (let n = 1; n <= ATTEMPTS; n++) {
    const answer = await ask(messages, 0.9);
    let story, problems;
    try {
      ({ story, problems } = checkStory(parse(answer), brief));
      for (const [part, events] of [['oldIdea', idea.oldEvents], ['newIdea', idea.newEvents]]) {
        if (events && story[part].beats.map((b) => b.event).join() !== events.join()) problems.push(`${part} must use exactly these events: ${events.join(', ')}`);
      }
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
  return null;
}
