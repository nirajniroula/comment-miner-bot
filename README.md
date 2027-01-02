# Comment Miner Daily Bot (Standalone)

A 100% standalone Node.js + GitHub Actions automation bot that runs daily to:

1. **Discover** a random trending/niche YouTube video whose channel matches your target follower base (default: **100K – 5M subscribers** and **300+ comments**), skipping any video already in `data/posted.json`.
2. **Pick the perfect Miner Type** automatically via AI (from your 9 miner categories: *Roast*, *Constructive Critic*, *Plot Twist*, *Prediction*, *Debate*, *Heartbreak*, *OG Fan*, *Simp*, *Reality Check*).
3. **Mine the top comments** and generate **SEO-friendly Facebook captions & hashtags** (separate optimized copy for Feed Photo & Reels).
4. **Render** both:
   - `output/golden-card.png` — High-res dark & gold **Golden Card** for Facebook Feed.
   - `output/reel.mp4` — **1080×1920 (9:16) Facebook Reel** with smooth crossfades + background music.
5. **Auto-publish** to your Facebook Page via the Meta Graph API (Photo + Reels) and commit `data/posted.json` back to GitHub so no video is ever repeated.

---

## 1. Host as Its Own GitHub Repository

Copy or move this folder anywhere outside your main app and initialize a fresh repo:

```bash
mv comment-miner-bot ../comment-miner-bot
cd ../comment-miner-bot
git init
git add .
git commit -m "Initial standalone comment miner bot"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/comment-miner-bot.git
git push -u origin main
```

---

## 2. Test Locally (Dry Run — No Facebook Posting)

Requires **Node.js 20+** and **FFmpeg** (`brew install ffmpeg` on macOS).

```bash
npm install
npm run install-browser
cp .env.example .env
# Add YOUTUBE_API_KEY and one AI key (GEMINI_API_KEY, DEEPSEEK_API_KEY, or OPENAI_API_KEY)
npm run dry-run
```

Inspect your generated outputs in `./output/`:
- `output/golden-card.png`
- `output/reel.mp4`
- `output/post.json` (SEO captions + hashtags)

> **Tip:** Drop 3–5 royalty-free `.mp3` tracks into `assets/music/` — the bot will randomly pick one for each Reel. If the folder is empty, it generates a subtle ambient pad automatically.

---

## 3. Set Up Facebook Page Token (One-Time)

1. Go to [developers.facebook.com](https://developers.facebook.com/) → **Create App** → choose **Other** → **Business**.
2. Open **Graph API Explorer**, select your app, click **Generate Access Token**, and grant:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
3. Exchange the short-lived User Token for a **Long-Lived User Token** in the Access Token Debugger (click **Extend Access Token**).
4. Query `GET /me/accounts` with that long-lived User Token — the `access_token` returned for your Page is a **never-expiring Page Access Token**, and the `id` is your `FB_PAGE_ID`.
   *(Because you're posting only to your own Page as the App Admin, you do not need public Meta App Review.)*

---

## 4. Configure GitHub Actions Secrets

In your new GitHub repo, go to **Settings → Secrets and variables → Actions → Secrets** and add:

| Secret | Required | Notes |
| :--- | :--- | :--- |
| `YOUTUBE_API_KEY` | Yes | YouTube Data API v3 key |
| `GEMINI_API_KEY` *(or `DEEPSEEK_API_KEY` / `OPENAI_API_KEY`)* | Yes (at least one) | Auto-detected in that order |
| `FB_PAGE_ID` | Yes (for live posting) | Your Facebook Page numeric ID |
| `FB_PAGE_ACCESS_TOKEN` | Yes (for live posting) | Never-expiring Page Access Token |

Optional **Repository Variables** (under the **Variables** tab):
- `POST_MODE`: `both` (default), `reel`, or `photo`
- `MIN_SUBSCRIBERS`: `100000`
- `MAX_SUBSCRIBERS`: `5000000`
- `YT_REGIONS`: `US,GB,CA,AU`
- `YT_KEYWORDS`: optional comma-separated niches (e.g. `tech review,movie trailer,gaming`)
- `YT_CHANNEL_IDS`: optional comma-separated YouTube channel IDs to prioritize
- `BRAND_URL`: your `comment-miner` URL for the CTA

Then go to **Actions → Daily Comment Miner Post → Run workflow** (try `dry_run: true` first to download and preview the generated Golden Card & Reel artifact right from GitHub!).

## ThokBook daily short

A second, separate bot in `thokbook/`. Once a day (5:30 PM Nepal time) the **ThokBook Daily Short** workflow:

1. Picks the topic used least recently and a way of thinking for the day. The first time a topic comes up, it tells our own idea from `ideas.mjs`. Later, Gemini suggests 8 ideas and scores them as an experienced wholesaler who is hard to impress. The best idea becomes a story plan in JSON: one owner, an old idea that fails and a new idea that works, built from the fixed actions in `events.mjs`. The text on screen is the narrator's voice, and some scenes have none.
2. Checks the plan (possible actions, sums, text length, Nepali, no repeats), then asks Gemini to review it as a strict editor. It tries up to 3 ideas, 3 times each. If no story passes, nothing is posted that day.
3. Draws and animates the plan with our own code (`kit.mjs`, `director.mjs`), and makes original music and sounds (`sound.mjs`).
4. Posts the Reel to the ThokBook Page and records it in `thokbook/posted.json`.

It needs `THOKBOOK_FB_PAGE_ID` and `THOKBOOK_FB_PAGE_ACCESS_TOKEN` in the `Bot Env` environment, and shares `GEMINI_API_KEY` with Comment Miner. It never uses the Comment Miner Page or its token.

To see a video without posting it, run the workflow by hand with `dry_run` on and download the `thokbook-short` file. `npm run thokbook:story` prints a story only. `npm run thokbook:test` runs the checks.
