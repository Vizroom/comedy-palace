const puppeteer=require('puppeteer-core');const fs=require('fs');fs.mkdirSync('/tmp/last',{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
const p=await b.newPage();await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const bad=[];p.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))bad.push(r.status()+' '+r.url().split('/').pop())});
await p.goto('https://vizroom.github.io/comedy-palace/',{waitUntil:'networkidle2',timeout:90000});await sleep(2500);
await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(500);
await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('SHOP DRAWING')).click()});
await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(3000);
// scroll the room so the three cards are on screen together
const info=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const cards=[...pn.querySelectorAll('.cp-tilt')];
 const top=cards[0].offsetTop-30; pn.scrollTop=top; return {n:cards.length, caps:cards.map(c=>c.textContent.replace(/\s+/g,' ').trim())};});
await sleep(1500);
await p.screenshot({path:'/tmp/last/phone-drawings.png'});
// each sheet opened
for (const i of [0,1,2]){
  await p.evaluate(k=>document.querySelectorAll('.an-ov.open .an-panel .cp-tilt')[k].click(),i);await sleep(2200);
  const t=await p.evaluate(()=>{const top=document.querySelector('.cp-sheet-top'),n=document.querySelector('.cp-sheet-note');return {top:top?top.innerText.replace(/\s+/g,' '):null,note:n?n.innerText.replace(/\s+/g,' '):null}});
  await p.screenshot({path:`/tmp/last/phone-sheet${i+1}.png`});
  console.log('sheet',i+1,JSON.stringify(t));
  await p.evaluate(()=>{const x=document.querySelector('.cp-sheet .cp-round');if(x)x.click()});await sleep(800);
}
// artwork sanity
await p.evaluate(()=>{const c=document.querySelector('.an-ov.open .cp-round');if(c)c.click()});await sleep(900);
await p.evaluate(()=>{const c=document.querySelector('.an-ov .cp-round');if(c)c.click()});await sleep(900);
await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('ART WORK')).click()});
await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:10000});await sleep(2500);
const art=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const imgs=[...pn.querySelectorAll('img')];
 return {cards:pn.querySelectorAll('.cp-tilt').length,loaded:imgs.filter(i=>i.complete&&i.naturalWidth>0).length,imgs:imgs.length,
 srcs:imgs.map(i=>(i.currentSrc||i.src).split('/').pop())};});
console.log('drawings',JSON.stringify(info));
console.log('artwork',JSON.stringify({cards:art.cards,loaded:art.loaded,imgs:art.imgs,ducks:art.srcs.filter(s=>/duck|rabbit/.test(s)).length}));
console.log('bad',JSON.stringify(bad.slice(0,4)));
await b.close();})();
