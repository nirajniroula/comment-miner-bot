// ThokBook daily short: write a new story, animate it with our code, post it to the Facebook Page.
import { settings } from './env.mjs'; // must stay first
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../src/config.mjs';
import { pickTopic } from './topics.mjs';
import { postCaption, writeStory } from './story.mjs';
import { publishReel, waitUntilReady } from './publish.mjs';

const nepalDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(date);

async function main() {
  const now = new Date();
  const { posted } = JSON.parse(await fs.readFile(settings.historyFile, 'utf8'));
  const live = !settings.dryRun && !settings.storyOnly;
  console.log(`=== ThokBook daily short (${live ? 'LIVE' : settings.storyOnly ? 'story only' : 'dry run, nothing is posted'}) ===`);

  if (!config.geminiApiKey) throw new Error('THOKBOOK_GEMINI_API_KEY is missing.');
  if (live && !(config.fbPageId && config.fbPageAccessToken)) throw new Error('THOKBOOK_FB_PAGE_ID and THOKBOOK_FB_PAGE_ACCESS_TOKEN are needed to post.');
  if (live && !settings.allowSecondPost && posted[0] && nepalDay(new Date(posted[0].postedAt)) === nepalDay(now)) {
    console.log('A video was already posted today, so there is nothing to do.');
    return;
  }

  const brief = { ...pickTopic(posted, { topicId: settings.topicId, now }), posted };
  console.log(`[1/3] Writing a story. Topic: ${brief.topic.id}, business: ${brief.business}`);
  const story = await writeStory(brief);
  const caption = postCaption(story);
  await fs.mkdir(settings.outputDir, { recursive: true });
  await fs.writeFile(path.join(settings.outputDir, 'story.json'), `${JSON.stringify({ topicId: brief.topic.id, business: brief.business, story, caption }, null, 2)}\n`);
  console.log(`Story: ${story.title}\nLesson: ${story.lesson}\n\n${caption}\n`);
  if (settings.storyOnly) return;

  console.log('[2/3] Making the video...');
  const { renderVideo } = await import('./render.mjs');
  const video = await renderVideo(story, settings);
  console.log(`Made ${video.path} (${video.seconds} s, ${video.frames} frames)`);
  if (!live) return console.log('[3/3] Dry run: not posted.');

  console.log('[3/3] Posting to Facebook...');
  const videoId = await publishReel(video.path, caption);
  // Save at once, so a later problem can never lead to the same video being posted twice.
  posted.unshift({ postedAt: new Date().toISOString(), videoId, topicId: brief.topic.id, business: brief.business, title: story.title, lesson: story.lesson, mentionApp: story.mentionApp });
  await fs.writeFile(settings.historyFile, `${JSON.stringify({ posted: posted.slice(0, 500) }, null, 2)}\n`);
  console.log(`Facebook accepted the Reel (${videoId}). Status: ${await waitUntilReady(videoId)}`);
}

main().catch((err) => {
  console.error('\n[FAILED]', err);
  process.exit(1);
});
