let field,match,run=false,pilot='auto',mode='regular',speed=1,seed=1,view='angle',paths=true,discModels=[],bots=[],traces=[],rings=[],keys=new Set(),lastLog='',tickUI=-1,lastRound=0
const px=x=>x-1500,pz=y=>1000-y,loc=p=>V(px(p.x),0,pz(p.y)),rcolors=[0xe04838,0x296bc5]
function drawMat(){
 return R.paint(2400,1600,(c,w,h)=>{
 c.scale(.8,.8);c.fillStyle='#f5f8fb';c.fillRect(0,0,3000,2000)
 for(let i=0;i<2;i++){
  let x=i*2600,col=i?'#2465ac':'#c34c41'
  c.fillStyle=i?'#dbeaf6':'#ffebe6';c.fillRect(x,0,400,2000);c.fillStyle=i?'#93c2ec':'#ffaba0';c.fillRect(x,700,400,600)
  c.lineWidth=5;c.strokeStyle=col;c.strokeRect(x+2,702,396,596)
  c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font='bold 60px Microsoft YaHei';c.fillText(i?'乙队球门':'甲队球门',x+200,1000)
  c.strokeRect(x+50,i?50:1650,300,300);c.font='bold 46px Microsoft YaHei';c.fillText(i?'乙队发车区':'甲队发车区',x+200,i?420:1580)
 }
 c.fillStyle='#66809233';for(let x=500;x<2600;x+=100)for(let y=100;y<2000;y+=100)c.fillRect(x-2,y-2,4,4)
 c.setLineDash([23,15]);c.lineWidth=4;c.strokeStyle='#607a91';c.strokeRect(1200,700,600,600)
 c.fillStyle='#718596';c.font='bold 34px Microsoft YaHei';c.fillText('中央布棋区',1500,1370)
 c.setLineDash([]);c.fillStyle='#97acbb';c.font='bold 38px Consolas';c.fillText('XQ01-A    /    3000 × 2000 mm',1500,143)
 for(let x=0;x<=3000;x+=50){let sz=x%500===0?30:14;c.fillRect(x,0,3,sz);c.fillRect(x,2000-sz,3,sz)}
 })
}
function arenaInit(){
 field=new T.Scene();lights(field,false);field.environment=env
 let deck=R.box(field,0,-31,0,3050,57,2050,R.metal('#244052',.32,.54),12)
 let ground=R.mesh(field,new T.PlaneGeometry(3000,2000),new T.MeshBasicMaterial({map:drawMat()}))
 ground.rotation.x=-Math.PI/2
 for(let s of [-1,1]){
  let m=new T.MeshStandardMaterial({color:0x92adbc,transparent:true,opacity:.2,depthWrite:false,roughness:.2})
  R.box(field,s*1510,150,0,20,300,2040,m);R.box(field,0,150,s*1010,3000,300,20,m)
  let trim=new T.MeshBasicMaterial({color:0x587485,transparent:true,opacity:.63})
  R.box(field,s*1510,300,0,10,4,2040,trim);R.box(field,0,300,s*1010,3000,4,10,trim)
  for(let t of [-1,1])R.box(field,s*1510,150,t*1010,20,300,20,'#55718a')
 }
 for(let i=0;i<2;i++){
  const {root}=R.robot(false,i);field.add(root)
  darken(root,0,0,400,380,.42);let color=rcolors[i],halo=R.tor(root,0,1,0,175,3,new T.MeshBasicMaterial({color}),'y')
  let route=line3(field,[[0,1,0],[0,1,0],[0,1,0]],color,.8)
  let ring=R.tor(field,0,3,0,46,4,new T.MeshBasicMaterial({color}),'y')
  R.box(root,52,266,0,22,6,114,new T.MeshBasicMaterial({color}))
  bots.push(root);traces.push(route);rings.push(ring);route.frustumCulled=false
 }
 match=new XQMatch(seed,mode)
 for(let p of match.pieces){let d=token(field,p.glyph,p.side);discModels.push(d)}
}
function raceSize(){
 const fixed=view==='cam'||view==='follow'
 orbit.enabled=!fixed;orbit.autoRotate=false;orbit.maxDistance=14000;orbit.minDistance=400;orbit.maxPolarAngle=Math.PI*.488
 camera.near=fixed?25:100;camera.far=20000
 camera.fov=view==='cam'?67:view==='follow'?58:32;camera.updateProjectionMatrix()
 if(!fixed){
  orbit.target.set(0,0,0)
  let dir=view==='top'?V(0,1,.0005):V(.00001,1,.665)
  let fov=Math.tan(Math.PI*camera.fov/360)
  let available=clamp(1-210/h,.5,.8)
  let r=Math.max((view==='top'?1070:1000)/(available*fov),1685/(camera.aspect*fov)+(view==='top'?270:730))
  camera.position.copy(dir.normalize().multiplyScalar(r))
  orbit.update()
 }
 dirty=true
}
function resetGame(random=false){
 run=false;keys.clear()
 if(random)seed=Math.floor(2+Math.random()*9998)
 match=new XQMatch(seed,mode);tickUI=-1;lastRound=0;lastLog='';$('#puckTip').hidden=true
 syncMatch();dirty=true
}
function syncMatch(){
 const fmt=n=>String(n).padStart(2,'0'),left=Math.ceil(match.remaining)
 $('#s0').textContent=match.scores[0];$('#s1').textContent=match.scores[1]
 $('#kind').textContent=match.mode==='regular'?'常规赛':'金球赛'
 $('#time').textContent=fmt(Math.floor(left/60))+':'+fmt(left%60)
 let caption=run?'暂停':match.finished?'再来一局':match.time>0?'继续比赛':'开始比赛'
 if($('#run').textContent!==caption)$('#run').innerHTML=icon(run?'Pause':'Play')+caption
 $('#seed').textContent='布棋 #'+seed
 if(lastLog!==match.events.join()){
  $('#log').innerHTML=match.events.slice(0,8).map(s=>'<div>'+s+'</div>').join('');lastLog=match.events.join()
 }
 $('#telemetry').innerHTML=match.cars.map((c,i)=>{
  const puck=match.pieces[c.target],target=puck?'　'+puck.glyph+' / '+puck.value+' 分':''
  return '<div class="tele"><div class="row"><b class="t'+i+'">'+(i?'乙队 · 白字':'甲队 · 红字')+'</b><strong>'+c.action+target+'</strong></div><small>车速 '+(c.v/1000).toFixed(2)+' m/s　有效入区 '+match.pieces.filter(p=>p.side===i&&p.scored).length+' 枚</small></div>'
 }).join('')
 $('#result').hidden=!match.finished
 if(match.finished)$('#result').innerHTML='<b>'+(match.winner===0?'甲队':'乙队')+'获胜</b>'+match.scores[0]+' : '+match.scores[1]+'　'+(match.mode==='regular'?'常规赛结束':'金球赛结束')
}
function updateRace(dt){
 if(!field)return
 if(run){
  let axis=(a,b)=>Number(keys.has(a))-Number(keys.has(b))
  match.step(dt*speed,pilot==='manual'?{v:420*axis('up','down'),w:2.8*axis('left','right')}:null)
  dirty=true
  if(match.finished){run=false;keys.clear();syncMatch()}
 }
 if(orbit.enabled)orbit.update(dt)
 if(!dirty)return
 if(Math.floor(match.time*9)!==tickUI||lastRound!==match.round){tickUI=Math.floor(match.time*9);lastRound=match.round;syncMatch()}
 match.cars.forEach((c,i)=>{
  let group=bots[i],pos=loc(c);group.position.copy(pos);group.rotation.y=c.a
  group.visible=!(i===0&&view==='cam')
  let tar=match.pieces[c.target],o=traces[i]
  rings[i].visible=!!(paths&&tar);o.visible=!!(paths&&c.aim&&tar)
  if(tar)rings[i].position.set(px(tar.x),2,pz(tar.y))
  if(o.visible){
   let b=o.geometry.attributes.position;b.setXYZ(0,pos.x,4,pos.z);b.setXYZ(1,px(c.aim.x),4,pz(c.aim.y));b.setXYZ(2,px(tar.x),4,pz(tar.y));b.needsUpdate=true
  }
 })
 match.pieces.forEach((p,i)=>{let d=discModels[i];d.position.copy(loc(p));d.rotation.y=p.a})
 if(!orbit.enabled){
  let c=match.cars[0],f=V(Math.cos(c.a),0,-Math.sin(c.a)),p=loc(c)
  if(view==='cam'){camera.position.copy(p).addScaledVector(f,62);camera.position.y=236;camera.lookAt(p.addScaledVector(f,315))}
  else{camera.position.copy(p).addScaledVector(f,-470);camera.position.y=530;camera.lookAt(p.addScaledVector(f,320))}
 }
}
let tipTimer
function hitDisc(e){
 let b=can.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-b.left)/w-1,y:1-2*(e.clientY-b.top)/h},camera)
 let o=ray.intersectObjects(discModels,true)[0]?.object
 if(!o){$('#puckTip').hidden=true;return}
 while(o&&o.parent!==field)o=o.parent
 let p=match.pieces[discModels.indexOf(o)]
 if(p){let t=$('#puckTip');t.textContent=(p.side?'乙方白字':'甲方红字')+'　'+p.glyph+'　'+p.value+' 分　'+(p.scored?'已计入':'未入区');t.hidden=false;clearTimeout(tipTimer);tipTimer=setTimeout(()=>t.hidden=true,2500)}
}
function toggleRun(){if(match.finished)resetGame();run=!run;keys.clear();syncMatch();dirty=true}
$('#run').onclick=toggleRun;$('#restart').onclick=()=>resetGame();$('#shuffle').onclick=()=>resetGame(true)
$('#rate').onclick=()=>{speed=({1:2,2:4,4:.5,.5:1})[speed];$('#rate').textContent=speed+'×'}
$('#track').onclick=()=>{paths=!paths;$('#track').classList.toggle('tinted',paths);dirty=true}
for(const [key,handler] of Object.entries({
 v:a=>{view=a;raceSize()},
 mode:a=>{mode=a;resetGame()},
 pilot:a=>{pilot=a;keys.clear();$('.pad').hidden=pilot==='auto';$('#pilotHint').textContent=pilot==='auto'?'两车自主选棋、绕行和推送。乙队始终由程序控制。':'开始后用 WASD、方向键或屏幕按键驾驶甲车。松开按键减速。仅用于模拟试驾。'}
})){
 const els=$$('[data-'+key+']');for(let b of els)b.onclick=()=>{for(let e of els)e.classList.toggle('active',e===b);handler(b.dataset[key])}
}
function driveKey(k,on){if(!k||pilot!=='manual')return;keys[on?'add':'delete'](k);$('[data-dir="'+k+'"]').classList.toggle('pressed',on)}
for(let e of $$('.pad button')){
 e.onpointerdown=ev=>{ev.preventDefault();e.setPointerCapture(ev.pointerId);driveKey(e.dataset.dir,true)}
 e.onlostpointercapture=()=>driveKey(e.dataset.dir,false)
}
for(let event of ['keydown','keyup'])window.addEventListener(event,e=>{
 if(page!=='race'||$('#modal').open)return
 let k=({KeyW:'up',KeyA:'left',KeyS:'down',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'})[e.code]
 if(k&&pilot==='manual'){e.preventDefault();driveKey(k,event==='keydown')}
 if(e.code==='Space'&&!e.repeat&&event==='keydown'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggleRun()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run){run=false;syncMatch()}})
window.addEventListener('blur',()=>{keys.clear();$$('.pad button').forEach(b=>b.classList.remove('pressed'))})
