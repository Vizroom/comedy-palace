// Opens one card in each changed room and reports the title/note the sheet viewer shows.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
fs.mkdirSync('/tmp/v-caps', { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'] });
  const URL = process.argv[2];
  for (const [tag, w, h, phone] of [['desk', 1440, 900, false], ['phone', 390, 844, true]]) {
    for (const [room, idx] of [['LOBBY', 12], ['ART WORK', 0], ['BUFFET', 2]]) {
      const p = await b.newPage();
      await p.setViewport({ width: w, height: h, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone });
      await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
      if (phone) {
        await p.evaluate(() => document.querySelector('.cp-fab-toggle').click());
        await sleep(500);
      }
      await p.evaluate(l => {
        const el = [...document.querySelectorAll('.cp-room-fab')].find(x => x.textContent.trim().toUpperCase().includes(l));
        el.click();
      }, room);
      await p.waitForFunction(() => document.querySelector('.an-ov.open .cp-room'), { timeout: 8000 });
      await sleep(1000);
      await p.evaluate(i => { [...document.querySelectorAll('.an-ov.open .an-panel .cp-tilt')][i].click(); }, idx);
      await sleep(1500);
      const info = await p.evaluate(() => {
        const sheet = document.querySelector('.cp-sheet'), lb = document.querySelector('#lbwrap .cp-lb');
        const top = document.querySelector('.cp-sheet-top'), note = document.querySelector('.cp-sheet-note');
        const img = (lb || sheet) ? (lb || sheet).querySelector('img') : null;
        return { sheet: !!sheet, lb: !!lb,
                 title: top ? top.innerText.replace(/\n+/g, ' / ') : (lb ? lb.innerText.replace(/\n+/g, ' / ').slice(0, 60) : null),
                 note: note ? note.innerText : null,
                 img: img ? { w: img.naturalWidth, h: img.naturalHeight } : null };
      });
      console.log(tag, room, 'card', idx + 1, JSON.stringify(info));
      await p.screenshot({ path: `/tmp/v-caps/${tag}-${room.split(' ')[0].toLowerCase()}-${idx + 1}.png` });
      await p.close();
    }
  }
  await b.close();
})();
