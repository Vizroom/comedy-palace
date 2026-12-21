const puppeteer=require('puppeteer-core');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
for (const [tag,w,h,phone] of [['desk',1440,900,false],['phone',390,844,true]]){
 const p=await b.newPage();await p.setViewport({width:w,height:h,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
 const reqs=[];p.on('response',r=>{if(/\.dwg|\.pdf/.test(r.url()))reqs.push(r.status()+' '+r.url().split('/').pop())});
 await p.goto(process.argv[2],{waitUntil:'networkidle2',timeout:60000});
 if(phone){await p.evaluate(()=>document.querySelector('.cp-fab-toggle').click());await sleep(400)}
 await p.evaluate(()=>{[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.trim().toUpperCase().includes('SHOP DRAWING')).click()});
 await p.waitForFunction(()=>document.querySelector('.an-ov.open .cp-room'),{timeout:8000});await sleep(1000);
 const card=await p.evaluate(()=>{const d=document.querySelector('.an-ov.open .cp-dlcard');return d?{text:d.innerText.replace(/\n+/g,' | ')}:null});
 const url=await p.evaluate(()=>{const m=JSON.stringify(window.CP||{});const r=m.match(/"url":"([^"]*\.dwg)"/);return r?r[1]:null});
 await p.screenshot({path:`/tmp/dl-${tag}.png`});
 console.log(tag,JSON.stringify(card),'url',url,'reqs',JSON.stringify(reqs));
 await p.close();}
await b.close();})();
