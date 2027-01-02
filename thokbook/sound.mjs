// Makes original music and sound effects, so there is no music licence to clear.
const RATE = 44100;
const TAU = 2 * Math.PI;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const MARIMBA = [[1, 1], [4, 0.25], [10, 0.05]], BELL = [[1, 1], [2.76, 0.5], [5.4, 0.2]], BASS = [[1, 1], [2, 0.3]];
const PATTERNS = [[0, 2, 1, 3, 2, 1, 3, 2], [0, 2, 3, 2, 1, 2, 3, 1], [0, 1, 2, 3, 2, 3, 1, 2], [3, 2, 1, 2, 0, 1, 2, 1]];

function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a 16-bit mono WAV file as a Buffer. */
export function soundtrack({ seconds, cues, music, seed }) {
  const total = Math.round(seconds * RATE), out = new Float64Array(total);
  const rng = random(seed);
  const add = (from, dur, gain, f) => {
    const start = Math.round(from * RATE), n = Math.round(dur * RATE);
    for (let i = 0; i < n && start + i < total; i++) if (start + i >= 0) out[start + i] += gain * f(i / RATE, dur);
  };
  const note = (from, freq, dur, decay, gain, parts = [[1, 1]]) => add(from, dur, gain, (t) =>
    parts.reduce((s, [k, a]) => s + a * Math.sin(TAU * freq * k * t) * Math.exp(-t * decay * Math.sqrt(k)), 0) * Math.min(1, t / 0.004) * Math.min(1, (dur - t) / 0.02));
  const sweep = (from, f0, f1, dur, gain) => add(from, dur, gain, (t) => Math.sin(TAU * (f0 * t + ((f1 - f0) * t * t) / (2 * dur))) * Math.sin((Math.PI * t) / dur));
  const noise = (from, dur, gain, shape) => { let last = 0; add(from, dur, gain, (t) => { last += (rng() * 2 - 1 - last) * shape.cut; return last * shape.level(t); }); };
  const kick = (from, gain) => add(from, 0.3, gain, (t) => Math.sin(TAU * (48 * t + 5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 13));

  // ---------- music: each video gets its own key, speed and pattern ----------
  const key = (seed >>> 3) % 7 - 3, step = [0.25, 0.235, 0.265][(seed >>> 6) % 3], pattern = PATTERNS[(seed >>> 8) % PATTERNS.length];
  const bar = step * 8;
  for (let k = 0; k * step < seconds; k++) {
    const t = k * step, part = music.find((m) => t >= m.from && t < m.to)?.type ?? 'bright', b = Math.floor(t / bar + 1e-6);
    if (part === 'hush') continue;
    if (part === 'uneasy') {
      const chord = [[57, 60, 64], [53, 57, 60]][b % 2].map((m) => m + key);
      if ([0, 3, 6].includes(k % 8)) note(t, hz(chord[Math.floor(k / 3) % 3]), 0.6, 7, 0.2, MARIMBA);
      if (k % 8 === 0) note(t, hz(chord[0] - 24), 1.6, 1.8, 0.22, BASS);
      if (k % 4 === 0) kick(t, 0.3);
    } else {
      const chord = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]][b % 4].map((m) => m + key);
      note(t, hz(chord[pattern[k % 8]] + 12), 0.6, 8, 0.17, MARIMBA);
      if (k % 4 === 0) { kick(t, 0.42); note(t, hz(chord[0] - 24), 0.9, 3, 0.24, BASS); }
      if (k % 2) noise(t, 0.05, 0.06, { cut: 0.95, level: (x) => Math.exp(-x * 90) });
    }
  }

  // ---------- effects ----------
  const play = {
    shutter: (t) => { for (let i = 0; i < 9; i++) noise(t + i * 0.05, 0.05, 0.3, { cut: 0.4, level: (x) => Math.exp(-x * 60) }); },
    pop: (t) => sweep(t, 320, 780, 0.11, 0.22),
    coin: (t) => { note(t, 1560, 0.35, 9, 0.12, BELL); note(t + 0.06, 2090, 0.4, 9, 0.1, BELL); },
    paper: (t) => noise(t, 0.14, 0.3, { cut: 0.7, level: (x) => Math.sin(Math.PI * Math.min(1, x / 0.14)) }),
    thud: (t) => note(t, 110, 0.22, 14, 0.3, [[1, 1], [2, 0.5], [3, 0.3]]),
    steps: (t) => { for (let i = 0; i < 6; i++) note(t + i * 0.17, 150 + (i % 2) * 30, 0.08, 40, 0.16); },
    truck: (t) => { add(t, 1.1, 0.16, (x, d) => Math.sign(Math.sin(TAU * 52 * x)) * 0.5 * Math.sin((Math.PI * x) / d)); for (const d of [1.15, 1.38]) { note(t + d, 392, 0.17, 1, 0.1, BASS); note(t + d, 494, 0.17, 1, 0.1, BASS); } },
    brush: (t) => { for (let i = 0; i < 4; i++) noise(t + i * 0.55, 0.42, 0.28, { cut: 0.5, level: (x) => Math.sin(Math.PI * Math.min(1, x / 0.42)) }); },
    drawer: (t) => { noise(t, 0.2, 0.4, { cut: 0.25, level: (x) => x / 0.2 }); note(t + 0.2, 1200, 0.5, 8, 0.1, BELL); },
    shock: (t) => { note(t, 150, 0.3, 8, 0.28, [[1, 1], [3, 0.5], [5, 0.3]]); note(t + 0.16, 113, 0.5, 6, 0.28, [[1, 1], [3, 0.5], [5, 0.3]]); },
    cricket: (t) => { for (const c of [0, 0.75, 1.5]) for (let i = 0; i < 4; i++) add(t + c + i * 0.055, 0.035, 0.09, (x, d) => Math.sin(TAU * 4300 * x) * Math.sin((Math.PI * x) / d)); },
    bell: (t) => [79, 84, 88].forEach((m, i) => note(t + i * 0.1, hz(m), 1.4, 3.5, 0.16, BELL)),
  };
  for (const cue of cues) play[cue.type](cue.at);

  let peak = 1e-9;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const fade = Math.round(0.4 * RATE), data = Buffer.alloc(44 + total * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + total * 2, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(total * 2, 40);
  for (let i = 0; i < total; i++) {
    const v = Math.tanh((out[i] / peak) * 1.2) * 0.8 * Math.min(1, (total - i) / fade);
    data.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return data;
}
