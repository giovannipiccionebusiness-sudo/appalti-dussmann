import {renderN153} from './n153.js?v=34';
import './poa.js?v=30';
'use strict';
window.Appalti.start(async(data,cdc)=>{
 if(['N153','N148'].includes(cdc)){delete window.N157;const prepared=await window.Poa.activate(data,cdc);if(window.Appalti.ready&&window.Appalti.cdc===cdc)renderN153(prepared);return;}
 delete window.N153;

 if(!window.Appalti.renderApp){
  const {code}=await window.Appalti.api('operational_code');
  if(!window.Appalti.ready)return;
  const script=document.createElement('script');script.textContent=code;
  document.body.append(script);
 }
 const prepared=await window.Poa.activate(data,cdc);
 if(window.Appalti.ready&&window.Appalti.cdc===cdc)window.Appalti.renderApp(prepared,cdc);
});
