(()=>{
'use strict';
const data=window.KICKER, $=id=>document.getElementById(id), all=q=>Array.from(document.querySelectorAll(q));
const picture=$('picture'),stack=$('stack'),canvas=$('canvas3d'),rail=$('rail'),status=$('status');
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const left=$('leftChoice'),right=$('rightChoice');
const labels={photo:'写真',cg:'CG · Cycles',wire:'ワイヤー',albedo:'Albedo',metalness:'Metalness',roughness:'Roughness',three:'Three.js'};
for(const sel of [left,right]){
 for(const [k,label] of Object.entries(labels))sel.add(new Option(label,k));
}
left.value='photo';right.value='cg';
let series='shot',key=data.shot[0],mode='compare',prior='compare',ratio=1,panX=0,panY=0,xs=[.5],drag=null,waiting=0;
let model=null,loader=null,reported='',lastTap=0,shot=key,free='A',pinch=null,padShown=true;
const pad=k=>String(k).padStart(2,'0'), bound=(x,m,M)=>Math.max(m,Math.min(M,x));
const views3D=[...data.free,...data.shot];
const stations=["6487", "6489", "6490", "6491", "6492", "6493", "6494", "6495", "6496", "6497", "6499", "6500", "6502", "6503", "6504", "6505", "6506", "6507", "6508", "6509", "6510", "6511", "6512", "6513", "6514", "6515", "6516", "6517", "6518", "6519", "6520"];
const inMap=()=>series==='map'||series==='tour';
const ids=()=>inMap()?stations:series==='free'?views3D:data.shot,current=()=>ids().indexOf(key);
const name=k=>stations.includes(k)?'DSC_'+k:'CAM '+k;
const path=(role,k)=>'media/'+role+'/'+k+'.webp';
const subjects=()=>[left.value,right.value];
function statusLine(s){status.textContent=s;status.hidden=!s}
function remember(){
 const value='#view/'+key+'/'+(inMap()?series:mode)+(series==='shot'?'/'+subjects().join(','):'');
 try{history.replaceState(null,'',value)}catch(_){}
}
function railBuild(){
 rail.replaceChildren();rail.classList.toggle('stations',inMap());
 for(const id of ids()){
  const el=document.createElement('button');el.type='button';el.dataset.key=id;
  if(inMap()){
   el.textContent=name(id);
   if(data.shot.includes(id)){
    const tag=document.createElement('small');tag.textContent='比較';el.append(tag);
   }
   el.addEventListener('click',()=>select(id));rail.append(el);continue;
  }
  const im=new Image(192,128);im.alt='';im.decoding='async';
  im.loading=ids().indexOf(id)<4?'eager':'lazy';im.src=path('thumb',id);
  const info=document.createElement('span'),label=document.createElement('small');
  label.textContent=name(id);info.append(label,data.titles[id]);el.append(im,info);
  el.title=data.titles[id];el.addEventListener('click',()=>select(id));rail.appendChild(el);
 }
}
function active(){
 for(const el of all('[data-series]'))el.setAttribute('aria-pressed',String(el.dataset.series===(inMap()?'map':series)));
 for(const b of rail.children)b.setAttribute('aria-current',String(b.dataset.key===key));
 const it=rail.children[current()];if(!it)return;
 let a=it.getBoundingClientRect(),r=rail.getBoundingClientRect();
 if(a.x<r.x||a.right>r.right)rail.scrollLeft+=(a.x+a.right-r.x-r.right)/2;
 if(a.y<r.y||a.bottom>r.bottom)rail.scrollTop+=(a.y+a.bottom-r.y-r.bottom)/2;
}

function updateHeader(){
 const live=mode==='live';
 $('identifier').textContent=name(key);$('hold').hidden=live||!data.test.includes(key);
 const map=series==='map',tour=series==='tour';
 $('caption').textContent=map?'室内と撮影位置':tour?name(key):data.titles[key];
 $('station').textContent=name(key);
 $('mapPhoto').hidden=!data.shot.includes(key);$('mapTools').hidden=!map;
 picture.classList.toggle('overview',map);
 canvas.tabIndex=map?-1:0;canvas.setAttribute('aria-hidden',String(map));
 $('counter').textContent=pad(current()+1)+' / '+pad(ids().length);
 picture.classList.remove('fallback');picture.classList.toggle('live',live);
 $('live').setAttribute('aria-pressed',String(live));
 $('live').innerHTML=icon(live&&!inMap()?'compare':'cube')+'<span>'+(map?'この位置へ':tour?'マップに戻る':live?'比較に戻る':'ここから3D')+'</span>';
 $('modes').hidden=live;$('liveTools').hidden=!live||map;
 $('layout').hidden=live;$('pilot').hidden=!live||map;$('pad').hidden=!live||map||!padShown;
 const side=mode==='side',toggle=side?'重ねる':'並べる';
 $('layout').innerHTML=icon(side?'compare':'tiles')+'<span>'+toggle+'</span>';
 $('layout').title=toggle;$('layout').setAttribute('aria-label',toggle);
 $('zoom').setAttribute('aria-label',live?'元の3D視点に戻す':'境界と倍率を戻す');
 $('out').setAttribute('aria-label',live?'遠ざかる':'縮小');
 $('in').setAttribute('aria-label',live?'近づく':'拡大');
 canvas.hidden=!live;stack.hidden=live;
 picture.classList.toggle('side',side);picture.tabIndex=live?-1:0;
 picture.setAttribute('aria-label',(live?'3D表示':'同じ画角の画像')+'　'+name(key)+'　'+$('caption').textContent);
 displayZoom();active();
}
function select(id,nextMode=inMap()?series:mode,save=true){
 const mapping=nextMode==='map'||nextMode==='tour';
 if(!(mapping?stations:views3D).includes(id))return;
 const isShot=data.shot.includes(id);
 const s=mapping?nextMode:isShot&&nextMode!=='live'?'shot':'free';
 const change=s!==series,was=mode;series=s;key=id;
 if(mapping)nextMode='live';
 if(isShot)shot=id;
 if(s==='free'){free=id;nextMode='live'}
 if(change)railBuild();
 if(nextMode!=='live')prior=nextMode;
 mode=nextMode;drag=null;pinch=null;
 if(change||mode!==was||ratio!==1)scale(1);
 updateHeader();
 if(save)remember();
 if(mode==='live')launch();
 else{model?.pause(true);renderImages()}
}
function drawCuts(){
 if(mode!=='compare')return;
 const w=stack.clientWidth;
 if(!w)return;
 for(const [i,el]of all('#stack .layer').entries()){
  el.style.clipPath='inset(0 '+(i?0:(1-xs[0])*100)+'% 0 '+(i?xs[0]*100:0)+'%)';
  const tag=el.querySelector('.tag'),gap=w>570?13:8;
  if(i){tag.style.right=gap+'px';tag.style.left='auto'}else tag.style.left=gap+'px';
  tag.style.visibility=(i?1-xs[0]:xs[0])*w<tag.offsetWidth+gap*1.5?'hidden':'';
 }
 const seam=stack.querySelector('.seam');
 if(seam){
  const pos=xs[0]*w,percent=Math.round(100*xs[0]);
  seam.style.left=(100*xs[0])+'%';seam.style.setProperty('--escape',(bound(pos,20,w-20)-pos)+'px');
  seam.setAttribute('aria-valuenow',percent);seam.setAttribute('aria-valuetext',percent+'%');
 }
}
function cut(i,val){xs[0]=bound(val,0,1);drawCuts()}
function separator(i,list){
 const b=document.createElement('button');b.className='seam';b.type='button';
 b.innerHTML='<span>'+icon('drag')+'</span>';b.setAttribute('role','slider');b.setAttribute('aria-valuemin','0');b.setAttribute('aria-valuemax','100');
 b.setAttribute('aria-label',labels[list[i]]+'と'+labels[list[i+1]]+'の境界');
 b.addEventListener('keydown',ev=>{
  const move={ArrowLeft:-.025,ArrowRight:.025,ArrowUp:.025,ArrowDown:-.025,Home:-2,End:2};
  if(!(ev.key in move))return;
  ev.preventDefault();ev.stopPropagation();cut(i,xs[i]+move[ev.key]*(ev.shiftKey?4:1));
 });
 b.addEventListener('pointerdown',ev=>{
  ev.preventDefault();ev.stopPropagation();if(ev.isTrusted)b.setPointerCapture(ev.pointerId);
  b.classList.add('active');b.focus({preventScroll:true});
 });
 b.addEventListener('pointermove',ev=>{
  if(ev.isTrusted&&!b.hasPointerCapture(ev.pointerId))return;
  const r=stack.getBoundingClientRect();cut(i,(ev.clientX-r.left)/r.width);
 });
 b.addEventListener('lostpointercapture',()=>b.classList.remove('active'));
 return b;
}
function renderImages(){
 const seq=++waiting;
 const list=subjects();
 
 picture.setAttribute('aria-busy','true');statusLine('');
 stack.style.setProperty('--count',list.length);stack.replaceChildren();
 const pending=list.map((role,i)=>{
  const layer=document.createElement('div');layer.className='layer';
  const im=new Image();im.draggable=false;im.decoding='async';
  im.alt=data.titles[key]+' ・ '+labels[role];
  const box=document.createElement('div');box.className='imgview';box.append(im);
  const tag=document.createElement('span');tag.className='tag '+role;tag.textContent=labels[role];
  layer.append(box,tag);stack.append(layer);
  im.src=path(role,key);
  return im.decode();
 });
 if(mode==='compare')xs.forEach((_,i)=>stack.append(separator(i,list)));
 drawCuts();transform();
 const timer=setTimeout(()=>{if(waiting===seq)statusLine('画像を読み込み中…')},430);
 Promise.all(pending).then(()=>{
  if(seq!==waiting)return;picture.setAttribute('aria-busy','false');
  statusLine('');drawCuts();
 }).catch(()=>{if(seq===waiting){picture.setAttribute('aria-busy','false');statusLine('画像を読み込めませんでした。視点を選び直してください。')}}).finally(()=>clearTimeout(timer));
}
function liveSize(){
 if(!model||mode!=='live')return;
 const b=canvas.getBoundingClientRect();if(b.width>1&&b.height>1)model.resize(b.width,b.height,window.devicePixelRatio||1)
}
function showFailure(msg){
 if(mode!=='live')return;
 picture.setAttribute('aria-busy','false');
 canvas.hidden=true;stack.hidden=false;picture.classList.add('fallback');
 stack.replaceChildren();model?.pause(true);
 statusLine(msg+' 「撮影視点」から撮影画像を見られます。');
}
function getViewer(){
 if(loader)return loader;
 loader=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='room.js';
  s.onload=()=>window.KickerScene?resolve(window.KickerScene):reject(Error('viewer'));s.onerror=()=>reject(Error('load'));
  document.head.appendChild(s);
 }).then(v=>v.start(canvas,msg=>{reported=msg;showFailure('3D表示が中断しました。')})).then(v=>{model=v;return v});
 return loader;
}
async function launch(){
 const seq=++waiting;stack.replaceChildren();picture.setAttribute('aria-busy','true');statusLine(model?'':'3Dを準備中…　6.9 MB');
 try{
  const m=await getViewer();if(seq!==waiting){if(mode!=='live')m.pause(true);return}
  m.pause(false);liveSize();m.move(key,series==='map');
  if(reported)throw Error('webgl');
  picture.setAttribute('aria-busy','false');statusLine('');displayZoom();
 }catch(_){
  if(seq!==waiting)return;
  if(!model)loader=null;
  showFailure('この環境では3Dを開けませんでした。WebGL 2 対応のブラウザーでお試しください。');
 }
}
function transform(){
 const lim=(ratio-1)/2;panX=bound(panX,-lim,lim);panY=bound(panY,-lim,lim);
 for(const a of all('.imgview'))a.style.transform='translate('+panX*100+'%,'+panY*100+'%) scale('+ratio+')';
 picture.dataset.zoom=String(ratio>1);
 displayZoom();
}
function displayZoom(){
 $('zoom').textContent=mode==='live'?'戻す':Number(ratio.toFixed(2))+'×';
 $('out').disabled=mode!=='live'&&ratio<=1;$('in').disabled=mode!=='live'&&ratio>=5;
}
function scale(s,x=.5,y=.5){
 const z=bound(s,1,5);panX=(panX+.5-x)*z/ratio+x-.5;panY=(panY+.5-y)*z/ratio+y-.5;
 ratio=z;if(ratio===1)panX=panY=0;transform();
}
function magnify(amount){if(mode==='live'){model?.zoom(1/amount)}else scale(ratio*amount)}

