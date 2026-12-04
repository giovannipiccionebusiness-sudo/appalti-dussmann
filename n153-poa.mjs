import {buildCatalogue,normalizedTask,taskTitle} from './activity-catalog.mjs';
// Normalize only explicit external-area labels; source rows and amounts remain intact.
export function normalizeN153(base){
 const d=structuredClone(base);
 const fix=r=>{if(Number(r.area)===0&&/aree esterne/i.test(r.task||''))r.area=12;};
 for(const r of d.pda||[]){fix(r);if(d.cdc==='N148'&&!r.catalogueTask)r.catalogueTask=r.task.split(': RDV')[0].split(': Mq fittizi')[0].replace(/^Area Omogenea\s+\d+\s*[-–]\s*.*?\s*-\s*/i,'').replace('_',': ');}
 for(const r of d.plan||[]){fix(r);if(r.pda)fix(r.pda);}
 // Appendix 4 PB9-3 names the workstation cleaning in area 9. The PDA
 // uses a shorter furniture label. Link only this exact documented task
 // to the same site's area-9 PB9-3 record, never by fuzzy matching.
 const workstation=normalizedTask('Arredi: Pulizia della postazione di lavoro (scrivania, sedia, telefono, pc, stampante, poggiapiedi, cestino)');
 for(const r of d.plan||[]){
  if(r.area!==9||r.kind!=='Base'||normalizedTask(taskTitle(r.task))!==workstation||r.code)continue;
  const evidence=(d.pda||[]).filter(p=>p.site===r.site&&p.area===9&&p.code==='PB9_3'&&p.qty>=0&&!/disattivazione|arrotondament[oi]/i.test(p.task));
  if(evidence.length===1){r.code='PB9_3';r.pda=evidence[0];r.appendix=d.catalog?.PB9_3||null;}
 }

 d.sites=d.sites.map(s=>({...s,areas:[...new Set([...(d.pda||[]).filter(r=>r.site===s.code).map(r=>r.area),...(d.plan||[]).filter(r=>r.site===s.code).map(r=>r.area)].filter(a=>a>0))].sort((a,b)=>a-b)}));
 return d;
}
const signature=r=>[r.area,r.kind,normalizedTask(taskTitle(r.task))].join('|');
const codeTitle=r=>normalizedTask(taskTitle(r.task).replace(/^Area Omogenea\s+\d+\s*[-–]\s*.*?\s+-\s+/i,'').replace('_',': ').replace(/^([^:]+?)\s+-\s+/,'$1: '));
function index(base,reference){
 const built=buildCatalogue(base),byRow=new Map(reference.map(r=>[r.row,r])),aliases=new Map();
 for(const g of built.groups)for(const e of g.sites)for(const p of e.rows){const ref=byRow.get(p.row);if(ref)aliases.set(signature(ref),g.key);}
 return {groups:built.groups,aliases};
}
export function alignN153Rows(base,reference,rows){
 base=normalizeN153(base);
 const {groups,aliases}=index(base,reference),sites=new Set(base.sites.map(s=>s.code));
 const output=rows.map(r=>{
  if(!sites.has(r.site))throw Error('Sede non appartenente al CDC selezionato: '+r.site);
  const possible=groups.filter(g=>g.area===r.area&&g.sites.some(e=>e.site===r.site&&e.kinds.includes(r.kind)));
  const alias=aliases.get(signature(r));
  let candidates=alias?possible.filter(g=>g.key===alias):possible.filter(g=>normalizedTask(g.task)===normalizedTask(taskTitle(r.task))||g.sites.find(e=>e.site===r.site).pda.some(p=>codeTitle(p)===normalizedTask(taskTitle(r.task))));
  if(!candidates.length&&r.code)candidates=possible.filter(g=>g.sites.find(e=>e.site===r.site).codes.includes(r.code));
  if(candidates.length!==1)throw Error('Attività non associata con certezza al PDA: '+r.site+', '+r.sheet+' riga '+r.row+'. Verifica codice, descrizione e zona.');
  const g=candidates[0],entry=g.sites.find(e=>e.site===r.site);
  const code=r.code||entry.rows.find(p=>p.kind===r.kind&&signature(p)===signature(r))?.code||entry.codes.find(c=>r.kind==='Base'?c.startsWith('PB'):c.startsWith('PP'))||'';
  return {...r,code,catalogueKey:g.key,key:[r.site,g.key,r.kind].join('|')};
 });
 const bundles=new Map();for(const r of output){const key=r.month+'|'+r.key;if(!bundles.has(key))bundles.set(key,[]);bundles.get(key).push(r);}return [...bundles.values()].map(variants=>variants.length===1?variants[0]:({...variants[0],variants,days:[...new Set(variants.flatMap(r=>r.days))].sort((a,b)=>a-b)}));
}
const period=date=>date?date.slice(6)+'-'+date.slice(3,5):null;
export function overlayN153(base,rows,month){
 base=normalizeN153(base);
 const d=structuredClone(base),built=buildCatalogue(base),groups=new Map(built.groups.map(g=>[g.key,g]));
 const selected=rows.filter(r=>r.month===month),plan=new Map();
 if(month===base.period)for(const g of built.groups)for(const e of g.sites)for(const p of e.rows){const key=[p.site,g.key,p.kind].join('|');if(!plan.has(key))plan.set(key,[]);plan.get(key).push(p);}
 for(const r of selected){
  const g=groups.get(r.catalogueKey),e=g?.sites.find(e=>e.site===r.site);if(!e)continue;
  const original=e.rows.find(p=>p.kind===r.kind&&(!r.code||p.code===r.code)),pda=original?.pda||e.pda.find(p=>p.code===r.code&&p.qty>=0&&!/disattivazione|arrotondament[oi]/i.test(p.task));
  plan.set(r.key,(r.variants||[r]).map((v,index)=>({...original,id:'monthly-'+r.key+'|'+index,site:r.site,area:r.area,kind:r.kind,task:g.task,code:r.code||original?.code||'',freq:v.freq,days:v.days,row:v.row,weekDays:v.weekDays||null,pda:pda||null,appendix:base.catalog[r.code]||null,source:`POA ${month} · ${r.filename||'Excel importato'} · ${v.sheet}!A${v.row}`,poaFile:r.fileId||null})));
 }
 d.period=month;d.plan=[...plan.values()].flat();
 d.sites=d.sites.map(s=>({...s,future:period(s.start)>month,ended:!!s.end&&period(s.end)<=month,inPoa:d.plan.some(r=>r.site===s.code),weekDays:[...new Set(d.plan.filter(r=>r.site===s.code&&r.kind==='Base'&&/^G(?:\/\d+)?$/.test(r.freq)).map(r=>r.weekDays).filter(Boolean))].sort()}));
 return d;
}
