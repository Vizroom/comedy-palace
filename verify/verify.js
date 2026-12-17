const puppeteer=require('/downloads/node_modules/puppeteer-core');
const URL=process.argv[2], W=parseInt(process.argv[3]), TAG=process.argv[4];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
    args:['--no-sandbox','--disable-gpu','--hide-scrollbars','--disable-dev-shm-usage']});
  const p=await b.newPage();
  await p.setViewport({width:W,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await p.goto(URL,{waitUntil:'networkidle2',timeout:120000});
  await sleep(2200);
  const m=await p.evaluate(()=>{
    const vw=innerWidth, bad=[];
    document.querySelectorAll('img').forEach(im=>{const r=im.getBoundingClientRect();
      if(r.width===0)return; if(im.closest('.cp-face')||im.closest('.cp-tilt')||im.closest('.cp-plane')||im.closest('#analysis'))return;
      if(r.right>vw+1||r.left<-1) bad.push({src:(im.currentSrc||im.src).split('/').pop(),l:Math.round(r.left),rr:Math.round(r.right),w:Math.round(r.width)});});
    const ph=document.querySelector('.cp-phone'), pr=ph?ph.getBoundingClientRect():null;
    const hero=(document.querySelector('#planes img')||{}).currentSrc||'';
    return {vw,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,
      badImages:bad, phone: pr?{l:Math.round(pr.left),r:Math.round(pr.right),w:Math.round(pr.width),h:Math.round(pr.height),tilt:getComputedStyle(ph).transform}:null,
      hero, logo:(document.querySelector('.cp-nav img')||{}).currentSrc||''};
  });
  console.log(TAG, JSON.stringify(m));
  // brand section screenshot
  const y=await p.evaluate(()=>{const s=document.querySelector('.cp-brand');return s?Math.round(s.getBoundingClientRect().top+scrollY)-60:0;});
  await p.evaluate(y=>window.scrollTo(0,y), y); await sleep(1100);
  await p.screenshot({path:`/downloads/fix_brand_${TAG}.png`});
  await p.evaluate(()=>window.scrollTo(0,0)); await sleep(900);
  await p.screenshot({path:`/downloads/fix_hero_${TAG}.png`});
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
