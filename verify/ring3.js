const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
  for (const url of process.argv.slice(2)) {
    const p = await b.newPage();
    await p.setViewport({width:1440,height:900});
    await p.goto(url, {waitUntil:'networkidle2', timeout:60000});
    await p.evaluate(()=>document.getElementById('car').scrollIntoView({block:'center'}));
    await sleep(2000);
    const st = await p.evaluate(() => {
      const ring=document.getElementById('ring');
      const f=ring.firstElementChild;
      return {faces:ring.children.length, ringT:(ring.getAttribute('style')||''),
        f0:(f.getAttribute('style')||''), ringH:Math.round(ring.getBoundingClientRect().height),
        f0w:Math.round(f.getBoundingClientRect().width),
        carPersp:getComputedStyle(document.getElementById('car')).perspective};
    });
    console.log(url.slice(-24), JSON.stringify(st));
    await p.close();
  }
  await b.close();
})();
