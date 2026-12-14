// Skapar bilder/dela.jpg (1200×630) och ikonerna ur verktyg/bilder.html. Kör: node verktyg/skapa-bilder.js
// Kräver Chromium + playwright-core (finns på Pi:n).
const path = require('path');
const { chromium } = require(path.join(process.env.HOME, '.local/lib/pw/node_modules/playwright-core'));
const ROT = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const url = 'file://' + path.join(__dirname, 'bilder.html');
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto(url + '?v=og'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(ROT, 'bilder/dela.jpg'), type: 'jpeg', quality: 86 });
  for (const [namn, px] of [['ikon-512.png', 512], ['ikon-192.png', 192], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
    const q = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: px / 512 });
    await q.goto(url + '?v=ikon'); await q.waitForTimeout(300);
    await q.screenshot({ path: path.join(ROT, 'bilder', namn) }); await q.close();
  }
  await b.close(); console.log('klart');
})();
