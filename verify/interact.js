const puppeteer = require('/downloads/node_modules/puppeteer-core');
const URL=process.argv[2], W=parseInt(process.argv[3]||'390',10), PRE=process.argv[4]||'int';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
    args:['--no-sandbox','--disable-gpu','--hide-scrollbars','--disable-dev-shm-usage']});
  const p=await b.newPage();
  await p.setViewport({width:W,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto(URL,{waitUntil:'networkidle2',timeout:120000});
  await sleep(2000);
  const shot=async(n)=>{await p.screenshot({path:`/downloads/${PRE}_${n}.png`}); console.log('shot',n);};
  // spaces sheet
  await p.click('.cp-fab-toggle'); await sleep(900); await shot('spaces');
  // first room fab
  const roomSel = await p.evaluate(()=>{
    const f=[...document.querySelectorAll('.an-fab')].filter(e=>getComputedStyle(e).display!=='none');
    const r=f.find(e=>/buffet|toilet|theatre|vip|art|cad|plan/i.test(e.textContent)&&e!==document.querySelector('.an-fab:not(.cp-room-fab)'));
    if(!r) return null;
    r.setAttribute('data-probe','1'); return r.textContent.trim();
  });
  console.log('room button:', roomSel);
  if(roomSel){ await p.click('[data-probe="1"]'); await sleep(1400); await shot('room_top');
    const H=await p.evaluate(()=>document.documentElement.scrollHeight);
    await p.evaluate(()=>window.scrollTo(0,700)); await sleep(900); await shot('room_mid');
    // room overflow check
    const ov=await p.evaluate(()=>{const vw=innerWidth;const bad=[];
      document.querySelectorAll('.an-ov, .an-ov *').forEach(el=>{const r=el.getBoundingClientRect();
        if(r.width>0&&(r.right>vw+1||r.left<-1)){bad.push({el:el.tagName.toLowerCase()+'.'+(el.className||'').toString().split(' ').slice(0,2).join('.'),l:Math.round(r.left),rr:Math.round(r.right),w:Math.round(r.width)});}});
      return {vw,scrollW:document.documentElement.scrollWidth,bad:bad.slice(0,25)};});
    console.log('ROOM',JSON.stringify(ov));
    // lightbox from a tilt card
    await p.evaluate(()=>window.scrollTo(0,300)); await sleep(600);
    const tilted = await p.evaluate(()=>{const t=document.querySelector('.an-ov.open .cp-tilt');if(!t)return null;t.setAttribute('data-lb','1');return t.querySelector('img')?.currentSrc.split('/').pop();});
    if(tilted){ await p.click('[data-lb="1"]'); await sleep(1400); await shot('lb');
      const ov2=await p.evaluate(()=>{const vw=innerWidth;const bad=[];document.querySelectorAll('.cp-lb, .cp-lb *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width>0&&(r.right>vw+1||r.left<-1))bad.push({el:el.tagName.toLowerCase()+'.'+(el.className||'').toString().split(' ').slice(0,2).join('.'),l:Math.round(r.left),rr:Math.round(r.right),w:Math.round(r.width)});});return {vw,bad:bad.slice(0,20)};});
      console.log('LB',JSON.stringify(ov2));
      await p.keyboard.press('Escape'); await sleep(800);
    }
  }
  // analysis panel
  await p.evaluate(()=>{const f=[...document.querySelectorAll('.an-fab')].find(e=>/analysis/i.test(e.textContent)&&getComputedStyle(e).display!=='none');if(f)f.setAttribute('data-an','1');});
  await p.click('[data-an="1"]').catch(()=>{}); await sleep(1600); await shot('an_top');
  await p.evaluate(()=>{const o=document.querySelector('.an-ov.open .an-scroll, .an-ov.open');if(o)o.scrollTop=600;}); await sleep(900); await shot('an_mid');
  const ov3=await p.evaluate(()=>{const vw=innerWidth;const bad=[];document.querySelectorAll('.an-ov.open, .an-ov.open *').forEach(el=>{const r=el.getBoundingClientRect();if(r.width>0&&(r.right>vw+1||r.left<-1))bad.push({el:el.tagName.toLowerCase()+'.'+(el.className||'').toString().split(' ').slice(0,2).join('.'),l:Math.round(r.left),rr:Math.round(r.right),w:Math.round(r.width)});});return {vw,scrollW:document.documentElement.scrollWidth,bad:bad.slice(0,25)};});
  console.log('AN',JSON.stringify(ov3));
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
