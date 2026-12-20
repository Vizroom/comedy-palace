const puppeteer=require('puppeteer-core');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function geo(p){return p.evaluate(()=>{const st=document.querySelector('.cp-sheet-stage').getBoundingClientRect();const im=document.querySelector('.cp-sheet-stage img');const m=new DOMMatrixReadOnly(getComputedStyle(im).transform);return{stx:st.left,sty:st.top,sw:st.width,sh:st.height,iw:parseFloat(im.style.width),nw:im.naturalWidth,tx:m.e,ty:m.f,pct:document.querySelector('.cp-sheet-pct').textContent};});}
(async()=>{
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--hide-scrollbars']});
const p=await b.newPage();await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(process.argv[2],{waitUntil:'networkidle2',timeout:60000});await sleep(1500);
await p.click('.cp-fab-toggle');await sleep(400);
await p.evaluate(()=>[...document.querySelectorAll('.cp-room-fab')].find(x=>x.textContent.includes('SHOP DRAWING')).click());
await sleep(800);
await p.evaluate(()=>document.querySelector('.an-ov.open .cp-tilt[data-i="0"]').click());
await sleep(3000);
for(let k=0;k<5;k++){await p.evaluate(()=>document.querySelector('.cp-sheet [data-a="in"]').click());await sleep(180);}
await sleep(400);
let g=await geo(p); console.log('zoom',g.pct);
await p.screenshot({path:'/tmp/shoplive/phone-plan-zoom0.png'});
const px=1560, py=1620;
const cx=g.stx+g.sw/2, cy=g.sty+g.sh/2;
for(let k=0;k<8;k++){
  g=await geo(p);
  const s=g.iw/g.nw;
  const sx=g.stx+g.tx+px*s, sy=g.sty+g.ty+py*s;
  const dx=cx-sx, dy=cy-sy;
  if(Math.abs(dx)<3&&Math.abs(dy)<3) break;
  await p.mouse.move(cx,cy); await p.mouse.down();
  for(let j=1;j<=8;j++){ await p.mouse.move(cx+dx*j/8, cy+dy*j/8); await sleep(25); }
  await p.mouse.up(); await sleep(250);
}
g=await geo(p);
await p.screenshot({path:'/tmp/shoplive/phone-plan-zoom.png',clip:{x:g.stx,y:g.sty+(g.sh-320)/2,width:g.sw,height:320}});
console.log('done',g.pct);
await b.close();})();
