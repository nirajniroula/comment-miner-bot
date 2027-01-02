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

test('all 20 topics are used before one repeats', () => {
  const posted = [];
  for (let d = 0; d < 60; d++) posted.unshift({ topicId: pickTopic(posted, { now: new Date(Date.UTC(2027, 0, 1 + d)) }).topic.id });
  for (let i = 0; i < 60; i += 20) assert.equal(new Set(posted.slice(i, i + 20).map((p) => p.topicId)).size, TOPICS.length);
});

test('the post has the checklist and does not advertise ThokBook', () => {
  const text = postCaption(checkStory(copy()).story);
  assert.match(text, /आजै गर्नुस्:\n✅/);
  assert.doesNotMatch(text, /ThokBook|आउँदैछ/);
});
