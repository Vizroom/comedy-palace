// Carousel gate: the "Spin the room" ring must actually show its frames.
//
//   node verify/ring.js "http://127.0.0.1:8898/" [outdir]
//
// Fails loudly (exit 1) if, at 1440x900 or 390x844, the front frame never
// visibly loads or tapping a frame does not open the lightbox.
// This is the check for the 2026-12-20 regression: the desktop branch of
// render() cleared each frame's own transform, which removed the translateZ
// that cancels the ring's translateZ, pushing the whole ring behind the
// perspective plane (a ~70x89px speck with no images).
const puppeteer = require('puppeteer-core');
const fs = require('fs');

const URL = process.argv[2];
const OUT = process.argv[3] || '/tmp/ring-check';
if (!URL) { console.error('usage: node verify/ring.js <url> [outdir]'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const VIEWS = [['desk', 1440, 900, false], ['phone', 390, 844, true]];

// what "visibly loaded" means: laid out at a readable size, painted, image decoded
const MIN_W = { desk: 150, phone: 200 };
const MIN_H = { desk: 100, phone: 120 };

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
  });
  const failures = [];

  for (const [tag, width, height, mobile] of VIEWS) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(String(e).slice(0, 200)));

    await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });

    // pause the auto-rotation so the front frame is stable while we measure it
    await page.evaluate(() => { const a = document.getElementById('auto'); if (a) a.click(); });
    await page.evaluate(() => {
      const car = document.getElementById('car');
      if (car) car.scrollIntoView({ block: 'center' });
    });

    // wait up to 12s for the front frame to load
    let state = null;
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      state = await page.evaluate(() => {
        const ring = document.getElementById('ring');
        if (!ring) return { missing: 'ring' };
        const faces = [...ring.children];
        const front = faces.find(f => f.classList.contains('is-front')) || faces[0];
        if (!front) return { missing: 'faces', faces: faces.length };
        const r = front.getBoundingClientRect();
        const cs = getComputedStyle(front);
        const img = front.querySelector('img');
        return {
          faces: faces.length,
          w: Math.round(r.width), h: Math.round(r.height),
          x: Math.round(r.x), y: Math.round(r.y),
          visibility: cs.visibility, opacity: cs.opacity, display: cs.display,
          imgComplete: !!(img && img.complete),
          imgNatural: img ? img.naturalWidth : 0,
          caption: (document.getElementById('now') || {}).textContent || '',
          ringTransform: (ring.style.transform || '').slice(0, 60)
        };
      });
      if (state.missing) break;
      if (state.imgComplete && state.imgNatural > 0 && state.w >= MIN_W[tag]) break;
    }

    await page.screenshot({ path: `${OUT}/${tag}.png` });

    const fail = (msg) => failures.push(`${tag}: ${msg}`);

    if (!state || state.missing) {
      fail(`carousel not rendered (${state && state.missing})`);
    } else {
      if (!state.faces) fail('ring has no frames');
      if (state.visibility === 'hidden' || state.display === 'none' || Number(state.opacity) === 0)
        fail(`front frame not painted (visibility=${state.visibility} opacity=${state.opacity})`);
      if (state.w < MIN_W[tag] || state.h < MIN_H[tag])
        fail(`front frame collapsed to ${state.w}x${state.h} (need at least ${MIN_W[tag]}x${MIN_H[tag]}); ring transform ${state.ringTransform}`);
      if (!state.imgComplete || state.imgNatural === 0)
        fail('front frame image never loaded');
      if (!state.caption.trim()) fail('caption empty');
    }

    // tapping the front frame must open the lightbox with an image in it
    let lb = { ok: false };
    if (state && !state.missing && state.faces) {
      await page.evaluate(() => {
        const ring = document.getElementById('ring');
        const front = [...ring.children].find(f => f.classList.contains('is-front')) || ring.firstElementChild;
        if (front) front.click();
      });
      for (let i = 0; i < 12; i++) {
        await sleep(400);
        lb = await page.evaluate(() => {
          const box = document.getElementById('lbwrap');
          const card = box && box.querySelector('.cp-lb');
          const img = card && card.querySelector('img');
          return { ok: !!(card && img && img.complete && img.naturalWidth > 0), text: card ? card.textContent.trim().slice(0, 40) : '' };
        });
        if (lb.ok) break;
      }
      await page.screenshot({ path: `${OUT}/${tag}-lightbox.png` });
      if (!lb.ok) fail('tapping a frame did not open the lightbox with an image');
    }

    if (pageErrors.length) fail(`page error: ${pageErrors[0]}`);

    console.log(
      `${failures.some(f => f.startsWith(tag + ':')) ? 'FAIL' : 'ok  '} ${tag} ` +
      (state && !state.missing
        ? `frames=${state.faces} front=${state.w}x${state.h} img=${state.imgNatural}px lightbox=${lb.ok ? 'open' : 'no'} caption="${state.caption}"`
        : 'no ring')
    );
    await page.close();
  }

  await browser.close();

  if (failures.length) {
    console.error('\nRING CHECK FAILED');
    failures.forEach(f => console.error('  - ' + f));
    console.error('The carousel must show its frames at 1440 and 390, and a tap must open the lightbox.');
    process.exit(1);
  }
  console.log('\nring check passed: frames visible and lightbox opens at 1440 and 390');
})().catch(e => { console.error('ring check crashed:', e && e.message); process.exit(1); });
