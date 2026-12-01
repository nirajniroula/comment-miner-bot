import fs from 'node:fs/promises';
import { config } from './config.mjs';

function assertFacebookConfig() {
  if (!config.fbPageId || !config.fbPageAccessToken) {
    throw new Error('FB_PAGE_ID and FB_PAGE_ACCESS_TOKEN are required when DRY_RUN=false.');
  }
}

function graphUrl(endpoint) {
  return `https://graph.facebook.com/${config.fbGraphVersion}/${endpoint}`;
}

/**
 * Publishes a Golden Card PNG image post to a Facebook Page.
 */
export async function publishFacebookPhoto(imagePath, caption) {
  assertFacebookConfig();
  const buffer = await fs.readFile(imagePath);

  const form = new FormData();
  form.append('source', new Blob([buffer], { type: 'image/png' }), 'golden-card.png');
  form.append('caption', caption);
  form.append('published', 'true');
  form.append('access_token', config.fbPageAccessToken);

  const res = await fetch(graphUrl(`${config.fbPageId}/photos`), {
    method: 'POST',
    body: form,
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(`Facebook Photo upload failed: ${JSON.stringify(data.error || data)}`);
  }

  return {
    id: data.id,
    postId: data.post_id || data.id,
  };
}

/**
 * Publishes a 9:16 MP4 video as a Facebook Page Reel using Meta's 3-step Reels Publishing API.
 */
export async function publishFacebookReel(videoPath, description) {
  assertFacebookConfig();
  const videoBuffer = await fs.readFile(videoPath);
  const fileSize = videoBuffer.byteLength;

  // Step 1: Initialize Reel upload session
  const startRes = await fetch(graphUrl(`${config.fbPageId}/video_reels`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      upload_phase: 'start',
      access_token: config.fbPageAccessToken,
    }),
  });

  const startData = await startRes.json();
  if (!startRes.ok || !startData.video_id || !startData.upload_url) {
    throw new Error(`Facebook Reel start failed: ${JSON.stringify(startData)}`);
  }

  const { video_id: videoId, upload_url: uploadUrl } = startData;

  // Step 2: Upload MP4 binary to rupload.facebook.com
  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${config.fbPageAccessToken}`,
      offset: '0',
      file_size: String(fileSize),
      'Content-Type': 'application/octet-stream',
    },
    body: videoBuffer,
  });

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || uploadData.success === false) {
    throw new Error(`Facebook Reel binary upload failed: ${JSON.stringify(uploadData)}`);
  }

  // Step 3: Finalize & publish Reel
  const finishParams = new URLSearchParams({
    access_token: config.fbPageAccessToken,
    video_id: videoId,
    upload_phase: 'finish',
    video_state: 'PUBLISHED',
    description,
  });

  const finishRes = await fetch(graphUrl(`${config.fbPageId}/video_reels?${finishParams}`), {
    method: 'POST',
  });

  const finishData = await finishRes.json();
  if (!finishRes.ok || finishData.error) {
    throw new Error(`Facebook Reel publish failed: ${JSON.stringify(finishData.error || finishData)}`);
  }

  return {
    videoId,
    success: Boolean(finishData.success ?? true),
    postId: finishData.post_id || videoId,
  };
}
