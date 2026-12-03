import {renderN153} from './n153.js?v=19';
import './poa.js?v=17';
'use strict';
window.Appalti.start(async(data,cdc)=>{
 if(cdc==='N153'){delete window.N157;renderN153(data);return;}

 if(!window.Appalti.renderApp){
  const {code}=await window.Appalti.api('operational_code');
  if(!window.Appalti.ready)return;
  const script=document.createElement('script');script.textContent=code;
  document.body.append(script);
 }
 const prepared=await window.Poa.activate(data,cdc);
 if(window.Appalti.ready&&window.Appalti.cdc===cdc)window.Appalti.renderApp(prepared,cdc);
});
