'use strict';
(() => {
 let pendingInstall=null,waitingWorker=null,refreshRequested=false;
 const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const dock=document.createElement('div');dock.id='pwa-dock';dock.hidden=standalone();
 dock.innerHTML='<button class="pwa-install" id="pwa-install" type="button"><img src="app-icon-192.png?v=5" width="28" height="28" alt=""><span>Installa app</span></button><button class="pwa-install" id="pwa-update" type="button" hidden>Aggiorna app</button>';
 document.body.append(dock);
 const installButton=document.getElementById('pwa-install'),updateButton=document.getElementById('pwa-update');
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
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pendingInstall=event;if(!standalone())dock.hidden=false});
 installButton.onclick=async()=>{
  if(!pendingInstall){guide();return}
  const prompt=pendingInstall;pendingInstall=null;installButton.disabled=true;
  try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted'){installButton.hidden=true;if(!waitingWorker)dock.hidden=true}}
  catch{guide()}finally{installButton.disabled=false}
 };
 window.addEventListener('appinstalled',()=>{pendingInstall=null;installButton.hidden=true;if(!waitingWorker)dock.hidden=true;if(dialog.open)dialog.close()});
 function onlineStatus(){networkNote.hidden=navigator.onLine;networkNote.textContent=navigator.onLine?'':'Connessione assente. Per accedere a sedi e documenti serve Internet.'}
 window.addEventListener('online',onlineStatus);window.addEventListener('offline',onlineStatus);onlineStatus();
 function offerUpdate(worker){waitingWorker=worker;updateButton.hidden=false;if(standalone())installButton.hidden=true;dock.hidden=false}
 updateButton.onclick=()=>{if(waitingWorker){refreshRequested=true;updateButton.disabled=true;waitingWorker.postMessage({type:'SKIP_WAITING'})}};
 if('serviceWorker' in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(refreshRequested)window.location.reload()});
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
   if(reg.waiting)offerUpdate(reg.waiting);
   reg.addEventListener('updatefound',()=>{const worker=reg.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)offerUpdate(worker)})});
  }).catch(()=>{/* Manual home-screen installation remains available. */});
 }
})();
