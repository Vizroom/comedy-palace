const puppeteer = require('puppeteer-core');
const fs=require('fs'); fs.mkdirSync('/tmp/ring2',{recursive:true});
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
  for (let i=0;i<4;i++){
    const p = await b.newPage();
    await p.setViewport({width:1440,height:900});
    const bad=[];
    p.on('response', r=>{ if(r.status()>=400) bad.push(r.status()+' '+r.url().slice(0,90)); });
    await p.goto(process.argv[2], {waitUntil:'networkidle2', timeout:60000});
    await p.evaluate(()=>document.getElementById('car').scrollIntoView({block:'center'}));
    await sleep(2500);
    const st = await p.evaluate(() => {
      const ring=document.getElementById('ring'), cs=getComputedStyle(ring);
      const f=ring.firstElementChild;
      return {ringH:Math.round(ring.getBoundingClientRect().height),
        ringStyleAttr:(ring.getAttribute('style')||'').slice(0,200),
        ringClass:ring.className,
        faceCount:ring.children.length,
        f0style:(f.getAttribute('style')||'').slice(0,160),
        csH:cs.height, csW:cs.width,
        carH:Math.round(document.getElementById('car').getBoundingClientRect().height),
        secOpacity:getComputedStyle(ring.closest('.cp-sec')).opacity,
        now:(document.getElementById('now')||{}).textContent};
    });
    await p.screenshot({path:`/tmp/ring2/run${i}.png`});
    console.log('run'+i, JSON.stringify(st), 'bad:', JSON.stringify(bad.slice(0,3)));
    await p.close();
  }
  await b.close();
})();
