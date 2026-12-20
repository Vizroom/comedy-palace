const puppeteer = require('puppeteer-core');
const fs=require('fs'); fs.mkdirSync('/tmp/ringfix',{recursive:true});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
  for (const [tag,w,h,mob] of [['desk',1440,900,false],['phone',390,844,true]]) {
    const p = await b.newPage();
    await p.setViewport({width:w,height:h,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
    await p.goto(process.argv[2], {waitUntil:'networkidle2', timeout:60000});
    await p.evaluate(()=>document.getElementById('car').scrollIntoView({block:'center'}));
    await sleep(1500);
    if (!mob) {
      // re-apply the cylinder transform on every face, exactly as they were created
      await p.evaluate(() => {
        const ring=document.getElementById('ring');
        const n=ring.children.length, step=360/n, radius=Math.round(Math.max(560,170/Math.tan(Math.PI/n)));
        [...ring.children].forEach((f,i)=>{ f.style.transform=`rotateY(${i*step}deg) translateZ(${radius}px)`; });
      });
      await sleep(2500);
    }
    const st = await p.evaluate(() => {
      const ring=document.getElementById('ring');
      const f=[...ring.children].find(x=>x.classList.contains('is-front'))||ring.firstElementChild;
      const r=ring.getBoundingClientRect(), fr=f.getBoundingClientRect();
      const img=f.querySelector('img');
      return {ringH:Math.round(r.height), ringW:Math.round(r.width),
        frontW:Math.round(fr.width), frontH:Math.round(fr.height),
        frontImg: img?{w:img.naturalWidth, complete:img.complete}:null,
        now:(document.getElementById('now')||{}).textContent};
    });
    await p.screenshot({path:`/tmp/ringfix/${tag}.png`});
    console.log(tag, JSON.stringify(st));
    await p.close();
  }
  await b.close();
})();
