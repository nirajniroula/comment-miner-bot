import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { config } from './config.mjs';
import { formatNumber } from './youtube.mjs';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { background: #0a0a0a; }
  body {
    background: #0a0a0a;
    color: #ffffff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .gold-glow-tr {
    position: absolute; top: -80px; right: -80px;
    width: 360px; height: 360px; border-radius: 50%;
    background: radial-gradient(circle, rgba(245,158,11,0.22) 0%, rgba(245,158,11,0) 70%);
    pointer-events: none;
  }
  .gold-glow-bl {
    position: absolute; bottom: -80px; left: -80px;
    width: 340px; height: 340px; border-radius: 50%;
    background: radial-gradient(circle, rgba(245,158,11,0.14) 0%, rgba(245,158,11,0) 70%);
    pointer-events: none;
  }
  .badge {
    display: inline-block;
    background: #F59E0B;
    color: #171717;
    padding: 8px 16px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 900;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    box-shadow: 0 6px 20px rgba(245,158,11,0.3);
  }
  .brand-footer {
    display: flex; flex-direction: column; align-items: center; gap: 6px;
    opacity: 0.65;
  }
  .brand-row {
    display: flex; align-items: center; gap: 10px;
    font-size: 24px; font-weight: 900; letter-spacing: -0.03em; color: #fff;
  }
  .brand-sub { font-size: 14px; color: #a3a3a3; font-weight: 600; }
`;

const BRAND_SVG = `<svg width="26" height="26" viewBox="0 0 24 24" fill="#F59E0B" xmlns="http://www.w3.org/2000/svg"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>`;

function buildGoldenCardHtml({ video, miner, comments }) {
  const subsPill = video.subscriberCount
    ? ` • ${formatNumber(video.subscriberCount)} subscribers`
    : '';

  const commentsHtml = comments
    .map(
      (c, i) => `
      <div class="comment-card">
        <div class="rank-circle">${i + 1}</div>
        <div class="comment-body">
          <div class="comment-meta">
            <span class="author">${escapeHtml(c.author)}</span>
            <span class="score-pill">${escapeHtml(miner.scoreLabel)}: ${c.feedback_score}</span>
          </div>
          <p class="comment-text">"${escapeHtml(c.text)}"</p>
        </div>
      </div>
    `,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${BASE_CSS}
  body { width: 1080px; padding: 36px; background: #050505; }
  .board {
    position: relative;
    width: 100%;
    background: #0a0a0a;
    border: 2px solid #262626;
    border-radius: 36px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    box-shadow: 0 24px 80px rgba(0,0,0,0.7);
  }
  .hero {
    position: relative;
    width: 100%;
    height: 410px;
    border-bottom: 1px solid #262626;
    overflow: hidden;
  }
  .hero img {
    position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  }
  .hero-overlay {
    position: absolute; inset: 0;
    background: linear-gradient(to top, rgba(180,134,0,0.92) 0%, rgba(10,10,10,0.68) 52%, rgba(0,0,0,0.2) 100%);
    display: flex; flex-direction: column; justify-content: flex-end;
    padding: 40px 48px;
  }
  .hero-title {
    margin-top: 14px;
    font-size: 34px; font-weight: 900; line-height: 1.2; color: #fff;
    text-shadow: 0 4px 16px rgba(0,0,0,0.65);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .hero-channel {
    margin-top: 10px;
    font-size: 20px; font-weight: 700; color: #f5f5f5;
    text-shadow: 0 2px 10px rgba(0,0,0,0.65);
  }
  .comments-wrap {
    position: relative; z-index: 2;
    padding: 42px 48px 28px;
    display: flex; flex-direction: column; gap: 24px;
  }
  .comment-card {
    background: rgba(23,23,23,0.92);
    border: 1px solid #2e2e2e;
    border-radius: 24px;
    padding: 28px 30px;
    display: flex; gap: 22px; align-items: flex-start;
  }
  .rank-circle {
    flex-shrink: 0;
    width: 54px; height: 54px; border-radius: 50%;
    background: linear-gradient(135deg, #262626, #141414);
    border: 1px solid #404040;
    display: flex; align-items: center; justify-content: center;
    font-size: 24px; font-weight: 900; color: #a3a3a3;
  }
  .comment-body { flex: 1; }
  .comment-meta {
    display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 12px;
  }
  .author { font-size: 19px; font-weight: 700; color: #a3a3a3; }
  .score-pill {
    background: rgba(245,158,11,0.14);
    border: 1px solid rgba(245,158,11,0.35);
    color: #F59E0B;
    font-size: 16px; font-weight: 800;
    padding: 6px 14px; border-radius: 10px;
    white-space: nowrap;
  }
  .comment-text {
    font-size: 25px; line-height: 1.48; font-weight: 500; color: #ffffff;
  }
  .footer-wrap { padding: 14px 48px 40px; position: relative; z-index: 2; }
</style>
</head>
<body>
  <div class="board" id="card-root">
    <div class="gold-glow-tr"></div>
    <div class="gold-glow-bl"></div>
    <div class="hero">
      ${video.thumbnailBase64 ? `<img src="${video.thumbnailBase64}" alt="" />` : ''}
      <div class="hero-overlay">
        <div><span class="badge">${escapeHtml(miner.badge)}</span></div>
        <h1 class="hero-title">${escapeHtml(video.title)}</h1>
        <p class="hero-channel">${escapeHtml(video.channelName)}${escapeHtml(subsPill)}</p>
      </div>
    </div>
    <div class="comments-wrap">${commentsHtml}</div>
    <div class="footer-wrap">
      <div class="brand-footer">
        <div class="brand-row">${BRAND_SVG} ${escapeHtml(config.brandName)}</div>
        <div class="brand-sub">${escapeHtml(config.brandTagline)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildReelHookSlideHtml({ video, miner, reelHook }) {
  const subsText = video.subscriberCount ? `${formatNumber(video.subscriberCount)} subs` : '';
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${BASE_CSS}
  body {
    width: 1080px; height: 1920px; position: relative; overflow: hidden;
    display: flex; flex-direction: column; justify-content: space-between;
    padding: 150px 72px 170px;
    background: radial-gradient(circle at 50% 20%, #241905 0%, #0a0a0a 65%);
  }
  .thumb-frame {
    position: relative; width: 100%; height: 540px;
    border-radius: 34px; overflow: hidden;
    border: 3px solid rgba(245,158,11,0.55);
    box-shadow: 0 24px 80px rgba(245,158,11,0.18);
  }
  .thumb-frame img { width: 100%; height: 100%; object-fit: cover; }
  .thumb-grad {
    position: absolute; inset: 0;
    background: linear-gradient(to top, rgba(10,10,10,0.85) 0%, transparent 55%);
  }
  .channel-chip {
    position: absolute; bottom: 26px; left: 26px;
    background: rgba(10,10,10,0.82);
    border: 1px solid rgba(255,255,255,0.2);
    padding: 12px 22px; border-radius: 999px;
    font-size: 24px; font-weight: 800; color: #fff;
  }
  .center-copy { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 28px; }
  .badge { font-size: 22px; padding: 12px 26px; border-radius: 12px; }
  .hook-text {
    font-size: 58px; font-weight: 900; line-height: 1.18; letter-spacing: -0.02em;
    color: #ffffff;
  }
  .video-title {
    font-size: 28px; font-weight: 600; color: #d4d4d4; line-height: 1.35;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
</style>
</head>
<body>
  <div class="gold-glow-tr"></div>
  <div class="gold-glow-bl"></div>
  <div class="thumb-frame">
    ${video.thumbnailBase64 ? `<img src="${video.thumbnailBase64}" alt="" />` : ''}
    <div class="thumb-grad"></div>
    <div class="channel-chip">${escapeHtml(video.channelName)}${subsText ? ` • ${escapeHtml(subsText)}` : ''}</div>
  </div>
  <div class="center-copy">
    <span class="badge">${escapeHtml(miner.badge)}</span>
    <h1 class="hook-text">${escapeHtml(reelHook)}</h1>
    <p class="video-title">${escapeHtml(video.title)}</p>
  </div>
  <div class="brand-footer">
    <div class="brand-row">${BRAND_SVG} ${escapeHtml(config.brandName)}</div>
    <div class="brand-sub">${escapeHtml(config.brandTagline)}</div>
  </div>
</body>
</html>`;
}

function buildReelCommentSlideHtml({ video, miner, comment, index, total }) {
  const dots = Array.from({ length: total })
    .map((_, i) => `<span class="dot ${i === index ? 'active' : ''}"></span>`)
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${BASE_CSS}
  body {
    width: 1080px; height: 1920px; position: relative; overflow: hidden;
    display: flex; flex-direction: column; justify-content: space-between;
    padding: 150px 72px 170px;
    background: radial-gradient(circle at 80% 15%, rgba(245,158,11,0.16) 0%, #0a0a0a 55%), #0a0a0a;
  }
  .top-bar {
    display: flex; flex-direction: column; align-items: center; gap: 18px; text-align: center;
  }
  .badge { font-size: 20px; padding: 10px 24px; border-radius: 12px; }
  .sub-context { font-size: 24px; font-weight: 700; color: #a3a3a3; }
  .golden-panel {
    background: linear-gradient(160deg, rgba(30,26,18,0.96) 0%, rgba(16,16,16,0.98) 100%);
    border: 2px solid rgba(245,158,11,0.45);
    border-radius: 40px;
    padding: 64px 56px;
    box-shadow: 0 30px 90px rgba(0,0,0,0.65), 0 0 60px rgba(245,158,11,0.12);
    display: flex; flex-direction: column; gap: 36px;
  }
  .panel-header {
    display: flex; justify-content: space-between; align-items: center; gap: 20px;
  }
  .rank-tag {
    font-size: 32px; font-weight: 900; color: #F59E0B;
    background: rgba(245,158,11,0.14);
    border: 1px solid rgba(245,158,11,0.35);
    padding: 10px 24px; border-radius: 16px;
  }
  .author { font-size: 28px; font-weight: 700; color: #d4d4d4; }
  .quote {
    font-size: 44px; line-height: 1.4; font-weight: 700; color: #ffffff;
  }
  .meter-wrap { display: flex; flex-direction: column; gap: 12px; }
  .meter-labels {
    display: flex; justify-content: space-between;
    font-size: 22px; font-weight: 800; color: #F59E0B; text-transform: uppercase; letter-spacing: 0.08em;
  }
  .meter-track {
    width: 100%; height: 18px; border-radius: 999px; background: #262626; overflow: hidden;
  }
  .meter-fill {
    height: 100%; border-radius: 999px;
    background: linear-gradient(90deg, #b48600, #F59E0B, #fde047);
    width: ${comment.feedback_score}%;
  }
  .dots { display: flex; justify-content: center; gap: 14px; margin-bottom: 18px; }
  .dot { width: 14px; height: 14px; border-radius: 50%; background: #333; }
  .dot.active { width: 42px; border-radius: 999px; background: #F59E0B; }
</style>
</head>
<body>
  <div class="gold-glow-tr"></div>
  <div class="gold-glow-bl"></div>
  <div class="top-bar">
    <span class="badge">${escapeHtml(miner.badge)}</span>
    <div class="sub-context">${escapeHtml(video.channelName)}</div>
  </div>
  <div class="golden-panel">
    <div class="panel-header">
      <span class="rank-tag">#${index + 1}</span>
      <span class="author">${escapeHtml(comment.author)}</span>
    </div>
    <p class="quote">"${escapeHtml(comment.text)}"</p>
    <div class="meter-wrap">
      <div class="meter-labels">
        <span>${escapeHtml(miner.scoreLabel)}</span>
        <span>${comment.feedback_score} / 100</span>
      </div>
      <div class="meter-track"><div class="meter-fill"></div></div>
    </div>
  </div>
  <div>
    <div class="dots">${dots}</div>
    <div class="brand-footer">
      <div class="brand-row">${BRAND_SVG} ${escapeHtml(config.brandName)}</div>
      <div class="brand-sub">${escapeHtml(config.brandTagline)}</div>
    </div>
  </div>
</body>
</html>`;
}

function buildReelCtaSlideHtml({ miner }) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${BASE_CSS}
  body {
    width: 1080px; height: 1920px; position: relative; overflow: hidden;
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    padding: 150px 80px; text-align: center; gap: 44px;
    background: radial-gradient(circle at 50% 45%, rgba(245,158,11,0.22) 0%, #0a0a0a 68%), #0a0a0a;
  }
  .cta-title { font-size: 72px; font-weight: 900; line-height: 1.12; color: #fff; }
  .cta-accent { color: #F59E0B; }
  .cta-sub { font-size: 34px; font-weight: 600; color: #d4d4d4; line-height: 1.4; max-width: 820px; }
  .pill {
    background: #F59E0B; color: #121212;
    font-size: 30px; font-weight: 900; padding: 22px 46px; border-radius: 999px;
    box-shadow: 0 16px 40px rgba(245,158,11,0.35);
  }
  .brand-row { font-size: 34px; }
</style>
</head>
<body>
  <span class="badge">${escapeHtml(miner.label)}</span>
  <h1 class="cta-title">Which comment <span class="cta-accent">won?</span></h1>
  <p class="cta-sub">Drop your pick in the comments &amp; follow for daily YouTube comment gems.</p>
  <div class="pill">Follow for Daily Mines ✨</div>
  <div class="brand-footer" style="margin-top: 30px; opacity: 0.9;">
    <div class="brand-row">${BRAND_SVG} ${escapeHtml(config.brandName)}</div>
    <div class="brand-sub">${escapeHtml(config.brandUrl || config.brandTagline)}</div>
  </div>
</body>
</html>`;
}

/**
 * Renders:
 * 1) output/golden-card.png (crisp Facebook Feed Golden Card)
 * 2) output/slides/*.png (1080x1920 vertical slides for Facebook Reels)
 */
export async function renderAssets({ video, miner, comments, reelHook }) {
  const slidesDir = path.join(config.outputDir, 'slides');
  await fs.rm(slidesDir, { recursive: true, force: true });
  await fs.mkdir(slidesDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });

    // 1. Render Golden Card PNG (Feed Photo)
    const goldenCardPath = path.join(config.outputDir, 'golden-card.png');
    await page.setViewportSize({ width: 1080, height: 1400 });
    await page.setContent(buildGoldenCardHtml({ video, miner, comments }), { waitUntil: 'load' });
    await page.screenshot({ path: goldenCardPath, fullPage: true, type: 'png' });

    // 2. Render 9:16 Vertical Reel Slides
    await page.setViewportSize({ width: 1080, height: 1920 });
    const slidePaths = [];

    const hookPath = path.join(slidesDir, 'slide-00-hook.png');
    await page.setContent(buildReelHookSlideHtml({ video, miner, reelHook }), { waitUntil: 'load' });
    await page.screenshot({ path: hookPath, type: 'png' });
    slidePaths.push({ path: hookPath, duration: 3.5 });

    for (let i = 0; i < comments.length; i++) {
      const slidePath = path.join(slidesDir, `slide-0${i + 1}-comment.png`);
      await page.setContent(
        buildReelCommentSlideHtml({
          video,
          miner,
          comment: comments[i],
          index: i,
          total: comments.length,
        }),
        { waitUntil: 'load' },
      );
      await page.screenshot({ path: slidePath, type: 'png' });
      slidePaths.push({ path: slidePath, duration: 5.0 });
    }

    const ctaPath = path.join(slidesDir, 'slide-99-cta.png');
    await page.setContent(buildReelCtaSlideHtml({ miner }), { waitUntil: 'load' });
    await page.screenshot({ path: ctaPath, type: 'png' });
    slidePaths.push({ path: ctaPath, duration: 3.0 });

    return { goldenCardPath, slidePaths };
  } finally {
    await browser.close();
  }
}
