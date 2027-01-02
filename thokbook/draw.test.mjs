// Checks that every frame is valid SVG and every sound can be made. It never opens a browser or makes a video.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE } from './example-story.mjs';
import { checkStory, OPTIONS } from './story.mjs';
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

test('every frame of the example is drawable', () => {
  const { story } = checkStory(copy(), { mentionApp: true });
  const show = direct(story);
  for (let n = 0; n < show.seconds * 30; n++) assertDrawable(show.frame(n / 30), `frame ${n}`);
  assert.ok(show.frame(0).includes(story.title), 'the title is in the cover frame');
  const end = show.frame(show.seconds - 0.1);
  for (const s of ['छिट्टै आउँदैछ', 'जित्यो', 'हार्\u200dयो']) assert.ok(end.includes(s), s);
  let begin = 0;
  for (const b of story.beats) {
    const svg = show.frame(begin + 0.5);
    for (const w of b.caption.split(' ')) assert.ok(svg.includes(w), `caption word ${w}`);
    begin += b.seconds;
  }
});

test('random mixes of every option can be drawn and heard', () => {
  let a = 1;
  const rnd = (n) => { a = (a * 48271) % 2147483647; return a % n; };
  const any = (name) => OPTIONS[name][rnd(OPTIONS[name].length)];
  for (let k = 0; k < 60; k++) {
    const s = copy({ title: `कथा ${'कखगघङचछ'[k % 7]}${'टठडढण'[k % 5]}`, goods: any('goods'), setting: any('setting') });
    for (const b of s.beats) {
      b.focus = any('focus'); b.music = any('music'); b.truck = { at: any('truckAt'), wants: any('truckWants') };
      let room = 4;
      for (const side of ['usual', 'creative']) {
        const customers = b.truck.at === side ? rnd(2) : rnd(room + 1);
        room -= customers;
        Object.assign(b[side], { mood: any('mood'), action: any('action'), thought: any('thought'), stock: rnd(13), cash: rnd(7), slips: rnd(7), customers, badge: rnd(2) ? 'घाटा' : '', sign: rnd(2) ? 'नयाँ दाम' : 'पुरानो दाम' });
      }
    }
    const show = direct(s);
    for (let t = 0; t < show.seconds; t += 0.21) assertDrawable(show.frame(t), `mix ${k} at ${t.toFixed(2)}`);
    for (const c of show.cues) assert.ok(c.at >= 0 && c.at < show.seconds + 0.01, `${c.type} at ${c.at}`);
    if (k % 12 === 0) {
      const wav = soundtrack(show);
      assert.equal(wav.length, 44 + Math.round(show.seconds * 44100) * 2);
      assert.ok(wav.subarray(44).some((v) => v !== 0));
    }
  }
});
