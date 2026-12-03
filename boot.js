'use strict';
window.Appalti.start(async(data,cdc)=>{
 if(!window.Appalti.renderApp){
  const {url}=await window.Appalti.api('asset',{cdc:'N157',filename:'app.js'});
  const r=await fetch(url,{cache:'no-store'});
  if(!r.ok)throw Error('Impossibile caricare lo spazio operativo. Riprova.');
  const code=await r.text();
  if(!window.Appalti.ready)return;
  const script=document.createElement('script');script.textContent=code;
  document.body.append(script);
 }
 if(window.Appalti.ready)window.Appalti.renderApp(data,cdc);
});
