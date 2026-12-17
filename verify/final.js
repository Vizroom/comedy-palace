const puppeteer=require('/downloads/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--hide-scrollbars']});
  const p=await b.newPage();
  await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto('http://127.0.0.1:8891/',{waitUntil:'networkidle2',timeout:120000});
  await sleep(2400);
  const t=await p.evaluate(()=>Math.round(document.querySelector('.cp-car-sec').getBoundingClientRect().top+scrollY));
  await p.evaluate(y=>window.scrollTo(0,y), t+120); await sleep(1400);
  await p.screenshot({path:'/downloads/f_rest.png'});
  const m1=await p.evaluate(()=>{const fs=[...document.querySelectorAll('.cp-face')].filter(f=>getComputedStyle(f).visibility!=='hidden');
    const front=fs.find(f=>f.classList.contains('is-front'));
    return {visible:fs.length, front:front?[Math.round(front.getBoundingClientRect().left),Math.round(front.getBoundingClientRect().right)]:null,
      ringDur:getComputedStyle(document.querySelector('.cp-ring')).transitionDuration,
      tiltOnFront:getComputedStyle(front).transform.slice(0,40)};});
  console.log('rest',JSON.stringify(m1));
  // mid-drag
  const box=await p.evaluate(()=>{const r=document.querySelector('.cp-car').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}});
  await p.mouse.move(box.x,box.y); await p.mouse.down();
  for(let i=0;i<8;i++){await p.mouse.move(box.x-12*i,box.y);await sleep(30)}
  await p.screenshot({path:'/downloads/f_drag.png'});
  const m2=await p.evaluate(()=>{const fs=[...document.querySelectorAll('.cp-face')].filter(f=>getComputedStyle(f).visibility!=='hidden');
    const front=fs.find(f=>f.classList.contains('is-front'));
    return {visible:fs.length, front:front?[Math.round(front.getBoundingClientRect().left),Math.round(front.getBoundingClientRect().right)]:null,
      frontTransform:front?getComputedStyle(front).transform.slice(0,30):null};});
  console.log('drag',JSON.stringify(m2));
  await p.mouse.up(); await sleep(120);
  const dur=await p.evaluate(()=>getComputedStyle(document.querySelector('.cp-ring')).transitionDuration);
  console.log('settle duration after lift:',dur);
  await sleep(500); await p.screenshot({path:'/downloads/f_settled.png'});
  // gallery: pills clear, caption steady
  await p.evaluate(()=>{const g=document.querySelector('#grid');window.scrollTo(0,g.getBoundingClientRect().top+scrollY+140)}); await sleep(900);
  await p.screenshot({path:'/downloads/f_gal.png'});
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
