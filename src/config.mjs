import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

function parseList(value, fallback = []) {
  if (!value) return fallback;
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseIntEnv(value, fallback) {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  dryRun: (process.env.DRY_RUN ?? 'true').toLowerCase() === 'true',
  postMode: (process.env.POST_MODE ?? 'both').toLowerCase(), // 'both' | 'reel' | 'photo'

  // YouTube
  youtubeApiKey: process.env.YOUTUBE_API_KEY ?? '',
  targetVideoUrl: process.env.TARGET_VIDEO_URL?.trim() || '',
  regions: parseList(process.env.YT_REGIONS, ['US', 'GB', 'CA', 'AU']),
  keywords: parseList(process.env.YT_KEYWORDS, []),
  channelIds: parseList(process.env.YT_CHANNEL_IDS, []),
  minSubscribers: parseIntEnv(process.env.MIN_SUBSCRIBERS, 100_000),
  maxSubscribers: parseIntEnv(process.env.MAX_SUBSCRIBERS, 5_000_000),
  minComments: parseIntEnv(process.env.MIN_COMMENTS, 300),
  scanDepth: parseIntEnv(process.env.SCAN_DEPTH, 400),
  topCommentsCount: Math.max(2, Math.min(5, parseIntEnv(process.env.TOP_COMMENTS_COUNT, 3))),

  // AI (auto-detects Gemini, DeepSeek, or OpenAI)
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  deepseekApiKey: process.env.DEEPSEEK_API_KEY ?? '',
  openaiApiKey: process.env.OPENAI_API_KEY ?? '',
  aiModel: process.env.AI_MODEL?.trim() || '',
  aiBaseUrl: process.env.AI_BASE_URL?.trim() || '',

  // Facebook Graph API
  fbPageId: process.env.FB_PAGE_ID ?? '',
  fbPageAccessToken: process.env.FB_PAGE_ACCESS_TOKEN ?? '',
  fbGraphVersion: process.env.FB_GRAPH_VERSION ?? 'v21.0',

  // Branding
  brandName: process.env.BRAND_NAME ?? 'Comments Miner',
  brandTagline: process.env.BRAND_TAGLINE ?? 'Dug up using AI',
  brandUrl: process.env.BRAND_URL ?? '',

  // Paths
  outputDir: path.join(ROOT_DIR, 'output'),
  musicDir: path.join(ROOT_DIR, 'assets', 'music'),
  historyFile: path.join(ROOT_DIR, 'data', 'posted.json'),
};

export function resolveAiProvider() {
  if (config.geminiApiKey) {
    return {
      provider: 'gemini',
      apiKey: config.geminiApiKey,
      baseURL: config.aiBaseUrl || 'https://generativelanguage.googleapis.com/v1beta/openai/',
      model: config.aiModel || 'gemini-3.1-flash-lite',
    };
  }
  if (config.deepseekApiKey) {
    return {
      provider: 'deepseek',
      apiKey: config.deepseekApiKey,
      baseURL: config.aiBaseUrl || 'https://api.deepseek.com/v1',
      model: config.aiModel || 'deepseek-chat',
    };
  }
  if (config.openaiApiKey) {
    return {
      provider: 'openai',
      apiKey: config.openaiApiKey,
      baseURL: config.aiBaseUrl || undefined,
      model: config.aiModel || 'gpt-4o-mini',
    };
  }
  throw new Error('No AI API key found. Set GEMINI_API_KEY, DEEPSEEK_API_KEY, or OPENAI_API_KEY.');
}
