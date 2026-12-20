const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
  for (const url of process.argv.slice(2)) {
    const p = await b.newPage();
    await p.setViewport({width:1440,height:900});
    const errs=[];
    p.on('pageerror', e => errs.push('pageerror: '+String(e).slice(0,200)));
    p.on('console', m => { if(m.type()==='error') errs.push('err: '+m.text().slice(0,200)); });
    await p.goto(url, {waitUntil:'networkidle2', timeout:60000});
    await p.evaluate(()=>document.getElementById('car').scrollIntoView({block:'center'}));
    await sleep(2000);
    const st = await p.evaluate(() => {
      const ring=document.getElementById('ring');
      const cs=getComputedStyle(ring);
      const f=ring.firstElementChild, fs=f?getComputedStyle(f):null;
      // find cp-ring rules present in CSSOM
      let ringRules=[], sheets=document.styleSheets.length, rules=0, badSheets=[];
      for (const sh of document.styleSheets) {
        let rs; try { rs = sh.cssRules; } catch(e) { badSheets.push(String(e).slice(0,60)); continue; }
        rules += rs.length;
        for (const r of rs) if (r.selectorText && r.selectorText.includes('cp-ring')) ringRules.push(r.cssText.slice(0,120));
      }
      return {sheets, rules, badSheets, ringRules,
        ring:{w:cs.width,h:cs.height,pos:cs.position,ts:cs.transformStyle,tr:cs.transform.slice(0,40)},
        face:fs?{w:fs.width,h:fs.height,pos:fs.position,tr:fs.transform.slice(0,60),wi:fs.width}:null,
        carH: Math.round(document.getElementById('car').getBoundingClientRect().height)};
    });
    console.log('\n==', url);
    console.log(JSON.stringify(st,null,1));
    console.log('errors', JSON.stringify(errs.slice(0,4)));
    await p.close();
  }
  await b.close();
})();
