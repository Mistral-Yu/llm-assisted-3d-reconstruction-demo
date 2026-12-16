(()=>{
'use strict';
const data=window.KICKER, $=id=>document.getElementById(id), all=q=>Array.from(document.querySelectorAll(q));
const langMenu=$('language'), translations=window.KICKER_LANG, languages=['en','ja','zh-CN'];
const pref='reconstruction.demo.language';
const requested=new URL(location.href).searchParams.get('lang');
let saved='';
try{saved=localStorage.getItem(pref)}catch{}
let locale=languages.includes(requested)?requested:languages.includes(saved)?saved:'ja';
const t=n=>translations.messages[n][languages.indexOf(locale)];
const slots=[];
const iterator=document.createTreeWalker(document,NodeFilter.SHOW_COMMENT);
while(iterator.nextNode()){
 const marker=iterator.currentNode;
 if(/^i\d+$/.test(marker.data)&&marker.nextSibling?.nodeType===3)
  slots.push([marker.nextSibling,+marker.data.slice(1)]);
}
const attrs=[];
for(const el of all('[data-i-aria-label],[data-i-alt],[data-i-content],[data-i-placeholder],[data-i-title]')){
 for(const a of el.attributes)if(a.name.startsWith('data-i-'))attrs.push([el,a.name.slice(7),+a.value]);
}
const original=window.KICKER_ARCHIVE;
const objects=original.objects.map(o=>({...o})),refs={};
const codes=new Map(translations.messages.map((m,i)=>[m[1],i]));
function applyLocale(){
 document.documentElement.lang=langMenu.value=locale;
 document.title="Certosa del Galluzzo · Kicker | "+t(0);
 $('csvList').href='inventory/'+locale+'.csv';
 $('mdList').href='inventory/'+locale+'.md';
 const repo='https://github.com/Mistral-Yu/llm-assisted-3d-reconstruction-in-blender';
 for(const [node,index] of slots)node.nodeValue=t(index);
 for(const [el,attr,index]of attrs)el.setAttribute(attr,t(index));
 for(const a of all('a[href^="'+repo+'"]'))a.href=repo+(locale==='en'?'':'/blob/main/README.'+locale+'.md');
 document.querySelector('#sources [rel=license]').href='https://creativecommons.org/licenses/by-nc-sa/4.0/deed.'+(locale==='zh-CN'?'zh-hans':locale);
 for(const [k,id]of Object.entries(translations.titles))data.titles[k]=t(id);
 const lng=locale==='en'?0:1;
 objects.forEach((o,i)=>{
  const source=original.objects[i];
  Object.assign(o,source);
  if(locale==='ja')return;
  const [name,title,evidence,measure,limit,points]=translations.records[o.id][lng];
  Object.assign(o,{name,title,evidence,measure,limit,area:t(codes.get(source.area)),status:t(codes.get(source.status)),features:{}});
  Object.entries(source.features).forEach(([key,f],j)=>{
   o.features[key]={...f,what:points[j],note:f.note?translations.notes[f.noteId][lng]:''};
  });
 });
 for(const [key,r] of Object.entries(original.refs)){
  const [title,where,use]=translations.refs[key];
  refs[key]=locale==='ja'?r:{...r,title,locator:where[lng],use:use[lng]};
 }
}
applyLocale();

const abbey=window.GALLUZZO;
const tr=(id)=>abbey.text[id][languages.indexOf(locale)];
function translateAbbey(){
 for(const a of all('[data-tr]'))a.textContent=tr(a.dataset.tr);
 for(const a of all('[data-label]'))a.setAttribute('aria-label',tr(a.dataset.label));
 for(const [key,labels] of Object.entries(abbey.names))abbey.titles[key]=labels[languages.indexOf(locale)];
 $('shotCount').textContent=abbey.shot.length;
 $('a-sources').querySelector('a[rel=license]').href='https://creativecommons.org/licenses/by/4.0/deed.'+(locale==='zh-CN'?'zh-hans':locale);
}
translateAbbey();
const compressedPass=new Set(['photo','cg','three','albedo','ground','weight','wire','roughness']);
const plateExt=role=>compressedPass.has(role)?'.avif':'.webp';
function mountGallery(data,isCG){
const root=document.getElementById(isCG?'abbey':'kicker');
const $=id=>document.getElementById((isCG?'a-':'')+id);
const all=q=>Array.from(root.querySelectorAll(isCG?q.replace(/#(stack|pad)/g,'#a-$1'):q));
const prefix=isCG?'#cg/':'#view/';
const picture=$('picture'),stack=$('stack'),canvas=$('canvas3d'),rail=$('rail'),status=$('status');
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const left=$('leftChoice'),right=$('rightChoice');
function channels(){return {photo:t(194),cg:'CG · Cycles',wire:t(116),albedo:t(269),metalness:t(270),roughness:t(271),three:'Three.js',...(isCG?{ground:tr('groundPass'),weight:tr('weightPass')}:{})}}
const labels=channels();
for(const sel of [left,right]){
 for(const [k,label] of Object.entries(labels))sel.add(new Option(label,k));
}
left.value='photo';right.value='cg';
let series='shot',key=data.shot[0],mode='compare',prior='compare',ratio=1,panX=0,panY=0,xs=[.5],drag=null,waiting=0;
let model=null,loader=null,reported='',lastTap=0,shot=key,free='A',pinch=null,padShown=true;
const pad=k=>String(k).padStart(2,'0'), bound=(x,m,M)=>Math.max(m,Math.min(M,x));
const views3D=[...data.free,...data.shot];
const stations=isCG?Array.from({length:1102},(_,i)=>String(i+1).padStart(3,"0")):["6487", "6489", "6490", "6491", "6492", "6493", "6494", "6495", "6496", "6497", "6499", "6500", "6502", "6503", "6504", "6505", "6506", "6507", "6508", "6509", "6510", "6511", "6512", "6513", "6514", "6515", "6516", "6517", "6518", "6519", "6520"];
const inMap=()=>series==='map'||series==='tour';
// The override belongs only to this gallery and never changes the stills.
function weatherControls(){
 const panel=$('skySettings'),toggle=$('skyToggle'),read=$('sunTime'),slider=$('sunRange');
 const weather=$('weather'),reset=$('skyReset'),state=$('skyState');
 let minutes=null;
 function sync(apply=false){
  const manual=minutes!==null||weather.value!=='photo';
  if(apply)model?.environment(minutes,weather.value);
  const shown=minutes??model?.photoTime()??610;
  const hhmm=pad(Math.floor(shown/60))+':'+pad(shown%60);
  if(document.activeElement!==read||read.value!==hhmm)read.value=minutes===null?'':hhmm;
  slider.value=String(shown);
  slider.setAttribute('aria-valuetext',minutes===null?tr('skyCaptured'):hhmm);
  state.value=tr(manual?'skyPreview':'skyCaptured');
  toggle.classList.toggle('simulated',manual);
  toggle.title=tr('skySettings')+' · '+state.value;
  toggle.setAttribute('aria-label',toggle.title);
 }
 toggle.onclick=()=>{
  panel.hidden=!panel.hidden;
  toggle.setAttribute('aria-expanded',String(!panel.hidden));sync();
  requestAnimationFrame(()=>{if(mode==='live')liveSize()});
 };
 panel.onkeydown=e=>{
  if(e.key==='Escape'&&!panel.hidden){
   e.preventDefault();e.stopPropagation();toggle.click();toggle.focus({preventScroll:true});
  }
 };
 read.addEventListener('change',()=>{
  if(read.value==='')minutes=null;
  else{const [h,m]=read.value.split(':').map(Number);minutes=h*60+m}
  sync(true);
 });
 slider.oninput=()=>{minutes=Number(slider.value);sync(true)};
 weather.onchange=()=>sync(true);
 reset.onclick=()=>{
  minutes=null;weather.value='photo';
  const ev=$('dose');ev.value='0';ev.dispatchEvent(new Event('input'));
  sync(true);
 };
 return {sync};
}
const weatherUI=isCG?weatherControls():null;
const ids=()=>inMap()?stations:series==='free'?views3D:data.shot,current=()=>ids().indexOf(key);
const name=k=>stations.includes(k)?(isCG?'4_CG_':'DSC_')+k:'CAM '+k;
const path=(role,k)=>isCG?'cg/'+role+'/'+k+plateExt(role):'media/'+role+'/'+k+'.webp'+(role==='three'||role==='thumb'&&!/^\d+$/.test(k)?'?v=f0fcf893':'');
const subjects=()=>[left.value,right.value];
function statusLine(s){status.textContent=s;status.hidden=!s}
function remember(){
 const value=prefix+key+'/'+(inMap()?series:mode)+(series==='shot'?'/'+subjects().join(','):'');
 try{history.replaceState(null,'',value)}catch(_){}
}
function railBuild(){
 rail.replaceChildren();rail.classList.toggle('stations',inMap());
 for(const id of ids()){
  const el=document.createElement('button');el.type='button';el.dataset.key=id;
  if(inMap()){
   el.textContent=name(id);
   if(data.shot.includes(id)){
    const tag=document.createElement('small');tag.textContent=t(4);el.append(tag);
   }
   el.addEventListener('click',()=>select(id));rail.append(el);continue;
  }
  const im=new Image(192,128);im.alt='';im.decoding='async';
  im.loading=ids().indexOf(id)<4?'eager':'lazy';im.fetchPriority='low';im.src=(isCG&&data.detailThumb?.[id])||path('thumb',id);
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
 $('caption').textContent=map?(isCG?tr('cameraMap'):t(195)):tour?name(key):data.titles[key];
 $('station').textContent=name(key);
 $('mapPhoto').hidden=!data.shot.includes(key);$('mapTools').hidden=!map;
 picture.classList.toggle('overview',map);
 canvas.tabIndex=map?-1:0;canvas.setAttribute('aria-hidden',String(map));
 $('counter').textContent=pad(current()+1)+' / '+pad(ids().length);
 picture.classList.remove('fallback');picture.classList.toggle('live',live);
 $('live').setAttribute('aria-pressed',String(live));
 $('live').innerHTML=icon(live&&!inMap()?'compare':'cube')+'<span>'+(map?t(196):tour?t(197):live?t(198):t(199))+'</span>';
 $('modes').hidden=live;$('liveTools').hidden=!live||map;
 $('layout').hidden=live;$('pilot').hidden=!live||map;$('pad').hidden=!live||map||!padShown;
 const side=mode==='side',toggle=side?t(200):t(44);
 $('layout').innerHTML=icon(side?'compare':'tiles')+'<span>'+toggle+'</span>';
 $('layout').title=toggle;$('layout').setAttribute('aria-label',toggle);
 $('zoom').setAttribute('aria-label',live?t(201):t(202));
 $('out').setAttribute('aria-label',live?t(203):t(41));
 $('in').setAttribute('aria-label',live?t(204):t(43));
 if(isCG)picture.classList.toggle('port',!live&&data.portrait.includes(key));
 canvas.hidden=!live;stack.hidden=live;
 picture.classList.toggle('side',side);picture.tabIndex=live?-1:0;
 picture.setAttribute('aria-label',(live?t(153):t(205))+'　'+name(key)+'　'+$('caption').textContent);
 weatherUI?.sync();displayZoom();active();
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
 b.setAttribute('aria-label',labels[list[i]]+t(206)+labels[list[i+1]]+t(207));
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
 endLoad();
 const seq=++waiting;
 const list=subjects();

 picture.setAttribute('aria-busy','true');statusLine('');
 stack.style.setProperty('--count',list.length);stack.replaceChildren();
 const pending=list.map((role,i)=>{
  const layer=document.createElement('div');layer.className='layer';
  const im=new Image();im.draggable=false;im.decoding='async';
  im.alt=data.titles[key]+t(208)+labels[role];
  const box=document.createElement('div');box.className='imgview';box.append(im);
  const tag=document.createElement('span');tag.className='tag '+role;tag.textContent=labels[role];
  layer.append(box,tag);stack.append(layer);
  const src=path(role,key);
  im.fetchPriority='high';im.src=src;
  return im.decode().catch(async err=>{
   if(seq!==waiting)return;
   if(im.complete && im.naturalWidth)return;
   await new Promise(resolve=>setTimeout(resolve,230));
   if(seq!==waiting)return;
   im.src=src+'?retry=1';
   await im.decode();
  });
 });
 if(mode==='compare')xs.forEach((_,i)=>stack.append(separator(i,list)));
 drawCuts();transform();
 const timer=setTimeout(()=>{if(waiting===seq)statusLine(t(209))},430);
 Promise.all(pending).then(()=>{
  if(seq!==waiting)return;picture.setAttribute('aria-busy','false');
  statusLine('');drawCuts();
 }).catch(()=>{if(seq===waiting){picture.setAttribute('aria-busy','false');statusLine(t(210))}}).finally(()=>clearTimeout(timer));
}
function liveSize(){
 if(!model||mode!=='live')return;
 const b=canvas.getBoundingClientRect();if(b.width>1&&b.height>1)model.resize(b.width,b.height,window.devicePixelRatio||1)
}
// Show milestones we can actually observe. The active section moves while the
// native script loader, GPU compiler or lighting pass is still working.
const loading=$('load3d'),bar=$('loadBar'),line=$('loadText');
const scan=$('scan'),quality=$('quality');
let initStep=0,initFraction=0,job=null,scanReady=false;
const paintUI=()=>new Promise(done=>requestAnimationFrame(()=>setTimeout(done,0)));
function refreshLoad(){
 if(!job||mode!=='live'||reported){loading.hidden=true;return}
 const {kind,step,fraction}=job;
 const count=kind==='init'?5:kind==='switch'?1:2;
 const label=kind==='init'?284+step:kind==='switch'||step===1?288:kind==='scan'?289:287;
 line.textContent=t(label);
 $('loadIndex').textContent=count>1?(step+1)+' / '+count:'';
 bar.setAttribute('aria-valuemax',count);
 bar.setAttribute('aria-valuenow',step+fraction);
 bar.setAttribute('aria-valuetext',line.textContent);
 bar.style.setProperty('--done',(step+fraction)*100/count+'%');
 bar.style.setProperty('--active',(1-fraction)*100/count+'%');
 loading.dataset.kind=kind;loading.hidden=false;
}
function beginLoad(kind){
 const id={kind,step:kind==='init'?initStep:0,fraction:kind==='init'?initFraction:0};
 job=id;
 if(kind==='init'){
  loading.style.setProperty('--preview','url("'+((isCG&&data.detailThumb?.[key])||path('thumb',views3D.includes(key)?key:'G'))+'")');
 }
 refreshLoad();return id;
}
function endLoad(id){
 if(id&&id!==job)return;
 job=null;loading.hidden=true;
}
async function stepLoad(id,step,fraction=0){
 if(job!==id||!job)return;
 job.step=step;job.fraction=fraction;refreshLoad();
 await paintUI();
}
async function initialStep(step,fraction=0){
 initStep=step;initFraction=fraction;
 if(job?.kind==='init')await stepLoad(job,step,fraction);
}
function showFailure(msg){
 if(mode!=='live')return;
 endLoad();picture.setAttribute('aria-busy','false');
 canvas.hidden=true;stack.hidden=false;picture.classList.add('fallback');
 stack.replaceChildren();model?.pause(true);
 statusLine(msg+t(211));
}
function getViewer(){
 if(loader)return loader;
 scan.disabled=quality.disabled=true;
 loader=new Promise((resolve,reject)=>{
  const script=url=>new Promise((ok,bad)=>{
   const s=document.createElement('script');s.src=url;
   s.onload=ok;s.onerror=()=>{s.remove();bad(Error('download'))};document.head.appendChild(s);
  });
  (async()=>{
    if(isCG){
      await Promise.all([window.CGpack?null:script('cg/scena.js?v=5662cb1c65'),
                         window.GalluzzoScene?null:script('cg/mostra.js?v=0481f80893')]);
    }else if(!window.KickerScene)await script('room.js?v=8ef5717f32');
    const module=isCG?window.GalluzzoScene:window.KickerScene;
    if(!module)throw Error('viewer');resolve(module);
  })().catch(reject);
 }).then(async module=>{
  await initialStep(1);
  const v=await module.start(canvas,msg=>{reported=msg;showFailure(t(212))},false,initialStep);
  v.pause(true);
  await initialStep(3);
  try{await v.quality(quality.getAttribute('aria-pressed')==='true',initialStep)}
  catch{quality.setAttribute('aria-pressed','false')}
  await initialStep(4);
  model=v;
  return v;
 }).catch(e=>{loader=null;initStep=initFraction=0;throw e})
 .finally(()=>{scan.disabled=quality.disabled=false});
 return loader;
}
async function launch(){
 const seq=++waiting;
 stack.replaceChildren();picture.setAttribute('aria-busy','true');statusLine('');
 model?.pause(true,true);
 const task=beginLoad(model?'switch':'init');
 try{
  const m=await getViewer();if(seq!==waiting)return;
  if(reported)throw Error('webgl');
  if(task.kind==='switch')await paintUI();
  if(seq!==waiting)return;
  if(isCG)m.revised($('revised').getAttribute('aria-pressed')==='true');
  m.pins($('pins').getAttribute('aria-pressed')==='true');
  m.pause(false);liveSize();m.move(key,series==='map');weatherUI?.sync(true);
  await paintUI();
  if(seq!==waiting||reported)return;
  picture.setAttribute('aria-busy','false');endLoad(task);displayZoom();
 }catch(e){
  if(seq!==waiting)return;
  showFailure(e.message==='download'?t(290):t(213));
 }
}

function transform(){
 const lim=(ratio-1)/2;panX=bound(panX,-lim,lim);panY=bound(panY,-lim,lim);
 for(const a of all('.imgview'))a.style.transform='translate('+panX*100+'%,'+panY*100+'%) scale('+ratio+')';
 picture.dataset.zoom=String(ratio>1);
 displayZoom();
}
function displayZoom(){
 $('zoom').textContent=mode==='live'?t(214):Number(ratio.toFixed(2))+'×';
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
if(isCG)$('revised').onclick=()=>{
 const on=$('revised').getAttribute('aria-pressed')!=='true';
 $('revised').setAttribute('aria-pressed',String(on));model?.revised(on);
};
$('pins').onclick=()=>{
 const on=$('pins').getAttribute('aria-pressed')!=='true';
 $('pins').setAttribute('aria-pressed',String(on));model?.pins(on);
};
function getScan(){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');
  let received=false;
  const cleanup=()=>{s.remove();delete window.KickerScan};
  window.KickerScan=(...args)=>{received=true;resolve(args)};
  s.src='scan.js?v=3d2c4941';
  s.onload=()=>{cleanup();if(!received)reject(Error('scan'))};
  s.onerror=()=>{cleanup();reject(Error('scan'))};
  document.head.appendChild(s);
 });
}
scan.onclick=async()=>{
 if(!model||reported)return;
 const on=scan.getAttribute('aria-pressed')!=='true';
 const first=on&&!scanReady,task=beginLoad(first?'scan':'switch');
 scan.disabled=quality.disabled=true;scan.setAttribute('aria-busy','true');
 statusLine('');
 try{
  await paintUI();
  await model.scan(on,async()=>{
   const data=await getScan();
   await stepLoad(task,1);
   return data;
  });
  if(on)scanReady=true;
  scan.setAttribute('aria-pressed',String(on));
 }catch{
  if(mode==='live'&&series!=='map'&&!reported)statusLine(t(279));
 }finally{
  paintUI().then(()=>endLoad(task));scan.disabled=quality.disabled=false;scan.removeAttribute('aria-busy');
 }
};
quality.onclick=async()=>{
 if(!model||reported)return;
 const on=quality.getAttribute('aria-pressed')!=='true';
 const task=beginLoad(on&&!canvas.dataset.shadowLights?'lighting':'switch');
 quality.disabled=scan.disabled=true;statusLine('');
 try{
  await paintUI();
  await model.quality(on,(_,part)=>stepLoad(task,0,part));
  quality.setAttribute('aria-pressed',String(on));
  if(task.kind==='lighting')await stepLoad(task,1);
 }catch{if(!reported&&mode==='live')statusLine(t(215))}
 finally{paintUI().then(()=>endLoad(task));quality.disabled=scan.disabled=false}
};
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
 model?.step(x*(isCG?.36:.16),Number(b.dataset.rise||0)*(isCG?.3:.12),z*(isCG?.36:.16))
});
function stop(){
 axisX=axisZ=heightY=0;riseID=stickID=null;joystick.classList.remove('pressed');knob.style.transform='';model?.halt()
}
window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{stop();if(!root.hidden&&!document.hidden&&mode==='live'&&model&&!reported)model.paint()});
$('pilot').onclick=()=>{
 stop();padShown=!padShown;$('pad').hidden=!padShown;
 $('pilot').setAttribute('aria-pressed',String(padShown));$('pilot').setAttribute('aria-label',padShown?t(45):t(218))
};
function fullscreen(){
 const on=document.body.classList.toggle('immersive'),b=$('full');
 b.setAttribute('aria-pressed',String(on));b.innerHTML=icon(on?'small':'expand');b.setAttribute('aria-label',on?t(219):t(46));
 for(const el of document.querySelectorAll('header,.tabs,.place,.study-status,.paper,footer'))el.inert=on;

 fit();
}
$('full').onclick=fullscreen;
function fit(){requestAnimationFrame(()=>{drawCuts();active();liveSize()})}
new ResizeObserver(fit).observe(picture);window.addEventListener('resize',fit);
document.addEventListener('keydown',ev=>{
 if(root.hidden||ev.defaultPrevented||ev.target.closest('[role=tab]')||document.querySelector('dialog[open]')||ev.target.closest('select, input, textarea')||ev.ctrlKey||ev.altKey||ev.metaKey)return;
 if(ev.key==='Escape'&&document.body.classList.contains('immersive')){fullscreen();return}
 if(!$('viewer').getClientRects().length||$('viewer').getBoundingClientRect().bottom<90)return;
 if(mode==='live'&&series!=='map'&&ev.key.startsWith('Arrow'))return;
 const f={'ArrowRight':()=>browse(1),'ArrowLeft':()=>browse(-1),'+':()=>magnify(1.4),'=':()=>magnify(1.4),'-':()=>magnify(1/1.4),'0':reset};
 if(f[ev.key]){ev.preventDefault();f[ev.key]()}
});
for(const a of all('[data-view]'))a.addEventListener('click',e=>{e.preventDefault();left.value='photo';right.value='cg';oldPair=subjects();select(a.dataset.view,'compare');$('viewer').scrollIntoView()});
function originalPhoto(k,pt){
 if(!data.shot.includes(k))return;
 left.value='photo';right.value='cg';oldPair=subjects();xs=[pt ? .66:.5];
 select(k,'compare');scale(1);
 if(pt){
  scale(4);panX=(.5-pt[1]/(isCG?100:6211))*ratio;panY=(.5-pt[2]/(isCG?100:4137))*ratio;transform();
 }
 drawCuts();$('viewer').scrollIntoView();$('picture').focus({preventScroll:true});
}
function route(){
 const [,id,act,combo]=location.hash.split('/');
 if(location.hash.startsWith(prefix)&&stations.includes(id)&&['map','tour'].includes(act)){
  select(id,act,false);$('viewer').scrollIntoView();return true;
 }
 if(!location.hash.startsWith(prefix)||(!data.shot.includes(id)&&!data.free.includes(id)))return false;
 const [a,b]=(combo||'photo,cg').split(',');
 if(Object.hasOwn(labels,a)&&Object.hasOwn(labels,b)&&a!==b){left.value=a;right.value=b;oldPair=subjects()}
 if(act==='live'){select(id,'live',false)}
 else select(id,act==='side'?'side':'compare',false);
 $('viewer').scrollIntoView();return true;
}

function refresh(){
 Object.assign(labels,channels());
 for(const select of [left,right])for(const option of select.options)option.text=labels[option.value];
 const fallback=picture.classList.contains('fallback');
 railBuild();updateHeader();
 $('pilot').setAttribute('aria-label',padShown?t(45):t(218));
 if(!mounted||root.hidden)return;
 if(mode!=='live')renderImages();
 else if(fallback)showFailure(t(213));
 else refreshLoad();
 fit();

}
let mounted=false;
function leave(){
 if(document.body.classList.contains('immersive'))fullscreen();
 waiting++;stop();model?.pause(true);endLoad();
}
function activate(routing=true){
 if(!mounted){railBuild();mounted=true}
 if(routing&&route())return;
 if(mode==='live'&&model&&!reported){
  model.pause(false);liveSize();weatherUI?.sync(true);model.paint();picture.setAttribute('aria-busy','false');updateHeader();
 }else select(key,inMap()?series:mode,false);
 fit();
}
return {root,select,path,originalPhoto,refresh,activate,leave,route,fit};
}
const kk=mountGallery(window.KICKER,false),ac=mountGallery(abbey,true);
const {path,originalPhoto}=kk;
$('creditLink').onclick=()=>$('helpBox').close();
for(const d of all('dialog')){
 d.querySelector('.dismiss').onclick=()=>d.close();
 d.addEventListener('click',ev=>{if(ev.target===d){const a=d.getBoundingClientRect();if(ev.clientX<a.left||ev.clientX>a.right||ev.clientY<a.top||ev.clientY>a.bottom)d.close()}});
}
const deferred=all('.paper img[data-src]');
function fetchPlate(im){if(im.dataset.src){im.src=im.dataset.src;delete im.dataset.src}}
let watcher;
if('IntersectionObserver' in window){
 watcher=new IntersectionObserver(list=>{
  for(const item of list)if(item.isIntersecting){fetchPlate(item.target);watcher.unobserve(item.target)}
 },{rootMargin:'220px 0px'});
 deferred.forEach(im=>watcher.observe(im));
}else deferred.forEach(fetchPlate);
function queuePlate(im,src){
 im.decoding='async';im.fetchPriority='low';
 im.dataset.src=src;
 if(watcher)watcher.observe(im);else fetchPlate(im);
}
let step=3;
const notes=()=>[
 t(220),
 t(221),
 t(222),
 t(223),
 t(224)
];
for(const k of data.stages)$('stageChoice').add(new Option(k+'　'+data.titles[k],k));
$('stageChoice').value='6504';
function showStage(){
 const item=$('stageChoice').value;
 for(const b of all('[data-step]'))b.setAttribute('aria-pressed',String(+b.dataset.step===step));
 $('stageImg').src=path(step===4?'control':'step'+step,item);
 $('stageImg').alt=data.titles[item]+t(208)+all('[data-step]')[step].querySelector('span').textContent;
 $('stageNote').replaceChildren(...notes().map((title,i)=>{
  const a=document.createElement('span');a.textContent=title;a.setAttribute('aria-hidden',String(i!==step));return a;
 }));
}
$('stageChoice').onchange=showStage;
for(const b of all('[data-step]'))b.onclick=()=>{step=+b.dataset.step;showStage()};
const figText=()=>({rods:t(225),map:t(195)});
function openImage(src,title){
 $('figName').textContent=title;$('figure').src=src;$('figure').alt=title;
 $('printArea').classList.remove('actual');$('actual').textContent=t(171);$('detail').showModal();
 $('printArea').scrollTo(0,0);
}
for(const el of all('[data-paper]'))el.onclick=()=>openImage(path('paper',el.dataset.paper),figText()[el.dataset.paper]);
$('stageLift').onclick=()=>openImage($('stageImg').src,$('stageImg').alt);
$('actual').onclick=$('figure').onclick=()=>{
 const a=$('printArea'),full=a.classList.toggle('actual');$('actual').textContent=full?t(227):t(171);
 if(full)a.scrollTo((a.scrollWidth-a.clientWidth)/2,(a.scrollHeight-a.clientHeight)/2);else a.scrollTo(0,0)
};

// Album of image observations. Display via textContent, keep external references as links.

const itemButtons=new Map(),itemRows=new Map(objects.map(r=>[r.id,r]));
const filters=[$('area'),$('term')];
let showing=null;
function node(tag,txt,cls){
 const t=document.createElement(tag);if(txt!=null)t.textContent=txt;if(cls)t.className=cls;return t;
}
function linkTo(k,pt){
 const a=node(data.shot.includes(k)?'button':'span','DSC_'+k);
 if(a.tagName==='BUTTON'){
  a.type='button';a.className='textlink';
  a.onclick=()=>originalPhoto(k,pt);
  a.setAttribute('aria-label','DSC_'+k+t(228));
 }
 return a;
}
function locationList(r){
 const el=$('locationData');
 el.replaceChildren();
 const ns=new Set(r.marks.map(a=>a[0]));
 const intro=node('p',t(229),'muted');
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
   box.append(node('p',t(230)+v.res.toFixed(2)+t(231)+v.angle.toFixed(1)+t(232)+v.sensitivity.toFixed(1)+' mm','muted'));
   if(v.status==='要注意')box.append(node('p',t(234)+(v.note||t(235)),'warn'));
  }else box.append(node('p',(v.method==='H'?t(236):t(237))+(v.note||''),'muted'));
  el.append(box);
 }
 const vs=r.views.filter(k=>!ns.has(k));
 if(vs.length){
  const wrap=node('div',null,'otherPhotos');
  for(const k of vs)wrap.append(linkTo(k));
  el.append(node('p',t(238),'muted'),wrap);
 }
 $('positionTitle').textContent=t(239)+ns.size+t(240);
}
let itemRevision=0;
function itemDetail(r,rememberUrl=false){
 const revision=++itemRevision;
 if(showing)itemButtons.get(showing)?.setAttribute('aria-pressed','false');
 showing=r.id;
 itemButtons.get(r.id).setAttribute('aria-pressed','true');
 const idLine=$('itemID'),parent=itemRows.get(r.parent_id);
 idLine.textContent=r.outline+'  ·  '+r.id+'　/　'+r.area;
 if(parent){
  const link=node('a',parent.outline+' '+parent.name);
  link.href='#item/'+parent.id;
  idLine.append('  ·  '+translations.relationships[r.relation][languages.indexOf(locale)]+' ',link);
 }
 $('itemTitle').textContent=r.name;
 const im=$('itemImage'),camera=r.marks[0][0];
 im.alt=r.name+'　DSC_'+camera+t(241);im.src=path('items',r.id);
 $('enlargeItem').onclick=()=>openImage(im.src,im.alt);
 $('itemShot').textContent='DSC_'+camera+t(242);
 const best=r.marks.find(m=>data.shot.includes(m[0]));
 const openKey=best?best[0]:r.views.find(k=>data.shot.includes(k));
 $('seeObject').hidden=!openKey;
 $('seeObject').onclick=()=>originalPhoto(openKey,best);
 $('seeObject').firstChild.nextSibling.nodeValue=(!openKey||openKey===camera?t(99):openKey+t(243))+' ';
 const col=$('itemText');col.replaceChildren();
 const dd=node('dl');
 for(const [label,s] of [[r.status,r.title],[t(244),r.evidence],[t(245),r.measure],[t(246),r.limit]]){
  dd.append(node('dt',label),node('dd',s));
 }
 col.append(dd);
 $('positions').open=false;$('references').open=false;
 locationList(r);
 $('references').hidden=!r.sources.length;
 $('refTitle').textContent=t(247)+r.sources.length+(locale==='en'?'':t(248));
 $('booklist').replaceChildren();
 for(const key of r.sources){
  const s=refs[key],row=node('div'),a=node('a',s.title);
  a.href=s.url;a.target='_blank';a.rel='noreferrer noopener';
  row.append(a,node('small',s.use+'　/　'+s.locator));$('booklist').append(row);
 }
 if(rememberUrl)queueMicrotask(()=>{
  if(revision===itemRevision)try{history.replaceState(null,'','#item/'+r.id)}catch{}
 });
}
function simplify(s){return s.normalize('NFKC').toLowerCase().replace(/[\s_・‐‑–—-]+/g,'')}
const searchTexts=new Map();
function catalogLabels(){
$('area').length=1;$('objectList').replaceChildren();
itemButtons.clear();searchTexts.clear();
for(const area of new Set(objects.map(r=>r.area)))$('area').add(new Option(area,area));
for(const r of objects){
 const b=node('button');b.type='button';b.dataset.item=r.id;b.setAttribute('aria-pressed','false');b.setAttribute('aria-controls','specimen');
 const depth=r.outline.split('-').length-1;
 b.dataset.level=depth;b.style.setProperty('--depth',depth);
 const img=new Image(70,42);img.alt='';img.loading='lazy';img.decoding='async';img.src=path('items',r.id);
 const text=node('span',null,'indexName');text.append(node('small',r.outline+' · '+r.id+'　'+r.area),node('span',r.name));
 b.append(img,text);
 b.onclick=()=>{itemDetail(r,true);if(matchMedia('(max-width:750px)').matches&&$('itemTitle').getBoundingClientRect().bottom>innerHeight*.7)$('specimen').scrollIntoView({block:'start'})};
 itemButtons.set(r.id,b);$('objectList').append(b);
 const ancestors=[];
 for(let p=itemRows.get(r.parent_id);p;p=itemRows.get(p.parent_id))
  ancestors.push(p.id,original.objects[objects.indexOf(p)].name,...translations.records[p.id].map(v=>v[0]));
 searchTexts.set(r.id,simplify([...ancestors,r.id,r.name,r.area,r.title,r.status,r.evidence,...translations.records[r.id].flat().slice(0,12),original.objects[objects.indexOf(r)].name,...r.views.map(k=>'DSC_'+k)].join(' ')));
}
}
catalogLabels();
function filterItems(prefer=null){
 const [area,term]=filters.map(t=>t.value),words=term.trim().split(/\s+/).map(simplify);
 const query=term.normalize('NFKC').trim().replace(/[‐‑–—]/g,'-');
 const branch=/^\d+(?:-\d+)*$/.test(query)&&objects.some(r=>r.outline===query);
 const found=objects.filter(r=>(!area||r.area===area)&&(branch?
  (r.outline===query||r.outline.startsWith(query+'-')):words.every(t=>searchTexts.get(r.id).includes(t))));
 for(const r of objects)itemButtons.get(r.id).hidden=!found.includes(r);
 $('hits').textContent=found.length+' / '+objects.length+t(249);
 $('clearSearch').hidden=!(area||term);
 $('noResult').hidden=!!found.length;$('specimen').hidden=!found.length;
 $('objectList').hidden=!found.length;
 if(found.length){
  const sel=found.find(r=>r.id===prefer)||found[0];itemDetail(sel);
  const b=itemButtons.get(sel.id),box=$('objectList');
  box.scrollTop=b.offsetTop-10;
 }
}
for(const el of filters)el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{filterItems();if(location.hash.startsWith('#item/'))try{history.replaceState(null,'','#catalog')}catch{}});
function clearFilter(){filters.forEach(el=>el.value='');filterItems()}
$('clearSearch').onclick=()=>{clearFilter();$('term').focus({preventScroll:true});if(location.hash.startsWith('#item/'))try{history.replaceState(null,'','#catalog')}catch{}};
function itemRoute(){
 const id=location.hash.split('/')[1];
 if(location.hash.startsWith('#item/')&&itemRows.has(id)){
  for(const f of filters)f.value='';
  filterItems(id);requestAnimationFrame(()=>$('catalog').scrollIntoView());return true;
 }
 return false;
}
filterItems();showStage();

