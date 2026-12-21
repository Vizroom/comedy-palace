// The rooms that changed on 2026-12-21: lobby, VIP room, buffet, artwork, shop drawing.
//   node verify/rooms.js "http://127.0.0.1:8898/" [outdir]
// Prints the card count, the captions, and how many images actually decoded in
// each room, at 390 and at 1440, and screenshots the top and the bottom of each.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const URL = process.argv[2] || 'http://127.0.0.1:8898/';
const OUT = process.argv[3] || '/tmp/rooms';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openRoom(page, label, phone) {
  if (phone) {
    await page.click('.cp-fab-toggle');
    await page.waitForFunction(() => document.body.classList.contains('cp-spaces-open'), { timeout: 5000 });
  }
  const h = await page.evaluateHandle(l => [...document.querySelectorAll('.cp-room-fab')]
    .find(x => x.textContent.trim().toUpperCase().includes(l)), label);
  const el = h.asElement();
  if (!el) throw new Error('no fab ' + label);
  await el.click();
  await page.waitForFunction(() => document.querySelector('.an-ov.open .cp-room'), { timeout: 8000 });
  await sleep(900);
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
  });
  const errs = [];
  for (const [tag, w, h, phone] of [['phone', 390, 844, true], ['desk', 1440, 900, false]]) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
    page.on('pageerror', e => errs.push(tag + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(tag + ' console: ' + m.text()); });
    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });

    for (const room of ['LOBBY', 'VIP ROOM', 'BUFFET', 'ART WORK', 'SHOP DRAWING']) {
      await openRoom(page, room, phone);
      // let the lazy images in the panel load
      await page.evaluate(async () => {
        const pn = document.querySelector('.an-ov.open .an-panel');
        pn.scrollTop = 0;
        await new Promise(r => setTimeout(r, 300));
      });
      await sleep(1200);
      const info = await page.evaluate(() => {
        const pn = document.querySelector('.an-ov.open .an-panel');
        const cards = [...pn.querySelectorAll('.cp-tilt')];
        const imgs = [...pn.querySelectorAll('img')];
        const loaded = imgs.filter(i => i.complete && i.naturalWidth > 0).length;
        const caps = [...pn.querySelectorAll('.cp-cap')].map(c => {
          const b = c.querySelector('b'), s = c.querySelector('small');
          return (b ? b.textContent : '') + ' :: ' + (s ? s.textContent : '');
        });
        const groups = [...pn.querySelectorAll('.cp-room-group')].map(g => g.textContent.trim());
        const dl = pn.querySelector('.cp-dlcard');
        return {
          head: pn.querySelector('.cp-room-head').innerText.replace(/\n+/g, ' / '),
          cards: cards.length, imgs: imgs.length, loaded, caps, groups,
          dl: dl ? dl.innerText.replace(/\n+/g, ' / ') : null
        };
      });
      await page.screenshot({ path: `${OUT}/${tag}-${room.split(' ')[0].toLowerCase()}-top.png` });
      await page.evaluate(() => { const pn = document.querySelector('.an-ov.open .an-panel'); pn.scrollTop = pn.scrollHeight; });
      await sleep(1200);
      await page.screenshot({ path: `${OUT}/${tag}-${room.split(' ')[0].toLowerCase()}-bottom.png` });
      console.log(`${tag} ${room}: cards=${info.cards} imgs=${info.imgs} loaded=${info.loaded} | ${info.head}`);
      console.log(`   groups ${JSON.stringify(info.groups)}`);
      console.log(`   captions ${JSON.stringify(info.caps)}`);
      if (info.dl) console.log(`   download ${info.dl}`);
      // close
      await page.evaluate(() => { const x = document.querySelector('.an-ov.open .an-x'); if (x) x.click(); });
      await sleep(700);
    }
    await page.close();
  }
  await browser.close();
  console.log('ERRORS', JSON.stringify(errs.slice(0, 8)));
})();
