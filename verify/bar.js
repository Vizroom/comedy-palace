const puppeteer=require('/downloads/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--hide-scrollbars']});
  const p=await b.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto('http://127.0.0.1:8898/',{waitUntil:'networkidle2',timeout:120000});
  await sleep(2400);
  const bar=await p.evaluate(()=>{const b=document.getElementById('cpbar');if(!b)return null;
    const kids=[...b.children].map(c=>({cls:c.className,txt:(c.textContent||'').trim().slice(0,20),w:Math.round(c.getBoundingClientRect().width)}));
    const r=b.getBoundingClientRect();return {kids,h:Math.round(r.height),w:Math.round(r.width),bottom:Math.round(innerHeight-r.bottom),bg:getComputedStyle(b).backdropFilter};});
  console.log('bar',JSON.stringify(bar));
  await p.screenshot({path:'/downloads/b_hero.png'});
  // gallery
  await p.evaluate(()=>{const g=document.querySelector('#grid');window.scrollTo(0,g.getBoundingClientRect().top+scrollY+300)}); await sleep(1000);
  await p.screenshot({path:'/downloads/b_gal.png'});
  // sound tap
  const sndBefore=await p.evaluate(()=>{const s=document.getElementById('cp-sound');return s?s.className:null});
  await p.evaluate(()=>{const s=document.getElementById('cp-sound');if(s)s.click()}); await sleep(700);
  const sndAfter=await p.evaluate(()=>{const s=document.getElementById('cp-sound');return s?s.className:null});
  console.log('sound',JSON.stringify({sndBefore,sndAfter}));
  // spaces tap -> list
  await p.evaluate(()=>{const t=document.querySelector('.cp-fab-toggle');if(t)t.click()}); await sleep(900);
  const list=await p.evaluate(()=>{const fs=[...document.querySelectorAll('.cp-room-fab')].filter(f=>getComputedStyle(f).display!=='none');
    const car=document.querySelector('.cp-car');const cr=car?car.getBoundingClientRect():null;
    const overlaps=fs.filter(f=>{const q=f.getBoundingClientRect();return cr&&q.right>cr.left&&q.left<cr.right&&q.bottom>cr.top&&q.top<cr.bottom}).length;
    return {chips:fs.length,overlapsCarousel:overlaps,first:fs[0]?fs[0].textContent.trim():null};});
  console.log('list',JSON.stringify(list));
  await p.screenshot({path:'/downloads/b_list.png'});
  // close list, tap analysis
  await p.evaluate(()=>{const t=document.querySelector('.cp-fab-toggle');if(t)t.click()}); await sleep(700);
  const anSel='.an-fab:not(.cp-room-fab)';
  await p.evaluate(s=>{const a=document.querySelector(s);if(a)a.setAttribute('data-tap','1')},anSel);
  await p.click('[data-tap="1"]').catch(e=>console.log('click err',e.message));
  await sleep(1600);
  const anOpen=await p.evaluate(()=>{const ov=document.querySelector('.an-ov');return {open:!!(ov&&ov.classList.contains('open')),panelW:ov?Math.round(ov.getBoundingClientRect().width):0}});
  console.log('analysis',JSON.stringify(anOpen));
  await p.screenshot({path:'/downloads/b_analysis.png'});
  console.log('errors',JSON.stringify(errs.slice(0,4)));
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
