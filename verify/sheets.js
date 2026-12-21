const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/sheets',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
for (const [tag,w,h,phone] of [['phone',390,844,true],['desk',1440,900,false]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 await p.goto(process.argv[2],{waitUntil:'networkidle2',timeout:60000});
 if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(400)}
 await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('SHOP DRAWING')).click()});
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:8000});await sleep(1200);
 await p.screenshot({path:`/tmp/sheets/${tag}-room.png`});
 for (const i of [1,2]) {
   await p.evaluate(k=>{[...document.querySelectorAll('.an-ov.open .an-panel .cp-tilt')][k].click()},i);
   await sleep(1500);
   const st=await p.evaluate(()=>{const t=document.querySelector('.cp-sheet-top'),n=document.querySelector('.cp-sheet-note'),pct=document.querySelector('.cp-sheet-pct');
     return {title:t?t.innerText.replace(/\n+/g,' / '):null, note:n?n.innerText.slice(0,80):null, pct:pct?pct.innerText:null}});
   // zoom in twice
   for (let z=0; z<2; z++){ await p.evaluate(()=>{const b=document.querySelector('.cp-sheet-ctl .cp-round:last-child'); if(b)b.click()}); await sleep(500); }
   const pct2=await p.evaluate(()=>{const pct=document.querySelector('.cp-sheet-pct');return pct?pct.innerText:null});
   await p.screenshot({path:`/tmp/sheets/${tag}-sheet${i+1}.png`});
   console.log(tag,'sheet',i+1,JSON.stringify(st),'zoomed to',pct2);
   await p.evaluate(()=>{const x=document.querySelector('.cp-sheet .cp-round'); if(x)x.click()});await sleep(600);
 }
 await p.close();}
await b.close();})();