const records=abbey.records,roll=$('a-roll'),folio=$('a-entry');
const region=$('a-region'),search=$('a-search');
const textAt=(ar)=>ar[languages.indexOf(locale)];
const showPhoto=(k,pt)=>ac.originalPhoto(k,pt);
const yes=k=>abbey.shot.includes(k);
const cameraName=k=>'4_CG_'+k;
const linkButton=(label,action,cls='textlink')=>{
 const b=node('button',label,cls);b.type='button';b.onclick=action;return b;
};
function visit(k,focus=null){
 if(yes(k)){showPhoto(k,focus);return}
 ac.select(k,'tour');$('a-viewer').scrollIntoView();$('a-canvas3d').focus({preventScroll:true});
}
function plate(key,src,title){
 const b=linkButton(null,()=>openImage(src,title),'plate');
 const im=new Image();im.alt=title;im.loading='lazy';im.src=src;
 b.append(im);b.setAttribute('aria-label',title);return b;
}
function cameraLink(k,pt=null){
 const b=linkButton(cameraName(k),()=>visit(k,pt));
 b.setAttribute('aria-label',b.textContent+' · '+tr(yes(k)?'compareAt':'enterAt'));
 if(!yes(k))b.append(node('small',' 3D'));return b;
}
let showingRecord=records[0],visibleRecords=[];
function writeRoute(hash){
 try{history.replaceState(null,'',hash)}catch{}
}
function showRecord(it,fromUser=false,focus=false){
 showingRecord=it;folio.replaceChildren();
 if(!it)return;
 if(fromUser)writeRoute('#record/'+it.id);
 const index=visibleRecords.indexOf(it);
 for(const [i,el] of [...roll.children].entries())el.setAttribute('aria-current',String(index===i));
 const turns=node('div',null,'turn');
 const turn=(n)=>showRecord(visibleRecords[(index+n+visibleRecords.length)%visibleRecords.length],true,true);
 const prev=linkButton('‹',()=>turn(-1),'turner'),next=linkButton('›',()=>turn(1),'turner');
 prev.setAttribute('aria-label',tr('previousRecord'));next.setAttribute('aria-label',tr('nextRecord'));
 turns.append(node('span',tr(it.sec)),prev,next);
 const a=it.marks[0],heading=textAt(it.title);
 const image=plate(a[0],ac.path('items',it.id),cameraName(a[0])+' · '+heading);
 const mark=it.marks.find(p=>yes(p[0]));
 const line=node('div',null,'marks');
 for(const p of it.marks)line.append(cameraLink(p[0],p));
 const labels=node('details');
 labels.append(node('summary',tr('marks')+' · '+it.marks.length),line);
 const field=node('div',null,'a-actions');
 field.append(linkButton(tr(mark?'compareAt':'enterAt')+' ↗',()=>visit((mark||a)[0],mark)));
 field.append(node('code',cameraName((mark||a)[0])));
 const fig=node('figure');fig.append(image,node('figcaption',cameraName(a[0])));
 folio.append(turns,node('h3',heading),fig,node('p',textAt(it.desc)),field,labels);
 const el=roll.children[index];
 if(el){
  const row=el.getBoundingClientRect(),box=roll.getBoundingClientRect();
  if(row.top<box.top||row.bottom>box.bottom)roll.scrollTop+=row.top-(box.top+box.bottom-row.height)*.5;
  if(row.left<box.left||row.right>box.right)roll.scrollLeft+=row.left-(box.left+box.right-row.width)*.5;
 }
 if(focus)(folio.querySelector('.turner:last-child'))?.focus({preventScroll:true});
}
function filterRecords(preferred=showingRecord){
 const needle=search.value.trim().toLowerCase();
 visibleRecords=records.filter(r=>(!region.value||region.value===r.sec)&&[r.id,...r.title,...r.desc,tr(r.sec),...r.marks.map(m=>cameraName(m[0]))].join(' ').toLowerCase().includes(needle));
 roll.replaceChildren();
 for(const r of visibleRecords){
  const b=linkButton(null,()=>showRecord(r,true),'rowButton');
  const im=new Image(76,48);im.alt='';im.loading='lazy';im.src=ac.path('items',r.id);
  b.append(im,node('span',textAt(r.title)));b.setAttribute('aria-controls','a-entry');roll.append(b);
 }
 $('a-count').textContent=visibleRecords.length+' / '+records.length+' '+tr('count');
 showRecord(visibleRecords.includes(preferred)?preferred:visibleRecords[0]);
 if(!visibleRecords.length)roll.append(node('p',tr('empty')));
}
function resetFilter(){search.value=region.value=''}
function changeFilter(){filterRecords();if(location.hash.startsWith('#record/'))writeRoute('#a-catalog')}
search.oninput=region.onchange=changeFilter;
$('a-clear').onclick=()=>{resetFilter();changeFilter();search.focus({preventScroll:true})};
function abbeyRoute(){
 if(!location.hash.startsWith('#record/'))return false;
 const r=records.find(r=>r.id===location.hash.split('/')[1]);if(!r)return false;
 resetFilter();filterRecords(r);requestAnimationFrame(()=>$('a-catalog').scrollIntoView());return true;
}
let phase=7;
const frames=['photo','wire','ground','weight','albedo','metalness','roughness','cg','three'];
const frameTitles=()=>[tr('viewKey'),t(116),tr('groundPass'),tr('weightPass'),t(269),t(270),t(271),'Cycles','Three.js'];
const captions=[8,0,6,7,1,2,3,4,5];
const picker=$('a-photoselect');
const postViews=new Map(abbey.edition);
const strip=$('a-phase'),stripBox=$('a-passTrack');
const previousPass=$('a-passLeft'),nextPass=$('a-passRight');
function passState(){
 const max=strip.scrollWidth-strip.clientWidth;
 previousPass.disabled=strip.scrollLeft<1;
 nextPass.disabled=strip.scrollLeft>=max-1;
}
let passPage=0;
function revealPass(n){
 const b=strip.children[n];if(!b||!stripBox.clientWidth)return;
 const row=Array.from(strip.children).filter(a=>!a.hidden);
 const old=strip.scrollLeft;
 strip.style.removeProperty('--pass-size');
 const widths=row.map(k=>k.getBoundingClientRect().width+(stripBox.classList.contains('sliding')?12:0));
 const full=widths.reduce((t,v,i)=>t+v+(i?6:0),0);
 const slide=full>stripBox.clientWidth-1;
 stripBox.classList.toggle('sliding',slide);
 if(slide){
  const area=strip.getBoundingClientRect().width;
  const minimum=Math.max(84,Math.ceil(Math.max(...widths))-12);
  const count=Math.max(1,Math.floor((area+6)/(minimum+6)));
  const step=(area+6)/count;
  strip.style.setProperty('--pass-size',(step-6)+'px');
  passPage=step*count;
  const idx=row.indexOf(b),first=Math.round(old/step);
  strip.scrollLeft=step*Math.min(idx,Math.max(first,idx-count+1));
 }
 passState();
}
function pagePass(dir){
 const target=strip.scrollLeft+dir*passPage;
 strip.scrollTo({left:target,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
previousPass.onclick=()=>pagePass(-1);nextPass.onclick=()=>pagePass(1);
strip.onscroll=passState;
strip.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 const keys=Array.from(strip.children).filter(b=>!b.hidden),i=keys.indexOf(e.target);
 const index=e.key==='Home'?0:e.key==='End'?keys.length-1:(i+(e.key==='ArrowLeft'?-1:1)+keys.length)%keys.length;
 e.preventDefault();keys[index].click();keys[index].focus({preventScroll:true});
});
new ResizeObserver(()=>revealPass(phase)).observe(stripBox);
document.fonts.ready.then(()=>revealPass(phase));
function switchStage(n){
 const recent=picker.value.startsWith('C-'),id=picker.value.replace(/^C-/,'');
 const absent=i=>recent&&(i===2||i===3);
 if(absent(n))n=4;
 phase=n;
 for(const [i,b] of [...$('a-phase').children].entries()){
  b.hidden=absent(i);b.setAttribute('aria-pressed',String(i===n));
 }
 const descriptions=frames.map((_,k)=>{
  const el=node('span');el.hidden=false;el.className='phaseLines';
  for(const line of tr('phase'+captions[k]).split('~'))el.append(node('span',line));
  el.setAttribute('aria-hidden',String(k!==n));return el;
 });
 $('a-explain').replaceChildren(...descriptions);
 revealPass(n);
 $('a-bracket').hidden=!['584','1101'].includes(id);
 const img=$('a-phaseImage');
 img.classList.toggle('vertical',recent?Boolean(postViews.get(id)):abbey.portrait.includes(id));
 img.src=!recent||n===0&&yes(id)?ac.path(frames[n],id):'cg/mostra/'+frames[n]+'/'+id+plateExt(frames[n]);
 img.alt=cameraName(id)+' · '+tr(recent?'revisedSet':'originalSet')+' · '+$('a-phase').children[n].textContent;
 $('a-expand').setAttribute('aria-label',img.alt);
}
picker.onchange=()=>switchStage(phase);
$('a-bracket').onclick=()=>{
 if($('a-revised').getAttribute('aria-pressed')!=='true')$('a-revised').click();
 ac.select('J','live');$('a-viewer').scrollIntoView();$('a-canvas3d').focus({preventScroll:true});
};
$('a-expand').onclick=()=>openImage($('a-phaseImage').src,$('a-phaseImage').alt);
$('a-geo').onclick=()=>openImage('cg/diagrams/plan.webp',tr('geo'));
const audit=$('a-audit'),reviewPick=$('a-revPick');
let reviewed=abbey.checks.findIndex(row=>row[0]==='646');
function changeReview(offset=0){
 if(!audit.open)return;
 const list=abbey.checks;
 reviewed=(list.length+reviewed+offset)%list.length;
 const [id,station,portrait,ok,cmae,cssim,wmae,wssim]=list[reviewed];
 if(reviewPick.options.length!==list.length){
  reviewPick.replaceChildren(...list.map(([k])=>new Option(cameraName(k),k)));
 }
 reviewPick.value=id;
 const flag=$('a-revFlag');
 flag.textContent=tr('shotGroup')+' '+station+(ok?'':'　·　'+tr('weakView'));
 flag.classList.toggle('weak',!ok);
 const labels=[tr('viewKey'),'Cycles','Three.js'];
 const metrics=['',cmae.toFixed(2)+'  /  '+cssim.toFixed(3),wmae.toFixed(2)+'  /  '+wssim.toFixed(3)];
 const row=$('a-revPlates');row.classList.toggle('vertical',!!portrait);
 row.replaceChildren(...['reference','cycles','webgl'].map((tag,k)=>{
  const a=node('figure'),path='cg/check/'+id+'-'+tag+'.webp';
  const name=cameraName(id)+' · '+labels[k];
  const b=plate(id,path,name),image=b.firstChild;
  image.width=portrait?324:484;image.height=portrait?484:324;image.alt=name;
  const cap=node('figcaption',labels[k]);
  const line=node('small',metrics[k]||'MAE  /  SSIM');
  a.append(cap,b,line);return a;
 }));
}
reviewPick.onchange=()=>{reviewed=reviewPick.selectedIndex;changeReview()};
$('a-revPrev').onclick=()=>changeReview(-1);
$('a-revNext').onclick=()=>changeReview(1);
$('a-revVisit').onclick=()=>{
 ac.select(reviewPick.value,'tour');$('a-viewer').scrollIntoView();$('a-canvas3d').focus({preventScroll:true});
};
audit.ontoggle=()=>changeReview();
const fConfig=[
 ['584m','fRim','W3',true],
 ['524m','fRim','W2',true],
 ['463m','fRim','N1',true],
 ['465m','fRim','W1',true],
 ['970m','fRim','W1',true],
 ['666m','fRim','W3',true],
 ['751m','fRim','N1'],
 ['953m','fRim','W1'],
 ['841m','fRim','W2'],
 ['1101m','fRim','W3'],
 ['524','fHatch','W2',true],['584','fHatch','W3',true],['1101','fHatch','W3'],['841','fHatch','W2'],
 ['751','fHatch','N1'],['953','fHatch','W1'],['268','fDoor','',true],['1065','fDoor',''],['216','fAngel',''],['213','fTop','']
];
const study=$('a-finishes'),studyList=$('a-fChoice');
let studyIndex=0;
function setStudy(add=0){
 if(!study.open)return;
 studyIndex=(studyIndex+add+fConfig.length)%fConfig.length;
 studyList.replaceChildren(...fConfig.map(([k,title,n])=>new Option(k.replace(/m$/,'')+' · '+tr(title)+(n?' '+n:''),k)));
 const [id,name,which,used]=fConfig[studyIndex];studyList.value=id;
 $('a-fRole').textContent=tr(used?'fInside':'fOutside');
 $('a-fNote').textContent=tr(['fDoor','fHatch','fRim'].includes(name)?name+'Note':'fStoneNote');
 const frame=id.replace(/m$/,'');
 const labels=name==='fRim'?['viewKey','fOld','fNew']:['viewKey','fBase','fExtra'];
 $('a-fTravel').onclick=()=>{
  if($('a-revised').getAttribute('aria-pressed')!=='true')$('a-revised').click();
  ac.select(frame,'tour');$('a-viewer').scrollIntoView();$('a-canvas3d').focus({preventScroll:true});
 };
 $('a-fPlates').replaceChildren(...labels.map((label,k)=>{
  const box=node('figure'),b=plate(id,'cg/studies/'+id+'-'+k+'.webp',cameraName(frame)+' · '+tr(label));
  box.append(node('figcaption',tr(label)),b);return box;
 }));
}
study.ontoggle=()=>setStudy();
studyList.onchange=()=>{studyIndex=studyList.selectedIndex;setStudy()};
$('a-fPrev').onclick=()=>setStudy(-1);$('a-fNext').onclick=()=>setStudy(1);
const contourDetails=$('a-boundary');
function setContours(){
 if(!contourDetails.open)return;
 const list=[["646", 84.3, 39.7], ["758", 73.6, 35.5], ["181", 88.9, 54.6], ["236", 96.8, 92.1], ["887", 59.7, 53.0], ["1031", 37.7, 9.6]];
 $('a-edgeRow').replaceChildren(...list.map(([id,p,control])=>{
  const item=node('figure'),title=cameraName(id),rate=p.toFixed(1)+'% / '+control.toFixed(1)+'%';
  const b=plate(id,'cg/studies/edge-'+id+'.webp',title+' · '+tr('depthTest'));
  item.append(b,node('figcaption',title+'  ·  '+rate));return item;
 }));
}
contourDetails.ontoggle=setContours;
function abbeyLocale(){
 changeReview();setStudy();setContours();
 const saved=region.value,view=picker.value||'C-584';
 region.replaceChildren(new Option(tr('all'),''));
 for(const area of [...new Set(records.map(r=>r.sec))].sort())region.add(new Option(tr(area),area));
 region.value=saved;
 $('a-csv').href='cg/inventory/'+locale+'.csv';
 $('a-md').href='cg/inventory/'+locale+'.md';
 filterRecords();
 picker.replaceChildren();
 for(const revised of [true,false]){
  const group=node('optgroup');group.label=tr(revised?'revisedSet':'originalSet');
  const name=revised?'E':'A';
  for(const k of revised?postViews.keys():abbey.shot){
   const idx=fConfig.find((v)=>v[0]===k+'m');
   const title=yes(k)?abbey.titles[k]:idx?tr('fRim')+' '+idx[2]:cameraName(k);
   group.append(new Option(name+' · '+k+'　'+title,revised?'C-'+k:k));
  }
  picker.append(group);
 }
 picker.value=view;
 $('a-phase').replaceChildren(...frames.map((v,i)=>linkButton(frameTitles()[i],()=>switchStage(i),'passButton')));
 switchStage(phase);
 const studies=$('a-findings');
 for(const old of studies.querySelectorAll('img[data-src]'))watcher?.unobserve(old);
 studies.replaceChildren();
 for(const k of (abbey.examples||['1087','1068','059'])){
  const b=linkButton(null,()=>showPhoto(k),'a-example');
  for(const channel of ['photo','cg']){
   const a=new Image();a.loading='lazy';a.alt=channel==='photo'?tr('viewKey'):'Cycles';
   a.width=abbey.portrait.includes(k)?972:1452;a.height=abbey.portrait.includes(k)?1452:972;
   queuePlate(a,ac.path(channel,k));b.append(a);
  }
  b.append(node('span',cameraName(k)+' · '+abbey.titles[k]+' ↗'));studies.append(b);
 }
 const list=$('a-observations');list.replaceChildren();
 const references={
  gap:['paperWall','https://doi.org/10.1016/j.dib.2025.111661'],
  latch:['paperCell','https://flore.unifi.it/retrieve/e398c380-96c2-179a-e053-3705fe0a4cff/Architettura%20Eremitica%20-%20Certosa.pdf#page=16']
 };
 const observations=[
  ['orb',['148','204','1041']],['gap',['099','082','618','629']],
  ['latch',['524','584','954','755']],['reliefs',['294','293']],
  ['time',['019','323']]
 ];
 for(const [id,cameras] of observations){
  const card=node('article'),note=node('div');
  const src='cg/diagrams/'+id+'.webp';
  const image=plate(id,src,tr(id+'H'));note.append(node('h3',tr(id+'H')),node('p',tr(id+'P')));
  const btns=node('div',null,'marks');
  if(id==='orb')btns.append(linkButton(tr('orb3D'),()=>{
   if($('a-revised').getAttribute('aria-pressed')!=='true')$('a-revised').click();
   ac.select('I','live');$('a-viewer').scrollIntoView();$('a-canvas3d').focus({preventScroll:true});
  }));
  for(const k of cameras)btns.append(cameraLink(k));
  note.append(btns);
  if(references[id]){
   const [key,url]=references[id],source=node('a',tr(key)+' ↗','field-source');
   source.href=url;source.rel='noreferrer';note.append(source);
  }
  card.id='a-observation-'+id;card.append(image,note);list.append(card);
 }
 if(abbey.proof){
  for(const [dest,intro,sets,caption] of abbey.proof){
   const a=$(dest);a.replaceChildren();
   if(intro)a.append(node('p',tr(intro)));
   const box=node('div',null,'resultsGrid');
   for(const [title,value,meaning] of sets){
    const part=node('div');part.append(node('span',tr(title)),node('strong',value),node('span',tr(meaning)));box.append(part);
   }
   a.append(box);if(caption)a.append(node('p',tr(caption),'muted'));
  }
 }
}
abbeyLocale();

// A single main landmark, two independent comparison states and one language preference.
const tabs=[$('tab-a'),$('tab-k')],panels=[ac,kk];
let currentPanel=null;
function updateNav(){
 const cg=currentPanel===ac;
 const active=tabs.find(tab=>tab.getAttribute('aria-selected')==='true');
 $('projectHistory').href='#'+active.dataset.history;
 for(const a of all('header nav a')){
  a.dataset.section??=a.hash.slice(1);
  a.href='#'+(cg?'a-':'')+a.dataset.section;
  if(a.dataset.section==='catalog')a.lastChild.nodeValue=cg?tr('shortCatalog'):t(6);
 }
}
function reveal(tab,route=false){
 const chosen=panels[tab];
 if(currentPanel===chosen){
  if(route)chosen.route();
  return;
 }
 currentPanel?.leave();
 for(const [i,g] of panels.entries()){
  g.root.hidden=g.root.inert=i!==tab;
  tabs[i].tabIndex=i===tab?0:-1;
  tabs[i].setAttribute('aria-selected',String(i===tab));
 }
 currentPanel=chosen;
 updateNav();
 chosen.activate(route);
}
function navigate(){
 const hash=location.hash;
 let dest=0;
 if(/^#(kicker$|view\/|item\/)/.test(hash))dest=1;
 else if(!hash||hash==='#abbey'||/^#(cg\/|record\/|a-)/.test(hash))dest=0;
 else if(kk.root.contains($(hash.slice(1))))dest=1;
 else dest=currentPanel===kk?1:0;
 reveal(dest,true);
 if(itemRoute()||abbeyRoute())return;
 if(hash==='#kicker'||hash==='#abbey')window.scrollTo(0,0);
 else if(hash&&$(hash.slice(1)))requestAnimationFrame(()=>$(hash.slice(1)).scrollIntoView());
}
tabs.forEach((b,i)=>{
 b.onclick=()=>{
  if(currentPanel===panels[i])return;
  reveal(i);
  try{history.pushState(null,'',i?'#kicker':'#abbey')}catch{}
 };
 b.onkeydown=e=>{
  const n=({ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1})[e.key];
  if(n==null)return;
  e.preventDefault();e.stopPropagation();tabs[n].focus();tabs[n].click()
 };
});
$('showHelp').onclick=()=>$(currentPanel===ac?'a-helpBox':'helpBox').showModal();
$('a-creditLink').onclick=()=>$('a-helpBox').close();
window.addEventListener('hashchange',navigate);

langMenu.onchange=()=>{
 locale=langMenu.value;
 try{localStorage.setItem(pref,locale)}catch{}
 const url=new URL(location.href);url.searchParams.set('lang',locale);
 try{history.replaceState(null,'',url)}catch{}
 const area=$('area').selectedIndex,open=$('positions').open,refsOpen=$('references').open;
 applyLocale();translateAbbey();
 for(const option of $('stageChoice').options)option.text=option.value+'　'+data.titles[option.value];
 showStage();catalogLabels();$('area').selectedIndex=area;
 filterItems(showing);$('positions').open=open;$('references').open=refsOpen;
 kk.refresh();ac.refresh();abbeyLocale();updateNav();
};
navigate();
})();
