# Background Music for Reels

Drop any royalty-free `.mp3`, `.m4a`, or `.wav` tracks into this folder (e.g., lo-fi beats, upbeat synth, chill hip-hop).

Each time the bot generates a Reel:
1. It picks a random audio file from `assets/music/`.
2. It trims/loops the audio to match the exact Reel length and applies a smooth fade-in/fade-out.
3. If this folder has no audio files yet, the bot automatically synthesizes a subtle warm ambient pad track via FFmpeg so your Reels always have clean audio out of the box.
