import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { config } from './config.mjs';

const execFileAsync = promisify(execFile);

async function pickRandomMusicFile() {
  try {
    const files = await fs.readdir(config.musicDir);
    const audioFiles = files.filter((f) => /\.(mp3|m4a|mp4|wav|aac|ogg)$/i.test(f));
    if (audioFiles.length === 0) return null;
    const picked = audioFiles[Math.floor(Math.random() * audioFiles.length)];
    return path.join(config.musicDir, picked);
  } catch {
    return null;
  }
}

/**
 * Stitches 1080x1920 slide PNGs into an H.264/AAC 9:16 Facebook Reel MP4
 * with smooth crossfades and background music (or auto-synthesized ambient pad).
 */
export async function renderReelVideo(slidePaths) {
  const outputPath = path.join(config.outputDir, 'reel.mp4');
  const musicFile = await pickRandomMusicFile();
  const fadeDur = 0.45;

  const args = ['-y'];

  // Add each slide image as a looped video input
  for (const slide of slidePaths) {
    args.push('-loop', '1', '-t', String(slide.duration), '-i', slide.path);
  }

  // Compute total video duration accounting for crossfade overlaps
  const totalDuration =
    slidePaths.reduce((sum, s) => sum + s.duration, 0) - fadeDur * (slidePaths.length - 1);

  const audioInputIdx = slidePaths.length;
  if (musicFile) {
    args.push('-stream_loop', '-1', '-i', musicFile);
  } else {
    // Soft warm ambient chord (C major 9 drone, very gentle volume) so Reels always have valid AAC audio
    args.push(
      '-f',
      'lavfi',
      '-t',
      String(totalDuration),
      '-i',
      `aevalsrc=0.05*sin(2*PI*130.81*t)+0.04*sin(2*PI*196.00*t)+0.03*sin(2*PI*246.94*t)+0.02*sin(2*PI*293.66*t):s=44100:d=${totalDuration}`,
    );
  }

  // Build filter_complex: normalize each slide to 1080x1920 30fps, then chain xfade
  const filters = [];
  for (let i = 0; i < slidePaths.length; i++) {
    filters.push(
      `[${i}:v]scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#0a0a0a,fps=30,format=yuv420p,setsar=1[v${i}]`,
    );
  }

  let currentLabel = 'v0';
  let offset = slidePaths[0].duration - fadeDur;

  for (let i = 1; i < slidePaths.length; i++) {
    const nextLabel = i === slidePaths.length - 1 ? 'vout' : `xf${i}`;
    filters.push(
      `[${currentLabel}][v${i}]xfade=transition=fade:duration=${fadeDur}:offset=${offset.toFixed(2)}[${nextLabel}]`,
    );
    currentLabel = nextLabel;
    offset += slidePaths[i].duration - fadeDur;
  }

  // Trim audio + normalize loudness (for music files) + apply smooth fade-in and fade-out
  const fadeOutStart = Math.max(0, totalDuration - 1.2).toFixed(2);
  if (musicFile) {
    filters.push(
      `[${audioInputIdx}:a]silenceremove=start_periods=1:start_silence=0.1:start_threshold=-40dB,atrim=0:${totalDuration.toFixed(2)},asetpts=PTS-STARTPTS,loudnorm=I=-16:TP=-1.5:LRA=11,volume=0.45,afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.2[aout]`,
    );
  } else {
    filters.push(
      `[${audioInputIdx}:a]atrim=0:${totalDuration.toFixed(2)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.2,volume=0.35[aout]`,
    );
  }

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[vout]',
    '-map',
    '[aout]',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '22',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    '-shortest',
    outputPath,
  );

  await execFileAsync('ffmpeg', args, { maxBuffer: 10 * 1024 * 1024 });

  return {
    reelPath: outputPath,
    durationSec: Number(totalDuration.toFixed(1)),
    musicUsed: musicFile ? path.basename(musicFile) : 'synthesized-ambient',
  };
}
