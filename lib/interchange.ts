// Versioned interchange, shared byte-for-byte with BuildCost Studio. All dimensions mm.
export type Cabinet={id:string;name:string;kind:string;width:number;height:number;depth:number;doors:number;drawers:number;shelves:number;color:string;x:number;z:number;elevation:number;rotation:number}
export type Room={id:string;name:string;width:number;depth:number;height:number;cabinets:Cabinet[]}
export type Transfer={format:'buildcost.manufacturing';version:1;units:'mm';projectName:string;rooms:Room[]}
export type RoomResult={roomId:string;cabinetIds:string[];sourceSignature:string;parts:number;boardArea:number;backArea:number}
export type Feedback={format:'millforge.production';version:1;units:'mm';projectName:string;rooms:RoomResult[];sheets:{material:string;thickness:number;width:number;height:number;count:number;utilization:number}[];unplaced:number;edgesM:number;partCount:number}
export const finite=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max
const label=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=150
const count=(x:unknown)=>finite(x,0,12)&&Number.isInteger(x)
export function readTransfer(x:unknown):Transfer{
 const p=x as Transfer
 if(!p||p.format!=='buildcost.manufacturing'||p.version!==1||p.units!=='mm'||!label(p.projectName)||!Array.isArray(p.rooms)||p.rooms.length<1||p.rooms.length>50)throw Error('Unsupported manufacturing file (expected BuildCost v1, mm).')
 const rooms=new Set<string>();let n=0
 for(const r of p.rooms){if(!r||!label(r.id)||rooms.has(r.id)||!label(r.name)||![r.width,r.depth,r.height].every(v=>finite(v,1,30000))||!Array.isArray(r.cabinets))throw Error('Invalid room data.');rooms.add(r.id);const ids=new Set<string>();
 for(const c of r.cabinets){n++;if(n>100||!c||!label(c.id)||ids.has(c.id)||!label(c.name)||!['Cabinet','Wall cabinet','Tall cabinet','Open shelf'].includes(c.kind)||![c.width,c.height,c.depth].every(v=>finite(v,50,10000))||![c.doors,c.drawers,c.shelves].every(count)||!/^#[0-9a-f]{6}$/i.test(c.color)||![c.x,c.z,c.elevation].every(v=>finite(v,-40000,40000))||![0,90,180,270].includes(c.rotation))throw Error('Invalid or duplicate cabinet data.');ids.add(c.id)}}
 // Explicit field projection: no client names, emails, prices or arbitrary extra objects.
 return {format:p.format,version:1,units:'mm',projectName:p.projectName,rooms:p.rooms.map(r=>({id:r.id,name:r.name,width:r.width,depth:r.depth,height:r.height,cabinets:r.cabinets.map(c=>({id:c.id,name:c.name,kind:c.kind,width:c.width,height:c.height,depth:c.depth,doors:c.doors,drawers:c.drawers,shelves:c.shelves,color:c.color,x:c.x,z:c.z,elevation:c.elevation,rotation:c.rotation}))}))}
}
export function signature(r:Room){return JSON.stringify(r.cabinets.map(c=>[c.id,c.width,c.height,c.depth,c.doors,c.drawers,c.shelves,c.color,c.kind]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))))}
export function readFeedback(x:unknown):Feedback{
 const f=x as Feedback;if(!f||f.format!=='millforge.production'||f.version!==1||f.units!=='mm'||!label(f.projectName)||!Array.isArray(f.rooms)||f.rooms.length>50||!Array.isArray(f.sheets)||f.sheets.length>200||!finite(f.unplaced,0,10000)||!finite(f.edgesM,0,100000)||!finite(f.partCount,0,10000))throw Error('Unsupported MillForge production report.')
 if(!f.rooms.every(r=>r&&label(r.roomId)&&Array.isArray(r.cabinetIds)&&r.cabinetIds.length<=100&&r.cabinetIds.every(label)&&typeof r.sourceSignature==='string'&&r.sourceSignature.length<30000&&finite(r.parts,0,10000)&&finite(r.boardArea,0,1e6)&&finite(r.backArea,0,1e6)))throw Error('Invalid room results.')
 if(!f.sheets.every(s=>s&&label(s.material)&&finite(s.thickness,1,100)&&finite(s.width,100,10000)&&finite(s.height,100,10000)&&finite(s.count,1,10000)&&Number.isInteger(s.count)&&finite(s.utilization,0,100)))throw Error('Invalid sheet totals.')
 return f
}
