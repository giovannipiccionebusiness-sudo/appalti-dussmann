'use strict';
(() => {
 const mobile=window.matchMedia('(max-width: 760px)');
 const labels={'site-area':'Zona','site-status':'Stato delle sedi','activity-type':'Tipo di attività'};
 const placeholders={'n153-global-search':'Cerca sedi o attività…','site-search':'Cerca una sede…','activity-search':'Cerca un’attività…','global-search':'Cerca sedi o attività…'};
 let scheduled=false;
 function refresh(){
  scheduled=false;
  document.querySelectorAll('.select-wrap select, #cdc-select').forEach(select=>{
   let control=select.parentElement;
   if(!control.classList.contains('select-control')){
    const parent=control;
    control=document.createElement('span');control.className='select-control';
    select.before(control);control.append(select);
    const value=document.createElement('span');value.className='select-value';value.setAttribute('aria-hidden','true');control.append(value);
    if(labels[select.id]){
     const label=document.createElement('span');label.className='filter-label';label.textContent=labels[select.id];parent.prepend(label);
    }
   }
   const value=control.querySelector('.select-value');
   const text=select.selectedOptions[0]?.textContent||'';
   if(value.textContent!==text)value.textContent=text;
  });
  Object.entries(placeholders).forEach(([id,shortText])=>{
   const input=document.getElementById(id);if(!input)return;
   if(!input.dataset.fullPlaceholder)input.dataset.fullPlaceholder=input.getAttribute('placeholder')||'';
   const text=mobile.matches?shortText:input.dataset.fullPlaceholder;
   if(input.getAttribute('placeholder')!==text)input.setAttribute('placeholder',text);
  });
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(refresh)}}
 document.addEventListener('change',event=>{if(event.target.matches('.select-wrap select, #cdc-select'))refresh()},true);
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});
 mobile.addEventListener('change',schedule);
 refresh();
})();
