const puppeteer = require('puppeteer-core');
const fs = require('fs');
const URL = process.argv[2];
const OUT = process.argv[3] || '/tmp/load';
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars']
  });

  // 1. weak connection: 400 kbps, 400 ms latency, capture at 2 s
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const cdp = await page.target().createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 400 * 1024 / 8
    });
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(2000);
    await page.screenshot({ path: `${OUT}/weak-2s.png` });
    const st = await page.evaluate(() => {
      const boot = document.querySelector('.cp-boot');
      const bar = document.querySelector('.cp-boot-bar');
      const plane = document.querySelector('.cp-plane');
      const img = plane && plane.querySelector('img');
      return {
        bootBg: boot ? getComputedStyle(boot).backgroundImage.slice(0, 40) : null,
        barShown: !!bar && bar.getBoundingClientRect().height > 0,
        planeBg: plane ? getComputedStyle(plane).backgroundImage.slice(0, 30) : null,
        heroLoaded: !!(img && img.complete && img.naturalWidth > 0),
        hint: (document.getElementById('cp-hint') || {}).className || null,
        logo: !!document.querySelector('.cp-boot-logo, .cp-nav img')
      };
    });
    console.log('weak@2s', JSON.stringify(st));
    await page.close();
  }

  // 2. every image request blocked: expect the LQIP room plus the loading pill
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const cdp = await page.target().createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.setBlockedURLs', { urls: ['*.webp', '*.avif', '*.jpg', '*.jpeg', '*.png'] });
    await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(3000);
    await page.screenshot({ path: `${OUT}/blocked-3s.png` });
    const st = await page.evaluate(() => {
      const h = document.getElementById('cp-hint');
      const plane = document.querySelector('.cp-plane');
      const img = plane && plane.querySelector('img');
      return {
        hintClass: h ? h.className : null,
        hintText: h ? h.textContent.trim() : null,
        planeBg: plane ? getComputedStyle(plane).backgroundImage.slice(0, 30) : null,
        failed: img ? img.getAttribute('data-cp-failed') : null,
        attemptsSrc: img ? (img.getAttribute('src') || '').slice(-12) : null,
        failScreen: !!document.getElementById('cp-fail'),
        bootBar: !!document.querySelector('.cp-boot-bar')
      };
    });
    console.log('blocked@3s', JSON.stringify(st));
    // wait for the retry cycle and check the pill turns into a tappable retry at 20 s
    await sleep(18000);
    const st2 = await page.evaluate(() => {
      const h = document.getElementById('cp-hint');
      return { hintClass: h ? h.className : null, hintText: h ? h.textContent.trim() : null };
    });
    console.log('blocked@21s', JSON.stringify(st2));
    await page.screenshot({ path: `${OUT}/blocked-21s.png` });
    await page.close();
  }

  // 3. script failure: block the inline app script? simulate by removing .cp class timing
  //    (checked separately: the fail screen only appears when the page script never runs)

  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
