const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/fchk',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
for (const [tag,w,h,phone] of [['phone',390,844,true],['desk',1440,900,false]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 const bad=[];p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))bad.push(r.status()+' '+r.url().split('/').pop())});
 await p.goto(process.argv[2],{waitUntil:'networkidle2',timeout:90000});await sleep(2500);
 if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(500)}
 await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('FURNITURE')).click()});
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(3000);
 const st=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');
  const cards=[...pn.querySelectorAll('.cp-tilt')];
  return {cards:cards.length, groups:[...pn.querySelectorAll('.cp-room-group')].map(g=>g.textContent),
   caps:cards.map(c=>c.textContent.replace(/\s+/g,' ').trim()),
   dl:(pn.querySelector('.cp-dlcard')||{}).innerText};});
 await p.screenshot({path:`/tmp/fchk/${tag}-furn-top.png`});
 // scroll through so all cards decode
 for(let i=1;i<=8;i++){await p.evaluate(f=>{const pn=document.querySelector('.an-ov.open .an-panel');pn.scrollTop=(pn.scrollHeight-pn.clientHeight)*f/8},i);await sleep(700);}
 await p.screenshot({path:`/tmp/fchk/${tag}-furn-bottom.png`});
 const loaded=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const im=[...pn.querySelectorAll('img')];return {imgs:im.length,loaded:im.filter(i=>i.complete&&i.naturalWidth>0).length};});
 await p.evaluate(()=>{const c=document.querySelector('.an-ov .cp-round');if(c)c.click()});await sleep(900);
 // drawings room still intact
 await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('SHOP DRAWING')).click()});
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(2500);
 const dr=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');return {cards:pn.querySelectorAll('.cp-tilt').length,
   caps:[...pn.querySelectorAll('.cp-tilt')].map(c=>c.textContent.replace(/\s+/g,' ').trim())};});
 if(tag==='phone')await p.screenshot({path:'/tmp/fchk/phone-drawings.png'});
 await p.evaluate(()=>{const c=document.querySelector('.an-ov .cp-round');if(c)c.click()});await sleep(800);
 console.log(tag,'furniture',JSON.stringify({...st,loaded}),'drawings',JSON.stringify(dr),'bad',JSON.stringify(bad.slice(0,3)));
 await p.close();}
await b.close();})();
