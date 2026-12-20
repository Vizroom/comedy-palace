const puppeteer=require('puppeteer-core');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
for(const [tag,w,h,mob] of [['desk',1440,900,false],['phone',390,844,true]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
 await p.goto('http://localhost:8906/index.html',{waitUntil:'networkidle2'});
 await p.evaluate(()=>{document.getElementById('auto').click();document.getElementById('car').scrollIntoView({block:'center'})});
 await sleep(1200);
 await p.evaluate(()=>{document.querySelector('.cp-face.is-front').click()});
 await sleep(1500);
 const st=await p.evaluate(()=>{const w=document.getElementById('lbwrap');const lb=w.querySelector('.cp-lb');
   return {html:w.innerHTML.length, hasLb:!!lb, txt:(lb?lb.textContent:'').slice(0,60), img: lb?!!lb.querySelector('img'):false};});
 await p.screenshot({path:`/tmp/ringok/${tag}-lb.png`});
 console.log(tag,JSON.stringify(st));
 // step next inside lightbox
 const nx=await p.evaluate(()=>{const n=document.getElementById('ln');if(!n)return 'no ln';n.click();return document.getElementById('lbwrap').textContent.slice(0,50)});
 console.log(tag,'after next:',nx);
 await p.close();}
await b.close();})();
