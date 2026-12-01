import OpenAI from 'openai';
import { config, resolveAiProvider } from './config.mjs';
import { MINER_TYPES, getMinerById } from './miners.mjs';

function createAiClient() {
  const { apiKey, baseURL, model, provider } = resolveAiProvider();
  const client = new OpenAI({
    apiKey,
    maxRetries: 5,
    ...(baseURL ? { baseURL } : {}),
  });
  return { client, model, provider };
}

async function createCompletionWithRetry(client, params, attempts = 4) {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await client.chat.completions.create(params);
    } catch (err) {
      const status = err?.status;
      const retryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!retryable || i === attempts) throw err;
      const delayMs = 3000 * i;
      console.warn(`AI returned ${status}, retrying in ${delayMs / 1000}s (attempt ${i}/${attempts})...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

function parseJsonSafe(raw) {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Uses AI to pick the single best miner type for a given video & sample of comments.
 */
export async function pickPerfectMinerType(video, comments) {
  const { client, model } = createAiClient();
  const sample = comments.slice(0, 35);

  const minerMenu = MINER_TYPES.map((m) => `- "${m.id}" (${m.label}): ${m.instructions}`).join('\n');

  const prompt = `
You are a viral social media strategist choosing the single most entertaining comment-mining angle for a YouTube video.

Video Title: ${video.title}
Channel: ${video.channelName}
Description snippet: ${video.description.slice(0, 300)}

Available Miner Types:
${minerMenu}

Sample Viewer Comments:
${sample.map((c, i) => `${i + 1}. ${c.author}: ${c.text}`).join('\n')}

Pick the ONE miner type ID that will produce the most engaging, shareable, high-retention social media post and Reel for this specific video's comment section.

Return strictly valid JSON:
{
  "minerId": "one of the exact IDs above",
  "reason": "one short sentence explaining why this miner fits this video best"
}
`.trim();

  const response = await createCompletionWithRetry(client, {
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.4,
    response_format: { type: 'json_object' },
  });

  const parsed = parseJsonSafe(response.choices[0]?.message?.content || '{}');
  const miner = getMinerById(parsed.minerId);
  return {
    miner,
    reason: parsed.reason || `Best match for ${video.title}`,
  };
}

/**
 * Extracts top comments for the chosen miner type + generates SEO-friendly
 * Facebook Photo caption, Reels caption, hashtags, and Reel intro hook.
 */
export async function mineCommentsAndSeoCopy(video, miner, comments, targetCount = config.topCommentsCount) {
  const { client, model } = createAiClient();
  const pool = [...comments]
    .sort((a, b) => (b.likes || 0) - (a.likes || 0))
    .slice(0, 120);

  const brandLine = config.brandUrl
    ? `Mention "${config.brandName}" (${config.brandUrl}) naturally once at the end as a subtle CTA.`
    : `Mention "${config.brandName}" naturally once at the end as a subtle CTA.`;

  const prompt = `
You are an expert viral content curator and Facebook SEO copywriter.

Video Context:
- Title: ${video.title}
- Channel: ${video.channelName}
- Video Tags: ${video.tags.join(', ') || 'None'}
- Description: ${video.description.slice(0, 400)}

Selected Miner Category: ${miner.label} (${miner.badge})
Extraction Rule: ${miner.instructions}

Candidate YouTube Comments:
${pool.map((c, i) => `[${i + 1}] Author: ${c.author} | Likes: ${c.likes} | Comment: ${c.text}`).join('\n')}

Your tasks:
1. Pick the best ${targetCount} unique comments that strongly match "${miner.label}".
   - Ignore generic praise ("great video", "first") and spam.
   - Keep each comment faithful to the original wording (trim only if > 260 chars, without changing meaning).
   - Score each from 75 to 99 on "${miner.scoreLabel}".
2. Write a punchy 1-line "reelHook" (max 95 characters) for the opening slide of a 9:16 Reel (e.g. "We mined 400 comments on [Channel] — these ${miner.hookPhrase} are wild").
3. Write an SEO-friendly Facebook Photo post caption ("photoCaption"):
   - Strong scroll-stopping first line (third-person framing about the ${miner.label} found on ${video.channelName}'s video).
   - 2-3 short readable lines summarizing why viewers reacted this way (include natural keywords from the video title and creator name).
   - A direct engagement question to spark Facebook comments ("Which one do you agree with most? 👇").
   - ${brandLine}
   - End with 8–12 relevant, high-discovery SEO hashtags (creator name, video topic, niche, and #YouTubeComments).
4. Write a concise Facebook Reels caption ("reelCaption"):
   - 1–2 punchy lines + engagement question + 6–8 targeted SEO hashtags.

Return strictly valid JSON with this exact schema:
{
  "reelHook": "string",
  "photoCaption": "string",
  "reelCaption": "string",
  "hashtags": ["#Tag1", "#Tag2"],
  "comments": [
    { "author": "@username", "text": "comment text", "feedback_score": 94 }
  ]
}
`.trim();

  const response = await createCompletionWithRetry(client, {
    model,
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.55,
    response_format: { type: 'json_object' },
  });

  const parsed = parseJsonSafe(response.choices[0]?.message?.content || '{}');
  const extracted = Array.isArray(parsed.comments) ? parsed.comments.slice(0, targetCount) : [];

  if (extracted.length === 0) {
    throw new Error('AI returned 0 comments for this video.');
  }

  return {
    reelHook:
      parsed.reelHook ||
      `We mined ${comments.length} comments on ${video.channelName}'s video — ${miner.badge}!`,
    photoCaption: parsed.photoCaption || `${miner.badge} from ${video.channelName}'s video.`,
    reelCaption: parsed.reelCaption || `${miner.badge} from ${video.channelName}'s video!`,
    hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : [],
    comments: extracted.map((c) => ({
      author: String(c.author || 'Viewer').startsWith('@') ? String(c.author) : `@${c.author}`,
      text: String(c.text || '').trim(),
      feedback_score: Math.max(1, Math.min(100, Number(c.feedback_score) || 88)),
    })),
  };
}
