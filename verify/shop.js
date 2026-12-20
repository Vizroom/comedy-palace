const puppeteer = require('puppeteer-core');
const fs = require('fs');
const URL = process.argv[2] || 'http://127.0.0.1:8898/';
const OUT = process.argv[3] || '/tmp/shop';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openRoom(page, label, phone) {
  if (phone) {
    await page.click('.cp-fab-toggle');
    await page.waitForFunction(() => document.body.classList.contains('cp-spaces-open'), { timeout: 4000 });
  }
  const h = await page.evaluateHandle(l => [...document.querySelectorAll('.cp-room-fab')]
    .find(x => x.textContent.trim().toUpperCase().includes(l)), label);
  const el = h.asElement();
  if (!el) throw new Error('no fab ' + label);
  await el.click();
  await page.waitForFunction(() => document.querySelector('.an-ov.open .cp-room'), { timeout: 6000 });
  await sleep(600);
}

async function openSheet(page, i) {
  await page.evaluate(k => document.querySelector('.an-ov.open .cp-tilt[data-i="' + k + '"]').click(), i);
  await page.waitForFunction(() => {
    const el = document.querySelector('.cp-sheet.on');
    const im = el && el.querySelector('.cp-sheet-stage img');
    return im && im.complete && im.naturalWidth > 0;
  }, { timeout: 15000 });
  await sleep(700);
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
  });
  const errs = [];
  for (const [tag, vp] of [['phone', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
                           ['desk', { width: 1440, height: 900, deviceScaleFactor: 1 }]]) {
    const page = await browser.newPage();
    await page.setViewport(vp);
    page.on('pageerror', e => errs.push(tag + ': ' + e.message));
    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(1200);
    await openRoom(page, 'SHOP DRAWING', tag === 'phone');
    // wait for the three card images
    await page.waitForFunction(() => {
      const im = [...document.querySelectorAll('.an-ov.open .cp-tilt img')];
      return im.length === 3 && im.every(i => i.complete && i.naturalWidth > 0);
    }, { timeout: 15000 });
    await sleep(600);
    await page.screenshot({ path: `${OUT}/${tag}-cards.png` });
    const info = await page.evaluate(() => ({
      caps: [...document.querySelectorAll('.an-ov.open .cp-tilt .cp-cap')].map(c => c.textContent.trim()),
      sizes: [...document.querySelectorAll('.an-ov.open .cp-tilt img')].map(i => i.naturalWidth + 'x' + i.naturalHeight),
      dl: (document.querySelector('.an-ov.open .cp-dlcard') || {}).textContent
    }));
    log(tag, JSON.stringify(info));
    for (let i = 0; i < 3; i++) {
      if (i > 0) { await page.evaluate(() => document.querySelector('.cp-sheet [data-a="next"]').click()); await sleep(1400); }
      else { await openSheet(page, 0); }
      const st = await page.evaluate(() => {
        const el = document.querySelector('.cp-sheet.on');
        const im = el.querySelector('.cp-sheet-stage img');
        return { code: el.querySelector('.cp-sheet-code').textContent, title: el.querySelector('.cp-sheet-top b').textContent, count: el.querySelector('.cp-sheet-count').textContent, nat: im.naturalWidth + 'x' + im.naturalHeight, shown: Math.round(im.getBoundingClientRect().width) + 'x' + Math.round(im.getBoundingClientRect().height) };
      });
      log(tag, i, JSON.stringify(st));
      await page.screenshot({ path: `${OUT}/${tag}-sheet${i + 1}.png` });
    }
    await page.close();
  }
  log('errors', errs.length ? errs : 'none');
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
