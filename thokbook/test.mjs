// Checks the logic and the drawing code. It never opens a browser, makes a video or goes online.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE, IMPORT_EXAMPLE } from './example-story.mjs';
import { calculate, checkStory, numbersIn, postCaption, rankIdeas, writeStory } from './story.mjs';
import { IDEAS as OURS } from './ideas.mjs';
import { chooseStart, EVENTS } from './events.mjs';
import { pickTopic, TOPICS } from './topics.mjs';

const copy = (changes = {}) => ({ ...structuredClone(EXAMPLE), title: 'भीड कि दराज?', lesson: 'Count money received, not goods sent.', ...changes });
const problems = (story, options) => checkStory(story, options).problems.join('\n');

test('good stories pass', () => {
  assert.equal(problems(copy()), '');
  assert.equal(problems({ ...structuredClone(IMPORT_EXAMPLE), title: 'नमुना कि लट?', lesson: 'Samples show demand.' }), '');
});

test('the best idea comes first, and one weak side spoils an idea', () => {
  const ranked = rankIdeas([{ new: 'fresh but useless' }, { new: 'good all round' }, { new: 'not scored' }], [{ id: 1, fresh: 10, useful: 1, clear: 10 }, { id: 2, fresh: 7, useful: 7, clear: 7 }]);
  assert.deepEqual(ranked.map((x) => x.new), ['good all round', 'fresh but useless', 'not scored']);
  assert.equal(rankIdeas([{ new: 'a' }], 'broken')[0].points, 0);
});

test('bad stories are caught', () => {
  const change = (f) => { const s = copy(); f(s); return problems(s); };
  const old = (s) => s.oldIdea.beats, fresh = (s) => s.newIdea.beats;
  assert.match(problems(EXAMPLE), /too close to an earlier video/);
  assert.match(change((s) => { s.numbers.push({ value: 9000, meaning: 'sale', formula: '200 * 50' }); }), /is 10000, not 9000/);
  assert.match(change((s) => { s.newIdea.sign = 'नगदमा रु ५००'; }), /500 is shown/);
  assert.match(change((s) => { old(s)[1].line = 'एक दुई तीन चार पाँच छ सात आठ'; }), /at most 7 words/);
  assert.match(change((s) => { old(s)[1].line = 'भीड लाग्यो'; }), /at least 2 beats must have an empty line/);
  assert.match(change((s) => { old(s)[2].line = ''; }), /first and the last beat need a line/);
  assert.match(change((s) => { old(s)[1].line = 'sold'; }), /must be in Nepali/);
  assert.match(change((s) => { old(s)[2] = { event: 'customers_come', line: 'ग्राहक आए' }; }), /oldIdea must end with/);
  assert.match(change((s) => { fresh(s)[2] = { event: 'no_customers', line: 'ग्राहक आएनन्' }; }), /newIdea must end with/);
  assert.match(change((s) => { old(s)[1].event = 'sell_cash'; }), /cash box is not empty\. Both ideas/);
  assert.match(change((s) => { s.oldIdea.beats.shift(); }), /3 or 4 items[\s\S]*must be the first beat/);
  assert.match(change((s) => { s.post.body += ' thokbook.com'; }), /website address[\s\S]*ThokBook/);
  assert.ok(problems(null).length && problems({ oldIdea: { beats: [null, 3] }, newIdea: 4 }).length);
  assert.match(problems(copy(), { posted: [{ title: 'भीड कि दराज?', lesson: 'x' }] }), /title is too close/);
});

test('our code chooses a start that makes the story possible', () => {
  assert.deepEqual(checkStory(copy()).story.start, { goods: 'some', cash: 'none' });
  const s = copy({ start: { goods: 'none', cash: 'full' } }); // whatever the AI says about it is ignored
  assert.deepEqual(checkStory(s).story.start, { goods: 'some', cash: 'none' });
});

test('sums and Nepali numbers are read correctly', () => {
  assert.equal(calculate('200 * (50 - 10) / 4'), 2000);
  assert.equal(calculate('1,00,000 - 25,000'), 75000);
  for (const s of ['process.exit()', '2 +', '(2', '']) assert.ok(Number.isNaN(calculate(s)), s);
  assert.deepEqual(numbersIn('रु ५०,००० र 10%'), [50000, 10]);
});

