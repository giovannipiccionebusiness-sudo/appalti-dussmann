// Build a consultation catalogue without altering source rows or adding frequencies.
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
export const normalizedTask=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\bmacchi\b/g,'macchie').replace(/[^a-z0-9]+/g,' ').trim();
export function taskTitle(task){return clean(task).replace(/\s*\([567]g\)/gi,'').replace(/\s*[-:]?\s*(?:Area\s+)?Tipo\s+\d+.*$/i,'').replace(/:\s*Disattivazione\s*$/i,'').trim();}
const recordKey=r=>JSON.stringify([r.site,r.code,r.task,r.start,r.unit,r.qty,r.page]);
function pdaTitle(r){if(r.catalogueTask)return r.catalogueTask;let t=taskTitle(r.task);t=t.replace(/^Area Omogenea\s+\d+\s*[-–]\s*.*?\s+-\s+/i,'').replace('_',': ').replace(/^([^:]+?)\s+-\s+/, '$1: ');return clean(t);}
export function buildCatalogue(data){
 const aliases=new Map(),aliasCandidates=new Map(),sourceTitles=new Map(),sourceCandidates=new Map(),linked=new Set();
 for(const row of data.plan){
  const t=taskTitle(row.task),key=row.area+'|'+row.code;
  if(row.code){if(!aliasCandidates.has(key))aliasCandidates.set(key,new Map());aliasCandidates.get(key).set(normalizedTask(t),t);}
  if(row.pda){linked.add(recordKey(row.pda));const sourceKey=row.area+'|'+normalizedTask(pdaTitle(row.pda));if(!sourceCandidates.has(sourceKey))sourceCandidates.set(sourceKey,new Map());sourceCandidates.get(sourceKey).set(normalizedTask(t),t);}
 }
 for(const [key,values] of aliasCandidates)if(values.size===1)aliases.set(key,[...values.values()][0]);
 for(const [key,values] of sourceCandidates)if(values.size===1)sourceTitles.set(key,[...values.values()][0]);
 const groups=new Map(),accounting=new Map();let sequence=0;
 function groupFor(site,area,task,kind,code){
  const key=area+'|'+(kind==='Presidio'?'presidio|':'')+normalizedTask(task);
  if(!groups.has(key))groups.set(key,{id:'catalogue-'+(++sequence),area,task,key,codes:new Set(),kinds:new Set(),sites:new Map()});
  const g=groups.get(key);if(code)g.codes.add(code);g.kinds.add(kind);
  if(!g.sites.has(site))g.sites.set(site,{id:g.id+'|'+site,site,area,task,rows:[],pda:[],additionalPda:[],codes:new Set(),kinds:new Set()});
  const entry=g.sites.get(site);if(code)entry.codes.add(code);entry.kinds.add(kind);return entry;
 }
 for(const row of data.plan){const e=groupFor(row.site,row.area,taskTitle(row.task),row.kind,row.code);e.rows.push(row);if(row.pda&&!e.pda.some(r=>recordKey(r)===recordKey(row.pda)))e.pda.push(row.pda);}
 for(const r of data.pda){
  if(linked.has(recordKey(r)))continue;
  if(/arrotondament[oi]/i.test(r.task)){if(!accounting.has(r.site))accounting.set(r.site,[]);accounting.get(r.site).push(r);continue;}
  const kind=r.code==='PP_62'?'Presidio':r.code.startsWith('PB')?'Base':'Programmabile';
  const title=aliases.get(r.area+'|'+r.code)||sourceTitles.get(r.area+'|'+normalizedTask(pdaTitle(r)))||pdaTitle(r),e=groupFor(r.site,r.area,title,kind,r.code);
  e.pda.push(r);e.additionalPda.push(r);
 }
 const catalogue=[...groups.values()].map(g=>({...g,codes:[...g.codes].sort(),kinds:[...g.kinds].sort(),sites:[...g.sites.values()].map(e=>({...e,codes:[...e.codes].sort(),kinds:[...e.kinds].sort()}))}));
 const sites=new Map(data.sites.map(s=>[s.code,s]));
 for(const g of catalogue)g.sites.sort((a,b)=>{const rank=e=>{const s=sites.get(e.site);return s?.end?2:s?.future?1:0;};return rank(a)-rank(b)||a.site.localeCompare(b.site);});
 catalogue.sort((a,b)=>(a.area||99)-(b.area||99)||a.task.localeCompare(b.task,'it'));
 return {groups:catalogue,accounting};
}
export function scheduledDays(entry){return [...new Set(entry.rows.flatMap(r=>r.days))].sort((a,b)=>a-b);}
export function frequencyParts(entry){const seen=new Set();return entry.rows.filter(r=>{const key=[r.kind,r.freq,r.weekDays||''].join('|');if(seen.has(key))return false;seen.add(key);return true;}).map(r=>({kind:r.kind,freq:r.freq,weekDays:r.weekDays})).sort((a,b)=>a.kind.localeCompare(b.kind)||a.freq.localeCompare(b.freq));}
