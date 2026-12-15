const money=n=>'¥'+n.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}),by=id=>XQParts.find(p=>p.id===id)
const names={V04:'广角相机',V01:'视觉计算板',PCB:'主控制板',D04:'驱动胶轮',V07:'激光模块',D01:'减速编码电机',M03:'固定推板',P01:'动力电池',M02:'相机立架'}
const specs={V04:'Camera Module 3 Wide',V01:'Raspberry Pi 4B · 2 GB',PCB:'XQ01-A · Rev A',V07:'Picotronic DI650-1-5',D01:'Pololu 4864 · 12 V',D04:'Ø65 × 24 mm',P01:'3S · 11.1 V · 2200 mAh',D06:'Cytron MDD3A',P05:'双常闭 · 自锁式',M03:'196 × 20 mm'}
const shortlist=['V04','V01','PCB','D01','D04','V07','D06','P01','M03','P05'],grpIcons={'视觉与光电':'Camera','控制板':'CircuitBoard','驱动与行走':'Settings','供电与操作':'Zap','结构与防护':'Layers','赛前器材':'Wrench'},grps=Object.keys(grpIcons)
const refs=XQRefNotes
const exactIndex=new Map()
for(const p of XQParts)for(const k of [p.id,...p.refs,p.code])if(k)exactIndex.set(k.toLowerCase(),p.id)
const imatch=(p,q)=>exactIndex.has(q.trim().toLowerCase())?p.id===exactIndex.get(q.trim().toLowerCase()):[p.id,p.group,p.model,p.name,p.code,p.sku,...p.refs,...p.refs.map(r=>refs[r]?.name||'')].join(' ').toLowerCase().includes(q.trim().toLowerCase())||purchaseMatch(p,q)
let filter='全部',listMode=false,expanded=new Set(['视觉与光电']),shown=[],lastPage='model',selectedFrom='model'
function shortRow(p,q){
 let ref=p.refs.find(r=>r.toLowerCase()===q.trim().toLowerCase())||''
 let name=ref?ref+' '+(refs[ref]?.name||p.name):names[p.id]||p.name
 return '<button class="part" data-p="'+p.id+'" data-r="'+ref+'"><span class="thumb" data-img="'+p.id+'">'+(window.XQThumb?.[p.id]?'<img src="'+XQThumb[p.id]+'" alt="">':icon(grpIcons[p.group]))+'</span><span class="text"><strong>'+name+'</strong><small>'+(specs[p.id]||p.model)+'</small></span>'+icon('ChevronRight')+'</button>'
}
function drawList(){
 const term=$('#partSearch').value.toLowerCase(),qs=XQParts.filter(p=>p.qty>0&&imatch(p,term))
 $('.counter').textContent=qs.length+' 项'
 const out=$('#partList')
 if(term)out.innerHTML=qs.map(p=>shortRow(p,term)).join('')||'<div class="empty">未找到匹配部件</div>'
 else {
  const tabs='<div id="listTabs"><button data-list="key" class="'+(!listMode?'sel':'')+'">核心模块</button><button data-list="all" class="'+(listMode?'sel':'')+'">全部部件</button></div>'
  out.innerHTML=tabs+(listMode?grps.slice(0,-1).map(g=>{
   const a=qs.filter(p=>p.group===g)
   return '<section class="partGroup"><button class="subhead" data-expand="'+g+'" aria-expanded="'+expanded.has(g)+'">'+icon(grpIcons[g])+g+' <span>'+a.length+'</span>'+icon(expanded.has(g)?'ChevronDown':'ChevronRight')+'</button>'+(expanded.has(g)?a.map(p=>shortRow(p,'')).join(''):'')+'</section>'
  }).join(''):shortlist.map(k=>shortRow(by(k),'')).join(''))
 }
 $$('[data-list]').forEach(b=>b.onclick=()=>{listMode=b.dataset.list==='all';drawList();out.scrollTop=0})
 $$('[data-expand]').forEach(b=>b.onclick=()=>{let k=b.dataset.expand;expanded.has(k)?expanded.delete(k):expanded.add(k);drawList()})
 $$('.part').forEach(b=>{
  let {p,r}=b.dataset;b.onpointerenter=()=>highlight(p,r);b.onpointerleave=()=>highlight('');b.onclick=()=>select(p,r)
 })
}
$('#partSearch').oninput=()=>{drawList();$('#partList').scrollTop=0}
function wide(enable){
 space.classList.toggle('wide',enable)
 let e=$('[data-do=wide]');e.title=enable?'退出展开':'展开视图';e.setAttribute('aria-label',e.title);e.innerHTML=icon(enable?'Minimize':'Maximize')
 resize()
}
function detailHTML(p,r,modal=false){
 let act=refs[r],rr=Array.isArray(p.refs)?p.refs:[],pins=XQPins[r]
 return '<div class="eyebrow"><span></span>'+p.group+'　'+(r||p.id)+'</div><h2 class="modelName">'+(act?.name||names[p.id]||p.name)+'</h2><div class="modelSpec">'+p.model+'</div><p class="desc">'+(act?.description||p.description)+'</p>'+
 '<div class="quantity"><span>装车用量<b>'+p.qty+' '+p.unit+'</b></span><span>估计单价<b>'+money(p.price)+'</b></span><span>单件估重<b>'+p.mass+' g</b></span></div>'+
 (modal?'':'<div class="detailButtons"><button class="primary" id="isolate">'+icon(solo?'Boxes':'Box')+(solo?'返回整车':'单独查看')+'</button><button class="outline" id="locate">'+icon('Focus')+'定位部件</button></div>')+
 (p.group==='控制板'?'<button class="outline" id="boardView">'+icon('CircuitBoard')+(boardOnly?'返回整车位置':'查看主板总成')+'</button>':'')+
 (p.code?'<div class="row"><span>立创编码　<b>'+p.code+'</b></span><button data-copy="'+p.code+'" aria-label="复制立创编码" class="copy">'+icon('Copy')+'</button></div>':'')+
 (rr.length>1?'<h3>器件位号</h3><div class="refButtons">'+rr.map(x=>'<button data-ref="'+x+'" class="'+(x===r?'sel':'')+'">'+x+'</button>').join('')+'</div>':'')+
 buyPanel(p)+
 '<div class="detailNote"><strong>装配提示</strong>'+(act?.note||p.note)+'</div>'+
 (pins?'<h3>引脚网络</h3><table class="pinout"><thead><tr><th>针脚</th><th>名称</th><th>网络</th></tr></thead><tbody>'+pins.map(v=>'<tr><td>'+v.num+'</td><td>'+v.name+'</td><td>'+(v.net||'悬空')+'</td></tr>').join('')+'</tbody></table>':'')+
 (p.url?'<a class="ext" href="'+p.url+'" target="_blank" rel="noopener noreferrer">'+icon('ExternalLink')+'查看资料</a>':'')
}
function select(id,r='',origin='model'){
 let p=by(id);if(!p)return
 if(!p.qty){dialog(detailHTML(p,'',true));return}
 if(page!=='model')navigate('model')
 if(space.classList.contains('wide'))wide(false)
 chosen=id;chosenRef=r||p.refs[0]||'';selectedFrom=origin
 spin=false;sight=false;syncTools()
 $('#browse').hidden=true;$('#detail').hidden=false;$('#hover').hidden=true
 boardOnly=boardOnly&&p.group==='控制板'&&origin!=='bom'
 solo=!boardOnly&&(solo||origin==='bom'||['P01','D01','D02','D03','V07','V02','D05','V08','U1座'].includes(id))
 updateDetail();showParts();space.scrollTop=0
 if(!boardOnly&&(solo||p.group==='控制板'&&p.id!=='PCB'))focusPart()
 if(boardOnly&&id==='PCB')focusPart(true)
}
function updateDetail(){
 let d=$('#detail');d.innerHTML='<button class="back">'+icon('ChevronLeft')+(selectedFrom==='bom'?'返回物料清单':'返回部件浏览')+'</button>'+detailHTML(by(chosen),chosenRef)
 d.scrollTop=0
 d.querySelector('.back').onclick=()=>{let b=selectedFrom==='bom';closeDetail();if(b)navigate('bom')}
 if($('#boardView'))$('#boardView').onclick=()=>{
  boardOnly=!boardOnly;solo=false
  if(boardOnly){
   exp=expEnd=0;demo.visible=true
   for(let p of parts)p.position.copy(p.userData.base)
   syncTools()
  }
  showParts();updateDetail();if(boardOnly)focusPart(true);else home()
  space.scrollTop=0
 }
 $('#isolate').onclick=()=>{boardOnly=false;solo=!solo;space.scrollTop=0;showParts();updateDetail();if(solo)focusPart();else home()}
 $('#locate').onclick=()=>{space.scrollTop=0;focusPart()}
 $$('[data-ref]').forEach(b=>b.onclick=()=>{chosenRef=b.dataset.ref;showParts();updateDetail();space.scrollTop=0;if(boardOnly)focusPart(true);else focusPart()})
}
function closeDetail(){
 let reposition=solo||boardOnly||!modelHome
 boardOnly=false;solo=false;chosen=chosenRef='';selectedFrom='model';$('#browse').hidden=false;$('#detail').hidden=true
 showParts();if(reposition)home()
}
function controls(action){
 switch(action){
 case 'home': closeDetail();spin=false;sight=false;showParts();home();break
 case 'wide':wide(!space.classList.contains('wide'));break
 case 'assemble':case 'explode':closeDetail();explode(action==='explode');break
 case 'tags':if(chosen)closeDetail();tags=!tags;dirty=true;break
 case 'spin':spin=!spin;break
 case 'sight':if(chosen)closeDetail();sight=!sight;spin=false;expEnd=0;showParts()
   if(sight){pose(V(89,109,0),V(.44,.52,1),Math.max(1250,1810*h/w));modelHome=false}else home()
   break
 case 'in':case 'out':pose(orbit.target.clone(),camera.position.clone().sub(orbit.target),clamp(orbit.getDistance()*(action==='in'?.78:1.28),8,2250));modelHome=false;break
 }
 syncTools()
}
$$('[data-do]').forEach(b=>b.onclick=()=>controls(b.dataset.do))
$('#sourcing').innerHTML=buyBar()
wireBuyBar(drawBom,dialog)
function drawBom(){
 let query=$('#bomSearch').value
 shown=XQParts.filter(p=>(filter==='全部'||p.group===filter)&&imatch(p,query)&&purchaseFilter(p,$('#buyFilter').value))
 $('#groups').innerHTML=['全部',...grps].map(g=>'<button class="'+(g===filter?'sel':'')+'">'+g+'</button>').join('')
 $$('#groups button').forEach(b=>b.onclick=()=>{filter=b.textContent;drawBom()})
 $('#extOnly').setAttribute('aria-pressed',$('#buyFilter').value==='external')
 $('#rows').innerHTML=shown.map(p=>'<tr tabindex="0" data-row="'+p.id+'"><td>'+p.id+'</td><td>'+p.name+'<span class="mobileSpec">'+p.model+' · '+(p.qty+p.spare)+p.unit+' · '+money((p.qty+p.spare)*p.price)+'</span></td><td>'+buyAction(p)+'</td><td>'+p.model+'</td><td>'+(p.code||'—')+'</td><td>'+p.qty+' '+p.unit+'</td><td>'+p.spare+'</td><td>'+money(p.price)+'</td><td>'+money((p.spare+p.qty)*p.price)+'</td></tr>').join('')||'<tr><td colspan=9 class="empty">没有符合条件的物料</td></tr>'
 $('#shown').textContent='当前 '+shown.length+' 项　含备料 '+money(shown.reduce((s,p)=>s+(p.qty+p.spare)*p.price,0))
 $$('[data-row]').forEach(r=>{r.onclick=()=>select(r.dataset.row,by(r.dataset.row).refs.find(k=>k.toLowerCase()===query.trim().toLowerCase())||'','bom');r.onkeydown=e=>{if(e.key==='Enter'&&e.target===r)r.click()}})
 $$('[data-purchase]').forEach(b=>b.onclick=e=>{e.stopPropagation();dialog(buyPanel(by(b.dataset.purchase),true))})
 $('.tableWrap').scrollTop=0
}
$('#bomSearch').oninput=drawBom
$('#csv').onclick=()=>{
 let xs=[['编号','分组','名称','规格','立创编码','单位','装车','备料','预算单价','采购小计','装配提示','资料','计划数量','采购方式','搜词','首选渠道','首选链接','采购建议','验收条件','淘宝搜索','京东搜索','拼多多搜索','其他渠道1','其他渠道2','其他渠道3','其他渠道4'],...shown.map(p=>[p.id,p.group,p.name,p.model,p.code,p.unit,p.qty,p.spare,p.price,((p.qty+p.spare)*p.price).toFixed(2),p.note,p.url,...buyCSV(p)])]
 let src=xs.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',src],{type:'text/csv;charset=utf-8;'}));a.download='XQ01-A_'+filter+'物料.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function navigate(to){
 if(to===page)return
 lastPage=page;page=to;tween=null;run=false;keys.clear();spin=false;orbit.autoRotate=false;$('#hover').hidden=true
 $$('nav button').forEach(b=>{b.classList.toggle('on',b.dataset.page===page);b.setAttribute('aria-current',b.dataset.page===page?'page':'false')})
 space.className=page;space.hidden=page==='bom';$('#bom').hidden=page!=='bom';space.scrollTop=0
 for(let el of ['#match','#raceHUD'])$(el).hidden=page!=='race'
 $('#detail').hidden=page!=='model'||!chosen;$('#browse').hidden=page!=='model'||!!chosen;$('#modelHUD').hidden=page!=='model'
 if(page==='bom'){if(!$('#rows').children.length)drawBom();return}
 if(page==='race'){if(!field)arenaInit();syncMatch()}
 else{camera.near=.4;camera.far=15000;camera.fov=29;orbit.enabled=true;orbit.maxDistance=2700;orbit.minDistance=6;orbit.maxPolarAngle=Math.PI*.94;syncTools();modelHome=true}
 wide(false);if(page==='model'){if(boardOnly)focusPart(true);else if(solo)focusPart();else if(sight){sight=false;controls('sight')}}
}
$$('[data-page]').forEach(b=>b.onclick=()=>{if(b.dataset.page==='model'&&page==='model')controls('home');else navigate(b.dataset.page)})
function dialog(html){if(run){run=false;syncMatch()}$('#dialogBody').innerHTML=html;$('#modal').showModal();$('#modal').scrollTop=0}
$('#dismiss').onclick=()=>$('#modal').close();$('#modal').onclick=e=>{if(e.target.id==='modal'&&!e.target.firstElementChild.contains(e.target))$('#modal').close()}
document.addEventListener('click',async e=>{let el=e.target.closest('[data-copy]');if(el)try{await navigator.clipboard.writeText(el.dataset.copy);let prevHTML=el.innerHTML;el.innerHTML=icon('Check')+(el.closest('.shareBox,.procure')?'已复制':'');setTimeout(()=>el.innerHTML=prevHTML,1700)}catch{window.prompt('请复制',el.dataset.copy)}})
$('#docs').onclick=()=>dialog('<h2>设计资料</h2><p>模型依据 XQ01-A 首版工程搭建。板上器件按设计坐标放置，外购模块与线束为示意。</p>'+[['book','技术方案报告','PDF','BookOpen'],['bom','采购与装配清单','XLSX','ClipboardList'],['schematic','控制板原理图','PDF','CircuitBoard'],['wiring','供电与信号接线图','PNG','Cable'],['optics','结构与光路尺寸图','PNG','Ruler'],['eda','嘉立创 EDA 工程与制板文件','ZIP','Package']].map(([f,t,k,i])=>'<a class="doc" href="'+(window.XQDocs?.[f]||'files/'+f+'.'+k.toLowerCase())+'" download="XQ01-A_'+t+'.'+k.toLowerCase()+'">'+icon(i)+t+'<span>'+k+'</span>'+icon('Download')+'</a>').join('')+'<a href="#bom=1" id="buyDocs" class="doc">'+icon('ClipboardList')+'采购渠道与商品链接<span>55 项</span>'+icon('ChevronRight')+'</a><h3>比赛依据</h3><a class="ext" target="_blank" rel="noopener noreferrer" href="https://gd.moocollege.com/home/newsDetails?newsId=131732">第十五届全国大学生光电设计竞赛第一轮通知 '+icon('ExternalLink')+'</a>')
function rules(){dialog('<h2>规则与仿真边界</h2><p>场地内净尺寸 3000 × 2000 mm。中间 600 mm 方区随机摆放 32 枚直径 67 mm 的棋子。两端球门为 400 × 600 mm。</p><p>甲方计红字，乙方计白字。棋子整体进入本方球门、未压线且接地才有效。被推出的棋子随时扣回。帅将 10 分，车 5 分，马炮 3 分，相象仕士 2 分，兵卒 1 分。</p><p>常规赛计时 120 秒，同分重摆进入 60 秒金球赛，先完成有效进球者获胜。如果仍未分出胜负，比较整车质量。两车同重则再赛。</p><p>本模型使用固定步长、差速运动、平面碰撞与摩擦，围挡透明显示。自主策略直接读取全局位置，不模拟相机误差、遮挡识别、叠棋、电机温升或裁判处罚。车载画面仅示意视野，试驾只供离线练习。</p>')}
$('#math').onclick=rules
$('#help').onclick=()=>page==='race'?rules():dialog('<h2>如何查看这台车</h2><h3>旋转和拆解</h3><p>拖动模型旋转，滚轮或双指缩放，右键拖动平移。点「爆炸图」分离各层，点标注、零件或部件列表查看型号和装配说明。</p><h3>查看控制板</h3><p>搜索 R9、J5 等位号，点「单独查看」放大器件。点「查看主板总成」可直接在板上选取元器件，查看各位号的引脚网络。在物料清单中点击采购按钮，可看商品页、备选件、定制建议和询价文字。物料清单可按采购渠道筛选和导出，赛前器材不装在车上。</p><h3>模拟比赛</h3><p>选择「赛场仿真」，点击「开始比赛」。可以换视角、重开相同局面、随机布棋，也可以用键盘或屏幕按键试驾甲车。</p>')
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').open){if(space.classList.contains('wide'))wide(false);else if(chosen)closeDetail()}})
new ResizeObserver(()=>resize()).observe(stg);drawList();resize();home(true);syncTools();requestAnimationFrame(renderFrame)

window.demoAddress="https://ph1230-1597.github.io/ywent/";window.demoQR="data:image/png;base64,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";
function sharePanel(){
 const base=window.demoAddress
 let context='',title=''
 if(page==='race'){
  context='#race='+seed+'&mode='+mode;title='复制本局布棋链接'
 }else if(page==='model'&&chosen){
  context='#part='+encodeURIComponent(chosen)+(chosenRef?'&ref='+encodeURIComponent(chosenRef):'');title='复制当前部件链接'
 }else if(page==='bom'){context='#bom=1';title='复制清单链接'}
 else if(expEnd){context='#explode=1';title='复制爆炸图链接'}
 dialog('<div class="shareBox"><h2>分享 Ywent</h2><p>扫码打开整车展示、物料清单和赛场仿真。</p><img width="190" height="190" src="'+window.demoQR+'" alt="Ywent网页二维码">'+
 '<a class="ext" download="Ywent_二维码.png" href="'+window.demoQR+'">'+icon('Download')+'保存二维码</a><button class="primary" data-copy="'+base+'">'+icon('Copy')+'复制展示链接</button>'+
 (context?'<button class="outline" data-copy="'+base+context+'">'+icon('Copy')+title+'</button>':'')+
 '<small>任何拿到链接的人都能查看整车、采购渠道、试驾和下载全部设计资料。</small><a class="ext" target="_blank" rel="noopener noreferrer" href="https://gd.moocollege.com/home/newsDetails?newsId=131732">查看竞赛通知 '+icon('ExternalLink')+'</a></div>')
}
$('#share').onclick=sharePanel
function jumpToView(){
 const args=new URLSearchParams(location.hash.slice(1)),id=args.get('part'),r=args.get('ref'),p=by(id)
 if(p?.qty){
  navigate('model');if(chosen)closeDetail()
  const ref=p.refs.includes(r)?r:''
  select(id,ref)
  if(!solo){solo=true;showParts();updateDetail();focusPart()}
 }else if(args.has('race')){
  let n=Number(args.get('race'))
  seed=Number.isInteger(n)&&n>=1&&n<=9999?n:1
  navigate('race');$('[data-mode="'+(args.get('mode')==='golden'?'golden':'regular')+'"]').click()
 }else if(args.has('bom'))navigate('bom')
 else if(args.has('explode')){navigate('model');controls('explode')}
}
window.addEventListener('hashchange',jumpToView)
jumpToView()

document.addEventListener('click',e=>{if(e.target.closest('#buyDocs')){e.preventDefault();$('#modal').close();navigate('bom')}})
