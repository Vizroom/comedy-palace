const puppeteer=require('puppeteer-core');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
for (const [tag,w,h,phone] of [['desk',1440,900,false],['phone',390,844,true]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 await p.goto(process.argv[2],{waitUntil:'networkidle2',timeout:60000});
 for (const room of ['THEATRE','TOILETS','FURNITURE']){
  if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(400)}
  await p.evaluate(l=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes(l)).click()},room);
  await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:8000});await sleep(1500);
  const r=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');
    const imgs=[...pn.querySelectorAll('img')];
    return {cards:pn.querySelectorAll('.cp-tilt').length, imgs:imgs.length, loaded:imgs.filter(i=>i.complete&&i.naturalWidth>0).length};});
  console.log(tag,room,JSON.stringify(r));
  await p.evaluate(()=>{const x=document.querySelector('.an-ov.open .an-x');x.click()});await sleep(700);
 }
 await p.close();}
await b.close();})();
