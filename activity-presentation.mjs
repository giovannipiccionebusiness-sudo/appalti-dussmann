import {normalizedTask} from './activity-catalog.mjs?v=30';
export const codeLabel=code=>String(code||'').replace(/_/g,'-');
export function physicalUnit(unit){const u=String(unit||'');if(/^Euro\/Mq/i.test(u))return 'm²';if(/^Euro\/Punto/i.test(u))return 'punti';if(/^Euro\/Ora\/Mese/i.test(u))return 'ore/mese';if(/^Euro\/Ora/i.test(u))return 'ore';return u.replace(/^Euro\//,'');}
const normalizeCode=c=>String(c||'').replace(/-/g,'_').replace(/_[567]G$/,'');
export function presentationTask(data,area,codes,task){
 const refs=(data.presentation?.tasks||[]).filter(r=>r.area===area);
 const byCode=refs.filter(r=>r.codes.some(c=>codes.some(code=>normalizeCode(c)===normalizeCode(code))));
 const options=byCode.length?byCode:refs.filter(r=>normalizedTask(r.task)===normalizedTask(task));
 const titles=[...new Set(options.map(r=>r.task))];
 return titles.length===1?titles[0]:String(task||'').replace(/\bpc\b/gi,'PC').replace(/\bwc\b/gi,'WC').replace(/\bmacchi\b/gi,'macchie').replace(/Finestre e Portefinestre/gi,'Finestre e portefinestre');
}
export function applyPresentation(data,catalogue){for(const group of catalogue){group.task=presentationTask(data,group.area,group.codes,group.task);for(const entry of group.sites)entry.task=group.task;}return catalogue;}
export function entryQuantities(entry){
 const quantities=new Map();
 for(const row of entry.pda){
  if(row.qty==null||!Number.isFinite(Number(row.qty))||row.qty<0||/disattivazione|arrotondament[oi]/i.test(row.task))continue;
  const unit=physicalUnit(row.unit),key=JSON.stringify([Number(row.qty),unit]);
  if(!quantities.has(key))quantities.set(key,{qty:Number(row.qty),unit,codes:new Set(),pages:new Set()});
  const q=quantities.get(key);q.codes.add(row.code);q.pages.add(row.page);
 }
 return [...quantities.values()].map(q=>({...q,codes:[...q.codes].sort(),pages:[...q.pages].sort((a,b)=>a-b)}));
}
