// Import this before anything from ../src. It points the shared bot code at ThokBook's own
// Page, so a ThokBook run can never post to Comment Miner's Page by accident.
// The Gemini key is shared with Comment Miner (GEMINI_API_KEY) and is used as it is.
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
env.FB_PAGE_ID = env.THOKBOOK_FB_PAGE_ID ?? '';
env.FB_PAGE_ACCESS_TOKEN = env.THOKBOOK_FB_PAGE_ACCESS_TOKEN ?? '';
env.AI_MODEL = env.THOKBOOK_AI_MODEL ?? '';
env.AI_BASE_URL = '';
env.DEEPSEEK_API_KEY = '';
env.OPENAI_API_KEY = '';

const here = path.dirname(fileURLToPath(import.meta.url));
const isTrue = (value, fallback) => (value || fallback).toLowerCase() === 'true';

export const settings = {
  dryRun: isTrue(env.DRY_RUN, 'true'),
  storyOnly: isTrue(env.STORY_ONLY, 'false'),
  allowSecondPost: isTrue(env.ALLOW_SECOND_POST, 'false'),
  topicId: env.TOPIC?.trim() || '',
  historyFile: path.join(here, 'posted.json'),
  fontsDir: path.join(here, 'fonts'),
  outputDir: path.join(here, '..', 'output', 'thokbook'),
};
