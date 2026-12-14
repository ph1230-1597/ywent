// Millimetres. +X forward, +Y up, +Z right. Wheel axle on x=0.
(()=>{
const T=THREE, PI=Math.PI, H=PI/2, V=(...p)=>new T.Vector3(...p)
const mats=new Map(),cache=new Map()
function metal(color,m=.35,r=.42){
 let k=color+'/'+m+'/'+r
 if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color,metalness:m,roughness:r}))
 return mats.get(k)
}
function geo(k,f){if(!cache.has(k))cache.set(k,f());return cache.get(k)}
function mesh(g,b,m,x=0,y=0,z=0){let o=new T.Mesh(b,typeof m==='string'?metal(m):m);o.position.set(x,y,z);g.add(o);return o}
function box(g,x,y,z,l,h,w,m,r=0){
 let geom=geo([l,h,w,r].join(),()=>r?new T.RoundedBoxGeometry(l,h,w,1,r):new T.BoxGeometry(l,h,w))
 return mesh(g,geom,m,x,y,z)
}
function cyl(g,x,y,z,r,h,m,axis='y',n=32,b=r){
 const o=mesh(g,geo('c'+[r,h,n,b].join(),()=>new T.CylinderGeometry(r,b,h,n)),m,x,y,z)
 if(axis==='x')o.rotation.z=-H
 if(axis==='z')o.rotation.x=H
 return o
}
function tor(g,x,y,z,r,d,m,axis='z',n=48){
 const o=mesh(g,geo('t'+[r,d,n].join(),()=>new T.TorusGeometry(r,d,8,n)),m,x,y,z)
 if(axis==='x')o.rotation.y=H
 if(axis==='y')o.rotation.x=H
 return o
}
function tube(g,pts,r,m,step=24){
 const curve=new T.CatmullRomCurve3(pts.map(p=>V(...p)))
 return mesh(g,new T.TubeGeometry(curve,step,r,7,false),m)
}
function paint(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function label(g,str,x,y,z,w,h,face='x',color='#eefbff',bg=''){
 let texture=paint(512,128,(c,W,B)=>{if(bg){c.fillStyle=bg;c.fillRect(0,0,W,B)}c.textAlign='center';c.textBaseline='middle';c.font='bold 96px Arial, Microsoft YaHei';c.fillStyle=color;c.fillText(str,256,70,495)})
 let o=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false}),x,y,z)
 if(face==='x')o.rotation.y=H
 if(face==='y')o.rotation.x=-H
 return o
}
function chunk(g,x,y,z){const c=new T.Group();g.add(c);c.position.set(x,y,z);return c}
// Coalesce geometry sharing the same part and material without losing per-part selection.
function pack(node){
 let map=new Map(),trash=[]
 node.updateWorldMatrix(true,true)
 let inv=node.matrixWorld.clone().invert()
 node.traverse(o=>{if(!o.isMesh||Array.isArray(o.material)||o.material.transparent||o.isInstancedMesh||!o.geometry.attributes.normal)return;let a=map.get(o.material)||[];map.set(o.material,a);a.push(o)})
 map.forEach((all,m)=>{
   if(all.length<2)return
   let count=0,inds=0;for(let o of all){let n=o.geometry.attributes.position.count;count+=n;inds+=o.geometry.index?.count||n}
   let p=new Float32Array(count*3),n=new Float32Array(count*3),u=new Float32Array(count*2),ix=count>65534?new Uint32Array(inds):new Uint16Array(inds)
   let off=0,k=0
   for(let o of all){
    let g=o.geometry,mat=inv.clone().multiply(o.matrixWorld),norm=new T.Matrix3().getNormalMatrix(mat),v=V()
    let {position,normal,uv}=g.attributes
    for(let j=0;j<position.count;j++){
     v.fromBufferAttribute(position,j).applyMatrix4(mat).toArray(p,(off+j)*3)
     v.fromBufferAttribute(normal,j).applyNormalMatrix(norm).toArray(n,(off+j)*3)
     if(uv){u[2*(off+j)]=uv.getX(j);u[2*(off+j)+1]=uv.getY(j)}
    }
    if(g.index)for(let j=0;j<g.index.count;j++)ix[k++]=off+g.index.getX(j)
    else for(let j=0;j<position.count;j++)ix[k++]=off+j
    off+=position.count;trash.push(o)
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('uv',new T.BufferAttribute(u,2));g.setIndex(new T.BufferAttribute(ix,1));mesh(node,g,m)
 })
 for(let o of trash)o.removeFromParent()
}
function robot(detail=true,side=-1){
 let root=new T.Group(),parts=[],wheels=[]
 function part(id,delta=[0,0,0],ref=''){
   let p=new T.Group();p.name=id;p.userData={id,delta,ref};parts.push(p);root.add(p);return p
 }
 const steel=metal('#a6bac8',.8,.26),bright=metal('#e0eaf2',.8,.27),iron=metal('#394855',.64,.36),dark=metal('#1a2633',.5,.38),
 rubber=metal('#141a23',.04,.7),black=metal('#0a1019',.14,.45),gold=metal('#d49a41',.72,.24),red=metal('#de3026',.25,.25),
 tr=side===0?'#da332e':side===1?'#2383e0':'#008b91',aqua=metal(tr,.55,.31),sea=metal(side===0?'#ad1718':side===1?'#2466b8':'#0d585e',.59,.3),tread=metal('#20262d',.01,.58)
 function screw(g,x,y,z,axis='y',r=2.2,sg=1){
   if(!detail)return
   cyl(g,x,y,z,r,1.4,bright,axis,14)
   cyl(g,x+(axis==='x'?sg*.72:0),y+(axis==='y'?sg*.72:0),z+(axis==='z'?sg*.72:0),r*.54,.13,black,axis,6)
 }
 // Upper deck, lower frame and side fairings
 let base=part('M01')
 box(base,-12,47,0,220,4,155,iron,detail?1.6:0)
 box(base,-46,9,0,151,3,148,dark,detail?1:0)
 box(base,-48,28,0,4,38,144,iron)
 for(let s of [-1,1]){
  box(base,-80,46,s*91,85,5,37,iron,1.6)
  box(base,-82,10,s*90,84,4,34,dark)
  box(base,67,47,s*84,59,4,17,iron,1)
  box(base,67,27,s*76,56,38,4,dark)
  box(base,28,10,s*75,128,4,4,dark)
  box(base,-123,27,s*65,2,34,68,iron)
  let guard=part('M04',[0,8,s*44])
  box(guard,-82,29,s*107,80,35,5,aqua,2)
  box(guard,68,29,s*86,55,34,5,aqua,2)
  if(detail){
   for(let j=0;j<6;j++)box(guard,49+j*7.4,29,s*88.7,3.6,16,1.1,sea,.48).rotation.z=-.31
   label(guard,'XQ01-A',-80,30,s*109.62,53,12,'z').rotation.y=s<0?PI:0
   for(let x of [-116,-48])for(let y of [18,40])screw(guard,x,y,s*109.75,'z',1.9,s)
   for(let x of [-114,-102,-90,-78,-66,-54])box(base,x,48.48,s*99,6,1,11,black,.4)
   for(let x of [-119,-43,91])screw(base,x,49.35,s*72)
  }
 }
 box(base,96,32,0,4,33,155,dark,1.5)
 box(base,98.2,41,0,1,3,148,steel)
 // Drive train
 for(let s of [-1,1]){
  let wh=part('D04',[0,0,s*100]);wh.position.set(0,32.5,93*s);wheels.push(wh)
  cyl(wh,0,0,0,detail?31:32.5,23.5,rubber,'z',detail?64:18)
  cyl(wh,0,0,s*12,21,1.8,iron,'z',32)
  cyl(wh,0,0,s*13.1,17.4,1.2,black,'z',32)
  cyl(wh,0,0,s*14,8.2,2,aqua,'z',24)
  if(detail){
   for(let i=0;i<34;i++){
    const a=i*2*PI/34
    for(let t of [-1,1]){
     let b=box(wh,31.15*Math.cos(a),31.15*Math.sin(a),5.85*t,2.68,4.13,10.9,tread,.56);b.rotation.order='ZXY';b.rotation.z=a;b.rotation.x=.17*t
    }
   }
   tor(wh,0,0,s*11.1,27.4,1,rubber);tor(wh,0,0,s*12,20,1.25,bright)
   for(let i=0;i<8;i++){
    let a=PI*i/4;box(wh,11*Math.cos(a),11*Math.sin(a),13.4*s,14.5,3.5,2.1,steel,.7).rotation.z=a
    screw(wh,6*Math.cos(a),6*Math.sin(a),s*15,'z',1.1,s)
   }
   let hub=part('D03',[0,0,s*59]);cyl(hub,0,32.5,s*86,8,17,gold,'z',6);cyl(hub,0,32.5,s*104,3.2,9,steel,'z',12);screw(hub,0,32.5,s*109,'z',3.3,s)
   let motor=part('D01',[0,1,s*23]);cyl(motor,0,32.5,s*42,12.5,40,steel,'z');cyl(motor,0,32.5,s*66,12.5,17,bright,'z');cyl(motor,0,32.5,s*14,12,13,black,'z');cyl(motor,0,32.5,s*80,2,13,steel,'z')
   for(let z of [23,55,59,69])tor(motor,0,32.5,s*z,12.4,.43,dark)
   let bracket=part('D02',[0,-6,s*38]);box(bracket,0,31,s*76,34,28,2,steel);box(bracket,0,44,64*s,34,2,24,steel)
   let wire=part('D07',[-3,-10,30*s]);for(let i=0;i<4;i++)tube(wire,[[0,32+s*i,8*s],[-8,26,10*s],[-22,20+i*2,28*s],[-36,33+i,58*s],[-52,59,s*(42+i*2)]],.9,[red,black,gold,aqua][i])
  }
 }
 let caster=part('D05',[-19,-6,0]);cyl(caster,-107,12,0,12,6,iron);mesh(caster,new T.SphereGeometry(9,18,12),bright,-107,9,0)
 // Fixed vertical pusher, no underside
 let blade=part('M03',[102,0,0])
 box(blade,104,12,0,4,20,145,aqua,1.3)
 for(let s of [-1,1]){
  let a=box(blade,115.65,12,s*84,36.8,20,4,aqua,1.6);a.rotation.y=-s*.770
  box(blade,99.4,17,s*64,8,18,16,sea,1)
  screw(blade,106.45,12,s*64,'x',2.5)
  if(detail){screw(base,98.5,36,s*66,'x',2.2);box(blade,106.1,4.1,s*1,1,2.3,139,sea,.5)}
 }
 if(detail)label(base,'X Q  0 1  -  A',98.35,31,0,72,12,'x','#d8e6eb')
 // Camera structure in slotted alloy
 let arch=part('M02',[0,82,0])
 for(let sign of [-1,1]){
  let z=sign*69
  box(arch,52,153,z,12.3,208,12.2,bright,1)
  box(arch,52,54,z,29,10,16,aqua,2)
  box(arch,52,63,z,17,18,16,aqua,1.7)
  box(arch,52,256,z,17,23,18,aqua,2)
  if(detail){
   for(let h of [-3.8,3.8]){box(arch,58.2,157,z+h,.33,176,1.2,iron);box(arch,52+h,157,z+sign*6.1,1.2,176,.33,iron)}
   for(let h of [64,251,262]){screw(arch,60.7,h,z,'x',2);screw(arch,52,h,z+sign*9,'z',2,sign)}
   screw(arch,63,59,z,'y',2)
  }
 }
 box(arch,52,260,0,12,13.8,135,bright,1.1)
 if(detail)for(let h of [256,264])box(arch,58.1,h,0,.33,1,119,steel)
 box(arch,53,258,0,18,16,55,sea,2.3)
 for(let s of [-1,1]){box(arch,51,245,22*s,16,29,5,aqua,2);cyl(arch,53,237,s*25,5,3,iron,'z');screw(arch,53,237,s*27,'z',3,s)}
 let cam=part('V04',[64,101,0]);let pivot=chunk(cam,62,236,0);pivot.rotation.z=-43*PI/180
 box(pivot,-9,0,0,16,32,38,dark,3.5);box(pivot,-1.25,0,0,3.2,30,36,black,2.3)
 cyl(pivot,1.5,0,0,12.7,6,dark,'x');cyl(pivot,4,0,0,10,2,black,'x')
 if(detail){
  for(let a of [-1,1])for(let b of [-1,1])screw(pivot,.75,11.4*a,14*b,'x',1.32)
  tor(pivot,4.2,0,0,11.8,1.08,steel,'x');tor(pivot,5.2,0,0,9.6,.59,aqua,'x')
  cyl(pivot,5.4,0,0,8,.7,metal('#0b2842',.6,.095),'x')
  cyl(pivot,5.84,0,0,5,.3,metal('#060f20',.75,.08),'x')
  cyl(pivot,6.04,3,2,1.75,.1,metal('#769dbc',.5,.1),'x')
  cyl(pivot,6.06,1.7,4,1,.12,whiteMat(),'x')
 }
 let lamp=part('V09',[20,84,0])
 for(let s of [-1,1]){box(lamp,53,249,43*s,11,8,27,dark,1.6);box(lamp,58,247.5,43*s,3.5,5.8,24,whiteMat(),1.2).rotation.z=-.42}
 let hood=part('V08',[53,33,0]),ls=part('V07',[78,22,0])
 box(hood,42,75,0,7,44,15,iron,1.3)
 let l=chunk(ls,59.5,77,0),sh=chunk(hood,59.5,77,0);l.rotation.z=sh.rotation.z=-Math.atan(.75)
 cyl(l,-10.5,0,0,4,21,steel,'x');cyl(l,.16,0,0,3,.45,black,'x');cyl(l,.52,0,0,1.9,.28,metal('#c73b32',.45,.18),'x')
 cyl(sh,-9,0,0,6.6,13,dark,'x');tor(sh,-2,0,0,5.2,1.55,black,'x');box(sh,-7,6.25,0,20,1.6,16,iron,1)
 function whiteMat(){return metal('#e9f9ff',.1,.25)}
 // Battery, switches, fuses and service loops
 let battery=part('P01',[-67,16,0])
 box(battery,-68,27.5,0,41,34,112,black,3.8)
 if(detail){
  for(let s of [-1,1])box(battery,-68,27.5,s*54.9,39,33,3,sea,1.4)
  label(battery,'3S   11.1V',-68,28,56.6,31,9,'z')
  let tie=part('M06',[-54,31,0])
  for(let s of [-1,1])for(let x of [-89,-47])box(tie,x,28,36*s,2.4,35,10,rubber,1)
  for(let s of [-1,1])box(tie,-68,44.5,36*s,42,2.8,10,rubber,1)
 }
 let stop=part('P05',[-42,85,-54])
 box(stop,-87,54,-78,37,14,34,dark,2)
 cyl(stop,-87,63,-78,16,5,metal('#f7b728',.3,.28))
 cyl(stop,-87,70,-78,10,12,black);cyl(stop,-87,78,-78,15.8,6,red,'y',42,11);cyl(stop,-87,82,-78,16,6,red);cyl(stop,-87,85,-78,13,2,red)
 if(detail){
  tor(stop,-87,84,-78,15,1,red,'y')
  let sw=part('P04',[-45,42,48])
  box(sw,-109,56,76,19,14,17,black,2);box(sw,-109,63,76,14,6,12,red,1).rotation.z=.17
  let st=part('P12',[-28,78,56]);cyl(st,-79,54,90,9,10,steel);cyl(st,-79,61,90,7,6,metal('#16b777',.3,.22))
  let dl=part('P13',[0,55,55]);box(dl,-53,55,78,16,10,13,black,1)
  for(let s of [-1,1])box(dl,-53+s*3.6,63,78,4,8,5,bright,.7).rotation.x=.36
  let fuse=part('P10',[42,25,37]);for(let s of [-1,1])box(fuse,87,55,s*16,22,11,26,dark,1.8)
  for(let i=0;i<4;i++){let f=part('P0'+(i+6),[55,49+i*9,21+i*14]),z=-20+i*13;box(f,87,63,z,14,10,6,[amber(),red,blue(),steel][i],.8);for(let side of [-1,1])box(f,87+4*side,67.9,z,2,.4,3,bright)}
  function amber(){return metal('#dc8023',.25,.35)}
  function blue(){return metal('#307fc9',.24,.43)}
  let cables=part('P11',[-12,18,-11])
  for(let s of [-1,1]){
   tube(cables,[[-61,27,-56],[-43,29+s*3,-66],[-37,35+s*3,-65],[-30,55+s*3,-67],[-8,58+s*3,-64],[15,58+s*3,-63],[32,63+s*3,-53]],1.7,s<0?black:red)
   tube(cables,[[79,57,s*19],[70,68,s*25],[55,63,s*28]],1.3,s===1?red:black)
  }
  let loom=part('P14',[0,41,6])
  for(let j=0;j<3;j++)tube(loom,[[-51.5,67,22+j*2],[-45,83+j*2,4],[-40,76+j*2,-46],[0,58+j*2,-49],[50,65.5,-57.82+j*2]],1.05,[aqua,gold,black][j])
  let csi=part('V05',[24,73,0])
  let curve=new T.CatmullRomCurve3([[1,61,10],[1,89,10],[28,102,7],[39,150,3],[38,201,0],[33,230,0],[42,245,0]].map(p=>V(...p)))
  let pts=curve.getPoints(46),geoR=new T.BufferGeometry(),p=[],ids=[]
  pts.forEach((a,i)=>{p.push(a.x,a.y,a.z-6.5,a.x,a.y,a.z+6.5);let k=2*i;if(i)ids.push(k-2,k-1,k,k,k-1,k+1)})
  geoR.setAttribute('position',new T.Float32BufferAttribute(p,3));geoR.setIndex(ids);geoR.computeVertexNormals()
  mesh(csi,geoR,new T.MeshStandardMaterial({color:'#212936',side:T.DoubleSide,metalness:.4,roughness:.47}))
  for(let z of [-6.2,6.2])tube(csi,pts.map(a=>[a.x,a.y,a.z+z]),.51,iron,35)
 }
 globalThis.addElectronics?.(T,root,part,detail)
 for(let g of parts){
  g.userData.base=g.position.clone()
  if(detail)pack(g)
  g.traverse(o=>{if(o.isMesh){o.castShadow=detail&&!o.material.transparent;o.receiveShadow=true;o.userData.owner=g}})
 }
 if(!detail)pack(root)
 return {root,parts,wheels}
}
window.XQR={robot,box,cyl,tor,mesh,metal,paint,label,pack,tube}
})();
