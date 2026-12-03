import './poa.js?v=10';
'use strict';
window.Appalti.start(async(data,cdc)=>{
 if(!window.Appalti.renderApp){
  const {code}=await window.Appalti.api('operational_code');
  if(!window.Appalti.ready)return;
  const script=document.createElement('script');script.textContent=code;
  document.body.append(script);
 }
 const prepared=await window.Poa.activate(data,cdc);
 if(window.Appalti.ready)window.Appalti.renderApp(prepared,cdc);
});
