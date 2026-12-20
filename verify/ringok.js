const puppeteer = require('puppeteer-core');
const fs=require('fs'); fs.mkdirSync('/tmp/ringok',{recursive:true});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
  for (const [tag,w,h,mob] of [['desk',1440,900,false],['phone',390,844,true]]) {
    const p = await b.newPage();
    await p.setViewport({width:w,height:h,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
    const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
    p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,150))});
    await p.goto(process.argv[2], {waitUntil:'networkidle2', timeout:60000});
    await p.evaluate(()=>document.getElementById('car').scrollIntoView({block:'center'}));
    await sleep(3000);
    const st = await p.evaluate(() => {
      const ring=document.getElementById('ring');
      const cs=[...ring.children].map(f=>{const r=f.getBoundingClientRect();
        const img=f.querySelector('img');
        return {w:Math.round(r.width),h:Math.round(r.height),x:Math.round(r.x),
          loaded:!!(img&&img.complete&&img.naturalWidth>0),
          front:f.classList.contains('is-front'),vis:getComputedStyle(f).visibility};});
      const visible=cs.filter(c=>c.vis!=='hidden'&&c.w>40);
      const front=cs.find(c=>c.front);
      return {faces:cs.length, visibleBig:visible.length, front,
        loadedCount:cs.filter(c=>c.loaded).length,
        now:document.getElementById('now').textContent,
        ringT:ring.style.transform.slice(0,40)};
    });
    await p.screenshot({path:`/tmp/ringok/${tag}-a.png`});
    // click the front frame -> lightbox
    const before = await p.evaluate(()=>!!document.querySelector('#lbwrap .cp-lb, #lbwrap img, .cp-lightbox'));
    const fbox = await p.evaluate(()=>{const f=[...document.getElementById('ring').children].find(x=>x.classList.contains('is-front'));const r=f.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
    await p.mouse.click(fbox.x, fbox.y);
    await sleep(1200);
    const after = await p.evaluate(()=>({lb:!!document.querySelector('#lbwrap .cp-lb, #lbwrap img, .cp-lightbox'), txt:document.getElementById('lbwrap').textContent.trim().slice(0,40)}));
    await p.screenshot({path:`/tmp/ringok/${tag}-b-lightbox.png`});
    console.log(tag, JSON.stringify(st));
    console.log(tag, 'lightbox', JSON.stringify({before,after}), 'errors', JSON.stringify(errs.slice(0,3)));
    await p.close();
  }
  await b.close();
})();
