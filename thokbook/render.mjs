// Photographs every frame in headless Chromium and joins them with the sound into an MP4.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { DEFS, H, W } from './kit.mjs';
import { direct } from './director.mjs';
import { soundtrack } from './sound.mjs';

const run = promisify(execFile);
const FPS = 30;
const PAGES = 4;

async function pageHtml(fontsDir) {
  const faces = await Promise.all([[400, 'Poppins-Regular.ttf'], [600, 'Poppins-SemiBold.ttf']].map(async ([weight, file]) =>
    `@font-face{font-family:P;font-weight:${weight};src:url(data:font/ttf;base64,${(await fs.readFile(path.join(fontsDir, file))).toString('base64')})}`));
  return `<!doctype html><meta charset="utf-8"><style>${faces.join('')}*{margin:0}body{background:#04170F}svg{display:block;font-family:P,sans-serif}</style>
<svg width="0" height="0" style="position:absolute">${DEFS}</svg><svg id="stage" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"></svg>`;
}

/** Draws one frame and shrinks any text that is wider than its sign. Runs inside the page. */
function draw(svg) {
  const stage = document.getElementById('stage');
  stage.innerHTML = svg;
  for (const el of stage.querySelectorAll('text[data-max]')) {
    const max = Number(el.dataset.max), width = el.getComputedTextLength();
    if (width > max) el.setAttribute('font-size', (Number(el.getAttribute('font-size')) * max) / width);
  }
}

export async function renderVideo(story, { outputDir, fontsDir }) {
  const show = direct(story), count = Math.round(show.seconds * FPS);
  const output = path.join(outputDir, 'reel.mp4');
  await fs.mkdir(outputDir, { recursive: true });
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'thokbook-'));
  const browser = await chromium.launch();
  try {
    const html = await pageHtml(fontsDir);
    let next = 0;
    await Promise.all(Array.from({ length: PAGES }, async () => {
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      await page.setContent(html);
      await page.evaluate(async () => {
        const fonts = await Promise.all(['400', '600'].map((w) => document.fonts.load(`${w} 40px P`, 'कA')));
        if (fonts.some((f) => !f.length)) throw new Error('The Poppins font did not load');
      });
      while (next < count) {
        const n = next++;
        await page.evaluate(draw, show.frame(n / FPS));
        await page.screenshot({ path: path.join(tmp, `f${String(n).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
      }
    }));
    const wav = path.join(tmp, 'sound.wav');
    await fs.writeFile(wav, soundtrack(show));
    await run('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%04d.jpg'), '-i', wav,
      '-vf', 'scale=out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19',
      '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-ac', '2', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', output]);
  } finally {
    await browser.close();
    await fs.rm(tmp, { recursive: true, force: true });
  }
  return { path: output, seconds: show.seconds, frames: count };
}
