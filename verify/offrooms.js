const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/offchk',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const URL='file:///tmp/off/Comedy%20Palace%20-%20Site%20(offline,%2067a345a).html';
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--allow-file-access-from-files']});
const out=[];
for (const label of ['LOBBY','VIP ROOM','BUFFET','ART WORK','FURNITURE','SHOP DRAWING']){
 const p=await b.newPage();await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const net=[];p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))net.push(r.url().slice(0,60))});
 await p.goto(URL,{waitUntil:'load',timeout:60000});await sleep(1800);
 await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(500);
 const ok=await p.evaluate(l=>{const f=[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes(l));if(!f)return false;f.click();return true},label);
 if(!ok){out.push([label,'no fab']);await p.close();continue;}
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(2600);
 const st=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const imgs=[...pn.querySelectorAll('img')];
  return {cards:pn.querySelectorAll('.cp-tilt').length,imgs:imgs.length,loaded:imgs.filter(i=>i.complete&&i.naturalWidth>0).length,
   dl:!!pn.querySelector('.cp-dlcard'), title:(pn.querySelector('h2')||{}).innerText};});
 out.push([label,JSON.stringify(st),'net:'+net.length]);
 if(label==='ART WORK'){await p.screenshot({path:'/tmp/offchk/phone-art.png'});}
 if(label==='SHOP DRAWING'){await p.screenshot({path:'/tmp/offchk/phone-drawings.png'});
   await p.evaluate(()=>document.querySelectorAll('.an-ov.open .an-panel .cp-tilt')[2].click());await sleep(2200);
   const z=await p.evaluate(()=>{const t=document.querySelector('.cp-sheet-top'),i=document.querySelector('.cp-sheet img');return {top:t?t.innerText.replace(/\s+/g,' '):null,w:i?i.naturalWidth:0};});
   out.push(['ceiling',JSON.stringify(z)]);await p.screenshot({path:'/tmp/offchk/phone-ceiling.png'});}
 await p.close();
}
console.log(out.map(r=>r.join(' ')).join('\n'));
await b.close();})();
