const puppeteer=require('/downloads/node_modules/puppeteer-core');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-gpu','--hide-scrollbars']});
  for (const [tag,url] of [['before','https://moataz967.github.io/comedy-palace/'],['after','http://127.0.0.1:8882/']]) {
    const p=await b.newPage();
    await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await p.goto(url,{waitUntil:'networkidle2',timeout:120000});
    await sleep(2200);
    // scroll into the gallery so a card + caption sit at the bottom
    await p.evaluate(()=>{const g=document.querySelector('#grid');window.scrollTo(0,g.getBoundingClientRect().top+scrollY+120)});
    await sleep(1200);
    const m=await p.evaluate(()=>{
      const pills=[...document.querySelectorAll('.an-fab,.cp-fab-toggle')].filter(x=>getComputedStyle(x).display!=='none');
      const caps=[...document.querySelectorAll('#grid .cp-cap')].filter(c=>{const r=c.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight});
      const pr=pills.map(x=>x.getBoundingClientRect());
      let hit=0;
      caps.forEach(c=>{const r=c.getBoundingClientRect();pr.forEach(q=>{if(r.right>q.left&&r.left<q.right&&r.bottom>q.top&&r.top<q.bottom)hit++})});
      const cap=caps[0];
      return {pills:pills.length, capsInView:caps.length, overlaps:hit,
        capTransform:cap?getComputedStyle(cap).transform:'none', capLift:cap?getComputedStyle(cap).getPropertyValue('--lift'):'',
        scrollW:document.documentElement.scrollWidth};
    });
    console.log(tag,JSON.stringify(m));
    await p.screenshot({path:`/downloads/pill_${tag}.png`});
    if(tag==='after'){
      // mid-scroll steadiness: two captures 120px apart, caption rect must not carry a transform
      await p.evaluate(()=>window.scrollBy(0,120)); await sleep(60);
      await p.screenshot({path:'/downloads/pill_scroll1.png'});
      const t1=await p.evaluate(()=>{const c=document.querySelectorAll('#grid .cp-cap')[1];return c?getComputedStyle(c).transform:null});
      await p.evaluate(()=>window.scrollBy(0,60)); await sleep(60);
      await p.screenshot({path:'/downloads/pill_scroll2.png'});
      const t2=await p.evaluate(()=>{const c=document.querySelectorAll('#grid .cp-cap')[1];return c?getComputedStyle(c).transform:null});
      console.log('midscroll transforms',JSON.stringify({t1,t2}));
      // space list open: analysis pill must come back
      await p.evaluate(()=>window.scrollTo(0,0)); await sleep(600);
      await p.click('.cp-fab-toggle').catch(()=>{}); await sleep(900);
      const vis=await p.evaluate(()=>[...document.querySelectorAll('.an-fab,.cp-fab-toggle')].filter(x=>getComputedStyle(x).display!=='none').map(x=>x.textContent.trim().slice(0,18)));
      console.log('with list open:',JSON.stringify(vis));
      await p.screenshot({path:'/downloads/pill_list.png'});
    }
    await p.close();
  }
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
