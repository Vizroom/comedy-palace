const puppeteer = require('puppeteer-core');
const fs = require('fs');
const URL = process.argv[2] || 'http://127.0.0.1:8898/';
const OUT = process.argv[3] || '/tmp/shots';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);

async function fabHandle(page, label) {
  const h = await page.evaluateHandle((l) => [...document.querySelectorAll('.cp-room-fab')]
    .find(x => x.textContent.trim().toUpperCase().includes(l)), label);
  return h.asElement();
}

async function openRoom(page, label, phone) {
  if (phone) {
    await page.click('.cp-fab-toggle');
    await page.waitForFunction(() => document.body.classList.contains('cp-spaces-open'), { timeout: 4000 });
  }
  const fab = await fabHandle(page, label);
  if (!fab) throw new Error('no fab ' + label);
  await fab.click();
  await page.waitForFunction(() => document.querySelector('.an-ov.open .cp-room'), { timeout: 6000 });
  await new Promise(r => setTimeout(r, 600));
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
  });
  const errs = [];

  // ---------------- phone ----------------
  const p = await browser.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  p.on('pageerror', e => errs.push('phone pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('phone console: ' + m.text()); });
  await p.goto(URL, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise(r => setTimeout(r, 800));

  const widths = await p.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, inner: innerWidth }));
  log('phone widths', JSON.stringify(widths));

  // FURNITURE
  await openRoom(p, 'FURNITURE', true);
  const info = await p.evaluate(() => {
    const pn = document.querySelector('.an-ov.open .an-panel');
    const cards = [...pn.querySelectorAll('.cp-tilt')];
    const caps = [...pn.querySelectorAll('.cp-cap')].map(c => c.querySelector('b').textContent + ' | ' + c.querySelector('small').textContent);
    const groups = [...pn.querySelectorAll('.cp-room-group')].map(g => g.textContent);
    const dl = pn.querySelector('.cp-dlcard');
    return {
      head: pn.querySelector('.cp-room-head').innerText.replace(/\n+/g, ' / '),
      cards: cards.length, caps, groups,
      dl: dl ? dl.innerText.replace(/\n+/g, ' / ') : null,
      dlHref: null, panelScroll: pn.scrollHeight
    };
  });
  log('FURNITURE cards', info.cards);
  log('groups', JSON.stringify(info.groups));
  log('captions', JSON.stringify(info.caps));
  log('head', info.head);
  log('download card', info.dl);
  await p.screenshot({ path: OUT + '/phone-furn-top.png' });

  // scroll the panel through, then check lazy images + bottom bar clearance
  await p.evaluate(async () => {
    const pn = document.querySelector('.an-ov.open .an-panel');
    for (let y = 0; y < pn.scrollHeight; y += 600) { pn.scrollTop = y; await new Promise(r => setTimeout(r, 120)); }
    pn.scrollTop = pn.scrollHeight;
  });
  await new Promise(r => setTimeout(r, 900));
  const bottom = await p.evaluate(() => {
    const pn = document.querySelector('.an-ov.open .an-panel');
    const cards = [...pn.querySelectorAll('.cp-tilt')];
    const last = cards[cards.length - 1].getBoundingClientRect();
    const bar = document.querySelector('.cp-bar');
    const br = bar ? bar.getBoundingClientRect() : null;
    const imgs = [...pn.querySelectorAll('.cp-tilt img')];
    return {
      lastCardBottom: Math.round(last.bottom), barTop: br ? Math.round(br.top) : null, innerH: innerHeight,
      imgs: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length,
      note: pn.querySelector('.cp-room-note') ? pn.querySelector('.cp-room-note').textContent : null
    };
  });
  log('phone panel bottom', JSON.stringify(bottom));
  await p.screenshot({ path: OUT + '/phone-furn-bottom.png' });

  // open study 5 (A05)
  await p.evaluate(() => {
    const pn = document.querySelector('.an-ov.open .an-panel');
    pn.scrollTop = 0;
  });
  await new Promise(r => setTimeout(r, 300));
  const opened = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('.an-ov.open .cp-tilt')];
    cards[4].click();
    return true;
  });
  await p.waitForFunction(() => document.querySelector('.cp-sheet.on .cp-sheet-stage img') &&
    document.querySelector('.cp-sheet.on .cp-sheet-stage img').naturalWidth > 0, { timeout: 15000 });
  await new Promise(r => setTimeout(r, 400));
  const sheet1 = await p.evaluate(() => {
    const el = document.querySelector('.cp-sheet');
    const im = el.querySelector('img');
    const r = im.getBoundingClientRect();
    return {
      on: el.classList.contains('on'), code: el.querySelector('.cp-sheet-code').textContent,
      title: el.querySelector('.cp-sheet-top b').textContent, count: el.querySelector('.cp-sheet-count').textContent,
      note: el.querySelector('.cp-sheet-note').textContent, pct: el.querySelector('.cp-sheet-pct').textContent,
      nat: im.naturalWidth + 'x' + im.naturalHeight, shown: Math.round(r.width) + 'x' + Math.round(r.height)
    };
  });
  log('sheet opened', JSON.stringify(sheet1));
  await p.screenshot({ path: OUT + '/phone-sheet-fit.png' });

  // zoom with buttons
  await p.evaluate(() => { document.querySelector('.cp-sheet [data-a="in"]').click(); document.querySelector('.cp-sheet [data-a="in"]').click(); });
  await new Promise(r => setTimeout(r, 300));
  const z1 = await p.evaluate(() => document.querySelector('.cp-sheet-pct').textContent);
  log('after + + zoom', z1);
  await p.screenshot({ path: OUT + '/phone-sheet-zoom.png' });

  // pinch
  await p.evaluate(() => { document.querySelector('.cp-sheet [data-a="fit"]').click(); });
  await new Promise(r => setTimeout(r, 200));
  await p.evaluate(() => {
    const st = document.querySelector('.cp-sheet-stage');
    const r = st.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const ev = (t, id, x, y) => st.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 }));
    ev('pointerdown', 1, cx - 50, cy); ev('pointerdown', 2, cx + 50, cy);
    ev('pointermove', 1, cx - 120, cy); ev('pointermove', 2, cx + 120, cy);
    ev('pointerup', 1, cx - 120, cy); ev('pointerup', 2, cx + 120, cy);
  });
  await new Promise(r => setTimeout(r, 300));
  const z2 = await p.evaluate(() => document.querySelector('.cp-sheet-pct').textContent);
  log('after pinch', z2);
  await p.screenshot({ path: OUT + '/phone-sheet-pinch.png' });

  // next sheet
  await p.evaluate(() => document.querySelector('.cp-sheet [data-a="next"]').click());
  await new Promise(r => setTimeout(r, 1200));
  const sheet2 = await p.evaluate(() => ({ code: document.querySelector('.cp-sheet-code').textContent, count: document.querySelector('.cp-sheet-count').textContent, pct: document.querySelector('.cp-sheet-pct').textContent }));
  log('after next', JSON.stringify(sheet2));
  // close sheet, close panel
  await p.evaluate(() => document.querySelector('.cp-sheet [data-a="close"]').click());
  await new Promise(r => setTimeout(r, 500));
  const closed = await p.evaluate(() => ({ sheetOn: document.querySelector('.cp-sheet').classList.contains('on'), panelOpen: !!document.querySelector('.an-ov.open') }));
  log('after close', JSON.stringify(closed));
  await p.evaluate(() => { const x = document.querySelector('.an-ov.open .an-x'); if (x) x.click(); });
  await new Promise(r => setTimeout(r, 500));

  // SHOP DRAWING
  await openRoom(p, 'SHOP DRAWING', true);
  const plan = await p.evaluate(() => {
    const pn = document.querySelector('.an-ov.open .an-panel');
    return {
      head: pn.querySelector('.cp-room-head').innerText.replace(/\n+/g, ' / '),
      caps: [...pn.querySelectorAll('.cp-cap')].map(c => c.querySelector('b').textContent + ' | ' + c.querySelector('small').textContent),
      dl: pn.querySelector('.cp-dlcard') ? pn.querySelector('.cp-dlcard').innerText.replace(/\n+/g, ' / ') : null,
      note: pn.querySelector('.cp-room-note') ? pn.querySelector('.cp-room-note').textContent : null
    };
  });
  log('SHOP DRAWING', JSON.stringify(plan));
  await p.screenshot({ path: OUT + '/phone-plan-top.png' });
  await p.evaluate(() => { document.querySelectorAll('.an-ov.open .cp-tilt')[0].click(); });
  await p.waitForFunction(() => { const i = document.querySelector('.cp-sheet.on img'); return i && i.naturalWidth > 0; }, { timeout: 15000 });
  await new Promise(r => setTimeout(r, 400));
  await p.evaluate(() => { document.querySelector('.cp-sheet [data-a="in"]').click(); document.querySelector('.cp-sheet [data-a="in"]').click(); });
  await new Promise(r => setTimeout(r, 400));
  const planSheet = await p.evaluate(() => ({ code: document.querySelector('.cp-sheet-code').textContent, title: document.querySelector('.cp-sheet-top b').textContent, pct: document.querySelector('.cp-sheet-pct').textContent, count: document.querySelector('.cp-sheet-count').textContent }));
  log('plan sheet zoomed', JSON.stringify(planSheet));
  await p.screenshot({ path: OUT + '/phone-plan-zoom.png' });

  // ---------------- desktop ----------------
  const d = await browser.newPage();
  await d.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  d.on('pageerror', e => errs.push('desktop pageerror: ' + e.message));
  d.on('console', m => { if (m.type() === 'error') errs.push('desktop console: ' + m.text()); });
  await d.goto(URL, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise(r => setTimeout(r, 800));
  const fabs = await d.evaluate(() => [...document.querySelectorAll('.cp-room-fab')].map(f => f.textContent.trim()));
  log('desktop fabs', JSON.stringify(fabs));
  await openRoom(d, 'FURNITURE', false);
  await d.screenshot({ path: OUT + '/desk-furn-top.png' });
  await d.evaluate(() => { document.querySelectorAll('.an-ov.open .cp-tilt')[0].click(); });
  await d.waitForFunction(() => { const i = document.querySelector('.cp-sheet.on img'); return i && i.naturalWidth > 0; }, { timeout: 15000 });
  await new Promise(r => setTimeout(r, 400));
  await d.screenshot({ path: OUT + '/desk-sheet-fit.png' });
  await d.evaluate(() => { document.querySelector('.cp-sheet [data-a="in"]').click(); });
  await new Promise(r => setTimeout(r, 300));
  await d.screenshot({ path: OUT + '/desk-sheet-zoom.png' });
  log('ERRORS', JSON.stringify(errs));
  await browser.close();
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
