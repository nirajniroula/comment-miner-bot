// Checks that every frame is valid SVG and every sound can be made. It never opens a browser or makes a video.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE } from './example-story.mjs';
import { checkStory, OPTIONS } from './story.mjs';
import { EVENTS, plan } from './events.mjs';
import { direct } from './director.mjs';
import { soundtrack } from './sound.mjs';

const copy = (changes = {}) => ({ ...structuredClone(EXAMPLE), title: 'भीड कि दराज?', lesson: 'Count money received, not goods sent.', ...changes });

/** Fails on broken numbers and on tags that are not closed. */
function assertDrawable(svg, label) {
  const broken = svg.search(/NaN|undefined|Infinity|\[object|false|null/);
  if (broken >= 0) assert.fail(`${label}: broken value near ${svg.slice(Math.max(0, broken - 60), broken + 20)}`);
  const open = [];
  for (const [, close, name, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (close) assert.equal(open.pop(), name, `${label}: tag mismatch`);
    else if (!self) open.push(name);
  }
  assert.deepEqual(open, [], `${label}: unclosed tags`);
}

const play = (show, label, step) => { for (let t = 0; t < show.seconds; t += step) assertDrawable(show.frame(t), `${label} at ${t.toFixed(2)}`); };

test('the example shows every line with its picture, and a steady logo', () => {
  const { story } = checkStory(copy());
  const show = direct(story);
  play(show, 'example', 1 / 30);
  assert.ok(show.seconds >= 24 && show.seconds <= 45, `${show.seconds} s`);
  assert.ok(show.frame(0).includes(story.title), 'the title is in the cover frame');
  let begin = 0;
  for (const s of plan(story).scenes) {
    const svg = show.frame(begin + s.seconds / 2);
    assert.ok(svg.includes(s.line), s.line);
    assert.ok(svg.includes('ThokBook') && !svg.includes('आउँदैछ'));
    begin += s.seconds;
  }
  const { scenes } = plan(story);
  assert.deepEqual(scenes.map((s) => [s.to.stock, s.to.cash, s.to.slips]), [[4, 0, 0], [4, 0, 0], [0, 0, 3], [0, 0, 3], [4, 0, 0], [0, 3, 0], [4, 1, 0]]);
});

test('every event can be drawn and heard, in both ideas', () => {
  let tried = 0;
  for (const event of Object.keys(EVENTS).filter((e) => e !== 'show_sign')) {
    // Try each start, alone and after a helpful event, until the event is possible.
    const before = ['customers_come', 'gives_sample', 'sell_udharo', 'sell_cash', 'machine_breaks', 'waste_piles', 'overbuy'];
    let found = 0;
    for (const goods of ['none', 'some', 'full']) for (const cash of ['none', 'some', 'full']) for (const first of before) {
      if (found >= 3) continue;
      const beats = [{ event: 'show_sign', line: 'क' }, { event: first, line: 'ख' }, { event, line: 'ग' }];
      const s = copy({ title: `${event} ${first}`, start: { goods, cash }, setting: OPTIONS.setting[tried % 4], goods: OPTIONS.goods[tried % 5], oldIdea: { sign: 'अ', beats }, newIdea: { sign: 'आ', beats } });
      if (plan(s).problems.length) continue;
      found++;
      const show = direct(s);
      play(show, s.title, 0.13);
      for (const c of show.cues) assert.ok(c.at >= 0 && c.at < show.seconds, `${c.type} at ${c.at}`);
      if (tried++ % 12 === 0) {
        const wav = soundtrack(show);
        assert.equal(wav.length, 44 + Math.round(show.seconds * 44100) * 2);
        assert.ok(wav.subarray(44).some((v) => v !== 0));
      }
    }
    assert.ok(found, `${event} can never happen`);
  }
});
