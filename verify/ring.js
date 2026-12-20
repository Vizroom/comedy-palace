const puppeteer = require('puppeteer-core');
const URL = process.argv[2] || 'https://vizroom.github.io/comedy-palace/';
const OUT = process.argv[3] || '/tmp/ring';
const fs = require('fs'); fs.mkdirSync(OUT, {recursive:true});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
  for (const [tag,w,h,mob] of [['desk',1440,900,false],['phone',390,844,true]]) {
    const p = await b.newPage();
    await p.setViewport({width:w,height:h,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
    const errs=[];
    p.on('console', m => { if (m.type()==='error'||m.type()==='warning') errs.push(m.type()+': '+m.text().slice(0,300)); });
    p.on('pageerror', e => errs.push('pageerror: '+String(e).slice(0,300)));
    await p.goto(URL, {waitUntil:'networkidle2', timeout:60000});
    await p.evaluate(() => { const c=document.getElementById('car'); c.scrollIntoView({block:'center'}); });
    await sleep(2500);
    const st = await p.evaluate(() => {
      const ring=document.getElementById('ring');
      const faces=ring?ring.children.length:0;
      const first=ring&&ring.firstElementChild?ring.firstElementChild.outerHTML.slice(0,400):null;
      const imgs=ring?ring.querySelectorAll('img').length:0;
      const f0=ring&&ring.firstElementChild;
      const r=f0?f0.getBoundingClientRect():null;
      return {faces, imgs, first, f0rect: r?{w:Math.round(r.width),h:Math.round(r.height)}:null,
        now:(document.getElementById('now')||{}).textContent,
        ringH: ring?Math.round(ring.getBoundingClientRect().height):null};
    });
    await p.screenshot({path:`${OUT}/${tag}.png`});
    console.log(tag, JSON.stringify(st));
    console.log(tag, 'errors', JSON.stringify(errs.slice(0,6)));
    await p.close();
  }
  await b.close();
})();
