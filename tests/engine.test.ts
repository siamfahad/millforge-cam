import {describe,it,expect} from 'vitest'
import {sample,generate,defaults,blankPart,rawSize,nest,toolpath,verifyCode,report,machine,tools,Part} from '../lib/engine'
import {readTransfer,readFeedback,signature} from '../lib/interchange'
import {readJob,cutlist,drawing,dxf} from '../lib/files'
const stock={width:2440,height:1220,margin:15,gap:12,rotate:true}
const parts=generate(sample,defaults)
describe('cabinet geometry',()=>{
 it('derives all 38 panels and correct finished/blank dimensions',()=>{expect(parts).toHaveLength(38);const side=parts.find(p=>p.cabinetId==='A'&&p.name==='Side 1')!;expect([side.width,side.height,side.thickness]).toEqual([554,720,18]);expect(rawSize(side)).toEqual({w:553,h:720});expect(parts.find(p=>p.cabinetId==='A'&&p.name==='Top / bottom 1')?.width).toBe(564);expect(parts.flatMap(p=>p.operations).every(o=>!o.enabled)).toBe(true)})
 it('rejects invalid construction',()=>expect(()=>generate(sample,{...defaults,board:200})).toThrow())
 it('validates exact file version and private field projection',()=>{expect(readTransfer({...sample,client:'private'})).toEqual(sample);expect(()=>readTransfer({...sample,version:2})).toThrow()})
})
describe('material nesting',()=>{
 it('places every part exactly once, with no overlaps, spacing and correct material',()=>{const n=nest(parts,stock);expect(n.unplaced).toEqual([]);expect(nest(parts,stock)).toEqual(n);expect(new Set(n.sheets.flatMap(s=>s.placements.map(p=>p.part.id))).size).toBe(parts.length);for(const s of n.sheets){for(const [i,p] of s.placements.entries()){expect(p.x).toBeGreaterThanOrEqual(stock.margin);expect(p.y).toBeGreaterThanOrEqual(stock.margin);expect(p.x+p.w).toBeLessThanOrEqual(stock.width-stock.margin);expect(p.y+p.h).toBeLessThanOrEqual(stock.height-stock.margin);expect(p.part.material).toBe(s.material);expect(p.part.thickness).toBe(s.thickness);expect(p.part.color).toBe(s.color);if(p.part.grain)expect(p.rotated).toBe(false);for(const q of s.placements.slice(i+1))expect(p.x+p.w+stock.gap<=q.x+.001||q.x+q.w+stock.gap<=p.x+.001||p.y+p.h+stock.gap<=q.y+.001||q.y+q.h+stock.gap<=p.y+.001).toBe(true)}}})
 it('rotates only unlocked grain and rejects oversized stock',()=>{const p={...blankPart('wide'),width:1100,height:200};const s={width:300,height:1200,margin:15,gap:12,rotate:true};expect(nest([p],s).sheets[0].placements[0].rotated).toBe(true);expect(nest([{...p,grain:true}],s).unplaced).toHaveLength(1);expect(()=>nest([p],{...s,width:10})).toThrow()})
})
describe('CAM simulation',()=>{
 const sheet=nest(parts,stock).sheets[0]
 it.each([['grbl','nc','M2'],['mach3','tap','M30'],['linuxcnc','ngc','M2']] as const)('posts and parses %s', (controller,extension,end)=>{const m={...machine,controller};const cam=toolpath(sheet,m,tools[0],{profile:true,hardware:false,skin:.5});expect(cam.errors).toEqual([]);expect(cam.extension).toBe(extension);expect(cam.code.trim().endsWith(end)).toBe(true);expect(verifyCode(cam.code,m,sheet.thickness)).toEqual([]);expect(cam.moves.length).toBeGreaterThan(20);expect(Math.min(...cam.moves.map(v=>v.z))).toBeCloseTo(-sheet.thickness+.5)})
 it('blocks unsafe envelope, tight cutter gaps and unsupported commands',()=>{expect(toolpath(sheet,{...machine,x:100},tools[0],{profile:true,hardware:false,skin:.5}).code).toBe('');const s=nest(parts,{...stock,margin:1}).sheets[0];expect(toolpath(s,machine,tools[0],{profile:true,hardware:false,skin:.5}).errors.length).toBeGreaterThan(0);expect(verifyCode('G91\nG0 X99999\nM2',machine,18).length).toBeGreaterThan(0)})
 it('generates drill and raster/circular pockets and validates holes',()=>{const p:Part={...blankPart('panel'),operations:[{id:'1',label:'pin',type:'drill',x:40,y:40,width:5,height:5,depth:8,enabled:true},{id:'2',label:'hinge',type:'circle',x:100,y:100,width:35,height:35,depth:12,enabled:true},{id:'3',label:'pocket',type:'pocket',x:200,y:200,width:60,height:40,depth:6,enabled:true}]};const s=nest([p],stock).sheets[0];for(const t of tools){const c=toolpath(s,machine,t,{profile:false,hardware:true,skin:.5});expect(c.errors).toEqual([]);expect(verifyCode(c.code,machine,18)).toEqual([]);expect(c.moves.length).toBeGreaterThan(4)};expect(toolpath(nest([{...p,operations:[{...p.operations[0],x:0}]}],stock).sheets[0],machine,tools[1],{profile:false,hardware:true,skin:.5}).code).toBe('')})
})
describe('production interchange',()=>{
 it('returns source ID/signature, exact part and sheet counts',()=>{const n=nest(parts,stock);const out=readFeedback(report(sample,parts,n.sheets,n.unplaced));expect(out.partCount).toBe(parts.length);expect(out.rooms[0].sourceSignature).toBe(signature(sample.rooms[0]));expect(out.sheets.reduce((a,s)=>a+s.count,0)).toBe(n.sheets.length);expect(out.unplaced).toBe(0)})
 it('restores versioned job and rejects missing settings',()=>{const j={format:'millforge.job',version:1,source:sample,rules:defaults,stock,machine,tools,parts};expect(readJob(j).parts.length).toBe(parts.length);expect(()=>readJob({...j,stock:{}})).toThrow()})
 it('exports actual SVG, DXF and CSV geometry',()=>{expect(drawing(parts[0])).toContain('553');expect(dxf(parts[0])).toContain('LINE');expect(cutlist(parts)).toContain('553')})
})
