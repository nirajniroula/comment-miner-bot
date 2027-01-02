// Posts a Reel to the ThokBook Page. The caption goes in the request body, because a Nepali
// caption becomes very long when it is put in a web address (as ../src/facebook.mjs does).
import fs from 'node:fs/promises';
import { config } from '../src/config.mjs';

const graph = (endpoint) => `https://graph.facebook.com/${config.fbGraphVersion}/${endpoint}`;

async function call(step, url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error || data.success === false) {
    throw new Error(`Facebook ${step} failed (${res.status}): ${JSON.stringify(data.error ?? data)}`);
  }
  return data;
}

const post = (step, fields) => call(step, graph(`${config.fbPageId}/video_reels`), {
  method: 'POST',
  body: new URLSearchParams({ access_token: config.fbPageAccessToken, ...fields }),
});

export async function publishReel(file, description) {
  const video = await fs.readFile(file);
  const { video_id: videoId, upload_url: uploadUrl } = await post('start', { upload_phase: 'start' });
  if (!videoId || !uploadUrl) throw new Error('Facebook start failed: no upload address was returned');
  await call('upload', uploadUrl, {
    method: 'POST',
    headers: { Authorization: `OAuth ${config.fbPageAccessToken}`, offset: '0', file_size: String(video.byteLength), 'Content-Type': 'application/octet-stream' },
    body: video,
  });
  await post('publish', { upload_phase: 'finish', video_id: videoId, video_state: 'PUBLISHED', description });
  return videoId;
}

/** Facebook processes the video after accepting it. Returns 'ready', or 'processing' if it is still busy after 5 minutes. */
export async function waitUntilReady(videoId, { tries = 20, pauseMs = 15_000 } = {}) {
  for (let i = 0; i < tries; i++) {
    const { status } = await call('status check', graph(`${videoId}?fields=status`), { headers: { Authorization: `Bearer ${config.fbPageAccessToken}` } });
    if (status?.video_status === 'ready') return 'ready';
    if (status?.video_status === 'error') throw new Error(`Facebook could not process the video: ${JSON.stringify(status)}`);
    await new Promise((r) => setTimeout(r, pauseMs));
  }
  return 'processing';
}
