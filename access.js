'use strict';
(() => {
 const endpoint='https://dpbiyrhkpgvqwbneorll.supabase.co/functions/v1/appalti-access';
 const names={donato:'Donato Perrone',sergio:'Sergio Cesano',sara:'Sara La Cordara',giovanni:'Giovanni Piccione'};
 const cdcs={N157:'Unisalento',N153:'Corte d’Appello Lecce',N148:'ENAV Brindisi'};
 let token=sessionStorage.getItem('appalti-token')||'',user=null,cdc='N157',onReady;
 let generation=0;
 const root=document.getElementById('access-root');
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function clear(){generation++;token='';user=null;window.Appalti.ready=false;sessionStorage.removeItem('appalti-token');document.body.classList.add('locked');document.getElementById('main').replaceChildren();document.getElementById('modal').close();}
 async function api(action,data={}){
  const multipart=data instanceof FormData;if(multipart)data.set('action',action);
  const r=await fetch(endpoint,{method:'POST',headers:{...(!multipart?{'Content-Type':'application/json'}:{}),...(token?{'Authorization':'Bearer '+token}:{})},body:multipart?data:JSON.stringify({action,...data}),cache:'no-store'});
  let result;try{result=await r.json()}catch{throw Error('Servizio non disponibile. Riprova tra poco.')}
  if(!r.ok){if(r.status===401&&action!=='login'){clear();login(result.error)}throw Error(result.error||'Operazione non riuscita.')}
  return result;
 }
 function frame(title,sub,content){root.hidden=false;root.innerHTML=`<section class="access-card"><img class="access-mark" src="app-icon-192.png?v=5" alt="Appalti Dussmann" width="64" height="64"><p class="eyebrow">Servizi Dussmann · Appalti</p><h1>${title}</h1><p>${sub}</p>${content}</section>`;}
 function error(message){const el=document.getElementById('access-error');if(el)el.textContent=message;}
 function login(message=''){
  document.body.classList.add('locked');
  frame('Il tuo spazio operativo','Seleziona il tuo nome e inserisci il PIN personale.',`<form id="login-form"><label for="login-user">Utente</label><select id="login-user" required><option value="">Seleziona il tuo nome</option>${Object.entries(names).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select><label for="login-pin">PIN personale</label><input id="login-pin" type="password" inputmode="numeric" autocomplete="current-password" pattern="[0-9]{8,12}" minlength="8" maxlength="12" required><p class="access-error" id="access-error" role="alert">${escape(message)}</p><button class="btn" type="submit">Accedi</button><p class="minor">PIN da 8 a 12 cifre. Se lo hai dimenticato, contatta Giovanni.</p></form>`);
  document.getElementById('login-form').onsubmit=async e=>{
   e.preventDefault();const button=e.submitter;button.disabled=true;error('');
   try{
    const result=await api('login',{user:document.getElementById('login-user').value,pin:document.getElementById('login-pin').value});
    token=result.token;user=result.user;sessionStorage.setItem('appalti-token',token);
    if(user.mustChange)changePin(true);else await activate();
   }catch(e){error(e.message)}finally{button.disabled=false}
  };
 }
 function changePin(required=false){
  window.Appalti.ready=false;document.body.classList.add('locked');document.getElementById('modal').close();
  frame(required?'Scegli il tuo PIN':'Cambia PIN',required?'Al primo accesso sostituisci il PIN temporaneo con uno che conosci solo tu.':'Il nuovo PIN sostituirà quello attuale sugli altri dispositivi.',`<form id="pin-form"><label for="new-pin">Nuovo PIN · da 8 a 12 cifre</label><input id="new-pin" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{8,12}" minlength="8" maxlength="12" required><label for="confirm-pin">Ripeti il nuovo PIN</label><input id="confirm-pin" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{8,12}" minlength="8" maxlength="12" required><p class="access-error" id="access-error" role="alert"></p><button class="btn" type="submit">Salva PIN ed entra</button><button class="btn secondary" type="button" id="cancel-pin">${required?'Esci':'Annulla'}</button></form>`);
  document.getElementById('cancel-pin').onclick=required?logout:activate;
  document.getElementById('pin-form').onsubmit=async e=>{
   e.preventDefault();const pin=document.getElementById('new-pin').value;
   if(pin!==document.getElementById('confirm-pin').value){error('I due PIN non coincidono.');return}
   e.submitter.disabled=true;error('');
   try{await api('change_pin',{pin});user.mustChange=false;await activate()}catch(err){error(err.message);e.submitter.disabled=false}
  };
 }
 function shell(){
  document.querySelector('.brand').innerHTML=`<img class="brand-symbol" src="logo-dussmann.jpg" alt="Dussmann" width="44" height="44"><span>${cdc}<small>${escape(cdcs[cdc])}</small></span>`;
  document.querySelector('.side-foot').innerHTML=`<span class="pill">CDC ${cdc}</span><p>${escape(cdcs[cdc])}<br>Servizi di pulizia</p><small>${cdc==='N157'?'PDA Rev.03 · POA dicembre 2026':'Documenti in attesa di caricamento'}</small>`;
  document.querySelector('.header-right').innerHTML=`<label class="cdc-label">CDC <select id="cdc-select" aria-label="CDC da consultare">${user.cdcs.map(c=>`<option value="${c}" ${c===cdc?'selected':''}>${c} · ${escape(cdcs[c])}</option>`).join('')}</select></label><span class="user-name">${escape(user.name)}</span><button class="btn secondary small" id="account-button">Account</button><button class="btn secondary small" id="logout-button">Esci</button>`;
  document.getElementById('cdc-select').onchange=async e=>{cdc=e.target.value;await activate()};
  document.getElementById('account-button').onclick=account;
  document.getElementById('logout-button').onclick=logout;
  document.querySelector('footer').innerHTML=`${cdc} · ${escape(cdcs[cdc])}<span>Consultazione con PIN personale</span>`;
  document.title=cdc+' · '+cdcs[cdc]+' | Servizi e sedi';
 }
 async function activate(){
  const current=++generation;window.Appalti.ready=false;
  if(!user.cdcs.includes(cdc))cdc=user.cdcs[0];
  shell();root.hidden=true;document.body.classList.remove('locked');
  const main=document.getElementById('main');main.innerHTML='<p>Caricamento dei dati riservati…</p>';
  try{
   let data=null;
   if(['N157','N153','N148'].includes(cdc)){
    const {url}=await api('asset',{cdc,filename:'data.json'});
    const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('Dati non disponibili. Riprova.');data=await r.json();
   }
   if(current!==generation)return;
   window.Appalti.ready=true;await onReady(data,cdc);
  }catch(e){if(current!==generation)return;if(!token)return;main.replaceChildren();const p=document.createElement('p');p.textContent=e.message;main.append(p);const b=document.createElement('button');b.className='btn';b.textContent='Riprova';b.onclick=activate;main.append(b)}
 }
 async function logout(){try{await api('logout')}catch{}clear();login();}
 async function account(){
  const modal=document.getElementById('modal');document.getElementById('modal-body').innerHTML=`<h2 class="modal-title">${escape(user.name)}</h2><p>CDC abilitati: ${user.cdcs.join(', ')}</p><div class="actions"><button class="btn" id="change-pin-button">Cambia il mio PIN</button></div>${user.id==='giovanni'?'<hr><h3>Ripristina il PIN di un collega</h3><p class="detail-small">Il nuovo PIN sarà temporaneo. Il collega dovrà cambiarlo al primo accesso.</p><div class="actions"><button class="btn secondary" data-reset-user="donato">Donato Perrone</button><button class="btn secondary" data-reset-user="sergio">Sergio Cesano</button><button class="btn secondary" data-reset-user="sara">Sara La Cordara</button></div><p id="reset-result" role="status"></p>':''}`;
  modal.showModal();document.getElementById('change-pin-button').onclick=()=>changePin(false);
  document.querySelectorAll('[data-reset-user]').forEach(b=>b.onclick=async()=>{
   b.disabled=true;const el=document.getElementById('reset-result');el.textContent='';
   try{const r=await api('reset_pin',{user:b.dataset.resetUser});el.textContent=`${names[b.dataset.resetUser]} · PIN temporaneo: ${r.pin}. Comunicalo solo al collega interessato.`}catch(e){el.textContent=e.message}finally{b.disabled=false}
  });
 }
 document.addEventListener('click',async e=>{
  const a=e.target.closest('a[data-file]');if(!a)return;e.preventDefault();if(!window.Appalti.ready)return;
  const tab=window.open('about:blank','_blank');if(tab)tab.opener=null;
  try{const {url}=await api('asset',{cdc,filename:a.dataset.file});if(tab)tab.location=url+'&download='+encodeURIComponent(a.dataset.file);else{const link=document.createElement('a');link.href=url+'&download='+encodeURIComponent(a.dataset.file);link.textContent='Apri il documento';link.target='_blank';link.rel='noopener';const p=document.getElementById('modal-body');p.replaceChildren(link);if(!document.getElementById('modal').open)document.getElementById('modal').showModal()}}
  catch(err){if(tab)tab.close();window.alert(err.message)}
 },true);
 window.Appalti={ready:false,api,get user(){return user},get cdc(){return cdc},async start(callback){onReady=callback;if(!token){login();return}try{user=(await api('me')).user;if(user.mustChange)changePin(true);else await activate()}catch(e){clear();login(e.message)}},asset:filename=>api('asset',{cdc,filename})};
})();
