const puppeteer=require('/downloads/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--hide-scrollbars']});
  const p=await b.newPage();
  await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto('http://127.0.0.1:8895/',{waitUntil:'networkidle2',timeout:120000});
  await sleep(2400);
  const bar=await p.evaluate(()=>[...document.getElementById('cpbar').children].map(c=>({cls:c.className,txt:(c.textContent||'').trim().slice(0,18),w:Math.round(c.getBoundingClientRect().width)})));
  console.log('bar kids',JSON.stringify(bar));
  const t=await p.evaluate(()=>Math.round(document.querySelector('.cp-car-sec').getBoundingClientRect().top+scrollY));
  await p.evaluate(y=>window.scrollTo(0,y), t+40); await sleep(1200);
  const centre=async()=>p.evaluate(()=>{const f=document.querySelector('.cp-face.is-front');if(!f)return null;const r=f.getBoundingClientRect();return {c:Math.round((r.left+r.right)/2),vw:innerWidth,off:Math.round((r.left+r.right)/2-innerWidth/2),l:Math.round(r.left),r:Math.round(r.right)}});
  const box=await p.evaluate(()=>{const r=document.querySelector('.cp-car').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}});
  console.log('at rest',JSON.stringify(await centre()));
  for (const dir of [-1,1,-1,1]) {
    await p.mouse.move(box.x,box.y); await p.mouse.down();
    for(let i=1;i<=6;i++){await p.mouse.move(box.x+dir*14*i,box.y);await sleep(25)}
    await p.mouse.up(); await sleep(600);
    console.log('after drag '+(dir<0?'left':'right'),JSON.stringify(await centre()));
  }
  await p.evaluate(()=>document.getElementById('next').click()); await sleep(600);
  console.log('after next',JSON.stringify(await centre()));
  await p.evaluate(()=>document.getElementById('next').click()); await sleep(600);
  console.log('after next2',JSON.stringify(await centre()));
  await p.evaluate(()=>document.getElementById('prev')&&document.getElementById('prev').click()); await sleep(600);
  console.log('after prev',JSON.stringify(await centre()));
  await p.screenshot({path:'/downloads/b_rest_snap.png'});
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
