import {overlayN153} from './n153-poa.mjs?v=30';
import {dailyPresidio} from './presidio-math.mjs?v=17';
import {overlay} from './poa-core.mjs?v=30';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label=m=>new Date(Number(m.slice(0,4)),Number(m.slice(5))-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'});
let activeCdc='N157';
let base=null,archive={files:[],rows:[],revision:0,canImport:false},month='2026-12',files=[],preview=null,busy=false,epoch=0;
const main=()=>document.getElementById('main');
const api=(a,b={})=>{if(b instanceof FormData){b.set('cdc',activeCdc);return window.Appalti.api(a,b)}return window.Appalti.api(a,{...b,cdc:activeCdc})};
const applyData=data=>['N153','N148'].includes(activeCdc)?window.N153?.applyPoa(data):window.N157?.applyPoa(data);
function safe(){return window.Appalti.ready&&window.Appalti.cdc===activeCdc&&['N157','N153','N148'].includes(activeCdc);}
function months(){return [...new Set(['2026-12',...archive.files.flatMap(f=>f.months)])].sort();}
function isFutureSite(s){return s.start&&/^\d{2}\/\d{2}\/\d{4}$/.test(s.start)?s.start.slice(6)+'-'+s.start.slice(3,5)>month:!!s.future;}
function currentData(){if(['N153','N148'].includes(activeCdc))return overlayN153(base,archive.rows,month);const d=overlay(base,archive.rows,month);d.sites=d.sites.map(s=>({...s,future:isFutureSite(s)}));return d;}
async function load(m=month){const current=++epoch;const expectedCdc=activeCdc;const result=await api('poa_state',{month:m});if(current!==epoch||activeCdc!==expectedCdc||!safe())return false;archive=result;month=m;return true;}
function message(text,error=false){const e=document.getElementById('poa-status');if(e){e.textContent=text;e.setAttribute('role',error?'alert':'status');}}
function controls(){document.querySelectorAll('#poa-page button,#poa-page input').forEach(e=>e.disabled=busy);}
function form(action){const f=new FormData();for(const file of files)f.append('files',file);f.set('revision',String(preview?.revision??archive.revision));f.set('replace',String(document.getElementById('poa-replace')?.checked||false));return api(action,f);}
function previewHtml(){if(!preview)return '';return `<section class="panel poa-preview"><h2>Anteprima importazione</h2><p>Nessun dato è stato ancora modificato. Controlla mese, sedi e attività riconosciute.</p>${preview.files.map(f=>`<article class="poa-file"><h3>${esc(f.filename)}</h3><p><strong>${f.months.map(m=>esc(label(m))).join(' · ')}</strong> · ${f.sites} sedi · ${f.count} attività</p>${f.ignored?`<p class="minor">${f.ignored} righe di altri servizi escluse (es. disinfestazione).</p>`:''}<details><summary>Mostra esempi letti dall’Excel</summary>${f.sample.map(r=>`<div class="poa-example"><strong>${esc(r.site)} · ${r.area?'Tipo '+r.area:'Trasversale / presidio'}</strong><p>${esc(r.task)}</p>${r.variants?`<p>${r.variants.length} righe distinte per questa prestazione: calendari e frequenze originali sono conservati.</p>`:''}<p>Frequenza: ${esc(r.freq)}${r.weekDays?` · ${r.weekDays} giorni/settimana (${esc(r.weekDaysSource)})`:''} · Giorni: ${r.days.length?r.days.join(', '):'nessuno programmato'}</p><small>${esc(r.sheet)} · riga ${r.row}</small></div>`).join('')}</details></article>`).join('')}${preview.conflicts?`<div class="notice warning"><strong>${preview.conflicts} attività già presenti hanno frequenze o giorni diversi.</strong><label class="poa-check"><input id="poa-replace" type="checkbox"> Sostituisci queste attività con i dati dei file selezionati. I file precedenti resteranno nell’archivio.</label></div>`:''}<div class="actions"><button class="btn" id="poa-confirm">Conferma e aggiorna i mesi</button><button class="btn secondary" id="poa-cancel">Annulla anteprima</button></div></section>`;}
function renderPage(){
 main().innerHTML=`<section id="poa-page"><p class="eyebrow">PROGRAMMAZIONE MENSILE</p><h1>POA mensili</h1><p class="lede">Carica i piani Excel e consulta frequenze e giorni di ogni mese.</p>${archive.canImport?`<section class="panel poa-upload"><h2>Importa uno o più Excel</h2><p>Puoi selezionare insieme gennaio, febbraio e i mesi successivi, oppure più file dello stesso mese. Mese e anno vengono letti dall’interno del POA.</p><label for="poa-files">File POA Excel</label><input id="poa-files" type="file" accept=".xlsx,.xls" multiple><p class="minor">Fino a 12 file, 10 MB per file e 30 MB complessivi. Usa il modello POA con colonne Freq. e giorni del mese.</p><p id="poa-selection">${files.length?files.map(f=>esc(f.name)).join(' · '):'Nessun file selezionato'}</p><button class="btn" id="poa-read">Leggi i file e mostra anteprima</button></section>`:'<div class="notice">Il caricamento dei POA è disponibile agli utenti abilitati al CDC.</div>'}<p id="poa-status" role="status" aria-live="polite"></p><div id="poa-preview">${previewHtml()}</div><div class="section-title"><h2>File nell’archivio</h2><button class="btn secondary small" id="poa-refresh">Aggiorna elenco</button></div><div class="document"><div class="doc-copy"><h3>POA originale · dicembre 2026</h3><p>Calendario iniziale già disponibile nell’app.</p></div><a class="btn secondary small" href="#documento" data-file="poa.xlsx">Scarica Excel</a></div>${archive.files.map(f=>`<div class="document"><div class="doc-copy"><h3>${esc(f.filename)}</h3><p>${f.months.map(m=>esc(label(m))).join(' · ')} · ${f.rows} attività</p><span class="minor">Caricato il ${esc(new Date(f.createdAt).toLocaleString('it-IT'))}</span></div><button class="btn secondary small" data-poa-file="${esc(f.id)}">Scarica Excel</button></div>`).join('')}<div class="notice">Se un’attività del PDA manca nel POA del mese, viene indicata come non presente nel POA selezionato. Le frequenze di catalogo e le ore annuali del PDA restano riferimenti distinti.</div></section>`;
 document.getElementById('poa-files')?.addEventListener('change',e=>{files=Array.from(e.target.files);preview=null;document.getElementById('poa-selection').textContent=files.map(f=>f.name).join(' · ')||'Nessun file selezionato';document.getElementById('poa-preview').replaceChildren();message('');});
 document.getElementById('poa-read')?.addEventListener('click',async()=>{
  if(busy)return;if(!files.length){message('Seleziona almeno un file Excel.',true);return;}
  if(files.length>12||files.some(f=>f.size>10*1024*1024)||files.reduce((s,f)=>s+f.size,0)>30*1024*1024){message('Limite: 12 file, 10 MB ciascuno, 30 MB totali.',true);return;}
  const expectedCdc=activeCdc,expectedEpoch=epoch;busy=true;controls();preview=null;document.getElementById('poa-preview').replaceChildren();message('Lettura e verifica dei POA in corso…');
  try{const p=await form('poa_preview');if(!safe()||activeCdc!==expectedCdc||epoch!==expectedEpoch)return;preview=p;document.getElementById('poa-preview').innerHTML=previewHtml();bindPreview();message('Anteprima pronta. Verifica i dati e conferma l’importazione.');}catch(e){if(safe())message(e.message,true);}finally{busy=false;controls();}
 });
 document.getElementById('poa-refresh').onclick=async()=>{if(busy)return;busy=true;controls();try{if(await load()){applyData(currentData());}}catch(e){message(e.message,true);}finally{busy=false;controls();}};
 bindPreview();controls();
}
function bindPreview(){
 document.getElementById('poa-cancel')?.addEventListener('click',()=>{preview=null;document.getElementById('poa-preview').replaceChildren();message('Anteprima annullata. Nessun aggiornamento applicato.');});
 document.getElementById('poa-confirm')?.addEventListener('click',async()=>{
  if(busy||!preview)return;if(preview.conflicts&&!document.getElementById('poa-replace')?.checked){message('Conferma la sostituzione delle attività indicate prima di proseguire.',true);return;}
  const expectedCdc=activeCdc,expectedEpoch=epoch;busy=true;controls();message('Salvataggio dei POA e aggiornamento dei mesi…');
  try{const result=await form('poa_import');if(!safe()||activeCdc!==expectedCdc||epoch!==expectedEpoch)return;const first=preview.files.flatMap(f=>f.months).sort()[0];files=[];preview=null;if(await load(first)){applyData(currentData());message(`Importazione completata: ${result.rows} attività aggiornate. Mese selezionato: ${label(month)}.`);}}catch(e){if(safe())message(e.message+' Se la connessione si è interrotta, aggiorna l’elenco prima di riprovare.',true);}finally{busy=false;controls();}
 });
}
let showAllSitesInitially=true;
function highlightSites(){
 if(!safe()||!base||activeCdc!=='N157')return;
 const byCode=new Map(base.sites.map(s=>[s.code,s]));
 main().querySelectorAll('.site-card').forEach(card=>{
  const button=card.querySelector('[data-site]'),site=button&&byCode.get(button.dataset.site);if(!site)return;
  const future=isFutureSite(site);card.classList.toggle('site-planned',future);card.classList.toggle('site-operating',!future);
  let badge=card.querySelector('.site-state');if(!badge){badge=document.createElement('span');badge.className='site-state';card.querySelector('.site-code')?.after(badge);}
  const text=future?'Avvio previsto · '+site.start:'Attiva nel periodo';if(badge.textContent!==text)badge.textContent=text;
  badge.classList.toggle('is-planned',future);badge.classList.toggle('is-active',!future);
 });
 if((location.hash.slice(1).split('?')[0]||'home')!=='sites')return;
 const results=document.getElementById('site-results'),select=document.getElementById('site-status');if(!results||!select)return;
 if(showAllSitesInitially){showAllSitesInitially=false;select.value='all';select.dispatchEvent(new Event('change',{bubbles:true}));return highlightSites();}
 let summary=document.getElementById('site-state-summary');if(!summary){summary=document.createElement('div');summary.id='site-state-summary';summary.className='chips site-state-summary';summary.setAttribute('role','group');summary.setAttribute('aria-label','Stato delle sedi');results.before(summary);}
 const upcoming=base.sites.filter(isFutureSite).length,active=base.sites.length-upcoming;
 const options=[['all','Tutte le sedi',base.sites.length],['active','Attive',active],['future','Avvii previsti',upcoming]];
 const html=options.map(([value,name,count])=>`<button class="chip ${select.value===value?'active':''}" data-site-state="${value}" aria-pressed="${select.value===value}">${name} (${count})</button>`).join('');
 if(summary.innerHTML!==html){summary.innerHTML=html;summary.querySelectorAll('[data-site-state]').forEach(button=>button.onclick=()=>{select.value=button.dataset.siteState;select.dispatchEvent(new Event('change',{bubbles:true}));highlightSites();});}
}
const dailyNumber=n=>Number(n).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
function appendDaily(container,result,isStat=false,combined=false){
 if(!container)return;
 let box=container.querySelector('.pres-daily');if(!box){box=document.createElement('div');box.className=(isStat?'stat ':'')+'pres-daily';container.append(box);}
 const basis=result?(result.days?`${result.days} giorni POA · ${label(month)}`:'Somma delle medie dei servizi'):'Nessuna data disponibile nel POA selezionato';
 const html=`<strong>${result?dailyNumber(result.daily):'—'}</strong><span>${combined?'Somma medie':'Media ore'} / giorno POA</span><small>${esc(basis)}</small>`;
 if(box.innerHTML!==html)box.innerHTML=html;
 if(isStat)container.classList.add('pres-daily-stats');
}
function highlightPresidio(){
 if(!safe()||activeCdc!=='N157')return;
 const data=window.N157?.data;if(!data)return;
 const definitions=data.activities.filter(a=>a.codes==='Presidio').map(a=>{
  const row=data.plan.find(p=>p.kind==='Presidio'&&a.sites.includes(p.site)&&p.area===a.area);
  return {a,row,result:dailyPresidio(a.hours,row?.days,month),id:a.area===3?'bags':/extra/i.test(a.task)?'extra':'urban'};
 });
 const route=location.hash.slice(1).split('?')[0];
 if(route==='presidio'){
  main().querySelectorAll('.pres-card').forEach(card=>{const id=card.querySelector('[data-pres-detail]')?.dataset.presDetail;const def=definitions.find(d=>d.id===id);if(def)appendDaily(card.querySelector('.pres-averages'),def.result);});
  const all=definitions.length&&definitions.every(d=>d.result);
  const dayCounts=all?[...new Set(definitions.map(d=>d.result.days))]:[];
  appendDaily(main().querySelector('.stats'),all?{daily:definitions.reduce((s,d)=>s+d.result.daily,0),days:dayCounts.length===1?dayCounts[0]:null}:null,true,dayCounts.length>1);
  const note=main().querySelector('.notice');
  const text='Medie indicative: ore annue ÷ 12 per il mese e ÷ 52 per la settimana. Per il giorno POA: quota mensile ÷ giorni programmati per ciascun servizio nel mese selezionato. Sono monte ore complessivo del servizio, non ore per singolo addetto o turni già assegnati.';
  if(note&&note.textContent!==text)note.textContent=text;
 }
 const detail=document.getElementById('modal-body'),stats=detail?.querySelector('.stats');
 if(stats){const def=definitions.find(d=>d.row&&detail.textContent.includes(d.row.site));if(def){appendDaily(stats,def.result,true);let note=detail.querySelector('.pres-daily-note');if(!note){note=document.createElement('p');note.className='minor pres-daily-note';note.textContent='Media giornaliera indicativa: (ore annue ÷ 12) ÷ giorni POA del mese. Non è la durata di un turno né una quota assegnata alla singola sede.';stats.after(note);}}}
}
const sitesObserver=new MutationObserver(()=>{highlightSites();highlightPresidio();});
const sitesRoot=main();if(sitesRoot)sitesObserver.observe(sitesRoot,{childList:true,subtree:true});
const dailyModal=document.getElementById('modal-body');if(dailyModal)sitesObserver.observe(dailyModal,{childList:true,subtree:true});
function decorate(){
 if(!safe()||!base)return;
 const route=location.hash.slice(1).split('?')[0]||'home';
 highlightSites();highlightPresidio();
 const foot=document.querySelector('.side-foot small');if(foot)foot.textContent='PDA Rev.'+(base.pdaRevision||'03')+' · POA '+label(month);
 const crumb=document.getElementById('breadcrumb');if(crumb&&!crumb.textContent.endsWith(' · '+label(month)))crumb.textContent+=' · '+label(month);
 if(route==='docs'){
  const entry=document.createElement('section');entry.className='document';entry.innerHTML='<div class="doc-copy"><h3>POA mensili</h3><p>Scegli il mese da consultare, carica i piani Excel e visualizza l’archivio.</p></div><a class="btn secondary small" href="#poa">Apri POA mensili</a>';
  const title=main().querySelector('.title-row');if(title)title.after(entry);else main().append(entry);
 }
 if(!['poa','home'].includes(route))return;
 const page=route==='poa'?document.getElementById('poa-page'):main();if(!page||page.querySelector('#poa-month'))return;
 const bar=document.createElement('section');bar.className='poa-monthbar';bar.innerHTML=`<label for="poa-month">Mese da consultare</label><select id="poa-month">${months().map(m=>`<option value="${m}" ${m===month?'selected':''}>${esc(label(m))}</option>`).join('')}</select><span id="poa-month-error" role="alert"></span>`;
 const tag=route==='home'?page.querySelector('.date-tag'):null;const intro=page.querySelector('.lede');if(tag)tag.replaceWith(bar);else if(intro)intro.after(bar);else page.append(bar);
 bar.querySelector('select').onchange=async e=>{const target=e.target.value;e.target.disabled=true;try{if(await load(target))applyData(currentData());}catch(err){bar.querySelector('#poa-month-error').textContent=err.message;e.target.value=month;}finally{e.target.disabled=false;}};
}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-poa-file]');if(!b)return;e.preventDefault();if(!safe())return;const tab=window.open('about:blank','_blank');if(tab)tab.opener=null;try{const r=await api('poa_file',{id:b.dataset.poaFile});if(tab)tab.location=r.url;else window.alert('Consenti l’apertura di nuove schede per scaricare il file.');}catch(err){tab?.close();window.alert(err.message);}});
window.Poa={get monthLabel(){return label(month)},get month(){return month},renderPage,decorate,presidioText(r){return r?`Frequenza ${r.freq}. Giorni: ${r.days}. Fonte: ${r.source}`:'Non presente nel POA selezionato.';},async activate(data,cdc){const expectedEpoch=++epoch;activeCdc=cdc;base=data;busy=false;archive={files:[],rows:[],revision:0,canImport:false};files=[];preview=null;month='2026-12';showAllSitesInitially=true;if(!['N157','N153','N148'].includes(cdc))return data;const result=await api('poa_state',{month});if(!safe()||activeCdc!==cdc||epoch!==expectedEpoch)return data;archive=result;return currentData();}};
