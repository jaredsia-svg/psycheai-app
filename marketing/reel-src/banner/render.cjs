// Renders banner.html to the 1200x600 picture shown with the party's link in Muse (11 Dec 2026, asked by Jared).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 600 }, deviceScaleFactor: 1 });
  await p.goto('file://' + __dirname + '/banner.html'); await p.waitForTimeout(400);
  await p.screenshot({ path: __dirname + '/../../psyche-party-open.jpg', type: 'jpeg', quality: 88 }); await b.close();
})();
