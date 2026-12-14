/* XQ01-A arena physics. Units mm, s, radians. Right handed math axes, origin lower left.
   The planner observes ideal positions. No camera, battery, motor-temperature or referee model.
   Fixed-rate differential drive, oriented vehicle bounds, open pusher wings, planar sliding discs. */
(() => {
'use strict'
const W=3000,H=2000,R=33.5,D=2*R,DT=1/90,PI=Math.PI,TR=93, NAME=['甲队','乙队']
const {min,max,abs,sqrt,hypot,cos,sin,atan2}=Math
const clamp=(x,a,b)=>min(b,max(a,x)), approach=(x,y,d)=>x+clamp(y-x,-d,d)
const wrap=x=>atan2(sin(x),cos(x))
const dst=(a,b)=>hypot(a.x-b.x,a.y-b.y)
function add(a,x,y){return {x:a.x+x,y:a.y+y}}
function teamDist(p,side){return side===0?p.x:W-p.x}
function inZone(p,side){
  let d=teamDist(p,side)
  return d>R+1e-5 && d<400-R-1e-5 && p.y>700+R+1e-5 && p.y<1300-R-1e-5
}
function segmentGap(p,a,b){
 const x=b.x-a.x,y=b.y-a.y,dx=p.x-a.x,dy=p.y-a.y
 const t=clamp((x*dx+y*dy)/(x*x+y*y||1),0,1)
 return hypot(dx-t*x,dy-t*y)
}
function createCar(side){
 let a=PI*side
 return {side,x:side?2800:200,y:side?1800:200,a,c:cos(a),s:sin(a),v:0,w:0,left:0,right:0,
  action:'等待发车',target:null,goal:null,aim:null,route:[],phase:'pick',age:0,frozen:0,contact:0,
  skip:{},mass:1730.69,cmdV:0,cmdW:0,backup:0,pivot:0,retreat:0}
}
function randomDiscs(random){
 // Shuffle 16 per side and reject placements outside the 600 mm box or too close to an existing disc.
 const labels=['帅车车马马炮炮相相仕仕兵兵兵兵兵','将车车马马炮炮象象士士卒卒卒卒卒']
 const weights=[10,5,5,3,3,3,3,2,2,2,2,1,1,1,1,1]
 let discs=[]
 for(let i=0;i<32;i++){
   const side=i>>4
   let p
   for(let k=0;k<2048;k++){
     p={x:1234+532*random(),y:734+532*random()}
     if(discs.every(q=>dst(p,q)>D+4))break
     if(k===2047)throw Error('无法生成无重叠初始盘面')
   }
   discs.push({...p,id:i,a:random()*2*PI,vx:0,vy:0,spin:0,side,glyph:labels[side][i%16],value:weights[i%16],scored:false})
 }
 return discs
}
function drive(c,dt){
 const lv=c.cmdV-TR*c.cmdW, rv=c.cmdV+TR*c.cmdW
 const f=min(1,570/max(1,abs(lv),abs(rv)))
 const ramp=1250*dt
 c.left=approach(c.left,lv*f,ramp)
 c.right=approach(c.right,rv*f,ramp)
 c.v=(c.left+c.right)/2
 c.w=(c.right-c.left)/(2*TR)
 const da=c.w*dt,ds=c.v*dt
 c.x+=cos(c.a+da/2)*ds
 c.y+=sin(c.a+da/2)*ds
 c.a=wrap(c.a+da)
 c.c=cos(c.a);c.s=sin(c.a)
}
function inside(c){
 // Conservative support extents of the body and fixed open tips in the competition gauge.
 const ex=127*abs(c.c)+110*abs(c.s),ey=127*abs(c.s)+110*abs(c.c)
 const x=clamp(c.x+3*c.c,ex,W-ex)-3*c.c,y=clamp(c.y+3*c.s,ey,H-ey)-3*c.s
 if(abs(x-c.x)+abs(y-c.y)>.03)c.contact=1
 c.x=x;c.y=y
}
function carsContact(a,b){
 const x=(b.x+3*b.c)-(a.x+3*a.c),y=(b.y+3*b.s)-(a.y+3*a.s)
 if(x*x+y*y>114000)return
 let gap=1e6,nx=0,ny=0
 for(let i=0;i<4;i++){
   const o=i<2?a:b, ux=(i&1)?-o.s:o.c,uy=(i&1)?o.c:o.s
   const d=x*ux+y*uy
   const pen=127*(abs(a.c*ux+a.s*uy)+abs(b.c*ux+b.s*uy))+110*(abs(a.c*uy-a.s*ux)+abs(b.c*uy-b.s*ux))-abs(d)
   if(pen<=0)return
   if(pen<gap){gap=pen;nx=d>0?ux:-ux;ny=d>0?uy:-uy}
 }
 gap=gap/2+.001
 a.x-=nx*gap;a.y-=ny*gap;b.x+=nx*gap;b.y+=ny*gap
 a.contact=b.contact=2
}
function carDisc(c,p,wing,jammed){
 // Resolve an oriented chassis rectangle then each small splayed wing capsule.
 const dx=p.x-c.x,dy=p.y-c.y
 if(dx*dx+dy*dy>42500)return 0
 const x=dx*c.c+dy*c.s,y=dy*c.c-dx*c.s
 let u,v,r=R
 if(!wing){
   u=x-clamp(x,-124,106);v=y-clamp(y,-110,110)
 }else{
   if(x<70||wing*y<35)return 0
   const t=clamp(((x-105)*24+(wing*y-72)*25)/1201,0,1)
   u=x-(105+t*24);v=y-wing*(72+t*25);r+=1
 }
 let d2=u*u+v*v
 if(d2>=r*r)return 0
 if(d2<1e-10){u=0.001;v=0;d2=.000001}
 const len=sqrt(d2),dep=r-len, nx=(u*c.c-v*c.s)/len,ny=(v*c.c+u*c.s)/len
 // A blocked disc can push back. Free pieces are nearly 30 times lighter than a car.
 let share=jammed ? .38 : .034
 if((p.x+nx*dep<R||p.x+nx*dep>W-R||p.y+ny*dep<R||p.y+ny*dep>H-R))share=.93
 c.x-=nx*dep*share;c.y-=ny*dep*share
 p.x+=nx*dep*(1-share);p.y+=ny*dep*(1-share)
 const vx=c.c*c.v-c.w*dy,vy=c.s*c.v+c.w*dx
 const vn=(vx-p.vx)*nx+(vy-p.vy)*ny
 if(vn>0){
   const vt=clamp((vy-p.vy)*nx-(vx-p.vx)*ny,-vn*.18,vn*.18)
   p.vx+=vn*nx-vt*ny;p.vy+=vn*ny+vt*nx
   p.spin=clamp(p.spin-vt*.01,-4,4)
 }
 return dep
}
function solveScene(cars,discs,dt){
 const a=cars[0],b=cars[1]
 a.contact=b.contact=0
 for(let p of discs){
   const v=sqrt(p.vx*p.vx+p.vy*p.vy)
   const k=v>0?clamp((min(680,v)-dt*2110)/v,0,1):0
   p.vx*=k;p.vy*=k;p.spin=approach(p.spin,0,dt*12)
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.a+=p.spin*dt
 }
 for(let it=0;it<26;it++){
   inside(a);inside(b);carsContact(a,b)
   let worst=0
   for(let i=0;i<discs.length;i++){
     const p=discs[i]
     for(const c of cars){
       if(abs(c.x-p.x)>207||abs(c.y-p.y)>207)continue
       worst=max(worst,carDisc(c,p,0,it>5),carDisc(c,p,1,it>5),carDisc(c,p,-1,it>5))
     }
     for(let j=0;j<i;j++){
       const q=discs[j],dx=p.x-q.x,dy=p.y-q.y
       if(abs(dx)>=D||abs(dy)>=D)continue
       let len2=dx*dx+dy*dy
       if(len2>=D*D)continue
       const len=sqrt(len2)||.001,nx=dx/len,ny=dy/len
       const dep=(D-len)*.501
       worst=max(worst,dep)
       p.x+=nx*dep;p.y+=ny*dep;q.x-=nx*dep;q.y-=ny*dep
       const rel=(q.vx-p.vx)*nx+(q.vy-p.vy)*ny
       if(rel>0){
         p.vx+=nx*rel*.56;p.vy+=ny*rel*.56;q.vx-=nx*rel*.56;q.vy-=ny*rel*.56
       }
     }
   }
   for(let p of discs){
     if(p.x<R||p.x>W-R){worst=max(worst,R-min(p.x,W-p.x));p.x=clamp(p.x,R,W-R);p.vx*=(-.08)}
     if(p.y<R||p.y>H-R){worst=max(worst,R-min(p.y,H-p.y));p.y=clamp(p.y,R,H-R);p.vy*=(-.08)}
   }
   if(it>=1&&worst<.025&&(!(a.contact||b.contact)||it>8))break
 }
 inside(a);inside(b)
}

// Pick a loose own-color piece and a free spot in its own goal. Estimate obstruction,
// travel and value per attempt, using a finite receding horizon.
function select(c,m){
 const s=c.side, other=m.cars[1-s],first=m.time<7
 let best=null,bill=Infinity
 for(const p of m.pieces){
   if(p.side!==s||p.scored||teamDist(p,s)<88)continue
   for(const gy of [1000,890,1110,820,1180]){
     const goal={x:s?2760:240,y:gy}
     const distance=dst(p,goal)
     if(distance<1)continue
     const ux=(goal.x-p.x)/distance,uy=(goal.y-p.y)/distance
     const stage=add(p,-ux*322,-uy*322)
     if(stage.x<180||stage.x>W-180||stage.y<180||stage.y>H-180)continue
     let cost=dst(c,stage)+distance*1.3
     if(first)cost+=s?max(0,1160-p.y)*5:max(0,p.y-840)*5
     cost+=abs(gy-1000)*.55
     if(c.skip[p.id]>m.time)cost+=7000
     if(m.mode==='regular')cost-=Math.log(1+p.value)*540
     if(segmentGap(other,stage,goal)<305)cost+=2000
     if(dst(other,stage)<390)cost+=3000
     for(const q of m.pieces){
       if(q===p)continue
       const rx=q.x-p.x,ry=q.y-p.y
       const f=rx*ux+ry*uy,l=abs(rx*uy-ry*ux)
       if(f>distance+80||f< -530)continue
       if(f< -20){
         // Keep a path for the face before the first contact.
         if(l<145&&f> -460)cost+=290+4.5*(145-l)
         if(dst(q,stage)<193)cost+=390
       }else if(l<144){
         cost+=q.scored?520:((q.side===s?65:115)+(144-l)*1.15)
         if(l<68&&f<distance-120)cost+=230
       }
       if(dst(goal,q)<100)cost+=300
     }
     if(cost<bill){bill=cost;best={p,goal,stage}}
   }
 }
 if(!best){
   // A disc against the far wall cannot be pushed straight home. Approach from
   // just outside a goal and sweep parallel to the wall to re-open the position.
   // A goal can also be defended by dislodging already scored opposing discs.
   for(const p of m.pieces){
     if(c.skip[p.id]>m.time||(!p.scored&&p.side!==s)||teamDist(p,1-s)>420)continue
     if(p.scored&&p.side===s)continue
     for(const dy of [-1,1]){
       let stage={x:clamp(p.x+(s?-110:110),185,W-185),y:p.y-dy*330}
       if(stage.y<180||stage.y>H-180)continue
       const a=atan2(p.y-stage.y,p.x-stage.x), goal=add(p,410*cos(a),410*sin(a))
       if(goal.y<164||goal.y>H-164)continue
       const cost=dst(c,stage)-p.value*120-abs(p.y-1000)*.7+(dst(other,stage)<450?1000:0)
       if(cost<bill){bill=cost;best={p,goal,stage,sweep:true}}
     }
   }
 }
 if(!best){c.action='观察边线';c.cmdV=0;c.cmdW=.32*cos(m.time*.91);c.target=c.aim=c.goal=null;return false}
 c.sweep=!!best.sweep
 c.target=best.p.id;c.goal=best.goal;c.phase='route';c.age=0
 c.ref={x:best.p.x,y:best.p.y}
 c.route=path(c,best.stage,m)
 return true
}
function path(c,target,m){
 // Evaluate two dog-leg bypasses around the central pile and a straight approach.
 const candidates=[[target]]
 for(const y of [490,1510]){
   const x0=c.x<1500?980:2020
   const x1=clamp(target.x,560,2440)
   candidates.push([{x:x0,y},{x:x1,y},target],[{x:x1,y},target],[{x:x0,y},target])
 }
 let best=null,cost=Infinity
 for(let chain of candidates){
   let v=0,a=c
   for(const b of chain){
     v+=dst(a,b)+112
     for(const p of m.pieces){
       const d=segmentGap(p,a,b)
       if(d<183)v+=(183-d)*(p.scored?5:2)+(p.id===c.target?1800:0)
     }
     if(segmentGap(m.cars[1-c.side],a,b)<330)v+=850
     a=b
   }
   if(v<cost){cost=v;best=chain}
 }
 return best.slice()
}
function steer(c,bearing,speed,lim=3.45){
 const e=wrap(bearing-c.a)
 c.cmdW=clamp(5.7*e,-lim,lim)
 c.cmdV=speed*clamp(1.22-1.32*abs(e),0,1)
}
function recover(c,amount,turn){
 c.phase='back';c.age=0;c.retreat=amount;c.pivot=turn
 c.target=null;c.goal=null;c.aim=null;c.frozen=0
 c.action=turn?'避让转向':'退车复核'
}
function pilot(c,m,dt){
 c.age+=dt
 const o=m.cars[1-c.side]
 c.cmdW=0;c.cmdV=0
 if(c.phase==='manual'){c.phase='pick';c.age=0;c.frozen=0}
 if(c.phase==='back'){
   if(c.age<c.retreat){c.cmdV=-264;return}
   if(c.pivot&&c.age<c.retreat+.58){c.cmdW=c.pivot*2.35;return}
   c.phase='pick';c.age=0
 }
 if(c.phase==='pick'&&!select(c,m))return
 const p=m.pieces[c.target], goal=c.goal
 if(!p)return
 const forward=(o.x-c.x)*c.c+(o.y-c.y)*c.s
 const across=(o.y-c.y)*c.c-(o.x-c.x)*c.s
 if((c.contact===2||dst(c,o)<322)&&forward>84&&abs(across)<233){
   c.skip[p.id]=m.time+3
   recover(c,c.side ? .94 : .62,across>0?-1:1)
   return
 }
 if((c.contact&&abs(c.v)>80)||c.age>11)c.frozen+=dt
 else c.frozen=max(0,c.frozen-2*dt)
 if(c.frozen>.42){
   c.skip[p.id]=m.time+6
   recover(c,.58,c.side?-1:1)
   return
 }
 if(c.phase==='route'){
   if(dst(c.ref,p)>103||(!c.sweep&&p.scored)){c.phase='pick';return}
   c.action='绕行至棋后'
   while(c.route.length>1&&dst(c,c.route[0])<98)c.route.shift()
   const end=c.route[0],d=dst(c,end)
   c.aim=end
   if(c.route.length===1&&d<35){
     c.phase='line';c.age=0
   }else{
     const v=c.route.length===1?min(479,max(124,d*3.15)):492
     steer(c,atan2(end.y-c.y,end.x-c.x),v)
     return
   }
 }
 const rx=p.x-c.x,ry=p.y-c.y,n=hypot(rx,ry)
 const bearing=atan2(ry,rx)
 const outward=atan2(goal.y-p.y,goal.x-p.x)
 if(c.phase==='line'){
   c.action='对准棋心';c.aim={x:p.x,y:p.y}
   if((!c.sweep&&p.scored)||n>445){c.phase='pick';return}
   if(n<158&&abs(wrap(bearing-c.a))<.42){c.phase='push';c.age=0}
   else {
     const e=wrap(bearing-c.a)
     steer(c,bearing,abs(e)>.24?0:clamp((n-130)*2.25,145,319))
     return
   }
 }
 if(c.phase==='push'&&c.sweep){
   if(n>206||abs(wrap(bearing-c.a))>.99||c.age>2.5||dst(p,goal)<75){
     c.skip[p.id]=m.time+9
     recover(c,.8,0)
     return
   }
   c.aim=goal;c.action='沿边清场'
   c.cmdV=248;c.cmdW=clamp(wrap(outward-c.a)*1.2,-.7,.7)
   return
 }
 if(c.phase==='push'){
   const margin=teamDist(p,c.side)
   const lateral=ry*c.c-rx*c.s
   if(p.scored&&(margin<284||dst(p,goal)<70||c.age>8)){
     recover(c,.92,0);return
   }
   if(!p.scored&&(n>228||abs(lateral)>108||abs(wrap(bearing-c.a))>1.15||c.age>9||margin<52)){
     c.skip[p.id]=m.time+4.5
     recover(c,.67,0)
     return
   }
   c.aim=c.goal;c.action=margin<580?'减速入区':'直线推送'
   const heading=p.scored?c.a:outward
   const e=wrap(heading-c.a)
   if(abs(e)>1.16&&!p.scored&&n<158){
     recover(c,.61,0);return
   }
   // Rotate progressively while monitoring the offset from the pusher centre.
   const correction=clamp(e*1.33,-.56,.56)+clamp(lateral*.004,-.38,.38)
   c.cmdW=clamp(correction,-1.1,1.1)
   c.cmdV=clamp((margin-250)*1.33,139,337)*clamp(1.12-abs(e)*.56,.46,1)
 }
}
globalThis.XQMatch=class XQMatch{
 constructor(seed=1,mode='regular'){
   this.seed=Number(seed)>>>0
   this.state=this.seed
   this.events=[];this.round=0;this.acc=0
   this.restart(mode==='golden'?'golden':'regular')
 }
 random(){
   let n=this.state=(this.state+0x6D2B79F5)>>>0
   n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61)
   return ((n^(n>>>14))>>>0)/4294967296
 }
 event(str){
   this.message=str
   this.events.unshift(str)
   if(this.events.length>12)this.events.length=12
 }
 restart(mode){
   const masses=this.cars&&this.cars.map(c=>c.mass)
   this.mode=mode;this.round++
   this.cars=[createCar(0),createCar(1)]
   if(masses)this.cars.forEach((c,i)=>{c.mass=masses[i]})
   this.pieces=randomDiscs(()=>this.random());this.scores=[0,0]
   this.time=0;this.finished=false;this.winner=null
   this.duration=this.remaining=mode==='golden'?60:120
   this.tick=0
   this.event(mode==='golden'?(this.round>1?'平局重摆，进入金球赛':'金球赛，首个有效进球获胜'):'棋子已就位，等待发车')
 }
 finish(winner,reason){
   this.finished=true;this.winner=winner
   this.event(reason+'，'+NAME[winner]+'获胜')
   for(let c of this.cars){c.v=c.w=c.left=c.right=0;c.action=c.side===winner?'获胜':'比赛结束';c.target=null;c.goal=c.aim=null}
 }
 score(){
   this.scores[0]=this.scores[1]=0
   for(let p of this.pieces){
     const valid=inZone(p,p.side)
     if(valid!==p.scored){
       p.scored=valid
       this.event(NAME[p.side]+'「'+p.glyph+'」'+(valid?'入区 +':'出区 −')+p.value+' 分')
     }
     if(valid)this.scores[p.side]+=p.value
   }
 }
 step(dt,manual=null){
   if(!Number.isFinite(dt)||dt<=0||this.finished)return
   this.acc+=dt
   while(this.acc+1e-10>=DT&&!this.finished){
     this.acc-=DT
     this.tick++
     if(this.tick===1&&this.round===1&&this.mode==='regular')this.event('双车发车，常规赛开始')
     this.time=this.tick*DT;this.remaining=max(0,this.duration-this.time)
     for(let i=0;i<2;i++){
       const c=this.cars[i]
       if(i===0&&manual){
         c.phase='manual';c.action='手动驾驶';c.aim=c.target=c.goal=null
         c.cmdV=clamp(+manual.v||0,-530,530);c.cmdW=clamp(+manual.w||0,-4.2,4.2)
       }else pilot(c,this,DT)
     }
     for(let c of this.cars)drive(c,DT)
     solveScene(this.cars,this.pieces,DT)
     this.score()
     const [r,w]=this.scores
     if(this.mode==='regular'){
       if(this.remaining===0){
         if(r!==w)this.finish(r>w?0:1,'常规赛结束')
         else this.restart('golden')
       }
     }else if(r||w||this.remaining===0){
       if(!!r!==!!w)this.finish(r?0:1,'金球入区')
       else{
         const [a,b]=this.cars.map(c=>c.mass)
         if(a!==b)this.finish(a<b?0:1,'金球未分胜负，比较车重')
         else this.restart('golden')
       }
     }
   }
 }
}
})()
