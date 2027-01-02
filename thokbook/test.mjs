// Checks the logic and the drawing code. It never opens a browser, makes a video or goes online.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE } from './example-story.mjs';
import { calculate, checkStory, numbersIn, postCaption, writeStory } from './story.mjs';
import { pickTopic, TOPICS } from './topics.mjs';

const copy = (changes = {}) => ({ ...structuredClone(EXAMPLE), title: 'भीड कि दराज?', lesson: 'Count money received, not goods sent.', ...changes });
const problems = (story, options) => checkStory(story, options).problems.join('\n');

test('a good story passes', () => assert.equal(problems(copy()), ''));

test('bad stories are caught', () => {
  const change = (f) => { const s = copy(); f(s); return problems(s); };
  assert.match(problems(EXAMPLE), /too close to an earlier video/);
  assert.match(change((s) => { s.numbers.push({ value: 9000, meaning: 'sale', formula: '200 * 50' }); }), /is 10000, not 9000/);
  assert.match(change((s) => { s.beats[1].usual.badge = 'रु ५०,०००'; }), /50000 is shown/);
  assert.match(change((s) => { s.beats[2].caption = 'एक दुई तीन चार पाँच छ सात आठ'; }), /at most 7 words/);
  assert.match(change((s) => { s.beats[4].usual.customers = 2; }), /more than 4 customers/);
  assert.match(change((s) => { s.beats[2].usual.customers = 2; s.beats[2].creative.customers = 1; }), /where the truck stops/);
  assert.match(change((s) => { s.post.body += ' thokbook.com'; }), /website address[\s\S]*ThokBook/);
  assert.match(change((s) => { s.beats[0].seconds = 7; s.beats[1].seconds = 7; }), /24 to 32/);
  assert.match(change((s) => { s.beats[0].usual.mood = 'angry'; }), /mood must be one of/);
  assert.match(change((s) => { s.beats[3].caption = ''; }), /caption is missing/);
  assert.match(change((s) => { s.beats[1].creative.cash = 5; }), /focuses on usual, so creative's stock/);
  assert.match(change((s) => { s.beats[5].usual.mood = 'happy'; }), /usual owner is the loser/);
  assert.match(change((s) => { s.beats[5].creative.cash = 0; }), /must have more cash/);
  assert.ok(problems(null).length && problems({ beats: [null, 3] }).length);
  assert.match(problems(copy(), { posted: [{ title: 'भीड कि दराज?', lesson: 'x' }] }), /title is too close/);
});

test('sums and Nepali numbers are read correctly', () => {
  assert.equal(calculate('200 * (50 - 10) / 4'), 2000);
  assert.equal(calculate('1,00,000 - 25,000'), 75000);
  for (const s of ['process.exit()', '2 +', '(2', '']) assert.ok(Number.isNaN(calculate(s)), s);
  assert.deepEqual(numbersIn('रु ५०,००० र 10%'), [50000, 10]);
});

test('the bot retries with the problems, then accepts a fixed story', async () => {
  const answers = ['not json', JSON.stringify(copy({ goods: 'gold' })), JSON.stringify(copy()), '{"approved":false,"problems":["unclear twist"]}', JSON.stringify(copy()), '{"approved":true}'];
  const seen = [];
  const story = await writeStory({ ...pickTopic([]), posted: [] }, async (m) => { seen.push(m.at(-1).content); return answers.shift(); });
  assert.equal(story.title, 'भीड कि दराज?');
  assert.match(seen[2], /goods must be one of/);
  assert.match(seen[4], /unclear twist/);
});

test('nothing is accepted when the editor always says no', async () => {
  await assert.rejects(writeStory({ ...pickTopic([]), posted: [] }, async (m) => (m[0].content.includes('strict editor') ? '{"approved":"yes"}' : JSON.stringify(copy()))), /nothing was posted/);
});

test('topics rotate and ThokBook appears in at most 1 of 4 videos', () => {
  const posted = [];
  for (let d = 0; d < 60; d++) {
    const { topic, mentionApp } = pickTopic(posted, { now: new Date(Date.UTC(2027, 0, 1 + d)) });
    posted.unshift({ topicId: topic.id, mentionApp });
  }
  for (let i = 0; i < 60; i += 20) assert.equal(new Set(posted.slice(i, i + 20).map((p) => p.topicId)).size, TOPICS.length);
  for (let i = 0; i + 4 <= 60; i++) assert.ok(posted.slice(i, i + 4).filter((p) => p.mentionApp).length <= 1);
});

test('the caption has the checklist, and names ThokBook only when asked', () => {
  const { story } = checkStory(copy());
  assert.match(postCaption(story), /आजै गर्नुस्:\n✅/);
  assert.doesNotMatch(postCaption(story), /ThokBook/);
  assert.match(postCaption({ ...story, mentionApp: true }), /ThokBook छिट्टै/);
});
