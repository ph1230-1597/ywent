'use strict';
const $=q=>document.querySelector(q),$$=q=>Array.from(document.querySelectorAll(q)),T=THREE,R=XQR,V=(...v)=>new T.Vector3(...v),clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const icon=(k)=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(ICO[k]||ICO.Box).map(([n,a])=>'<'+n+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
$$('[data-i]').forEach(e=>e.outerHTML=icon(e.dataset.i))
const stg=$('#stage'),can=$('#viewport'),space=$('#workspace'),model=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.4,15000)
const renderer=new T.WebGLRenderer({canvas:can,alpha:true,antialias:true,powerPreference:'high-performance'})
renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
const orbit=new T.OrbitControls(camera,can)
orbit.enableDamping=true;orbit.dampingFactor=.15;orbit.minDistance=6;orbit.maxDistance=2300;orbit.zoomSpeed=1;orbit.rotateSpeed=.75;orbit.screenSpacePanning=true;orbit.maxPolarAngle=Math.PI*.94;orbit.enablePan=true
// Studio reflection map with rectangular softboxes
const env=R.paint(512,256,(ctx,w,h)=>{
 let grad=ctx.createLinearGradient(0,0,0,h);[[0,'#e9f4ff'],[.38,'#c1cbd5'],[.5,'#6a8194'],[.64,'#65798e'],[1,'#a3b1bd']].forEach(([p,c])=>grad.addColorStop(p,c));ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
 ctx.fillStyle='white';for(let i of [15,159,265,424])ctx.fillRect(i,22,i===159?90:48,98)
 ctx.fillStyle='#263544';ctx.fillRect(87,97,55,45);ctx.fillRect(315,102,72,56)
});env.mapping=T.EquirectangularReflectionMapping;model.environment=env
function lights(scene,shadows){
 scene.add(new T.HemisphereLight(0xeef7ff,0xe5eeee,1.32))
 const key=new T.DirectionalLight(0xffefd8,2.13);key.position.set(220,550,320);scene.add(key)
 const rim=new T.DirectionalLight(0xdcecff,1.68);rim.position.set(-350,280,-390);scene.add(rim)
 if(shadows){key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-370,right:370,top:370,bottom:-370,near:50,far:1240});key.shadow.bias=-.0004;key.shadow.normalBias=.33;key.shadow.radius=3;key.shadow.camera.updateProjectionMatrix()}
}
lights(model,true)
const {root:rover,parts}=R.robot();model.add(rover)
let dirty=true,w=1,h=1,page='model',exp=0,expEnd=0,tween,chosen='',chosenRef='',solo=false,tags=true,spin=false,sight=false,prev=performance.now(),over='',hoverPart,needsShadow=true
let modelHome=true,boardOnly=false
const floor=new T.Group();model.add(floor)
let floorMesh=R.mesh(floor,new T.PlaneGeometry(1350,1350),new T.ShadowMaterial({opacity:.105}),0,-.13,0);floorMesh.rotation.x=-Math.PI/2;floorMesh.receiveShadow=true
let matFloor=R.paint(1536,1536,(c,n)=>{
 const a=n/2;c.translate(a,a);c.strokeStyle='#6e90a4';c.lineWidth=1.2;c.globalAlpha=.21
 for(let i=-18;i<=18;i++){c.beginPath();c.moveTo(i*43,-a);c.lineTo(i*43,a);c.moveTo(-a,i*43);c.lineTo(a,i*43);c.stroke()}
 c.globalAlpha=1;c.globalCompositeOperation='destination-in'
 let grad=c.createRadialGradient(0,0,70,0,0,a);grad.addColorStop(0,'black');grad.addColorStop(.58,'#0007');grad.addColorStop(1,'#0000');c.fillStyle=grad;c.fillRect(-a,-a,n,n)
})
let gr=R.mesh(floor,new T.PlaneGeometry(1070,1070),new T.MeshBasicMaterial({map:matFloor,transparent:true,depthWrite:false,opacity:.72}),0,-.18,0)
gr.rotation.x=-Math.PI/2
const shadeMap=R.paint(128,128,(c,s)=>{let a=s/2,rad=c.createRadialGradient(a,a,0,a,a,a);rad.addColorStop(0,'#0d2335');rad.addColorStop(.48,'#0d233594');rad.addColorStop(1,'#0d233500');c.fillStyle=rad;c.fillRect(0,0,s,s)})
function darken(g,x,z,b,d,opacity){let m=R.mesh(g,new T.PlaneGeometry(b,d),new T.MeshBasicMaterial({map:shadeMap,depthWrite:false,transparent:true,opacity}),x,.05,z);m.rotation.x=-Math.PI/2;return m}
darken(floor,-7,0,384,339,.4);darken(floor,-10,0,298,264,.29);for(let s of [-1,1])darken(floor,0,s*93,84,39,.62)
darken(floor,112,0,64,251,.22)
const inkCache=new Map()
function token(g,t,side,high=false){
 let disc=new T.Group();g.add(disc)
 R.cyl(disc,0,8.5,0,33.5,16,R.metal('#161b22',.23,.42),'y',high?80:24)
 R.cyl(disc,0,16,0,32,1.99,R.metal('#191c23',.2,.49),'y',high?60:24,33.5)
 if(high){R.tor(disc,0,13.2,0,33.1,.56,R.metal('#525459',.55,.26),'y');R.tor(disc,0,16.6,0,31.8,.38,R.metal('#616774',.58,.31),'y')}
 const k=t+side
 if(!inkCache.has(k))inkCache.set(k,new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:R.paint(256,256,(c,n)=>{
  c.fillStyle=c.strokeStyle=side?'#fffdf0':'#ed4537';c.beginPath();c.arc(128,128,113,0,Math.PI*2);c.lineWidth=6;c.stroke()
  c.textAlign='center';c.textBaseline='middle';c.font='bold 165px KaiTi, STKaiti, serif';c.fillText(t,128,136)
 })}))
 let face=R.mesh(disc,new T.PlaneGeometry(64,64),inkCache.get(k),0,17.08,0);face.rotation.x=-Math.PI/2
 darken(disc,0,0,96,96,.6)
 return disc
}
let demo=token(floor,'車',0,true);demo.position.x=141;demo.rotation.y=Math.PI*.32
let optic=new T.Group();model.add(optic);optic.visible=false
function line3(g,points,color,opacity=.65){
 let buf=new T.BufferGeometry().setFromPoints(points.map(p=>V(...p)));let m=new T.LineBasicMaterial({color,transparent:true,opacity});let o=new T.Line(buf,m);g.add(o);return o
}
function tri(g,a,b,c){
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c],3));R.mesh(g,geo,new T.MeshBasicMaterial({color:0x079bb4,side:T.DoubleSide,transparent:true,opacity:.085,depthWrite:false}))
}
let cc=[62,236,0],near=118.66,far=321
const fw=x=>(236*Math.sin(.75049)+(x-62)*Math.cos(.75049))*Math.tan(.89)
let fo=[[near,1,-fw(near)],[far,1,-fw(far)],[far,1,fw(far)],[near,1,fw(near)]]
line3(optic,[...fo,fo[0]],0x0aa7b8);fo.forEach((p,i)=>{tri(optic,cc,p,fo[(i+1)%4]);line3(optic,[cc,p],0x069da6)})
R.tube(optic,[[59.5,77,0],[99.5,47,0],[139.5,17,0]],.75,new T.MeshBasicMaterial({color:0xff2929}));R.cyl(optic,139.5,17.4,0,2.8,.5,new T.MeshBasicMaterial({color:0xff3020}))
const tagInfo=[
 ['V04','广角相机',[63,237,0],1,-20],
 ['P05','急停开关',[-87,85,-78],-1,-103],
 ['PCB','控制主板',[-105,60,39],-1,-32],
 ['D04','驱动胶轮',[0,34,105],-1,44],
 ['V07','激光模块',[59.5,77,0],1,-41],
 ['M03','固定推板',[124,14,-92],1,30]
]
function matches(p,id=chosen,ref=chosenRef){return p.userData.id===id&&(!ref||p.userData.ref===ref)}
const ptrs=tagInfo.map(([id,label,pos,dir,dy],i)=>{
 let b=document.createElement('button');b.className='callout';b.textContent=label;b.onclick=()=>select(id);b.onpointerenter=()=>highlight(id);b.onpointerleave=()=>highlight('')
 $('#labels').append(b)
 return {id,pos:V(...pos),dir,dy,b}
})
function refreshLabels(){
 let out='',on=tags&&!solo&&!chosen&&!sight&&exp<.05&&orbit.getDistance()>homeRadius()*.72
 let mobile=w<650,compact=w<820
 let queued=[]
 for(let t of ptrs){
  let q=t.pos.clone().project(camera);let x=(1+q.x)*w/2,y=(1-q.y)*h/2
  if(!on||x<5||x>w-5||y<10||y>h-5||(compact&&['P05','V07'].includes(t.id))||(mobile&&t.id==='PCB'&&w<460)){
   t.b.hidden=true;continue
  }
  let side=orbit.getAzimuthalAngle()>.2&&orbit.getAzimuthalAngle()<1.45?t.dir:x>w*.5?1:-1
  let wide=mobile?66:compact?82:87
  let len=Math.min(Math.min(w,h)*.382,w*.39-wide*.38),tx=side===1?Math.min(w-wide-16,Math.max(x+28,w*.5+len)):Math.max(16,Math.min(x-wide-28,w*.50-len-wide))
  let ty=clamp(y+t.dy*Math.min(1,h/770),52,h-94)
  if(side===-1&&tx<270)ty=Math.max(ty,mobile?103:168)
  if(side===1&&ty<220&&tx+wide>w-85)tx=w-wide-85
  if((side===1?tx-x:x-tx-wide)<9||Math.abs(ty-y)>140){t.b.hidden=true;continue}
  queued.push({...t,x,y,tx,ty,wide,side})
 }
 const drawn=[]
 for(const t of queued.sort((a,b)=>a.ty-b.ty)){
  let {x,y,tx,ty,side,wide}=t
  for(let d of drawn)if(Math.abs(tx-d[0])<wide+5&&Math.abs(ty-d[1])<44)ty=d[1]+46
  if(ty>h-82){t.b.hidden=true;continue}
  drawn.push([tx,ty]);t.b.hidden=false
  Object.assign(t.b.style,{left:tx+'px',top:ty+'px',transform:'translateY(-50%)',width:wide+'px'})
  let ex=tx+(side<0?wide:0),mid=x+side*Math.min(Math.abs(ex-x)*.65,Math.abs(y-ty)+6)
  out+='<polyline points="'+x+','+y+' '+mid+','+ty+' '+ex+','+ty+'"/><circle cx="'+x+'" cy="'+y+'" r="5"/>'
 }
 $('#leaders').innerHTML=out
}
function gizmo(){
 const c=$('#axes').getContext('2d');c.clearRect(0,0,158,158)
 for(let [v,s,b] of [[V(1,0,0),'X','#db644d'],[V(0,0,-1),'Y','#119689'],[V(0,1,0),'Z','#3f82ca']]){
  v.applyQuaternion(camera.quaternion.clone().invert())
  let x=79+v.x*52,y=79-v.y*52;c.strokeStyle=b;c.lineWidth=3;c.beginPath();c.moveTo(79,79);c.lineTo(x,y);c.stroke();c.fillStyle=b;c.beginPath();c.arc(x,y,15,0,7);c.fill();c.fillStyle='white';c.font='bold 20px Arial';c.textAlign='center';c.fillText(s,x,y+7)
 }
}
function homeRadius(){
 const ratio=w/h;return Math.max(expEnd?1320:916,(expEnd?1315:835)/ratio)*(w<650?1.03:1)
}
function pose(target,dir,d,instant=false){
 const end=target.clone().add(dir.normalize().multiplyScalar(d))
 if(instant||matchMedia('(prefers-reduced-motion:reduce)').matches){
   tween=null;camera.position.copy(end);orbit.target.copy(target);orbit.update();dirty=true
 }else tween={from:camera.position.clone(),to:end,start:performance.now(),target,old:orbit.target.clone()}
}
function home(now=false){
 modelHome=true;let short=w<650
 let at=V(8,expEnd?159:(short?90:98),0)
 pose(at,V(.93,.62,.66),homeRadius(),now)
}
function focusPart(board=false){
 let b=new T.Box3()
 parts.filter(p=>board?by(p.name)?.group==='控制板':matches(p)).forEach(p=>b.expandByObject(p,true))
 if(b.isEmpty())return
 let ctr=b.getCenter(V()),size=b.getSize(V())
 let dir=chosen==='V04'?V(1,.05,.45):chosen==='D04'?V(.37,.45,1):V(.55,1,.4)
 if(chosen==='V07')dir=V(.62,.15,1)
 if(board||['PCB','U1','U1座'].includes(chosen)||chosenRef)dir=V(-.12,1,-.03)
 pose(ctr,dir,Math.max(17,size.length()*2.6*Math.max(1,h/w)));modelHome=false
}
function highlight(id='',ref=''){
 if(over===id+ref)return
 over=id+ref
 for(let p of parts){
  const hit=matches(p,id,ref),active=matches(p)
  p.visible=boardOnly?by(p.name)?.group==='控制板':!solo||active
  p.traverse(o=>{if(!o.isMesh)return
   const b=o.userData.baseMat??=o.material
   if((hit||active&&!solo)&&b.emissive){
    if(!o.userData.hl){let a=b.clone();a.emissive.set(0x00978b);a.emissiveIntensity=.68;o.userData.hl=a}
    o.material=o.userData.hl
   }else o.material=b
  })
 }
 dirty=true
}
function showParts(){
 over=null;highlight('');floor.visible=!solo&&!boardOnly;optic.visible=sight&&!solo&&!boardOnly;needsShadow=true;dirty=true
}
function explode(yes){
 expEnd=+yes;sight=false;spin=false;solo=false;boardOnly=false;showParts();syncTools();home()
}
function syncTools(){
 for(let [id,on] of Object.entries({assemble:!expEnd,explode:!!expEnd,tags,spin,sight})){
  let e=$('[data-do="'+id+'"]');e.classList.toggle(['assemble','explode'].includes(id)?'active':'tinted',!!on);e.setAttribute('aria-pressed',!!on)
 }
 $('#sightInfo').hidden=!sight
}
function resize(){
 w=stg.clientWidth;h=stg.clientHeight;if(!w||!h)return
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,page==='race'?1.35:1.75));renderer.setSize(w,h,false)
 camera.aspect=w/h;camera.updateProjectionMatrix()
 if(page==='model'&&modelHome)home(true)
 if(page==='race')raceSize()
 dirty=true
}
const ray=new T.Raycaster()
function pick(e){
 let rect=can.getBoundingClientRect()
 ray.setFromCamera({x:(e.clientX-rect.left)/w*2-1,y:1-(e.clientY-rect.top)/h*2},camera)
 let obj=ray.intersectObjects(parts.filter(p=>p.visible),true)[0]?.object
 return obj?.userData.owner?.userData
}
let startPt=null
can.addEventListener('pointerdown',e=>{startPt=[e.clientX,e.clientY];$('#hover').hidden=true;spin=false;syncTools()})
can.addEventListener('pointerup',e=>{
 if(!startPt||Math.hypot(startPt[0]-e.clientX,startPt[1]-e.clientY)>5)return
 startPt=null
 if(page==='race'){hitDisc(e);return}
 let id=pick(e)
 if(id)select(id.id,id.ref);else if(chosen)closeDetail()
})
can.addEventListener('pointermove',e=>{
 if(e.buttons||e.pointerType!=='mouse'||page!=='model')return
 let v=pick(e),hover=$('#hover');can.style.cursor=v?'pointer':'grab'
 hover.hidden=!v
 if(v){
  let p=XQParts.find(p=>p.id===v.id)
  hover.textContent=(v.ref||v.id)+'　'+(XQRefNotes[v.ref]?.name||p?.name||v.id)
  hover.style.left=clamp(e.offsetX+15,10,w-hover.offsetWidth-5)+'px';hover.style.top=clamp(e.offsetY+18,0,h-hover.offsetHeight-5)+'px'
 }
 highlight(v?.id||'',v?.ref||'')
})
can.addEventListener('pointerleave',()=>{$('#hover').hidden=true;highlight('')})
orbit.addEventListener('start',()=>{tween=null;modelHome=false;spin=false;syncTools()});orbit.addEventListener('change',()=>dirty=true)
window.addEventListener('board-ready',()=>dirty=true)
function renderFrame(now){
 let dt=Math.min(.15,(now-prev)/1000);prev=now
 requestAnimationFrame(renderFrame)
 if(page==='bom'||document.hidden||!w||!h)return
 if(tween){
  let a=clamp((now-tween.start)/470,0,1),t=a*a*(3-2*a)
  camera.position.lerpVectors(tween.from,tween.to,t);orbit.target.lerpVectors(tween.old,tween.target,t)
  if(a>=1)tween=null
  dirty=true
 }
 if(page==='model'){
  if(exp!==expEnd){
    exp+=Math.sign(expEnd-exp)*Math.min(dt*1.55,Math.abs(expEnd-exp));let k=exp*exp*(3-2*exp)
    for(let p of parts)p.position.copy(p.userData.base).addScaledVector(V(...p.userData.delta),k)
    if(Math.abs(exp-expEnd)<.00001)exp=expEnd
    demo.visible=exp<.05;needsShadow=true;dirty=true
  }
  orbit.autoRotate=spin;orbit.autoRotateSpeed=1.25;orbit.update(dt)
  if(!dirty)return
  renderer.shadowMap.needsUpdate=needsShadow;needsShadow=false;renderer.render(model,camera);refreshLabels();gizmo()
 }else{updateRace(dt);if(!dirty)return;renderer.render(field,camera)}
 dirty=false;$('#waiting').hidden=true
}