function reset(){
 if(mode==='live'){model?.move(key,series==='map',series==='map');return}
 xs=[.5];scale(1);drawCuts()
}
function anchor(ev){
 let boxes=all('#stack .layer').map(a=>a.getBoundingClientRect());
 const b=boxes.find(r=>ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom)||boxes[0]||stack.getBoundingClientRect();
 return [(ev.clientX-b.left)/b.width,(ev.clientY-b.top)/b.height,b.width,b.height];
}
function browse(n){select(ids()[(current()+n+ids().length)%ids().length])}
picture.addEventListener('pointerdown',ev=>{
 if(mode==='live'||ev.target.closest('.seam')||!ev.isPrimary)return;
 const [x,y,w,h]=anchor(ev);
 drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,px:panX,py:panY,w,h,time:performance.now()};
 if(ratio>1){picture.setPointerCapture(ev.pointerId);picture.classList.add('drag')}
});
picture.addEventListener('pointermove',ev=>{
 if(pinch||!drag||drag.id!==ev.pointerId||ratio<=1)return;
 panX=drag.px+(ev.clientX-drag.x)/drag.w;panY=drag.py+(ev.clientY-drag.y)/drag.h;transform();
});
picture.addEventListener('pointerup',ev=>{
 if(!drag||drag.id!==ev.pointerId)return;
 const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y,ms=performance.now()-drag.time;
 if(Math.hypot(dx,dy)<8&&ms<380){
  if(performance.now()-lastTap<350&&lastTap){scale(ratio>1?1:2.25,...anchor(ev));lastTap=0}
  else lastTap=performance.now();
 }else if(ratio===1&&Math.abs(dx)>64&&Math.abs(dy)<42&&ev.pointerType==='touch')browse(dx<0?1:-1);
 drag=null;picture.classList.remove('drag');
});
picture.addEventListener('pointercancel',()=>{drag=null;picture.classList.remove('drag')});
picture.addEventListener('wheel',ev=>{
 if(mode==='live'||!(ev.ctrlKey||ev.metaKey||document.body.classList.contains('immersive')))return;
 ev.preventDefault();scale(ratio*Math.exp(-ev.deltaY*.006),...anchor(ev));
},{passive:false});

