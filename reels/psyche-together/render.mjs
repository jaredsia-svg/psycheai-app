// Render reel.html to an MP4, frame by frame (node render.mjs [out.mp4] [--stills t1,t2,...]).
// Needs Playwright's Chromium and ffmpeg. Frames go to a temporary folder next to this file.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const stillsAt = args.includes('--stills') ? args[args.indexOf('--stills') + 1].split(',').map(Number) : null;
const out = resolve(args.find(a => a.endsWith('.mp4')) || join(here, 'psyche-together-reel.mp4'));
const FPS = 30;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await page.goto('file://' + join(here, 'reel.html') + '?render');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const duration = await page.evaluate(() => window.DURATION);

if (stillsAt) {
  for (const t of stillsAt) {
    await page.evaluate(t => window.seek(t), t);
    await page.screenshot({ path: join(here, `still-${t}.png`) });
  }
} else {
  const frames = join(here, '.frames');
  rmSync(frames, { recursive: true, force: true }); mkdirSync(frames);
  const n = Math.round(duration * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => window.seek(t), i / FPS);
    await page.screenshot({ path: join(frames, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  // The soundtrack (python3 audio.py) goes in when it's there, normalised to -14 LUFS for Instagram.
  const mix = join(here, 'audio', 'mix.wav');
  const audio = existsSync(mix) ? ['-i', mix, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest'] : [];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, 'f%04d.jpg'), ...audio,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', out]);
  rmSync(frames, { recursive: true, force: true });
  console.log('wrote', out, n, 'frames');
}
await browser.close();
