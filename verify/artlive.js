const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/artlive',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
for (const [tag,w,h,phone] of [['phone',390,844,true],['desk',1440,900,false]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 const bad=[];p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))bad.push(r.status()+' '+r.url().split('/').pop())});
 await p.goto('https://vizroom.github.io/comedy-palace/',{waitUntil:'networkidle2',timeout:90000});
 await sleep(2500);
 if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(500)}
 await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('ART WORK')).click()});
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(2500);
 const st=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const imgs=[...pn.querySelectorAll('img')];
  return {cards:pn.querySelectorAll('.cp-tilt').length,groups:[...pn.querySelectorAll('.cp-room-group')].map(g=>g.textContent),
   loaded:imgs.filter(i=>i.complete&&i.naturalWidth>0).length, imgs:imgs.length,
   srcs:imgs.map(i=>(i.currentSrc||i.src).split('/').pop())};});
 await p.screenshot({path:`/tmp/artlive/${tag}-top.png`});
 await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');pn.scrollTop=pn.scrollHeight*0.45});await sleep(1200);
 await p.screenshot({path:`/tmp/artlive/${tag}-mid.png`});
 await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');pn.scrollTop=pn.scrollHeight});await sleep(1500);
 await p.screenshot({path:`/tmp/artlive/${tag}-bottom.png`});
 console.log(tag,JSON.stringify({...st,srcs:undefined}),'bad',JSON.stringify(bad.slice(0,4)),'ducks',st.srcs.filter(s=>/duck|rabbit/.test(s)).length);
 await p.close();}
await b.close();})();