function two(e){
 const [a,b]=e.touches,p={clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2};
 return {xy:anchor(p),dist:Math.max(6,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
picture.addEventListener('touchstart',e=>{
 if(mode==='live'||e.touches.length!==2)return;
 e.preventDefault();drag=null;pinch={...two(e),scale:ratio,px:panX,py:panY}
},{passive:false});
picture.addEventListener('touchmove',e=>{
 if(!pinch||mode==='live'||e.touches.length!==2)return;
 e.preventDefault();const q=two(e);
 const z=bound(pinch.scale*q.dist/pinch.dist,1,5);
 panX=(pinch.px+.5-pinch.xy[0])*z/pinch.scale+q.xy[0]-.5;
 panY=(pinch.py+.5-pinch.xy[1])*z/pinch.scale+q.xy[1]-.5;
 ratio=z;transform()
},{passive:false});
for(const evt of ['touchend','touchcancel'])picture.addEventListener(evt,()=>{pinch=null});

function switchPair(a,b){
 if(!Object.hasOwn(labels,a)||!Object.hasOwn(labels,b)||a===b)return;
 left.value=a;right.value=b;
 if(xs[0]<.04||xs[0]>.96)xs[0]=.5;
 remember();renderImages();
}
let oldPair=subjects();
for(const sel of [left,right])sel.addEventListener('change',()=>{
 if(left.value===right.value){
  if(sel===left)right.value=oldPair[0];else left.value=oldPair[1];
 }
 switchPair(left.value,right.value);oldPair=subjects()
});
$('swap').onclick=()=>{switchPair(right.value,left.value);oldPair=subjects()};
$('layout').onclick=()=>{mode=mode==='side'?'compare':'side';prior=mode;updateHeader();remember();renderImages()};
for(const el of all('[data-series]'))el.onclick=()=>{
 if(el.dataset.series==='map'){select(stations.includes(key)?key:shot,'map');return}
 if(el.dataset.series!==series)el.dataset.series==='shot'?select(shot,prior):select(free,'live')
};
$('prev').onclick=()=>browse(-1);$('next').onclick=()=>browse(1);
$('in').onclick=()=>magnify(1.4);$('out').onclick=()=>magnify(1/1.4);
$('zoom').onclick=reset;$('home3').onclick=reset;
$('mapReset').onclick=reset;
$('mapPhoto').onclick=()=>{left.value='photo';right.value='cg';oldPair=subjects();select(key,'compare')};
$('frusta').addEventListener('station',ev=>{if(series==='map')select(ev.detail,'map')});
$('pins').onclick=()=>{
 if(!model)return;
 const on=$('pins').getAttribute('aria-pressed')!=='true';
 $('pins').setAttribute('aria-pressed',String(on));model.pins(on);
};
const quality=$('quality');
quality.onclick=async()=>{
 if(!model)return;
 const on=quality.getAttribute('aria-pressed')!=='true';
 quality.disabled=true;
 try{await model.quality(on);quality.setAttribute('aria-pressed',String(on));quality.textContent='高品質'}
 catch{statusLine('高品質の描画を開始できません。通常表示を続けます。')}
 finally{quality.disabled=false}
};
canvas.addEventListener('samples',({detail:[i,n]})=>{
 quality.textContent=i===n?'高品質 ✓':'高品質 '+Math.round(100*i/n)+'%';
});
$('live').onclick=()=>{if(inMap()){select(key,series==='map'?'tour':'map');return}if(mode==='live')select(shot,prior);else select(shot,'live')};
const joystick=$('stick'),knob=$('knob'),lift=$('lift');
let axisX=0,axisZ=0,heightY=0,stickID=null,riseID=null;
function steer(){
 model?.steer(axisX,axisZ,heightY);
 knob.style.transform='translate('+(axisX*83)+'%,'+(-axisZ*83)+'%)'
}
function padmove(e){
 if(stickID!==e.pointerId)return;
 const box=joystick.getBoundingClientRect();
 let x=(e.clientX-box.left)/box.width-.5,z=.5-(e.clientY-box.top)/box.height;
 const d=Math.max(.30,Math.hypot(x,z));
 axisX=x/d;axisZ=z/d;steer()
}
function releaseStick(e){if(stickID===e.pointerId){stickID=null;axisX=axisZ=0;joystick.classList.remove('pressed');steer()}}
function releaseRise(e){if(riseID===e.pointerId){riseID=null;heightY=0;steer()}}
joystick.addEventListener('pointerdown',e=>{
 e.preventDefault();stickID=e.pointerId;if(e.isTrusted)joystick.setPointerCapture(e.pointerId);
 joystick.classList.add('pressed');padmove(e)
});
joystick.addEventListener('pointermove',padmove);
lift.addEventListener('pointerdown',e=>{
 const b=e.target.closest('button');if(!b)return;
 e.preventDefault();riseID=e.pointerId;if(e.isTrusted)lift.setPointerCapture(e.pointerId);
 heightY=Number(b.dataset.rise);steer()
});
for(const ev of ['pointerup','pointercancel','lostpointercapture']){
 joystick.addEventListener(ev,releaseStick);lift.addEventListener(ev,releaseRise);
}
for(const b of all('#pad button'))b.addEventListener('click',e=>{
 if(e.detail!==0||stickID!==null||riseID!==null)return;
 const [x,z]=(b.dataset.walk||'0,0').split(',').map(Number);
 model?.step(x*.16,Number(b.dataset.rise||0)*.12,z*.16)
});
function stop(){
 axisX=axisZ=heightY=0;riseID=stickID=null;joystick.classList.remove('pressed');knob.style.transform='';model?.halt()
}
window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{stop();if(!document.hidden&&mode==='live'&&model&&!reported)model.paint()});
$('pilot').onclick=()=>{
 stop();padShown=!padShown;$('pad').hidden=!padShown;
 $('pilot').setAttribute('aria-pressed',String(padShown));$('pilot').setAttribute('aria-label',padShown?'移動パッドを隠す':'移動パッドを表示')
};
function fullscreen(){
 const on=document.body.classList.toggle('immersive'),b=$('full');
 b.setAttribute('aria-pressed',String(on));b.innerHTML=icon(on?'small':'expand');b.setAttribute('aria-label',on?'通常表示へ':'拡大表示');
 for(const el of all('header,.study-status,.paper,footer'))el.inert=on;

 fit();
}
$('full').onclick=fullscreen;
function fit(){requestAnimationFrame(()=>{drawCuts();active();liveSize()})}
new ResizeObserver(fit).observe(picture);window.addEventListener('resize',fit);
document.addEventListener('keydown',ev=>{
 if(document.querySelector('dialog[open]')||ev.target.closest('select, input, textarea')||ev.ctrlKey||ev.altKey||ev.metaKey)return;
 if(ev.key==='Escape'&&document.body.classList.contains('immersive')){fullscreen();return}
 if(!$('viewer').getClientRects().length||$('viewer').getBoundingClientRect().bottom<90)return;
 if(mode==='live'&&series!=='map'&&ev.key.startsWith('Arrow'))return;
 const f={'ArrowRight':()=>browse(1),'ArrowLeft':()=>browse(-1),'+':()=>magnify(1.4),'=':()=>magnify(1.4),'-':()=>magnify(1/1.4),'0':reset};
 if(f[ev.key]){ev.preventDefault();f[ev.key]()}
});
for(const a of all('[data-view]'))a.addEventListener('click',e=>{e.preventDefault();left.value='photo';right.value='cg';oldPair=subjects();select(a.dataset.view,'compare');$('viewer').scrollIntoView()});
$('showHelp').onclick=()=>$('helpBox').showModal();
$('creditLink').onclick=()=>$('helpBox').close();
for(const d of all('dialog')){
 d.querySelector('.dismiss').onclick=()=>d.close();
 d.addEventListener('click',ev=>{if(ev.target===d){const a=d.getBoundingClientRect();if(ev.clientX<a.left||ev.clientX>a.right||ev.clientY<a.top||ev.clientY>a.bottom)d.close()}});
}
const deferred=all('.paper img[data-src]');
function fetchPlate(im){if(im.dataset.src){im.src=im.dataset.src;delete im.dataset.src}}
if('IntersectionObserver' in window){
 const watcher=new IntersectionObserver(list=>{
  for(const item of list)if(item.isIntersecting){fetchPlate(item.target);watcher.unobserve(item.target)}
 },{rootMargin:'220px 0px'});
 deferred.forEach(im=>watcher.observe(im));
}else deferred.forEach(fetchPlate);
let step=3;
const notes=[
 '台の外形、斜脚、壁面と家具を先に配置。カメラ位置はこの段階から固定しています。',
 '軸受け、選手、開口、書架と椅子を造形。陰影を見やすくするため中立色で確認しました。',
 '木目や金属、樹脂、ガラスを分け、天井照明の位置と広がりを調整しました。',
 '人形の輪郭と軸の反射、木口の曲面を調整。照明器具、棚の資料やクッションを作り直しました。',
 '編集用メッシュの制御辺です。面取りや細分化の前の形を示し、奥に隠れた線を抑えています。'
];
for(const k of data.stages)$('stageChoice').add(new Option(k+'　'+data.titles[k],k));
$('stageChoice').value='6504';
function showStage(){
 const item=$('stageChoice').value;
 for(const b of all('[data-step]'))b.setAttribute('aria-pressed',String(+b.dataset.step===step));
 $('stageImg').src=path(step===4?'control':'step'+step,item);
 $('stageImg').alt=data.titles[item]+' ・ '+all('[data-step]')[step].querySelector('span').textContent;
 $('stageNote').textContent=notes[step];
}
$('stageChoice').onchange=showStage;
for(const b of all('[data-step]'))b.onclick=()=>{step=+b.dataset.step;showStage()};
const figText={rods:'ロッドと選手の配置',map:'室内と撮影位置',under:'横桟の位置と接合部の修正'};
function openImage(src,title){
 $('figName').textContent=title;$('figure').src=src;$('figure').alt=title;
 $('printArea').classList.remove('actual');$('actual').textContent='原寸表示';$('detail').showModal();
 $('printArea').scrollTo(0,0);
}
for(const el of all('[data-paper]'))el.onclick=()=>openImage(path('paper',el.dataset.paper),figText[el.dataset.paper]);
$('stageLift').onclick=()=>openImage($('stageImg').src,$('stageImg').alt);
$('actual').onclick=$('figure').onclick=()=>{
 const a=$('printArea'),full=a.classList.toggle('actual');$('actual').textContent=full?'全体表示':'原寸表示';
 if(full)a.scrollTo((a.scrollWidth-a.clientWidth)/2,(a.scrollHeight-a.clientHeight)/2);else a.scrollTo(0,0)
};

// Album of image observations. Display via textContent, keep external references as links.
const {objects,refs}=window.KICKER_ARCHIVE;
const itemButtons=new Map(),itemRows=new Map(objects.map(r=>[r.id,r]));
const filters=[$('area'),$('term')];
let showing=null;
function node(tag,txt,cls){
 const t=document.createElement(tag);if(txt!=null)t.textContent=txt;if(cls)t.className=cls;return t;
}
function originalPhoto(k,pt){
 if(!data.shot.includes(k))return;
 left.value='photo';right.value='cg';oldPair=subjects();xs=[pt ? .66:.5];
 select(k,'compare');scale(1);
 if(pt){
  scale(4);panX=(.5-pt[1]/6211)*ratio;panY=(.5-pt[2]/4137)*ratio;transform();
 }
 drawCuts();$('viewer').scrollIntoView();$('picture').focus({preventScroll:true});
}
function linkTo(k,pt){
 const a=node(data.shot.includes(k)?'button':'span','DSC_'+k);
 if(a.tagName==='BUTTON'){
  a.type='button';a.className='textlink';
  a.onclick=()=>originalPhoto(k,pt);
  a.setAttribute('aria-label','DSC_'+k+' の比較を開く');
 }
 return a;
}
function locationList(r){
 const el=$('locationData');
 el.replaceChildren();
 const ns=new Set(r.marks.map(a=>a[0]));
 const intro=node('p','原写真の左上を (0, 0) として、右へ x、下へ y をピクセルで記録。3D座標は競技台を基準にした復元空間で、床が Z = 0 m です。','muted');
 el.append(intro);
 for(const [index,v] of Object.entries(r.features)){
  const box=node('div',null,'landmark');
  const h=node('h4',v.what);box.append(h);
  const obs=r.marks.filter(m=>m[3]===Number(index));
  const list=node('div',null,'observations');
  for(const m of obs){
   const row=node('div');
   row.append(linkTo(m[0],m),node('span','('+m[1]+', '+m[2]+') px'));
   list.append(row);
  }
  box.append(list);
  if(v.method==='T'){
   box.append(node('div','XYZ  ('+v.xyz.map(n=>n.toFixed(3)).join(', ')+') m','xyz'));
   box.append(node('p','最大再投影誤差 '+v.res.toFixed(2)+' px　交角 '+v.angle.toFixed(1)+'°　印を2 pxずらしたときの感度 '+v.sensitivity.toFixed(1)+' mm','muted'));
   if(v.status==='要注意')box.append(node('p','推定の注意点　'+(v.note||'位置は概算です。'),'warn'));
  }else box.append(node('p',(v.method==='H'?'奥行きは仮定のため座標を省略。':'位置は写真上だけで記録。')+(v.note||''),'muted'));
  el.append(box);
 }
 const vs=r.views.filter(k=>!ns.has(k));
 if(vs.length){
  const wrap=node('div',null,'otherPhotos');
  for(const k of vs)wrap.append(linkTo(k));
  el.append(node('p','ほかに物品やその一部を確認した写真','muted'),wrap);
 }
 $('positionTitle').textContent='撮影番号と座標　'+ns.size+'枚に印';
}
function itemDetail(r,rememberUrl=false){
 if(showing)itemButtons.get(showing)?.setAttribute('aria-pressed','false');
 showing=r.id;
 itemButtons.get(r.id).setAttribute('aria-pressed','true');
 $('itemID').textContent=r.id+'　/　'+r.area;
 $('itemTitle').textContent=r.name;
 const im=$('itemImage'),camera=r.marks[0][0];
 im.alt=r.name+'　DSC_'+camera+' の一部';im.src=path('items',r.id);
 $('enlargeItem').onclick=()=>openImage(im.src,im.alt);
 $('itemShot').textContent='DSC_'+camera+'　部分';
 const best=r.marks.find(m=>data.shot.includes(m[0]));
 const openKey=best?best[0]:r.views.find(k=>data.shot.includes(k));
 $('seeObject').hidden=!openKey;
 $('seeObject').onclick=()=>originalPhoto(openKey,best);
 $('seeObject').firstChild.nodeValue=(openKey===camera?'比較で見る':openKey+' で見る')+' ';
 const col=$('itemText');col.replaceChildren();
 const dd=node('dl');
 for(const [label,s] of [[r.status,r.title],['識別の手掛かり',r.evidence],['寸法・位置',r.measure],['判別の限界',r.limit]]){
  dd.append(node('dt',label),node('dd',s));
 }
 col.append(dd);
 $('positions').open=false;$('references').open=false;
 locationList(r);
 $('references').hidden=!r.sources.length;
 $('refTitle').textContent='照合資料　'+r.sources.length+'件';
 $('booklist').replaceChildren();
 for(const key of r.sources){
  const s=refs[key],row=node('div'),a=node('a',s.title);
  a.href=s.url;a.target='_blank';a.rel='noreferrer noopener';
  row.append(a,node('small',s.use+'　/　'+s.locator));$('booklist').append(row);
 }
 if(rememberUrl){try{history.replaceState(null,'','#item/'+r.id)}catch(_){}}
}
function simplify(s){return s.normalize('NFKC').toLowerCase().replace(/[\s_・‐‑–—-]+/g,'')}
const searchTexts=new Map();
for(const area of new Set(objects.map(r=>r.area)))$('area').add(new Option(area,area));
for(const r of objects){
 const b=node('button');b.type='button';b.dataset.item=r.id;b.setAttribute('aria-pressed','false');b.setAttribute('aria-controls','specimen');
 const img=new Image(70,42);img.alt='';img.loading='lazy';img.decoding='async';img.src=path('items',r.id);
 const text=node('span',null,'indexName');text.append(node('small',r.id+'　'+r.area),node('span',r.name));
 b.append(img,text);
 b.onclick=()=>{itemDetail(r,true);if(matchMedia('(max-width:750px)').matches&&$('itemTitle').getBoundingClientRect().bottom>innerHeight*.7)$('specimen').scrollIntoView({block:'start'})};
 itemButtons.set(r.id,b);$('objectList').append(b);
 searchTexts.set(r.id,simplify([r.id,r.name,r.area,r.title,r.status,r.evidence,...r.views.map(k=>'DSC_'+k)].join(' ')));
}
function filterItems(prefer=null){
 const [area,term]=filters.map(t=>t.value),words=term.trim().split(/\s+/).map(simplify);
 const found=objects.filter(r=>(!area||r.area===area)&&words.every(t=>searchTexts.get(r.id).includes(t)));
 for(const r of objects)itemButtons.get(r.id).hidden=!found.includes(r);
 $('hits').textContent=found.length+' / '+objects.length+' 項目';
 $('clearSearch').hidden=!(area||term);
 $('noResult').hidden=!!found.length;$('specimen').hidden=!found.length;
 $('objectList').hidden=!found.length;
 if(found.length){
  const sel=found.find(r=>r.id===prefer)||found[0];itemDetail(sel);
  const b=itemButtons.get(sel.id),box=$('objectList');
  box.scrollTop=b.offsetTop-10;
 }
}
for(const el of filters)el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{filterItems();if(location.hash.startsWith('#item/'))history.replaceState(null,'','#catalog')});
function clearFilter(){filters.forEach(el=>el.value='');filterItems()}
$('clearSearch').onclick=()=>{clearFilter();$('term').focus({preventScroll:true});if(location.hash.startsWith('#item/'))history.replaceState(null,'','#catalog')};
function itemRoute(){
 const id=location.hash.split('/')[1];
 if(location.hash.startsWith('#item/')&&itemRows.has(id)){
  for(const f of filters)f.value='';
  filterItems(id);requestAnimationFrame(()=>$('catalog').scrollIntoView());return true;
 }
 return false;
}
if(!itemRoute())filterItems();
window.addEventListener('hashchange',itemRoute);


function route(){
 const [,id,act,combo]=location.hash.split('/');
 if(location.hash.startsWith('#view/')&&stations.includes(id)&&['map','tour'].includes(act)){
  select(id,act,false);$('viewer').scrollIntoView();return true;
 }
 if(!location.hash.startsWith('#view/')||(!data.shot.includes(id)&&!data.free.includes(id)))return false;
 const [a,b]=(combo||'photo,cg').split(',');
 if(Object.hasOwn(labels,a)&&Object.hasOwn(labels,b)&&a!==b){left.value=a;right.value=b;oldPair=subjects()}
 if(act==='live'){select(id,'live',false)}
 else select(id,act==='side'?'side':'compare',false);
 $('viewer').scrollIntoView();return true;
}
window.addEventListener('hashchange',route);railBuild();showStage();
if(!route())select(key,'compare',false);
})();
