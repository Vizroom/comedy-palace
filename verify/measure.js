const puppeteer = require('/downloads/node_modules/puppeteer-core');
const URL = process.argv[2] || 'https://moataz967.github.io/comedy-palace/';
const W = parseInt(process.argv[3] || '390', 10);
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-gpu','--hide-scrollbars','--disable-dev-shm-usage']});
  const p = await b.newPage();
  await p.setViewport({width:W, height:844, deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await p.goto(URL, {waitUntil:'networkidle2', timeout:120000});
  await new Promise(r=>setTimeout(r,2500));
  const out = await p.evaluate(() => {
    const vw = window.innerWidth;
    const doc = document.documentElement;
    const res = {vw, docScrollW: doc.scrollWidth, bodyScrollW: document.body.scrollWidth, overflow: [], wide: [], sections: []};
    const desc = el => {
      let s = el.tagName.toLowerCase();
      if (el.id) s += '#'+el.id;
      if (el.className && typeof el.className === 'string') s += '.'+el.className.trim().split(/\s+/).slice(0,3).join('.');
      return s;
    };
    document.querySelectorAll('*').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed') return;
      if (r.right > vw + 1 || r.left < -1) {
        res.overflow.push({el: desc(el), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), sw: el.scrollWidth, cw: el.clientWidth, transform: cs.transform, ml: cs.marginLeft, txt: (el.textContent||'').trim().slice(0,30)});
      }
    });
    res.overflow = res.overflow.slice(0, 60);
    // images and their containers
    document.querySelectorAll('img').forEach(img => {
      const r = img.getBoundingClientRect();
      if (r.width === 0) return;
      const pr = img.parentElement.getBoundingClientRect();
      res.wide.push({src:(img.currentSrc||img.src||'').split('/').pop(), iw:Math.round(r.width), il:Math.round(r.left), ir:Math.round(r.right),
        pw:Math.round(pr.width), pl:Math.round(pr.left), pwRight:Math.round(pr.right), parent: desc(img.parentElement), cls: img.className, disp: getComputedStyle(img).objectFit});
    });
    document.querySelectorAll('section, header, main > div, [class*="sect"], [id]').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.height < 60) return;
      res.sections.push({el: desc(el), top: Math.round(r.top + window.scrollY), h: Math.round(r.height), w: Math.round(r.width), left: Math.round(r.left)});
    });
    return res;
  });
  console.log(JSON.stringify(out));
  await b.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
