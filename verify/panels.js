const puppeteer=require('puppeteer-core');
const URL=process.argv[2], OUT=process.argv[3];
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--hide-scrollbars']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL,{waitUntil:'networkidle2',timeout:60000});
const pos={top:0,mid:2600,bottom:99999};
for (const [pn,label] of [['shop','SHOP DRAWING'],['furn','FURNITURE']]) {
  for (const k of ['top','mid','bottom']) {
    await p.evaluate(y=>window.scrollTo(0,y===99999?document.body.scrollHeight:y),pos[k]);
    await new Promise(r=>setTimeout(r,500));
    const open=await p.evaluate(()=>!!document.querySelector('.an-ov.open'));
    if(open){await p.evaluate(()=>{const x=document.querySelector('.an-ov.open .an-x');if(x)x.click()});await new Promise(r=>setTimeout(r,500))}
    await p.click('.cp-fab-toggle'); await new Promise(r=>setTimeout(r,350));
    await p.evaluate(l=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes(l)).click()},label);
    await new Promise(r=>setTimeout(r,1000));
    const st=await p.evaluate(()=>{const pn=document.querySelector('.an-ov.open .an-panel');const cs=getComputedStyle(pn);const ov=getComputedStyle(document.querySelector('.an-ov.open'));
      return {bg:cs.backgroundColor,img:cs.backgroundImage.slice(0,60),ovBg:ov.backgroundColor,ovOp:ov.opacity,scrollY:Math.round(scrollY),cards:pn.querySelectorAll('.cp-tilt').length}});
    console.log(pn+'-'+k, JSON.stringify(st));
    await p.screenshot({path:`${OUT}/${pn}-${k}.png`});
    await p.evaluate(()=>{const x=document.querySelector('.an-ov.open .an-x');if(x)x.click()});
    await new Promise(r=>setTimeout(r,400));
  }
}
console.log('errs',JSON.stringify(errs));
await b.close();})();