const AGAIN = { ...pickTopic([]), posted: [{ topicId: pickTopic([]).topic.id, title: 'x', lesson: 'y' }] }; // its own idea is already used

test('every topic has its own idea, and its events can really happen', () => {
  assert.deepEqual(Object.keys(OURS).sort(), TOPICS.map((t) => t.id).sort());
  for (const [id, x] of Object.entries(OURS)) {
    const beats = (events) => events.map((event) => ({ event, line: 'क' }));
    for (const e of [...x.oldEvents, ...x.newEvents]) assert.ok(EVENTS[e], `${id}: ${e}`);
    assert.deepEqual(chooseStart({ title: id, oldIdea: { sign: 'क', beats: beats(x.oldEvents) }, newIdea: { sign: 'ख', beats: beats(x.newEvents) } }).problems, [], id);
    assert.ok(EVENTS[x.oldEvents.at(-1)].bad && EVENTS[x.newEvents.at(-1)].good, `${id}: wrong ending`);
    for (const n of [x.oldEvents, x.newEvents]) assert.ok(n.length >= 3 && n.length <= 4, id);
  }
});

test('our own idea is told first, with exactly its events', async () => {
  const brief = { ...pickTopic([], { topicId: 'due-date' }), posted: [] }, seen = [];
  const good = copy();
  good.newIdea.beats = [{ event: 'show_sign', line: 'अब मिति लेखेर दिएँ' }, { event: 'sell_udharo', line: '' }, { event: 'collect_udharo', line: 'भनेकै दिन पैसा आयो' }];
  const answers = [JSON.stringify(copy()), JSON.stringify(good), '{"approved":true}'];
  const story = await writeStory(brief, async (m) => { seen.push(m.at(-1).content); return answers.shift(); });
  assert.match(seen[0], /choose the payment date/);
  assert.match(seen[1], /newIdea must use exactly these events: show_sign, sell_udharo, collect_udharo/);
  assert.equal(story.newIdea.beats.length, 3);
});

const IDEAS = JSON.stringify({ ideas: [1, 2].map((n) => ({ old: `old ${n}`, fails: 'f', new: `new ${n}`, why: 'w', pictures: 'p' })) });
const SCORES = JSON.stringify({ scores: [{ id: 1, fresh: 2, useful: 9, clear: 9 }, { id: 2, fresh: 8, useful: 8, clear: 8 }] });

test('the bot writes the best idea, retries with the problems, then accepts a fixed story', async () => {
  const answers = [IDEAS, SCORES, 'not json', JSON.stringify(copy({ goods: 'gold' })), JSON.stringify(copy()), '{"approved":true}'];
  const seen = [];
  const story = await writeStory(AGAIN, async (m) => { seen.push(m.at(-1).content); return answers.shift(); });
  assert.equal(story.title, 'भीड कि दराज?');
  assert.match(seen[2], /- New: new 2/);
  assert.match(seen[4], /goods must be one of/);
});

test('it moves to the next idea, and accepts nothing when the editor always says no', async () => {
  const tried = new Set();
  await assert.rejects(writeStory(AGAIN, async (m) => {
    const text = m[0].content;
    if (text.includes('Think of 8')) return IDEAS;
    if (text.includes('hard to impress')) return SCORES;
    if (text.includes('strict editor')) return '{"approved":"yes"}';
    tried.add(text.match(/- New: (new \d)/)[1]);
    return JSON.stringify(copy());
  }), /nothing was posted/);
  assert.deepEqual([...tried], ['new 2', 'new 1']);
});

test('every topic is used before one repeats, and few are about udharo', () => {
  const posted = [], n = TOPICS.length;
  for (let d = 0; d < n * 3; d++) posted.unshift({ topicId: pickTopic(posted, { now: new Date(Date.UTC(2027, 0, 1 + d)) }).topic.id });
  for (let i = 0; i < n * 3; i += n) assert.equal(new Set(posted.slice(i, i + n).map((p) => p.topicId)).size, n);
  assert.ok(TOPICS.filter((t) => /udharo|credit/i.test(t.text)).length <= n / 10);
});

test('the post has the checklist and does not advertise ThokBook', () => {
  const text = postCaption(checkStory(copy()).story);
  assert.match(text, /आजै गर्नुस्:\n✅/);
  assert.doesNotMatch(text, /ThokBook|आउँदैछ/);
});
