const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/sh3',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
for (const [tag,w,h,phone] of [['phone',390,844,true],['desk',1440,900,false]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 const bad=[];p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))bad.push(r.status()+' '+r.url().split('/').pop())});
 await p.goto(process.argv[2],{waitUntil:'networkidle2',timeout:90000});await sleep(2000);
 if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(500)}
 await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('SHOP DRAWING')).click()});
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(2500);
 const st=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const imgs=[...pn.querySelectorAll('img')];
  return {cards:pn.querySelectorAll('.cp-tilt').length,caps:[...pn.querySelectorAll('.cp-tilt')].map(c=>c.textContent.replace(/\s+/g,' ').trim()).slice(0,4),
   loaded:imgs.filter(i=>i.complete&&i.naturalWidth>0).length,imgs:imgs.length,srcs:imgs.map(i=>(i.currentSrc||i.src).split('/').pop())};});
 await p.screenshot({path:`/tmp/sh3/${tag}-room.png`});
 // open each sheet and capture it fit + zoomed
 for (const i of [0,1,2]){
   await p.evaluate(k=>document.querySelectorAll('.an-ov.open .cp-tilt')[k].click(), i);
   await sleep(1800);
   const t=await p.evaluate(()=>{const o=document.querySelector('.cp-sheet-ov, .sheet-ov, .cp-lightbox');return o?o.innerText.replace(/\s+/g,' ').slice(0,120):null});
   await p.screenshot({path:`/tmp/sh3/${tag}-sheet${i+1}.png`});
   console.log(tag,'sheet',i+1,JSON.stringify(t));
   await p.keyboard.press('Escape');await sleep(700);
 }
 console.log(tag,JSON.stringify({...st,srcs:st.srcs}),'bad',JSON.stringify(bad.slice(0,3)));
 await p.close();}
await b.close();})();
