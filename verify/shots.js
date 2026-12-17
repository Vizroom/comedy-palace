const puppeteer = require('/downloads/node_modules/puppeteer-core');
const URL = process.argv[2];
const W = parseInt(process.argv[3]||'390',10);
const prefix = process.argv[4]||'sec';
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-gpu','--hide-scrollbars','--disable-dev-shm-usage']});
  const p = await b.newPage();
  await p.setViewport({width:W, height:844, deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await p.goto(URL, {waitUntil:'networkidle2', timeout:120000});
  await new Promise(r=>setTimeout(r,2000));
  const H = await p.evaluate(()=>document.documentElement.scrollHeight);
  console.log('pageHeight', H);
  // collect section anchors
  const secs = await p.evaluate(()=>{
    const list=[];
    document.querySelectorAll('section, footer').forEach(el=>{
      const r=el.getBoundingClientRect();
      list.push({sel: el.id?('#'+el.id):('.'+(el.className||'').split(' ').filter(Boolean).join('.')), top: Math.round(r.top+scrollY), h: Math.round(r.height)});
    });
    return list;
  });
  console.log(JSON.stringify(secs));
  let i=0;
  for (const s of secs) {
    if (s.h < 200) continue;
    const steps = Math.min(3, Math.max(1, Math.ceil(s.h/844)));
    for (let k=0;k<steps;k++) {
      const y = s.top + Math.floor(k*(s.h-Math.min(844,s.h))/Math.max(1,steps-1));
      await p.evaluate(y=>window.scrollTo(0,y), y);
      await new Promise(r=>setTimeout(r,900));
      const f = `/downloads/${prefix}_${String(i).padStart(2,'0')}.png`;
      await p.screenshot({path:f});
      console.log(f, 'y='+y, s.sel);
      i++;
    }
  }
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
