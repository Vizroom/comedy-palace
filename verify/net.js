const puppeteer=require('/downloads/node_modules/puppeteer-core');
const URL=process.argv[2], W=parseInt(process.argv[3]||'390',10);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
    args:['--no-sandbox','--disable-gpu','--hide-scrollbars','--disable-dev-shm-usage']});
  const p=await b.newPage();
  await p.setViewport({width:W,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const cdp=await p.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6*1024*1024/8,uploadThroughput:750*1024/8,connectionType:'cellular4g'});
  const reqs=new Map(); let total=0, byType={};
  cdp.on('Network.responseReceived',e=>{reqs.set(e.requestId,{url:e.response.url,type:e.type,status:e.response.status});});
  cdp.on('Network.loadingFinished',e=>{const r=reqs.get(e.requestId);if(!r)return;const n=e.encodedDataLength||0;total+=n;r.bytes=n;byType[r.type]=(byType[r.type]||0)+n;});
  const t0=Date.now();
  await p.goto(URL,{waitUntil:'load',timeout:120000});
  await sleep(1200);
  const firstPaint=Date.now()-t0;
  await sleep(4000);
  const afterLoad=total, afterLoadT=Date.now()-t0;
  const first=await p.evaluate(()=>({perf:performance.getEntriesByType('navigation')[0]?{dcl:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd),load:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd)}:{},hero:(document.querySelector('#planes img')||{}).currentSrc}));
  // walk the page
  const H=await p.evaluate(()=>document.documentElement.scrollHeight);
  for(let y=0;y<H;y+=700){ await p.evaluate(y=>window.scrollTo(0,y),y); await sleep(320); }
  await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  for(let i=0;i<40;i++){ await sleep(500); }
  const full=total, fullT=Date.now()-t0;
  const list=[...reqs.values()].filter(r=>r.bytes);
  const imgs=list.filter(r=>r.type==='Image');
  const fmt=u=>{const m=u.split('?')[0].match(/\.([a-z0-9]+)$/i);return m?m[1].toLowerCase():'other';};
  const byFmt={}; imgs.forEach(r=>{const f=fmt(r.url);byFmt[f]=(byFmt[f]||0)+r.bytes;});
  const sizes={}; imgs.forEach(r=>{const m=r.url.match(/-(\d+)\.(avif|webp)$/);const k=m?m[1]+'px':(/-(\d+)\./.test(r.url)?'full':'single');sizes[k]=(sizes[k]||0)+1;});
  console.log(JSON.stringify({vw:W,pageHeight:H,
    firstScreenBytes:afterLoad, firstScreenSec:+(afterLoadT/1000).toFixed(1),
    fullPageBytes:full, fullPageSec:+(fullT/1000).toFixed(1),
    byType, imageFmt:byFmt, imageCount:imgs.length, imageVariants:sizes,
    requests:list.length, first:first, sampleImages:imgs.slice(0,8).map(r=>({u:r.url.split('/').pop(),b:r.bytes}))},null,1));
  await b.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
