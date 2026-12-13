// Renders story.html to ../../psyche-party-story.png (1080x1920).
const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const h = fs.readFileSync(__dirname + '/story.html', 'utf8').replace('__LOGO__', fs.readFileSync(__dirname + '/../reel/logo.svg', 'utf8'));
 fs.writeFileSync(__dirname + '/story.built.html', h);
 const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
 await p.goto('file://' + __dirname + '/story.built.html'); await p.waitForTimeout(800);
 await p.screenshot({ path: __dirname + '/../../psyche-party-story.png' }); await b.close(); fs.unlinkSync(__dirname + '/story.built.html'); })();
