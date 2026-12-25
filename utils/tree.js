/*
MIT License

Copyright (c) 2026 MochiServe Studio

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
/* Native Canvas scene. MIT sprite artwork: xjsbx8/mochi-tree; see LICENSE.txt.
   Fixed-size pools, one shared turntable, no DOM, network, WebView or 3D engine. */
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// 圣诞树的 8 层（从下往上）：每层容量按半径给，下层多、上层少。
// 数量 N 按容量比例分到各层；N 越大越满，N 越小越松；所有层都至少有 1 只，树形不散。
const TIER_CAPS=[22,19,16,14,11,9,8,5];
const MIN_COUNT=24,MAX_COUNT=104,DEFAULT_COUNT=88;
// 树页可选的单张奶蛙图片（经典三帧转台仍然走下面的 6/7/8 帧逻辑）。
const EXTRA_IMAGES={santa:'home/santa-tree.png',p14:'covers/p14.jpg',p16:'covers/p16.jpg',p05:'covers/p05.jpg'};
function slots(count=DEFAULT_COUNT){
 count=clamp(Math.round(count),MIN_COUNT,MAX_COUNT);
 const total=TIER_CAPS.reduce((a,b)=>a+b,0);
 const raw=TIER_CAPS.map(c=>c*count/total);
 const nums=raw.map(Math.floor);
 let left=count-nums.reduce((a,b)=>a+b,0);
 const frac=raw.map((v,i)=>({i,f:v-Math.floor(v)})).sort((a,b)=>b.f-a.f);
 for(let k=0;k<left;k++)nums[frac[k%frac.length].i]++;
 const out=[],T=TIER_CAPS.length;
 for(let t=0;t<T;t++){
  const c=nums[t];if(!c)continue;
  const y=-2.65+t*(4.72/(T-1)),r=2.55-t*(1.95/(T-1)),off=t*.63;
  for(let j=0;j<c;j++){
   const a=off+j/c*TAU;
   out.push({x:Math.cos(a)*r,y,z:Math.sin(a)*r,a,id:out.length,phase:out.length*2.399,impulse:0,held:0,px:0,py:0,size:0,depth:0});
  }
 }
 return out;
}
async function create(canvas,config){
 const w=config.width,h=config.height,dpr=clamp(config.dpr||1,1,1.5);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 const g=canvas.getContext('2d');if(!g)throw Error('2D canvas unavailable');
 let dead=false,running=false,raf=0,last=0,time=0,yaw=0,velocity=.002,opened=false,reveal=0,shape='tree',waveAt=-100,frames=0;
 let pointer=null,selected=null,moved=false,zoom=1,panX=0,panY=0,pinch=null,message='圣诞快乐',textPoints=[];
 let frogs=[],order=[],count=0;
  const images=[];
  const extraImages={};
  let frogStyle='classic';
  let ornaments=[],ornamentImages={},ornamentSeq=1;
 const letters=Array.from({length:900},(_,i)=>({id:i,phase:i*2.399,impulse:0,held:0,px:0,py:0,size:0,depth:0,a:i*.35}));
 const foliage=Array.from({length:850},(_,i)=>{const f=((i*73)%851)/851,a=i*2.399;return {x:Math.cos(a)*(1-f)*2.5,y:-2.9+f*6,z:Math.sin(a)*(1-f)*2.5,s:i%3===0?1.4:.8,phase:i*.79};});
 const snow=Array.from({length:90},(_,i)=>({x:(i*137.3)%w,y:(i*79.1)%h,s:.5+i%3*.35,speed:8+i%13}));
  try{
  await Promise.all(Array.from({length:9},(_,i)=>new Promise((resolve,reject)=>{
   const image=canvas.createImage();image.onload=()=>{image.onload=null;image.onerror=null;images[i]=image;resolve();};
   image.onerror=()=>{image.onload=null;image.onerror=null;reject(Error('Mochi asset unavailable'));};image.src=config.base+'frog-'+i+'.png';
  })));
  }catch(e){dead=true;images.length=0;canvas.width=1;canvas.height=1;throw e;}
  try{
   await Promise.all(Object.keys(EXTRA_IMAGES).map(id=>new Promise((resolve)=>{
    const image=canvas.createImage();
    image.onload=()=>{image.onload=null;image.onerror=null;extraImages[id]=image;resolve();};
    image.onerror=()=>{image.onload=null;image.onerror=null;resolve();};
    image.src=config.base+EXTRA_IMAGES[id];
   })));
  }catch(_){}
  function setFrogStyle(value){
   if(value==='classic'||value==='hug'){frogStyle=value;paint(.016);return true;}
   if(extraImages[value]){frogStyle=value;paint(.016);return true;}
   return false;
  }
 function setCount(n){
  n=clamp(Math.round(Number(n)||DEFAULT_COUNT),MIN_COUNT,MAX_COUNT);
  count=n;frogs=slots(n);order=frogs.slice();
  return n;
 }
 setCount(config.count||DEFAULT_COUNT);
 let cy=h*.52;
 const scale=Math.min(w/7.6,Math.max(240,h*.62)/7.2);
  function fitCy(){cy=shape==='tree'?h*.46:h*.48;}
 function layout(value){
  message=value;const lines=value.split('\n').slice(0,4),unit=56,tw=4*unit,th=lines.length*unit;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
  g.save();g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#fff';g.font='bold 46px sans-serif';g.textBaseline='middle';
  lines.forEach((line,row)=>Array.from(line).slice(0,4).forEach((char,col)=>g.fillText(char,(4-Array.from(line).length)*unit/2+col*unit+5,row*unit+unit/2,unit-8)));
  g.restore();
  const pixels=g.getImageData(0,0,Math.min(canvas.width,Math.ceil(tw*dpr)),Math.min(canvas.height,Math.ceil(th*dpr))).data;
  // 排成字：每 4px 采样一次字形，把所有落在笔画里的点都交给奶娃；横竖用正脸（正势），
  // 撇/捺/拐折看局部走笔方向决定朝左还是朝右（拐角在右就朝右看，在左就朝左看）。
  const pw=Math.min(canvas.width,Math.ceil(tw*dpr)),ph=Math.min(canvas.height,Math.ceil(th*dpr)),step=4;
  textPoints=[];for(let row=0;row<lines.length;row++)for(let col=0;col<Math.min(4,Array.from(lines[row]).length);col++){
   const left=(4-Array.from(lines[row]).length)*unit/2+col*unit;
   const gcols=Math.floor((unit-8)/step),grows=Math.floor((unit-8)/step);
   const grid=Array.from({length:grows},()=>new Array(gcols).fill(false));
   for(let gy=0;gy<grows;gy++)for(let gx=0;gx<gcols;gx++){
    const x=left+4+gx*step,y=row*unit+4+gy*step,px=Math.round(x*dpr),py=Math.round(y*dpr);
    if(px<pw&&py<ph&&pixels[(py*pw+px)*4+3]>160)grid[gy][gx]=true;
   }
   for(let gy=0;gy<grows;gy++)for(let gx=0;gx<gcols;gx++){
    if(!grid[gy][gx])continue;
    let sxx=0,syy=0,hw=0,vw=0,mx=0,cnt=0;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
     if(!dx&&!dy)continue;
     const yy=gy+dy,xx=gx+dx;
     if(yy<0||yy>=grows||xx<0||xx>=gcols||!grid[yy][xx])continue;
     const w=1/Math.sqrt(dx*dx+dy*dy);
     mx+=dx*w;sxx+=w*dx*dx;syy+=w*dy*dy;
     if(Math.abs(dx)>Math.abs(dy))hw+=w;else if(Math.abs(dy)>Math.abs(dx))vw+=w;
     cnt++;
    }
    let frame=8,flip=false;
    if(cnt>=2){
     const straightH=sxx>syy*1.9,straightV=syy>sxx*1.9;
     if(!straightH&&!straightV){
      const corner=hw>0.9&&vw>0.9;
      // 拐角在右（邻点往左下延伸）→ 朝右看；拐角在左 → 朝左看。撇/捺按走笔的水平方向看。
      const right=corner?mx<0:mx>=0;
      frame=3;flip=!right;
     }
    }
    textPoints.push({x:left+4+gx*step-tw/2,y:row*unit+4+gy*step-th/2,frame,flip});
   }
  }
  if(textPoints.length>letters.length){const picked=[];for(let i=0;i<letters.length;i++)picked.push(textPoints[Math.floor((i+.5)*textPoints.length/letters.length)]);textPoints=picked;}
 }
 function baseRatio(){return Math.min(w/300,Math.max(180,h-280)/250);}
 function resetView(){zoom=1;panX=0;panY=0;}
 function clampView(){
  if(shape!=='text'){panX=0;panY=0;return;}
  const ratio=baseRatio()*zoom,lines=Math.max(1,message.split('\n').length);
  const bw=4*56*ratio,bh=lines*56*ratio;
  const maxX=Math.max(0,(bw-w)/2+Math.min(70,w*.18));
  const maxY=Math.max(0,(bh-h)/2+Math.min(70,h*.12));
  panX=clamp(panX,-maxX,maxX);panY=clamp(panY,-maxY,maxY);
 }
 // 排成字的缩放/平移：放大时优先让手指/光标下面的那个字不动（focal zoom）。
 function setZoom(next,fx,fy){
  if(dead)return zoom;
  if(shape!=='text'){zoom=clamp(next,.7,2.5);return zoom;}
  next=clamp(next,.8,4);
  if(Math.abs(next-zoom)<.001)return zoom;
  const old=zoom,k=next/old;
  if(fx===undefined)fx=w/2;if(fy===undefined)fy=h*.48;
  panX=(fx-w/2)-((fx-w/2)-panX)*k;
  panY=(fy-h*.48)-((fy-h*.48)-panY)*k;
  zoom=next;clampView();
  if(!running)paint(.016);
  return zoom;
 }
 function panBy(dx,dy){if(shape!=='text')return;panX+=dx;panY+=dy;clampView();}
 function pinchStart(a,b){
  if(shape!=='text'||!a||!b)return;
  const d=Math.hypot(b.x-a.x,b.y-a.y);if(d<2)return;
  pinch={d:d,mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},zoom:zoom,panX:panX,panY:panY};
 }
 function pinchMove(a,b){
  if(!pinch||shape!=='text'||!a||!b)return;
  const d=Math.hypot(b.x-a.x,b.y-a.y);if(d<2)return;
  const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const z=clamp(pinch.zoom*d/pinch.d,.8,4),k=z/pinch.zoom;
  panX=mid.x-w/2-((pinch.mid.x-w/2)-pinch.panX)*k;
  panY=mid.y-h*.48-((pinch.mid.y-h*.48)-pinch.panY)*k;
  zoom=z;clampView();
 }
 function pinchEnd(){pinch=null;}
 function setMessage(value){layout(value);resetView();}
 layout(message);
 function project(x,y,z,out){const c=Math.cos(yaw),s=Math.sin(yaw),xx=x*c-z*s,zz=x*s+z*c,p=12/(12-zz);out.px=w/2+xx*scale*zoom*p;out.py=cy-y*scale*zoom*p;out.depth=zz;out.factor=p;return out;}
 const point={};
 function star(x,y,r){g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,rr=i%2?r*.42:r;if(i)g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);else g.moveTo(x,y-r);}g.closePath();g.fill();}
 function loadOrnamentSource(orn){
  if(!orn||orn.type!=='photo'||orn.key||!orn.src)return Promise.resolve(orn);
  if(ornamentImages[orn.src]!==undefined)return Promise.resolve(ornamentImages[orn.src]?orn:null);
  return new Promise((resolve)=>{
   let im=null;
   try{im=canvas.createImage();}catch(_){resolve(null);return;}
   im.onload=()=>{im.onload=null;im.onerror=null;ornamentImages[orn.src]=im;resolve(orn);};
   im.onerror=()=>{im.onload=null;im.onerror=null;ornamentImages[orn.src]=null;resolve(null);};
   im.src=orn.src;
  });
 }
 function setOrnaments(list){
  ornaments=[];
  (Array.isArray(list)?list:[]).forEach((o)=>{
   if(!o||typeof o.frogId!=='number')return;
   const orn=Object.assign({},o);orn.id=o.id||('o'+(ornamentSeq++));ornaments.push(orn);
   if(orn.type==='photo'&&!orn.key&&orn.src)loadOrnamentSource(orn).then((ok)=>{if(!ok)ornaments=ornaments.filter((x)=>x!==orn);paint(.016);});
  });
  paint(.016);
 }
 function addOrnament(frogId,data){
  return new Promise((resolve)=>{
   const orn=Object.assign({id:'o'+(ornamentSeq++),frogId:frogId,type:(data&&data.type)||'wish'},data);
   if(orn.type==='photo'&&!orn.key&&orn.src){
    loadOrnamentSource(orn).then((ok)=>{if(ok){ornaments.push(orn);paint(.016);resolve(orn);}else resolve(null);});
    return;
   }
   ornaments.push(orn);paint(.016);resolve(orn);
  });
 }
 function drawOrnament(o,px,py,unit,f){
  if(!o||!f)return;
  const bob=Math.sin(time*1.8+f.phase)*1.1;
  const cx=px+unit*.23,cy=py+unit*.72+bob;
  const tilt=Math.sin(f.id*1.9+o.id.length*.7)*.10;
  g.save();
  g.strokeStyle='rgba(245,232,198,.55)';g.lineWidth=1;
  g.beginPath();g.moveTo(px+unit*.08,py-unit*.03);g.quadraticCurveTo((px+unit*.08+cx)/2,py+unit*.30,cx,cy-(o.type==='photo'?unit*.55:unit*.38));g.stroke();
  g.translate(cx,cy);g.rotate(tilt);
  if(o.type==='photo'){
   const iw=Math.max(40,unit*1.02),pad=Math.max(2.4,iw*.075),pw=iw-pad*2,capH=iw*.25,ih=pad+pw+capH;
   g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=7;g.shadowOffsetY=3;
   g.fillStyle='#fffdf7';g.fillRect(-iw/2,-ih/2,iw,ih);g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0;
   g.strokeStyle='#eadcbd';g.lineWidth=.8;g.strokeRect(-iw/2+.4,-ih/2+.4,iw-.8,ih-.8);
   const im=o.key?(extraImages[o.key]||null):(o.src?ornamentImages[o.src]:null);
   const x0=-iw/2+pad,y0=-ih/2+pad;
   g.fillStyle='#f3ead6';g.fillRect(x0,y0,pw,pw);
   if(im){
    const swe=im.width||im.naturalWidth||pw,she=im.height||im.naturalHeight||pw;
    const sc=Math.max(pw/swe,pw/she),sw=pw/sc,sh=pw/sc;
    g.drawImage(im,(swe-sw)/2,(she-sh)/2,sw,sh,x0,y0,pw,pw);
   }else{
    g.fillStyle='#c9b68e';g.font='bold '+Math.max(9,iw*.2)+'px "KaiTi","STKaiti",serif';g.textAlign='center';g.textBaseline='middle';g.fillText('奶娃',0,y0+pw*.5);
   }
   g.fillStyle='#7b4b33';g.textAlign='center';g.textBaseline='middle';
   g.font='600 '+Math.max(7,iw*.145)+'px "KaiTi","STKaiti","Songti SC",serif';
   g.fillText('圣诞快乐',0,y0+pw+capH*.52);
  }else{
   const text=String(o.text||'愿望').slice(0,12);
   const fs=Math.max(8,unit*.185),per=5;
   const lines=[];for(let i=0;i<text.length&&lines.length<2;i+=per)lines.push(text.slice(i,i+per));
   if(text.length>10&&lines.length)lines[lines.length-1]=text.slice(9,10)+'…';
   const tw=Math.max(42,unit*1.12),lh=fs*1.32,th=Math.max(34,lines.length*lh+fs*1.35);
   g.shadowColor='rgba(0,0,0,.32)';g.shadowBlur=6;g.shadowOffsetY=2;
   g.fillStyle='#fff6dc';g.strokeStyle='#d8aa55';g.lineWidth=1.2;
   g.beginPath();g.moveTo(-tw/2,-th/2+4);g.lineTo(tw/2-5,-th/2+4);g.lineTo(tw/2,-th/2+10);g.lineTo(tw/2,th/2-4);g.lineTo(-tw/2+6,th/2-4);g.lineTo(-tw/2,th/2-10);g.closePath();g.fill();g.shadowColor='transparent';g.shadowBlur=0;g.shadowOffsetY=0;g.stroke();
   g.fillStyle='#d99a36';g.font=Math.max(8,fs)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('✦',0,-th/2+fs*.85);
   g.fillStyle='#6a4a2e';g.font='600 '+fs+'px "KaiTi","STKaiti","Songti SC",serif';
   lines.forEach((ln,i)=>{g.fillText(ln,0,-th/2+fs*1.55+i*lh);});
  }
  g.restore();
 }
 function paint(dt){
  time+=dt;frames++;if(opened)reveal=Math.min(1,reveal+dt*.7);else reveal=.12;
  if(!pointer){yaw+=velocity*dt*30;velocity+=(.002-velocity)*Math.min(1,dt*1.5);}
  g.setTransform(dpr,0,0,dpr,0,0);g.globalAlpha=1;
  const bg=g.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#071a1c');bg.addColorStop(.55,'#15362d');bg.addColorStop(1,'#071310');g.fillStyle=bg;g.fillRect(0,0,w,h);
  const glow=g.createRadialGradient(w*.5,cy,5,w*.5,cy,w*.72);glow.addColorStop(0,'#75916d38');glow.addColorStop(1,'#102c2300');g.fillStyle=glow;g.fillRect(0,80,w,h-80);
  g.globalAlpha=.4;g.fillStyle='#f5edd0';for(const p of snow){p.y=(p.y+dt*p.speed)%h;g.beginPath();g.arc(p.x+Math.sin(time*.3+p.x)*5,p.y,p.s,0,TAU);g.fill();}
  g.globalAlpha=1;
  if(shape==='text'){
   const ratio=baseRatio()*zoom,centerY=h*.48,lines=message.split('\n'),unit=56;
   g.fillStyle='#f4dfa852';g.font=`bold ${46*ratio}px sans-serif`;g.textBaseline='middle';
   lines.forEach((line,row)=>Array.from(line).forEach((char,col)=>g.fillText(char,w/2+panX+((4-Array.from(line).length)*unit/2+col*unit+5-112)*ratio,centerY+panY+(row*unit+unit/2-lines.length*unit/2)*ratio,(unit-8)*ratio)));
   for(let i=0;i<textPoints.length;i++){const f=letters[i],p=textPoints[i];f.px=w/2+panX+p.x*ratio;f.py=centerY+panY+p.y*ratio;f.size=clamp(7.8*ratio,8,64);f.impulse*=Math.exp(-dt*4.3);const s=f.size*(1+f.impulse*.16);if(p.flip){g.save();g.translate(f.px,f.py);g.scale(-1,1);g.drawImage(images[p.frame],-s/2,-s/2,s,s);g.restore();}else g.drawImage(images[p.frame],f.px-s/2,f.py-s/2,s,s);}
   return;
  }
  // Lake and halo remain flat geometry; no full-screen offscreen render targets.
  const zs=scale*zoom,floorY=cy+zs*3.2;g.strokeStyle='#c8c69144';g.lineWidth=1;
  for(let r=0;r<3;r++){g.beginPath();g.ellipse(w/2,floorY,zs*(2.5+r*.3),zs*(.42+r*.06),0,0,TAU);g.stroke();}
  g.globalAlpha=reveal;
  for(const p of foliage){project(p.x,p.y,p.z,point);g.fillStyle=(Math.sin(time*1.6+p.phase)>.8)?'#f8e6a5':'#79aa83';g.fillRect(point.px,point.py,p.s*point.factor*zoom,p.s*point.factor*zoom);}
  project(0,3.35,0,point);g.fillStyle='#f9dfa0';g.shadowColor='#f1c971';g.shadowBlur=12;star(point.px,point.py,(15+Math.sin(time)*1.5)*zoom);g.shadowBlur=0;
  for(const f of frogs){
   project(f.x,f.y,f.z,f);
   f.impulse*=Math.exp(-dt*4.3);f.size=scale*1.08*f.factor*zoom;
   f.py-=Math.sin(Math.max(0,time-waveAt-f.id*.018)*11)*Math.exp(-Math.max(0,time-waveAt-f.id*.018)*2.5)*(time>=waveAt+f.id*.018?1:0)*scale*zoom*.28;
  }
  order.sort((a,b)=>a.depth-b.depth);
  for(const f of order){
   const breath=Math.sin(time*1.5+f.phase)*.018,squish=f.impulse*Math.cos(time*18),sx=1+breath+squish*.2,sy=1-breath-squish*.25;
   const size=f.size*(.2+.8*reveal),py=f.py+(1-reveal)*scale*1.5-(f.held?zs*.4:0);
   g.globalAlpha=reveal*(.73+.27*(f.depth+3)/6);
   const single=shape==='tree'&&frogStyle!=='classic'?(frogStyle==='hug'?images[7]:extraImages[frogStyle]):null;
   if(single){g.drawImage(single,f.px-size*sx/2,py-size*sy/2,size*sx,size*sy);}
   else{
    // 经典：只用睁眼的两眼帧（6/7/8）。转到左边用 frame 6，转到右边把 frame 6 镜像；正前/后都用 frame 8。
    const angle=((f.a+yaw)%TAU+TAU)%TAU,face=Math.cos(angle);
    let frame=8,flip=false;
    if(face>.32){frame=6;flip=true;}else if(face<-.32)frame=6;
    if(flip){g.save();g.translate(f.px,py);g.scale(-1,1);g.drawImage(images[frame],-size*sx/2,-size*sy/2,size*sx,size*sy);g.restore();}
    else g.drawImage(images[frame],f.px-size*sx/2,py-size*sy/2,size*sx,size*sy);
   }
  }
  if(ornaments.length){
   const unit=scale*zoom;
   for(const o of ornaments){const f=frogs[o.frogId];if(!f)continue;project(f.x,f.y,f.z,point);drawOrnament(o,point.px,point.py,unit,f);}
  }
  g.globalAlpha=1;
 }
 function tick(now){if(!running||dead)return;raf=canvas.requestAnimationFrame(tick);if(last&&now-last<32)return;const dt=last?Math.min((now-last)/1000,.05):.033;last=now;paint(dt);}
 function start(){if(dead||running)return;running=true;last=0;raf=canvas.requestAnimationFrame(tick);}
 function stop(){running=false;if(raf)canvas.cancelAnimationFrame(raf);raf=0;last=0;if(selected)selected.held=0;selected=null;pointer=null;pinch=null;}
 function dispose(){if(dead)return;stop();dead=true;images.length=0;frogs.length=0;letters.length=0;order.length=0;foliage.length=0;snow.length=0;ornaments.length=0;ornamentImages={};canvas.width=1;canvas.height=1;}
  function down(p){if(dead)return '';pointer={x:p.x,y:p.y,lastX:p.x,lastY:p.y};moved=false;selected=null;if(shape==='tree'){const sp={};project(0,3.35,0,sp);if(Math.hypot(p.x-sp.px,p.y-sp.py)<27)return 'star';}const active=shape==='text'?letters.slice(0,textPoints.length):order;for(let i=active.length-1;i>=0;i--){const f=active[i];if(Math.hypot(p.x-f.px,p.y-f.py)<f.size*.45){selected=f;f.impulse=1;f.held=1;break;}}return selected?'hit':'';}
 function move(p){if(!pointer)return;const dx=p.x-pointer.lastX,dy=p.y-pointer.lastY;pointer.lastX=p.x;pointer.lastY=p.y;if(Math.hypot(p.x-pointer.x,p.y-pointer.y)>8)moved=true;if(moved){if(selected)selected.held=0;if(shape==='text'){panBy(dx,dy);return;}yaw+=dx*.009;velocity=clamp(dx*.003,-.06,.06);}}
 function up(){const tapped=(!moved&&selected&&shape==='tree')?selected.id:-1;if(selected){selected.held=0;selected.impulse=1;}selected=null;pointer=null;return tapped;}
 paint(.016);
  return {start,stop,dispose,down,move,up,setOrnaments,addOrnament,ornaments(){return ornaments.slice();},ornamentCount(){return ornaments.length;},shape(value){shape=value==='text'?value:'tree';resetView();fitCy();},message:setMessage,zoom(value){return setZoom(value);},zoomAt(next,fx,fy){return setZoom(next,fx,fy);},panBy:panBy,resetView:resetView,pinchStart:pinchStart,pinchMove:pinchMove,pinchEnd:pinchEnd,frogStyle(value){if(value===undefined)return frogStyle;return setFrogStyle(value);},view(){return {zoom:Number(zoom.toFixed(2)),panX:Math.round(panX),panY:Math.round(panY),minZoom:shape==='text'?.8:.7,maxZoom:shape==='text'?4:2.5};},count(value){if(value===undefined)return count;const r=setCount(value);paint(.016);return r;},minCount:MIN_COUNT,maxCount:MAX_COUNT,open(){opened=true;reveal=1;},wave(){waveAt=time;},points(){return frogs.map(f=>[Math.round(f.px),Math.round(f.py),Math.round(f.size)]);},stats(){return {running,dead,shape,frames,yaw:Number(yaw.toFixed(3)),zoom,panX:Math.round(panX),panY:Math.round(panY),images:images.length,extraImages:Object.keys(extraImages).length,frogStyle,frogs:frogs.length,ornaments:ornaments.length,count,minCount:MIN_COUNT,maxCount:MAX_COUNT,textPoints:textPoints.length,pixels:canvas.width*canvas.height};}};
}
module.exports={create,slots,MIN_COUNT,MAX_COUNT,DEFAULT_COUNT};
