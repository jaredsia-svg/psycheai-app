const { chromium } = require('playwright');
const { spawn } = require('child_process');
(async () => {
  const mode = process.argv[2] || 'stills';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await p.goto('file://' + __dirname + '/reel.built.html');
  await p.waitForTimeout(500);
  if (mode === 'stills') {
    for (const t of (process.argv[3] || '2,4,6,10.4,12.2,16.3,17.4,20.4,22.3,24.6').split(',').map(Number)) {
      await p.evaluate(t => render(t), t);
      await p.screenshot({ path: __dirname + '/still-' + t + '.png' });
    }
  } else {
    const fps = 30, dur = 37.4;
    const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', '-i', __dirname + '/audio.wav', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', __dirname + '/psyche-party-how-to-play.mp4'], { stdio: ['pipe', 'ignore', 'inherit'] });
    for (let i = 0; i < fps * dur; i++) {
      await p.evaluate(t => render(t), i / fps);
      const buf = await p.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await b.close();
})();
