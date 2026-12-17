const puppeteer=require('/downloads/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--hide-scrollbars']});
  const p=await b.newPage();
  await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto('http://127.0.0.1:8893/',{waitUntil:'networkidle2',timeout:120000});
  await sleep(2400);
  const t=await p.evaluate(()=>Math.round(document.querySelector('.cp-car-sec').getBoundingClientRect().top+scrollY));
  await p.evaluate(y=>window.scrollTo(0,y), t+40); await sleep(1500);
  const m=await p.evaluate(()=>{
    const fs=[...document.querySelectorAll('.cp-face')].filter(f=>getComputedStyle(f).visibility!=='hidden');
    const r=fs.map(f=>{const q=f.getBoundingClientRect();return {front:f.classList.contains('is-front'),l:Math.round(q.left),r:Math.round(q.right)}});
    const front=r.find(x=>x.front), others=r.filter(x=>!x.front);
    const left=others.filter(o=>o.r<=front.l+1).map(o=>Math.round(front.l-o.r*-1));
    const prev=others.find(o=>o.r<=front.l+2), next=others.find(o=>o.l>=front.r-2);
    return {vw:innerWidth,scrollW:document.documentElement.scrollWidth,front,
      prevVisiblePx: prev?Math.round(prev.r):0, nextVisiblePx: next?Math.round(innerWidth-next.l):0,
      all:r};
  });
  console.log('rest',JSON.stringify(m));
  await p.screenshot({path:'/downloads/s_rest.png'});
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
