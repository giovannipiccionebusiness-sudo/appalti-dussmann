'use strict';
(() => {
 let pendingInstall=null,waitingWorker=null,refreshRequested=false;
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const dock=document.createElement('div');dock.id='pwa-dock';dock.hidden=standalone();
 dock.innerHTML='<button class="pwa-install" id="pwa-install" type="button"><img src="app-icon-192.png?v=5" width="28" height="28" alt=""><span>Installa app</span></button><button class="pwa-install" id="pwa-update" type="button" hidden>Aggiorna app</button>';
 document.body.append(dock);
 const installButton=document.getElementById('pwa-install'),updateButton=document.getElementById('pwa-update');
 const NOTICE_UNTIL='appalti-install-notice-until',KNOWN_INSTALLED='appalti-installed';
 const reminderDelay=24*60*60*1000;
 let noticeReady=false,dismissedUntil=0,installedHere=false;
 const notice=document.createElement('section');notice.id='pwa-install-notice';notice.hidden=true;
 notice.setAttribute('aria-label','Installazione Appalti Dussmann');notice.setAttribute('aria-live','polite');
 notice.innerHTML='<button class="pwa-notice-close" type="button" aria-label="Chiudi avviso di installazione">×</button><div class="pwa-notice-heading"><img src="app-icon-192.png?v=5" alt="" width="56" height="56"><div><strong>Installa Appalti Dussmann</strong><p>Aggiungi l’app alla schermata Home per aprirla più velocemente.</p></div></div><div class="pwa-notice-actions"><button class="btn" id="pwa-notice-install" type="button">Installa</button><button class="btn secondary" id="pwa-notice-later" type="button">Più tardi</button></div>';
 document.body.append(notice);
 function readSetting(key){try{return localStorage.getItem(key)}catch{return null}}
 function writeSetting(key,value){try{localStorage.setItem(key,value)}catch{}}
 function hideNotice(){notice.hidden=true;document.body.classList.remove('pwa-notice-visible')}
 function dismissNotice(){dismissedUntil=Date.now()+reminderDelay;writeSetting(NOTICE_UNTIL,String(dismissedUntil));hideNotice()}
 function rememberInstalled(){installedHere=true;writeSetting(KNOWN_INSTALLED,'yes');hideNotice()}
 function showNotice(){
  if(!noticeReady||standalone()||installedHere||dismissedUntil>Date.now()||readSetting(KNOWN_INSTALLED)==='yes'||Number(readSetting(NOTICE_UNTIL)||0)>Date.now()||!navigator.onLine||document.visibilityState!=='visible'||document.querySelector('dialog[open]'))return;
  notice.hidden=false;document.body.classList.add('pwa-notice-visible');
 }
 notice.querySelector('.pwa-notice-close').onclick=dismissNotice;
 document.getElementById('pwa-notice-later').onclick=dismissNotice;
 document.getElementById('pwa-notice-install').onclick=()=>{dismissNotice();installButton.onclick()};
 if(standalone())rememberInstalled();
 setTimeout(()=>{noticeReady=true;showNotice()},4000);
 document.addEventListener('visibilitychange',showNotice);
 window.addEventListener('online',showNotice);

 const networkNote=document.createElement('div');networkNote.id='pwa-network';networkNote.setAttribute('role','status');networkNote.setAttribute('aria-live','polite');document.body.append(networkNote);
 const dialog=document.createElement('dialog');dialog.id='pwa-install-dialog';dialog.setAttribute('aria-labelledby','pwa-install-title');
 dialog.innerHTML='<button type="button" class="icon-btn pwa-close" aria-label="Chiudi istruzioni di installazione">×</button><img class="pwa-dialog-icon" src="app-icon-192.png?v=5" alt="Appalti Dussmann" width="80" height="80"><h2 id="pwa-install-title">Appalti Dussmann sul telefono</h2><p id="pwa-instructions"></p><p class="detail-small">L’app si aprirà dalla schermata Home, con la sua icona. Per accedere a sedi e documenti serve una connessione Internet.</p><button class="btn" type="button" id="pwa-guide-close">Ho capito</button>';
 document.body.append(dialog);
 function closeGuide(){dialog.close()}
 dialog.querySelector('.pwa-close').onclick=closeGuide;document.getElementById('pwa-guide-close').onclick=closeGuide;
 function guide(){
  const isApple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const isAndroid=/Android/.test(navigator.userAgent);
  document.getElementById('pwa-instructions').textContent=isApple?'Apri questo indirizzo in Safari. Tocca Condividi, poi Aggiungi alla schermata Home e conferma con Aggiungi.':isAndroid?'Apri questo indirizzo in Chrome. Tocca il menu ⋮ in alto a destra, scegli Aggiungi a schermata Home o Installa app, quindi conferma l’installazione.':'Nel menu del browser cerca Installa Appalti Dussmann oppure Aggiungi a schermata Home. Da smartphone puoi aprire questo stesso indirizzo in Chrome su Android o in Safari su iPhone.';
  if(!dialog.open)dialog.showModal();
 }
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pendingInstall=event;installedHere=false;writeSetting(KNOWN_INSTALLED,'no');if(!standalone())dock.hidden=false;showNotice()});
 installButton.onclick=async()=>{
  if(!pendingInstall){guide();return}
  const prompt=pendingInstall;pendingInstall=null;installButton.disabled=true;
  try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted'){rememberInstalled();installButton.hidden=true;if(!waitingWorker)dock.hidden=true}}
  catch{guide()}finally{installButton.disabled=false}
 };
 window.addEventListener('appinstalled',()=>{rememberInstalled();pendingInstall=null;installButton.hidden=true;if(!waitingWorker)dock.hidden=true;if(dialog.open)dialog.close()});
 function onlineStatus(){networkNote.hidden=navigator.onLine;networkNote.textContent=navigator.onLine?'':'Connessione assente. Per accedere a sedi e documenti serve Internet.'}
 window.addEventListener('online',onlineStatus);window.addEventListener('offline',onlineStatus);onlineStatus();
 function offerUpdate(worker){waitingWorker=worker;updateButton.hidden=false;if(standalone())installButton.hidden=true;dock.hidden=false}
 updateButton.onclick=()=>{if(waitingWorker){refreshRequested=true;updateButton.disabled=true;waitingWorker.postMessage({type:'SKIP_WAITING'})}};
 if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{waitingWorker=null;updateButton.hidden=true;updateButton.disabled=false;dock.hidden=standalone()||installButton.hidden;if(refreshRequested)window.location.reload()});
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
   if(reg.waiting)offerUpdate(reg.waiting);
   reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)offerUpdate(worker)})});
  }).catch(()=>{/* Manual home-screen installation remains available. */});
 }
})();
