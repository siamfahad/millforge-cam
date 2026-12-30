import {Cabinet,Room,Transfer,Feedback,signature,finite,readTransfer} from './interchange'
export type Edge='left'|'right'|'top'|'bottom'
export type Operation={id:string;type:'drill'|'pocket'|'circle';x:number;y:number;width:number;height:number;depth:number;enabled:boolean;label:string}
export type Part={id:string;roomId:string;cabinetId:string;cabinet:string;name:string;width:number;height:number;thickness:number;material:string;color:string;grain:boolean;edges:Edge[];band:number;operations:Operation[]}
export type Rules={board:number;back:number;band:number;reveal:number;shelfInset:number;drawerClearance:number;backInset:number}
export const defaults:Rules={board:18,back:6,band:1,reveal:2,shelfInset:16,drawerClearance:26,backInset:6}
export const round=(n:number)=>Math.round(n*1000)/1000
export function blankPart(id:string):Part{return{id,roomId:'standalone',cabinetId:'custom',cabinet:'Custom parts',name:'Panel',width:600,height:400,thickness:18,material:'MDF',color:'#c6a77e',grain:false,edges:[],band:1,operations:[]}}
export function rawSize(p:Part){return{w:round(p.width-p.band*((p.edges.includes('left')?1:0)+(p.edges.includes('right')?1:0))),h:round(p.height-p.band*((p.edges.includes('top')?1:0)+(p.edges.includes('bottom')?1:0)))}}
export function edgeLength(p:Part){return (p.edges.filter(e=>e==='left'||e==='right').length*p.height+p.edges.filter(e=>e==='top'||e==='bottom').length*p.width)/1000}
export function generate(transfer:Transfer,r:Rules):Part[]{
 const out:Part[]=[]
 if(!finite(r.board,8,50)||!finite(r.back,3,25)||!finite(r.band,0,5)||!finite(r.reveal,0,10)||!finite(r.shelfInset,0,100)||!finite(r.drawerClearance,0,100)||!finite(r.backInset,0,50))throw Error('Construction rules out of range.')
 for(const room of transfer.rooms)for(const c of room.cabinets){
 const inner=c.width-2*r.board,depth=c.depth-r.backInset,drawerZone=c.drawers?(c.doors?c.height*.35:c.height):0,doorZone=c.height-drawerZone
 if(inner<50||depth<50||c.height<=2*r.board)throw Error(c.name+': cabinet too small for joinery rules.')
 const prefix=room.id+'/'+c.id
 const add=(name:string,w:number,h:number,n:number,back=false,edges:Edge[]=[]):Part[]=>Array.from({length:n},(_,i)=>{
  if(w<=0||h<=0)throw Error(c.name+': invalid '+name+' dimension.')
  const p:Part={id:prefix+'/'+name+'/'+(i+1),roomId:room.id,cabinetId:c.id,cabinet:c.name,name:name+(n>1?' '+(i+1):''),width:round(w),height:round(h),thickness:back?r.back:r.board,material:back?'Backing':'Cabinet board',color:back?'#b5a895':c.color,grain:!back,edges,band:back?0:r.band,operations:[]};if(rawSize(p).w<=0||rawSize(p).h<=0)throw Error('Edgeband consumes panel.');out.push(p);return p})
 const sides=add('Side',depth,c.height,2,false,['left'])
 add('Top / bottom',inner,depth,2,false,['bottom'])
 add('Shelf',inner,depth-r.shelfInset,c.shelves,false,['bottom'])
 add('Back',c.width,c.height,1,true)
 // Hardware locations are editable suggestions only; disabled by default.
 for(const p of sides){const s=rawSize(p);for(let i=0;i<c.shelves;i++){const y=round(r.board+(i+1)*(s.h-2*r.board)/(c.shelves+1));for(const x of [37,s.w-37])if(x>8&&x<s.w-8&&y>8&&y<s.h-8)p.operations.push({id:'pin-'+i+'-'+x,type:'drill',x,y,width:5,height:5,depth:Math.min(10,r.board-2),label:'Shelf pin (review)',enabled:false})}}
 const doors=c.doors?add('Door',c.width/c.doors-r.reveal,doorZone-r.reveal,c.doors,false,['left','right','top','bottom']):[]
 for(const p of doors){const s=rawSize(p);for(const y of [100,s.h-100])if(s.w>55&&s.h>240)p.operations.push({id:'hinge-'+y,type:'circle',x:22.5,y,width:35,height:35,depth:Math.min(12,r.board-2),label:'35 mm hinge cup (review)',enabled:false})}
 if(c.drawers){const drawerH=drawerZone/c.drawers-r.reveal,boxH=Math.min(150,drawerH-r.reveal),boxW=inner-r.drawerClearance,boxD=depth-50
 add('Drawer front',c.width-r.reveal,drawerH,c.drawers,false,['left','right','top','bottom'])
 add('Drawer side',boxD,boxH,c.drawers*2,false,['top'])
 add('Drawer box front / back',boxW-2*r.board,boxH,c.drawers*2,false,['top'])
 add('Drawer bottom',boxW,boxD,c.drawers,true)
 }
 }
 if(out.length>2500)throw Error('Maximum 2500 panels per workspace.')
 return out
}
export type Stock={width:number;height:number;margin:number;gap:number;rotate:boolean}
export type Placement={part:Part;x:number;y:number;w:number;h:number;rotated:boolean}
export type Sheet={id:string;material:string;thickness:number;color:string;width:number;height:number;placements:Placement[];utilization:number}
type Rect={x:number;y:number;w:number;h:number}
export function nest(parts:Part[],stock:Stock){
 if(!finite(stock.width,100,10000)||!finite(stock.height,100,10000)||!finite(stock.margin,0,100)||!finite(stock.gap,0,100)||stock.width<=2*stock.margin||stock.height<=2*stock.margin)throw Error('Invalid sheet settings.')
 const sheets:(Sheet&{free:Rect[]})[]=[],unplaced:Part[]=[]
 const sorted=[...parts].sort((a,b)=>rawSize(b).w*rawSize(b).h-rawSize(a).w*rawSize(a).h||a.id.localeCompare(b.id))
 for(const p of sorted){const {w,h}=rawSize(p);if(!finite(w,1,10000)||!finite(h,1,10000)||!finite(p.thickness,1,100)){unplaced.push(p);continue}
 const orientations=[{w,h,rotated:false},...(stock.rotate&&!p.grain?[{w:h,h:w,rotated:true}]:[])]
 const fits=(s:Rect,o:{w:number;h:number})=>o.w+stock.gap<=s.w+1e-6&&o.h+stock.gap<=s.h+1e-6
 let best:{sheet:typeof sheets[number];index:number;o:typeof orientations[number];score:number}|undefined
 const trySheet=(sheet:typeof sheets[number])=>{sheet.free.forEach((f,index)=>orientations.forEach(o=>{if(fits(f,o)){const score=f.w*f.h-(o.w+stock.gap)*(o.h+stock.gap);if(!best||score<best.score)best={sheet,index,o,score}}}))}
 for(const s of sheets)if(s.material===p.material&&s.thickness===p.thickness&&s.color===p.color)trySheet(s)
 if(!best){const free={x:stock.margin,y:stock.margin,w:stock.width-2*stock.margin+stock.gap,h:stock.height-2*stock.margin+stock.gap};if(!orientations.some(o=>fits(free,o))){unplaced.push(p);continue}
 const sheet={id:'S'+String(sheets.length+1).padStart(2,'0'),material:p.material,thickness:p.thickness,color:p.color,width:stock.width,height:stock.height,placements:[],utilization:0,free:[free]};sheets.push(sheet);trySheet(sheet)}
 if(!best){unplaced.push(p);continue}
 const {sheet,index,o}=best,f=sheet.free.splice(index,1)[0]!;sheet.placements.push({part:p,x:f.x,y:f.y,w:o.w,h:o.h,rotated:o.rotated})
 const rw=o.w+stock.gap,rh=o.h+stock.gap
 if(f.w>rw)sheet.free.push({x:f.x+rw,y:f.y,w:f.w-rw,h:rh})
 if(f.h>rh)sheet.free.push({x:f.x,y:f.y+rh,w:f.w,h:f.h-rh})
 }
 return {sheets:sheets.map(({free,...s})=>({...s,utilization:round(100*s.placements.reduce((n,p)=>n+p.w*p.h,0)/(s.width*s.height))})),unplaced}
}
export function report(transfer:Transfer,parts:Part[],sheets:Sheet[],unplaced:Part[]):Feedback{
 const groups=new Map<string,Feedback['sheets'][number]>()
 for(const s of sheets){const k=[s.material,s.thickness,s.width,s.height].join('|'),g=groups.get(k);if(g){g.utilization=(g.utilization*g.count+s.utilization)/(g.count+1);g.count++}else groups.set(k,{material:s.material,thickness:s.thickness,width:s.width,height:s.height,count:1,utilization:s.utilization})}
 return {format:'millforge.production',version:1,units:'mm',projectName:transfer.projectName,rooms:transfer.rooms.map(r=>{const ps=parts.filter(p=>p.roomId===r.id);return{roomId:r.id,cabinetIds:r.cabinets.map(c=>c.id),sourceSignature:signature(r),parts:ps.length,boardArea:ps.filter(p=>p.material!=='Backing').reduce((n,p)=>n+rawSize(p).w*rawSize(p).h/1e6,0),backArea:ps.filter(p=>p.material==='Backing').reduce((n,p)=>n+rawSize(p).w*rawSize(p).h/1e6,0)}}),sheets:[...groups.values()],unplaced:unplaced.length,edgesM:round(parts.reduce((n,p)=>n+edgeLength(p),0)),partCount:parts.length}
}
const cab=(id:string,name:string,width:number,doors:number,drawers:number):Cabinet=>({id,name,kind:'Cabinet',width,height:720,depth:560,doors,drawers,shelves:1,color:'#c5a779',x:width/2,z:280,elevation:0,rotation:0})
export const sample:Transfer={format:'buildcost.manufacturing',version:1,units:'mm',projectName:'Oak kitchen / 3 cabinets',rooms:[{id:'kitchen',name:'Kitchen',width:4600,depth:3300,height:2600,cabinets:[cab('A','Base 600',600,2,0),{...cab('B','Drawer 800',800,0,3),x:1000,shelves:0},{...cab('C','Base 400',400,1,0),x:1600}]}]}
export type Tool={id:string;name:string;type:'endmill'|'drill';diameter:number;feed:number;plunge:number;rpm:number;pass:number;stepover:number}
export type Machine={name:string;controller:'grbl'|'mach3'|'linuxcnc';x:number;y:number;z:number;maxFeed:number;maxRpm:number;safeZ:number;rapid:number}
export const tools:Tool[]=[{id:'T1',name:'6 mm flat end mill',type:'endmill',diameter:6,feed:1200,plunge:250,rpm:12000,pass:3,stepover:.45},{id:'T2',name:'5 mm drill',type:'drill',diameter:5,feed:500,plunge:180,rpm:8000,pass:3,stepover:.4}]
export const machine:Machine={name:'Example 3-axis router',controller:'grbl',x:2500,y:1300,z:100,maxFeed:3000,maxRpm:18000,safeZ:8,rapid:2500}
export type Move={x:number;y:number;z:number;kind:'rapid'|'cut';feed:number;label:string}
export type Program={moves:Move[];errors:string[];warnings:string[];minutes:number;code:string;extension:string}
const point=(p:Placement,x:number,y:number)=>p.rotated?{x:p.x+p.w-y,y:p.y+x}:{x:p.x+x,y:p.y+y}
export function toolpath(sheet:Sheet,m:Machine,t:Tool,opts:{profile:boolean;hardware:boolean;skin:number}):Program{
 const errors:string[]=[],warnings=['Simulation only: no fixture, holder, workholding, actual machine or material validation.','Stock-top Z0, lower-left XY, G54. Single tool per file; confirm actual tool, offsets, clearances and controller.','Profiles leave an onion skin by default. No tabs, ramps, lead-ins or automatic tool changes.']
 const moves:Move[]=[];let minutes=0;let pos={x:0,y:0,z:m.safeZ};const r=t.diameter/2
 const valid=[finite(m.x,1,10000),finite(m.y,1,10000),finite(m.z,1,5000),finite(m.safeZ,1,m.z),finite(m.rapid,1,100000),finite(m.maxFeed,1,1e5),finite(m.maxRpm,1,1e5),finite(t.diameter,.2,100),finite(t.feed,1,m.maxFeed),finite(t.plunge,1,m.maxFeed),finite(t.rpm,1,m.maxRpm),finite(t.pass,.1,100),finite(t.stepover,.05,.8),finite(opts.skin,0,sheet.thickness-.1)]
 if(valid.includes(false))errors.push('Invalid tool / machine parameters or skin depth.')
 if(sheet.width>m.x||sheet.height>m.y||m.safeZ+sheet.thickness>m.z)errors.push('Sheet or Z range exceeds configured work envelope.')
 if(!['grbl','mach3','linuxcnc'].includes(m.controller))errors.push('Unsupported controller.')
 const push=(x:number,y:number,z:number,kind:Move['kind'],feed:number,label:string)=>{if(moves.length>=20000){if(!errors.includes('Toolpath exceeds 20,000 moves.'))errors.push('Toolpath exceeds 20,000 moves.');return}const next={x:round(x),y:round(y),z:round(z),kind,feed,label};if(![x,y,z,feed].every(Number.isFinite)||x<0||y<0||x>m.x||y>m.y||z>m.safeZ+.001||z< -sheet.thickness-.001)errors.push('Travel outside configured envelope: '+label);if(kind==='rapid'&&z<m.safeZ-.001&&(x!==pos.x||y!==pos.y))errors.push('Unsafe XY rapid below clearance.');minutes+=Math.hypot(next.x-pos.x,next.y-pos.y,next.z-pos.z)/feed;moves.push(next);pos=next}
 const go=(x:number,y:number,z:number,label:string)=>push(x,y,z,'cut',t.feed,label)
 const retract=(label:string)=>push(pos.x,pos.y,m.safeZ,'rapid',m.rapid,label)
 const at=(x:number,y:number,label:string)=>{retract(label);push(x,y,m.safeZ,'rapid',m.rapid,label)}
 const depths=(d:number)=>Array.from({length:Math.ceil(d/t.pass)},(_,i)=>-Math.min(d,(i+1)*t.pass))
 const plunge=(z:number,label:string)=>push(pos.x,pos.y,z,'cut',t.plunge,label)
 const bounds=(x:number,y:number)=>x-r>=-.001&&y-r>=-.001&&x+r<=sheet.width+.001&&y+r<=sheet.height+.001
 if(!errors.length){
 for(const p of sheet.placements){
 if(moves.length>=20000){errors.push("Toolpath exceeds 20,000 moves.");break}
 const raw=rawSize(p.part)
 if(opts.hardware)for(const o of p.part.operations.filter(o=>o.enabled)){
  const label=p.part.name+' / '+o.label
  if(!finite(o.depth,.1,sheet.thickness)||!finite(o.width,.1,raw.w)||!finite(o.height,.1,raw.h)||!finite(o.x,0,raw.w)||!finite(o.y,0,raw.h)||o.x-o.width/2<0||o.x+o.width/2>raw.w||o.y-o.height/2<0||o.y+o.height/2>raw.h){errors.push('Feature outside panel or invalid depth: '+label);continue}
  if(o.type!=='pocket'&&Math.abs(o.width-o.height)>.01){errors.push('Circular feature requires equal width and height: '+label);continue}
  if(o.type==='drill'){if(t.type!=='drill'||Math.abs(o.width-t.diameter)>.01){warnings.push('Skipped unmatched drilling tool: '+label);continue;}const a=point(p,o.x,o.y);for(const z of depths(o.depth)){at(a.x,a.y,label);plunge(z,label);retract(label)}}
  else if(t.type==='endmill'){
   if(o.width<t.diameter||o.height<t.diameter){errors.push('Tool too large: '+label);continue}
   if(o.type==='circle'){
    const max=(o.width-t.diameter)/2;const center=point(p,o.x,o.y);if(Math.max(1,Math.ceil(max/(t.diameter*t.stepover)))*49*depths(o.depth).length>20000-moves.length){errors.push('Circular toolpath exceeds move budget: '+label);continue}
    for(const z of depths(o.depth)){at(center.x,center.y,label);plunge(z,label);const n=Math.max(1,Math.ceil(max/(t.diameter*t.stepover)));for(let j=1;j<=n;j++){const rad=max*j/n;for(let i=0;i<=48;i++){const a=2*Math.PI*i/48,q=point(p,o.x+rad*Math.cos(a),o.y+rad*Math.sin(a));go(q.x,q.y,z,label)}}retract(label)}
   }else{
    const x0=o.x-o.width/2+r,x1=o.x+o.width/2-r,y0=o.y-o.height/2+r,y1=o.y+o.height/2-r,n=Math.max(1,Math.ceil((y1-y0)/(t.diameter*t.stepover)))
    if((n+1)*2*depths(o.depth).length>20000-moves.length){errors.push("Pocket exceeds move budget: "+label);continue}
    for(const z of depths(o.depth)){let a=point(p,x0,y0);at(a.x,a.y,label);plunge(z,label);for(let i=0;i<=n;i++){const y=y0+(y1-y0)*i/n;const a=point(p,i%2?x1:x0,y),b=point(p,i%2?x0:x1,y);go(a.x,a.y,z,label);go(b.x,b.y,z,label)}retract(label)}
   }
  }
 }
 // Profile offsets extend radius outside the finished blank, so swept cutter needs full diameter gap.
 if(opts.profile&&t.type==='endmill'){
  const label=p.part.name+' / outside profile',x=p.x-r,y=p.y-r,x2=p.x+p.w+r,y2=p.y+p.h+r
  if(!bounds(x,y)||!bounds(x2,y2)){errors.push('Cutter sweep exceeds stock edge: '+label);continue}
  if(sheet.placements.some(q=>q!==p&&x-r<q.x+q.w-.001&&x2+r>q.x+.001&&y-r<q.y+q.h-.001&&y2+r>q.y+.001)){errors.push('Profile sweep overlaps neighboring part: '+label);continue}
  for(const z of depths(sheet.thickness-opts.skin)){at(x,y,label);plunge(z,label);go(x2,y,z,label);go(x2,y2,z,label);go(x,y2,z,label);go(x,y,z,label);retract(label)}
 }
 }
 }
 if(!moves.length)errors.push('No matching enabled operations for the chosen tool.')
 if(opts.skin===0&&opts.profile)warnings.push('Full-depth profile can release parts: physical hold-down strategy is not simulated.')
 const e=[...new Set(errors)],f=(n:number)=>round(n).toFixed(3)
 const profile=m.controller==='grbl'?{extension:'nc',end:'M2'}:m.controller==='mach3'?{extension:'tap',end:'M30'}:{extension:'ngc',end:'M2'}
 const code=e.length?'': ['(MILLFORGE - SIMULATION ONLY - NOT MACHINE CERTIFIED)','(Verify fixture, actual controller, tool and G54 work origin)', 'G21 G90 G17 G94 G54','G0 Z'+f(m.safeZ),'M3 S'+Math.round(t.rpm),...moves.map(v=>v.kind==='rapid'?'G0 X'+f(v.x)+' Y'+f(v.y)+' Z'+f(v.z):'G1 X'+f(v.x)+' Y'+f(v.y)+' Z'+f(v.z)+' F'+f(v.feed)),'G0 Z'+f(m.safeZ),'M5',profile.end,''].join('\n')
 return {moves,errors:e,warnings:[...new Set(warnings)],minutes:round(minutes),code,extension:profile.extension}
}
// Strict parser for the deliberately limited emitted linear subset; no arbitrary macros.
export function verifyCode(code:string,m:Machine,thickness:number){
 const errors:string[]=[];let current={x:0,y:0,z:m.safeZ};let spindle=false,ended=false,units=false,absolute=false
 for(const [i,raw] of code.split(/\r?\n/).entries()){const line=raw.replace(/\([^)]*\)/g,'').trim();if(!line)continue
 if(ended){errors.push('Line '+(i+1)+': after program end');continue}
 if(line==='G21 G90 G17 G94 G54'){units=true;absolute=true;continue}
 if(/^M3 S\d+$/.test(line)){spindle=true;continue}if(line==='M5'){spindle=false;continue}if(line==='M2'||line==='M30'){ended=true;continue}
 if(!/^G[01]( [XYZF]-?\d+(?:\.\d+)?)+$/.test(line)){errors.push('Line '+(i+1)+': unsupported word');continue}
 const kind=line.slice(0,2),next={...current};let feed=0
 for(const a of line.matchAll(/([XYZF])(-?\d+(?:\.\d+)?)/g)){const k=a[1].toLowerCase();const n=Number(a[2]);if(k==='f')feed=n;else next[k as 'x'|'y'|'z']=n}
 if(!units||!absolute||next.x<0||next.x>m.x||next.y<0||next.y>m.y||next.z< -thickness||next.z>m.safeZ)errors.push('Line '+(i+1)+': motion outside limits or modes')
 if(kind==='G0'&&(next.x!==current.x||next.y!==current.y)&&(next.z<m.safeZ-.001||current.z<m.safeZ-.001))errors.push('Line '+(i+1)+': low rapid')
 if(kind==='G1'&&(!spindle||feed<=0||feed>m.maxFeed))errors.push('Line '+(i+1)+': spindle/feed invalid')
 current=next
 }
 if(!ended||spindle||current.z<m.safeZ-.001)errors.push('Missing safe end sequence')
 return errors
}
