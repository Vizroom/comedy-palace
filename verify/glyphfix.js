const puppeteer = require('puppeteer-core');
const fs = require('fs');
const URL = process.argv[2] || 'http://127.0.0.1:8898/';
const OUT = process.argv[3] || '/tmp/glyph';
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
  await sleep(500);
}

async function cardShot(page, i, name) {
  await page.evaluate(k => {
    const b = document.querySelector('.an-ov.open .cp-tilt[data-i="' + k + '"]');
    b.scrollIntoView({ block: 'center' });
  }, i);
  await page.waitForFunction(k => {
    const b = document.querySelector('.an-ov.open .cp-tilt[data-i="' + k + '"]');
    const im = b && b.querySelector('img');
    return im && im.complete && im.naturalWidth > 0;
  }, { timeout: 8000 }, i);
  await sleep(700);
  await page.screenshot({ path: `${OUT}/${name}-card.png` });
}

async function openSheet(page, i) {
  await page.evaluate(k => document.querySelector('.an-ov.open .cp-tilt[data-i="' + k + '"]').click(), i);
  await page.waitForFunction(() => {
    const el = document.querySelector('.cp-sheet.on');
    return el && el.querySelector('.cp-sheet-stage img').complete && el.querySelector('.cp-sheet-stage img').naturalWidth > 0;
  }, { timeout: 15000 });
  await sleep(600);
}

async function geo(page) {
  return page.evaluate(() => {
    const st = document.querySelector('.cp-sheet-stage').getBoundingClientRect();
    const im = document.querySelector('.cp-sheet-stage img');
    const m = new DOMMatrixReadOnly(getComputedStyle(im).transform);
    return { sw: st.width, sh: st.height, stx: st.left, sty: st.top, iw: parseFloat(im.style.width), nw: im.naturalWidth, nh: im.naturalHeight, tx: m.e, ty: m.f };
  });
}

async function zoomShot(page, name, px, py, steps, clipW, clipH) {
  const g0 = await geo(page);
  const cx = g0.stx + g0.sw / 2, cy = g0.sty + g0.sh / 2;
  for (let k = 0; k < steps; k++) {
    await page.evaluate(() => document.querySelector('.cp-sheet [data-a="in"]').click());
    await sleep(180);
  }
  await sleep(300);
  const pct = await page.evaluate(() => document.querySelector('.cp-sheet-pct').textContent);
  for (let k = 0; k < 8; k++) {
    const g = await geo(page);
    const s = g.iw / g.nw;
    const sx = g.stx + g.tx + px * s, sy = g.sty + g.ty + py * s;
    const dx = cx - sx, dy = cy - sy;
    if (Math.abs(dx) < 3 && Math.abs(dy) < 3) break;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let j = 1; j <= 8; j++) { await page.mouse.move(cx + dx * j / 8, cy + dy * j / 8); await sleep(25); }
    await page.mouse.up();
    await sleep(250);
  }
  const g = await geo(page);
  const s = g.iw / g.nw;
  const sx = g.stx + g.tx + px * s, sy = g.sty + g.ty + py * s;
  const x = Math.max(g.stx, Math.min(g.stx + g.sw - clipW, sx - clipW / 2));
  const y = Math.max(g.sty, Math.min(g.sty + g.sh - clipH, sy - clipH / 2));
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x, y, width: clipW, height: clipH } });
  log(name, 'zoom', pct, 'target-screen', Math.round(sx), Math.round(sy), 'stage', Math.round(g.stx), Math.round(g.sty), Math.round(g.sw), Math.round(g.sh));
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
  });
  const errs = [];

  // ---- phone 390
  let page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', e => errs.push('phone: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(1200);
  await openRoom(page, 'FURNITURE', true);

  // media console card -> L07
  await cardShot(page, 10, 'phone-L07');
  // C05 card + sheet
  await cardShot(page, 20, 'phone-C05');
  await openSheet(page, 20);
  await page.screenshot({ path: `${OUT}/phone-C05-fit.png` });
  await zoomShot(page, 'phone-C05-zoom', 1895, 240, 7, 390, 260);
  await page.evaluate(() => document.querySelector('.cp-sheet [data-a="close"]').click());
  await sleep(500);

  // C07
  await cardShot(page, 22, 'phone-C07');
  await openSheet(page, 22);
  await page.screenshot({ path: `${OUT}/phone-C07-fit.png` });
  await zoomShot(page, 'phone-C07-zoom', 1790, 165, 7, 390, 260);
  await page.evaluate(() => document.querySelector('.cp-sheet [data-a="close"]').click());
  await sleep(400);
  await page.close();

  // ---- desktop 1440
  page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  page.on('pageerror', e => errs.push('desk: ' + e.message));
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(1200);
  await openRoom(page, 'FURNITURE', false);
  await openSheet(page, 20);
  await page.screenshot({ path: `${OUT}/desk-C05-fit.png` });
  await zoomShot(page, 'desk-C05-zoom', 1895, 240, 5, 900, 400);
  await page.evaluate(() => document.querySelector('.cp-sheet [data-a="close"]').click());
  await sleep(400);
  await openSheet(page, 22);
  await page.screenshot({ path: `${OUT}/desk-C07-fit.png` });
  await zoomShot(page, 'desk-C07-zoom', 1790, 165, 5, 900, 400);
  await page.evaluate(() => document.querySelector('.cp-sheet [data-a="close"]').click());
  await sleep(400);

  // full furniture pass: every card opens, codes in order
  const audit = await page.evaluate(async () => {
    const codes = [...document.querySelectorAll('.an-ov.open .cp-tilt .cp-cap small')].map(x => x.textContent.trim());
    const titles = [...document.querySelectorAll('.an-ov.open .cp-tilt .cp-cap b')].map(x => x.textContent.trim());
    return { n: codes.length, codes, titles };
  });
  log('codes', audit.n, audit.codes.join(','));
  log('errors', errs.length ? errs : 'none');
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
