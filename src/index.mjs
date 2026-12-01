import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.mjs';
import { discoverPerfectVideo, fetchVideoComments, formatNumber } from './youtube.mjs';
import { pickPerfectMinerType, mineCommentsAndSeoCopy } from './ai.mjs';
import { renderAssets } from './render-cards.mjs';
import { renderReelVideo } from './render-reel.mjs';
import { publishFacebookPhoto, publishFacebookReel } from './facebook.mjs';

async function loadHistory() {
  try {
    const raw = await fs.readFile(config.historyFile, 'utf8');
    const data = JSON.parse(raw);
    return Array.isArray(data.posted) ? data : { posted: [] };
  } catch {
    return { posted: [] };
  }
}

async function saveHistory(history) {
  await fs.mkdir(path.dirname(config.historyFile), { recursive: true });
  await fs.writeFile(config.historyFile, JSON.stringify(history, null, 2) + '\n', 'utf8');
}

async function main() {
  console.log('=== Comment Miner Daily Bot ===');
  console.log(
    `Mode: ${config.dryRun ? 'DRY RUN (no FB publish)' : 'LIVE'} | Post Mode: ${config.postMode} | Subs: ${formatNumber(config.minSubscribers)}–${formatNumber(config.maxSubscribers)}`,
  );

  await fs.mkdir(config.outputDir, { recursive: true });

  // 1. Load posted history to prevent duplicates
  const history = await loadHistory();
  const postedIds = new Set(history.posted.map((p) => p.videoId));

  // 2. Discover a YouTube video with the target follower base
  console.log('\n[1/6] Discovering YouTube video...');
  const video = await discoverPerfectVideo(postedIds);
  console.log(
    `Found: "${video.title}" by ${video.channelName} (${video.subscriberCount ? formatNumber(video.subscriberCount) + ' subs' : 'subs hidden'}, ${formatNumber(video.commentCount)} comments)`,
  );

  // 3. Fetch & pre-filter comments
  console.log('\n[2/6] Fetching & filtering comments...');
  const comments = await fetchVideoComments(video.videoId);
  console.log(`Collected ${comments.length} clean candidate comments.`);
  if (comments.length === 0) {
    throw new Error('No clean comments found after filtering.');
  }

  // 4. AI chooses the best miner type for this video
  console.log('\n[3/6] Choosing perfect miner type...');
  const { miner, reason } = await pickPerfectMinerType(video, comments);
  console.log(`Selected Miner: ${miner.label} (${miner.id}) — ${reason}`);

  // 5. AI mines top comments + SEO captions & hashtags
  console.log('\n[4/6] Mining top comments & generating SEO captions...');
  const mined = await mineCommentsAndSeoCopy(video, miner, comments);
  console.log(`Extracted ${mined.comments.length} golden comments.`);

  // 6. Render Golden Card PNG + 9:16 Reel MP4
  console.log('\n[5/6] Rendering Golden Card PNG & 9:16 Reel...');
  const { goldenCardPath, slidePaths } = await renderAssets({
    video,
    miner,
    comments: mined.comments,
    reelHook: mined.reelHook,
  });

  let reelResult = null;
  if (config.postMode === 'both' || config.postMode === 'reel') {
    reelResult = await renderReelVideo(slidePaths);
    console.log(
      `Rendered Reel: ${reelResult.reelPath} (${reelResult.durationSec}s, audio: ${reelResult.musicUsed})`,
    );
  }
  console.log(`Rendered Golden Card: ${goldenCardPath}`);

  // Write metadata/captions summary to output/post.json
  const summaryPath = path.join(config.outputDir, 'post.json');
  const summary = {
    generatedAt: new Date().toISOString(),
    dryRun: config.dryRun,
    postMode: config.postMode,
    video: {
      videoId: video.videoId,
      url: video.url,
      title: video.title,
      channelName: video.channelName,
      subscriberCount: video.subscriberCount,
    },
    miner: { id: miner.id, label: miner.label, reason },
    reelHook: mined.reelHook,
    photoCaption: mined.photoCaption,
    reelCaption: mined.reelCaption,
    hashtags: mined.hashtags,
    comments: mined.comments,
    outputs: {
      goldenCardPath,
      reelPath: reelResult?.reelPath || null,
    },
  };
  await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2) + '\n', 'utf8');

  // 7. Publish to Facebook Page (if not DRY_RUN)
  if (config.dryRun) {
    console.log('\n[6/6] DRY_RUN=true — Skipping Facebook upload.');
    console.log('Preview your files in ./output/ (golden-card.png, reel.mp4, post.json).');
    return;
  }

  console.log('\n[6/6] Publishing to Facebook Page...');
  const fbResults = {};

  if (config.postMode === 'both' || config.postMode === 'photo') {
    fbResults.photo = await publishFacebookPhoto(goldenCardPath, mined.photoCaption);
    console.log(`Published Golden Card Photo! Post ID: ${fbResults.photo.postId}`);
  }

  if ((config.postMode === 'both' || config.postMode === 'reel') && reelResult?.reelPath) {
    fbResults.reel = await publishFacebookReel(reelResult.reelPath, mined.reelCaption);
    console.log(`Published Facebook Reel! Video ID: ${fbResults.reel.videoId}`);
  }

  // Record in history so we never repeat this video
  history.posted.unshift({
    videoId: video.videoId,
    title: video.title,
    channelName: video.channelName,
    minerId: miner.id,
    postedAt: new Date().toISOString(),
    fbPhotoId: fbResults.photo?.postId || null,
    fbReelId: fbResults.reel?.videoId || null,
  });
  // Keep last 500 entries
  history.posted = history.posted.slice(0, 500);
  await saveHistory(history);

  console.log('\nDone! History updated in data/posted.json.');
}

main().catch((err) => {
  console.error('\n[FATAL]', err);
  process.exit(1);
});
