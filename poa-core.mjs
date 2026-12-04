// POA format: building sections, service headings, frequency and daily columns.
export const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\(\s*\d+\s*g\s*\)/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export const keyOf = r => [r.site,r.area,r.kind,norm(r.task).replace(/^presidio /,'')].join('|');
const months=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
export function frequency(f){return ({G:'Giornaliera',S:'1 volta a settimana',M:'1 volta al mese',A:'1 volta all’anno'}[f] || (/^S\/(\d+)$/.test(f)?f.split('/')[1]+' volte a settimana':/^M\/(\d+)$/.test(f)?f.split('/')[1]+' volte al mese':/^(\d+)M$/.test(f)?'1 volta ogni '+f.slice(0,-1)+' mesi':f));}
export function weeklyDays(text){const match=String(text??'').match(/\(\s*([567])\s*g\s*\)|([567])\s*giorni\s*(?:\/\s*settimana|a\s+settimana)/i);return match?Number(match[1]||match[2]):null;}
export function dailyFrequency(days){return days?`1 volta al giorno su ${days} giorni/settimana`:'Giornaliera · giorni settimanali non specificati';}
export function siteSchedule(plan,site){const values=[...new Set(plan.filter(p=>p.site===site&&p.freq==='G'&&p.kind==='Base').map(p=>p.weekDays||weeklyDays(p.frequency)).filter(Boolean))].sort();return values.length?`Attività giornaliere su ${values.join(' e ')} giorni/settimana${values.length>1?' · secondo la zona':''}`:'Giorni settimanali non specificati per questo edificio';}
export function assertWorkbookSize(bytes){
 if(bytes.length>10*1024*1024)throw Error('Ogni file può pesare al massimo 10 MB.');
 // Bound ZIP expansion before passing OOXML to the Excel reader.
 if(bytes[0]===80&&bytes[1]===75){let total=0,count=0;const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let i=0;i+46<bytes.length;i++){if(v.getUint32(i,true)===0x02014b50){total+=v.getUint32(i+24,true);count++;if(total>64*1024*1024||count>4000)throw Error('Excel troppo complesso o decompresso oltre il limite.');i+=45+v.getUint16(i+28,true)+v.getUint16(i+30,true)+v.getUint16(i+32,true);}}}
}
export function parsePoa(wb,XLSX,filename){
 if(wb.SheetNames.length>24)throw Error('Il file contiene troppi fogli.');
 const records=[],periods=new Set();let ignored=0,recognised=0;
 for(const sheet of wb.SheetNames){
  const ws=wb.Sheets[sheet],range=XLSX.utils.decode_range(ws['!fullref']||ws['!ref']||'A1');
  if(range.e.r>20000||range.e.c>100)throw Error('Foglio oltre il limite di 20.000 righe o 100 colonne.');
  const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',blankrows:true});
  const head=rows.slice(0,12).flat().join(' ').toLowerCase();
  const pm=head.match(/mese\s*:\s*([a-zà]+)\s+anno\s*:\s*(20\d{2})/)||head.match(new RegExp('('+months.join('|')+')\\s+(20\\d{2})'));
  if(!pm){if(/freq\.|piano operativo/.test(head))throw Error('Mese e anno non riconosciuti nel foglio '+sheet+'.');continue;}
  const m=months.indexOf(pm[1]);if(m<0)throw Error('Mese non riconosciuto.');const month=pm[2]+'-'+String(m+1).padStart(2,'0');
  let header=rows.findIndex(r=>r.some(v=>/^freq\.?$/i.test(String(v).trim())));if(header<0)continue;
  const fr=rows[header].findIndex(v=>/^freq\.?$/i.test(String(v).trim())),days=[];
  for(let c=fr+1;c<rows[header].length;c++){const d=Number(rows[header][c]);if(Number.isInteger(d)&&d>=1&&d<=31)days.push([c,d]);}
  if(days.length<28)throw Error('Colonne del calendario mancanti nel foglio '+sheet+'.');
  const maxDay=new Date(Number(pm[2]),m+1,0).getDate();let site='',kind='',area=0,areaWeekDays=null,service='',activityCode='';recognised++;periods.add(month);
  for(let i=header+1;i<rows.length;i++){
   const row=rows[i],text=String(row[0]||'').trim(),n=norm(text),freq=String(row[fr]||'').trim().toUpperCase();
   if(text.length>2000)throw Error('Testo troppo lungo alla riga '+(i+1));
   const building=text.match(/^(GUFL\d+(?:_\d+)+)\b/i);if(building){site=building[1].toUpperCase();kind='';area=0;areaWeekDays=null;service='';activityCode='';continue;}
   if(n.startsWith('servizio ')){activityCode='';service=n;area=0;areaWeekDays=null;kind=n.includes('presidio')?'Presidio':n.includes('programmabili')?'Programmabile':'Base';continue;}
   const a=text.match(/Area\s+Omogenea\s+(\d+)/i);if(a){area=Number(a[1]);areaWeekDays=weeklyDays(text);continue;}
   const codeHeading=text.match(/^PP[._-](\d+)/i);if(codeHeading){activityCode='PP_'+Number(codeHeading[1]);area=0;areaWeekDays=null;continue;}
   if(!freq)continue;
   if(!service.includes('pulizia')){ignored++;continue;}
   if(!site||!kind)throw Error('Sede o servizio non riconosciuto alla riga '+(i+1));
   const type=text.match(/Tipo\s*(\d+)/i);const ra=type?Number(type[1]):/aree esterne/i.test(text)?12:area;
   const rowCode=activityCode||(site.startsWith('GUFL300011_')&&kind==='Programmabile'&&/^Finestre e Portefinestre: Lavaggio superfici vetrate esterne.*ponteggi/i.test(text)?'PP_56':'');
   const transversal=/^GUFL(?:300024|300011)_/.test(site)&&(kind==='Presidio'||(rowCode==='PP_43'&&/deragnatura/i.test(text))||(site.startsWith('GUFL300011_')&&rowCode==='PP_56'));
   if((!ra&&!transversal)||ra>12)throw Error('Tipo di area non riconosciuto alla riga '+(i+1));
   const scheduled=[];
   for(const [c,d] of days){const val=String(row[c]??'').trim();if(!val)continue;if(!/^(x|1|✓|✔)$/i.test(val))throw Error('Indicazione calendario non riconosciuta alla riga '+(i+1)+', giorno '+d+'.');if(d>maxDay)throw Error('Data non valida: giorno '+d+' di '+month+'.');scheduled.push(d);}
   const task=kind==='Programmabile'?text.replace(/\s*-\s*(?:Area\s+)?Tipo\s*\d+.*$/i,'').trim():text;
   const declaredDays=weeklyDays(text)||areaWeekDays;
   const r={site,area:ra,kind,task,freq,...(/^GUFL(?:300024|300011)_/.test(site)?{code:kind==='Programmabile'?rowCode:kind==='Presidio'?'PP_62':''}:{}),weekDays:/^G(?:\/\d+)?$/.test(freq)?declaredDays:null,weekDaysSource:/^G(?:\/\d+)?$/.test(freq)&&declaredDays?'POA':null,days:scheduled,sheet,row:i+1};r.key=keyOf(r);records.push({...r,month});
  }
 }
 if(!recognised||!records.length)throw Error('Nessuna attività di pulizia POA riconosciuta. Usa il modello POA con colonne Freq. e giorni.');
 const seen=new Map();for(const r of records){const k=r.month+'|'+r.key+(/^GUFL(?:300024|300011)_/.test(r.site)?'|row:'+r.row:''),old=seen.get(k);if(old&&JSON.stringify([old.freq,old.days,old.weekDays])!==JSON.stringify([r.freq,r.days,r.weekDays]))throw Error('Attività duplicata con dati diversi: '+r.site+', riga '+r.row);seen.set(k,r);}
 return {filename,ignored,months:[...periods].sort(),rows:[...seen.values()]};
}
export function overlay(base,rows,month){
 const d=structuredClone(base),lookup=new Map(rows.map(r=>[r.key,r]));
 const imported=month!=='2026-12';
 d.plan=d.plan.map(p=>{const r=lookup.get(keyOf(p));const baseDays=weeklyDays(p.frequency);if(!r)return imported?{...p,weekDays:baseDays,weekDaysSource:baseDays?'PDA':null,days:'Non presente nel POA selezionato',frequency:p.frequency+' · riferimento PDA',source:p.source.replace(/;?\s*POA![^;]+/g,''),note:''}:{...p,weekDays:baseDays,weekDaysSource:baseDays?'PDA':null};
 const weekDays=r.freq==='G'?(r.weekDays||weeklyDays(r.task)||baseDays):null;
 return {...p,freq:r.freq,weekDays,weekDaysSource:r.weekDaysSource||(weeklyDays(r.task)?'POA':weekDays?'PDA':null),frequency:r.freq==='G'?dailyFrequency(weekDays):frequency(r.freq),days:r.days.length?r.days.join(', '):'Non calendarizzata',note:'',source:p.source.replace(/;?\s*POA![^;]+/g,'')+'; POA '+month+' · '+r.filename+' · '+r.sheet+'!A'+r.row,poaFile:r.fileId};});
 for(const a of d.activities){if(a.codes==='Presidio')continue;const fs=[...new Set(d.plan.filter(p=>a.sites.includes(p.site)&&p.area===a.area&&norm(p.task)===norm(a.task)).map(p=>p.frequency))];if(fs.length)a.frequency=fs.length===1?fs[0]:'Frequenze diverse per sede · apri la scheda';}
 d.sites=d.sites.map(s=>({...s,schedule:siteSchedule(d.plan,s.code)}));return d;
}
export function alignRows(base,reference,rows){
 const byRow=new Map(reference.map(r=>[r.row,r])),aliases=new Map(),keys=new Set(base.plan.map(keyOf));
 for(const p of base.plan){const n=p.source.match(/POA!A(\d+)/);if(!n)continue;const r=byRow.get(Number(n[1]));if(r)aliases.set(r.key,keyOf(p));}
 const plan=new Map(base.plan.map(p=>[keyOf(p),p]));
 return rows.map(r=>{const key=aliases.get(r.key)||r.key;if(!keys.has(key))throw Error('Attività non associata al piano: '+r.site+', '+r.sheet+' riga '+r.row+'. Verifica descrizione e tipo di area.');const weekDays=r.freq==='G'?(r.weekDays||weeklyDays(plan.get(key).frequency)):null;return {...r,key,weekDays,weekDaysSource:r.weekDaysSource||(weekDays?'PDA':null)};});
}
