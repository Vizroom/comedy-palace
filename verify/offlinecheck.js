const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/offchk',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--allow-file-access-from-files']});
for (const [tag,w,h,phone] of [['desk',1440,900,false],['phone',390,844,true]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 const net=[];p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))net.push(r.url().slice(0,90))});
 const errs=[];p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))});
 await p.goto('file:///tmp/off/Comedy%20Palace%20-%20Site%20(offline,%2067a345a).html',{waitUntil:'load',timeout:60000});
 await sleep(3000);
 const boot=await p.evaluate(()=>({heroLoaded:document.querySelector('.cp-hero img')?document.querySelector('.cp-hero img').complete:null,
   title:document.title, rooms:[...document.querySelectorAll('.cp-room-fab')].length}));
 await p.screenshot({path:`/tmp/offchk/${tag}-home.png`});
 if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(500)}
 const res=[];
 for (const label of ['ART WORK','SHOP DRAWING','LOBBY','VIP','BUFFET','FURNITURE']){
   await p.evaluate(l=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes(l)).click()},label);
   await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(2200);
   const st=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const imgs=[...pn.querySelectorAll('img')];
     return {cards:pn.querySelectorAll('.cp-tilt').length,imgs:imgs.length,loaded:imgs.filter(i=>i.complete&&i.naturalWidth>0).length};});
   res.push([label,JSON.stringify(st)]);
   if(label==='ART WORK')await p.screenshot({path:`/tmp/offchk/${tag}-art.png`});
   if(label==='SHOP DRAWING'){await p.screenshot({path:`/tmp/offchk/${tag}-drawings.png`});
     await p.evaluate(()=>document.querySelectorAll('.an-ov.open .an-panel .cp-tilt')[2].click());await sleep(2000);
     await p.screenshot({path:`/tmp/offchk/${tag}-ceiling.png`});
     await p.evaluate(()=>{const x=document.querySelector('.cp-sheet .cp-round');if(x)x.click()});await sleep(600);}
   await p.evaluate(()=>{const c=document.querySelector('.an-ov .cp-round');if(c)c.click()});await sleep(700);
 }
 console.log(tag,'boot',JSON.stringify(boot));
 console.log(tag,'rooms',res.map(r=>r.join(' ')).join(' | '));
 console.log(tag,'external requests',JSON.stringify(net.slice(0,5)),'console errors',JSON.stringify(errs.slice(0,3)));
 await p.close();}
await b.close();})();
