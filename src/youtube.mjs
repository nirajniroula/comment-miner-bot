import { google } from 'googleapis';
import { config } from './config.mjs';

const DIRTY_WORDS_REGEX = /\b(fuck|shit|bitch|cunt|asshole|dick|cock|pussy|whore|slut|bastard)\b/i;

function getYouTubeClient() {
  if (!config.youtubeApiKey) {
    throw new Error('YOUTUBE_API_KEY is required.');
  }
  return google.youtube({ version: 'v3', auth: config.youtubeApiKey });
}

export function extractVideoId(url) {
  const match = url.match(/(?:v=|\/shorts\/|youtu\.be\/|\/embed\/)([0-9A-Za-z_-]{11})/);
  return match ? match[1] : null;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatNumber(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

async function fetchThumbnailBase64(thumbnailUrl) {
  if (!thumbnailUrl) return '';
  try {
    const res = await fetch(thumbnailUrl);
    if (!res.ok) return '';
    const buf = Buffer.from(await res.arrayBuffer());
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    return `data:${contentType};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}

async function enrichVideoDetails(youtube, videoItem, subscriberCount = null) {
  const snippet = videoItem.snippet || {};
  const stats = videoItem.statistics || {};
  const thumbnailUrl =
    snippet.thumbnails?.maxres?.url ||
    snippet.thumbnails?.standard?.url ||
    snippet.thumbnails?.high?.url ||
    '';

  const thumbnailBase64 = await fetchThumbnailBase64(thumbnailUrl);

  return {
    videoId: videoItem.id,
    url: `https://www.youtube.com/watch?v=${videoItem.id}`,
    title: snippet.title || 'Unknown YouTube Video',
    description: (snippet.description || '').slice(0, 600),
    channelId: snippet.channelId || '',
    channelName: snippet.channelTitle || 'Unknown Channel',
    subscriberCount,
    viewCount: Number(stats.viewCount || 0),
    commentCount: Number(stats.commentCount || 0),
    publishedAt: snippet.publishedAt || '',
    tags: Array.isArray(snippet.tags) ? snippet.tags.slice(0, 12) : [],
    thumbnailUrl,
    thumbnailBase64,
  };
}

/**
 * Discovers a random YouTube video whose channel fits the configured subscriber range
 * (default 100K - 5M), has enough comments, and has not been posted yet.
 */
export async function discoverPerfectVideo(postedVideoIds = new Set()) {
  const youtube = getYouTubeClient();

  // Direct override for testing a specific URL
  if (config.targetVideoUrl) {
    const videoId = extractVideoId(config.targetVideoUrl);
    if (!videoId) throw new Error(`Invalid TARGET_VIDEO_URL: ${config.targetVideoUrl}`);

    const res = await youtube.videos.list({
      part: ['snippet', 'statistics'],
      id: [videoId],
    });
    const item = res.data.items?.[0];
    if (!item) throw new Error(`Video not found: ${videoId}`);

    let subscriberCount = null;
    if (item.snippet?.channelId) {
      const chRes = await youtube.channels.list({
        part: ['statistics'],
        id: [item.snippet.channelId],
      });
      const subStr = chRes.data.items?.[0]?.statistics?.subscriberCount;
      if (subStr) subscriberCount = Number(subStr);
    }

    return enrichVideoDetails(youtube, item, subscriberCount);
  }

  const candidateItems = [];

  // 1. Optional curated channel IDs (very low quota: 1 unit per playlistItems call)
  if (config.channelIds.length > 0) {
    const pickedChannels = shuffle(config.channelIds).slice(0, 3);
    const chRes = await youtube.channels.list({
      part: ['contentDetails'],
      id: pickedChannels,
    });
    const videoIds = [];
    for (const ch of chRes.data.items || []) {
      const uploadsId = ch.contentDetails?.relatedPlaylists?.uploads;
      if (!uploadsId) continue;
      const plRes = await youtube.playlistItems.list({
        part: ['contentDetails'],
        playlistId: uploadsId,
        maxResults: 8,
      });
      for (const plItem of plRes.data.items || []) {
        const vid = plItem.contentDetails?.videoId;
        if (vid && !postedVideoIds.has(vid)) videoIds.push(vid);
      }
    }
    if (videoIds.length > 0) {
      const vidRes = await youtube.videos.list({
        part: ['snippet', 'statistics'],
        id: videoIds.slice(0, 50),
      });
      candidateItems.push(...(vidRes.data.items || []));
    }
  }

  // 2. Trending videos across configured regions (1 unit per region)
  const regions = shuffle(config.regions).slice(0, 2);
  for (const regionCode of regions) {
    const trendRes = await youtube.videos.list({
      part: ['snippet', 'statistics'],
      chart: 'mostPopular',
      regionCode,
      maxResults: 50,
    });
    candidateItems.push(...(trendRes.data.items || []));
  }

  // 3. Optional keyword search (100 units — only runs if YT_KEYWORDS is set)
  if (config.keywords.length > 0) {
    const kw = shuffle(config.keywords)[0];
    const publishedAfter = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const searchRes = await youtube.search.list({
      part: ['id'],
      q: kw,
      type: ['video'],
      order: 'viewCount',
      publishedAfter,
      maxResults: 20,
    });
    const ids = (searchRes.data.items || [])
      .map((i) => i.id?.videoId)
      .filter((id) => id && !postedVideoIds.has(id));
    if (ids.length > 0) {
      const vidRes = await youtube.videos.list({
        part: ['snippet', 'statistics'],
        id: ids,
      });
      candidateItems.push(...(vidRes.data.items || []));
    }
  }

  // Deduplicate & filter by comment count and posted history
  const seen = new Set();
  const eligibleVideos = candidateItems.filter((item) => {
    const id = item.id;
    if (!id || seen.has(id) || postedVideoIds.has(id)) return false;
    seen.add(id);

    const commentCount = Number(item.statistics?.commentCount || 0);
    if (commentCount < config.minComments) return false;
    return Boolean(item.snippet?.channelId);
  });

  if (eligibleVideos.length === 0) {
    throw new Error('No eligible videos found with enough comments. Try lowering MIN_COMMENTS.');
  }

  // Batch fetch channel subscriber counts (max 50 per API call)
  const uniqueChannelIds = [...new Set(eligibleVideos.map((v) => v.snippet.channelId))];
  const channelSubsMap = new Map();

  for (let i = 0; i < uniqueChannelIds.length; i += 50) {
    const batch = uniqueChannelIds.slice(i, i + 50);
    const chRes = await youtube.channels.list({
      part: ['statistics'],
      id: batch,
    });
    for (const ch of chRes.data.items || []) {
      if (!ch.statistics?.hiddenSubscriberCount && ch.statistics?.subscriberCount) {
        channelSubsMap.set(ch.id, Number(ch.statistics.subscriberCount));
      }
    }
  }

  // Filter by "perfect follower base"
  let perfectMatches = eligibleVideos.filter((v) => {
    const subs = channelSubsMap.get(v.snippet.channelId);
    if (subs == null) return false;
    return subs >= config.minSubscribers && subs <= config.maxSubscribers;
  });

  if (perfectMatches.length === 0) {
    console.warn(
      `No videos matched ${formatNumber(config.minSubscribers)}–${formatNumber(config.maxSubscribers)} subs. Falling back to closest match.`,
    );
    perfectMatches = eligibleVideos
      .filter((v) => channelSubsMap.has(v.snippet.channelId))
      .sort((a, b) => {
        const targetMid = (config.minSubscribers + config.maxSubscribers) / 2;
        const diffA = Math.abs(channelSubsMap.get(a.snippet.channelId) - targetMid);
        const diffB = Math.abs(channelSubsMap.get(b.snippet.channelId) - targetMid);
        return diffA - diffB;
      })
      .slice(0, 5);
  }

  const chosen = shuffle(perfectMatches)[0];
  const subs = channelSubsMap.get(chosen.snippet.channelId) ?? null;
  return enrichVideoDetails(youtube, chosen, subs);
}

/**
 * Fetches and pre-filters top-level comments for a YouTube video.
 */
export async function fetchVideoComments(videoId, maxComments = config.scanDepth) {
  const youtube = getYouTubeClient();
  const rawComments = [];
  let pageToken;

  while (rawComments.length < maxComments) {
    const res = await youtube.commentThreads.list({
      part: ['snippet'],
      videoId,
      maxResults: Math.min(100, maxComments - rawComments.length),
      order: 'relevance',
      pageToken,
    });

    const items = res.data.items || [];
    if (items.length === 0) break;

    for (const item of items) {
      const top = item.snippet?.topLevelComment?.snippet;
      if (!top?.textOriginal) continue;
      rawComments.push({
        author: top.authorDisplayName || 'Viewer',
        text: top.textOriginal.replace(/\s+/g, ' ').trim(),
        likes: Number(top.likeCount || 0),
      });
    }

    pageToken = res.data.nextPageToken;
    if (!pageToken) break;
  }

  // Pre-filter: clean language, readable card length (8–65 words, <= 340 chars)
  const filtered = rawComments.filter((c) => {
    const words = c.text.split(/\s+/).length;
    if (words < 8 || words > 65) return false;
    if (c.text.length > 340) return false;
    if (DIRTY_WORDS_REGEX.test(c.text)) return false;
    if (/https?:\/\//i.test(c.text)) return false;
    return true;
  });

  if (filtered.length < 5) {
    // Relax length constraint if strict filter left too few
    return rawComments
      .filter((c) => c.text.length >= 25 && c.text.length <= 420 && !DIRTY_WORDS_REGEX.test(c.text))
      .slice(0, 150);
  }

  return filtered;
}
