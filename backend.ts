import {alignN153Rows} from './n153-poa.mjs';
import * as XLSX from './xlsx.mjs';
import {parsePoa,assertWorkbookSize,alignRows} from './poa-core.mjs';
import {operationalCode} from './operational.js'; // private deployment bundle, never public Git
const base = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const allowedOrigin = 'https://giovannipiccionebusiness-sudo.github.io';
const headers = {'Access-Control-Allow-Origin':allowedOrigin,'Access-Control-Allow-Headers':'content-type, authorization, apikey','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin','Content-Type':'application/json'};
const serviceHeaders = {'Authorization':`Bearer ${key}`,'apikey':key,'Content-Type':'application/json'};
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers});}
async function rpc(action:string,payload:unknown){
 const r=await fetch(`${base}/rest/v1/rpc/n157_access`,{method:'POST',headers:serviceHeaders,body:JSON.stringify({p_action:action,p_payload:payload})});
 if(!r.ok)throw Error('Database operation failed');
 return await r.json();
}
async function poa(action:string,payload:unknown){
 const r=await fetch(`${base}/rest/v1/rpc/n157_poa`,{method:'POST',headers:serviceHeaders,body:JSON.stringify({p_action:action,p_payload:payload})});
 if(!r.ok)throw Error('Operazione POA non riuscita. Ripeti l’anteprima.');return await r.json();
}
async function stored(path:string){const r=await fetch(`${base}/storage/v1/object/appalti-riservati/${path}`,{headers:serviceHeaders});if(!r.ok)throw Error('Documento di riferimento non disponibile.');return r;}
async function uploadRequest(req:Request,token:string){
 if(Number(req.headers.get('content-length')||0)>31*1024*1024)return reply({error:'Massimo 30 MB per caricamento.'},413);
 const chunks:Uint8Array[]=[];let size=0;const reader=req.body!.getReader();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>31*1024*1024){await reader.cancel();return reply({error:'Massimo 30 MB per caricamento.'},413);}chunks.push(value);}
 const combined=new Uint8Array(size);let offset=0;for(const c of chunks){combined.set(c,offset);offset+=c.length;}
 const form=await new Response(combined,{headers:{'Content-Type':req.headers.get('content-type')!}}).formData(),action=form.get('action');
 const cdc=String(form.get('cdc')||'N157');
 const auth=await poa('authorize',{token,cdc});if(auth.error)return reply(auth,auth.status||403);
 if(!['poa_preview','poa_import'].includes(String(action)))return reply({error:'Operazione non valida.'},400);
 const files=form.getAll('files');if(!files.length||files.length>12)return reply({error:'Seleziona da 1 a 12 file Excel.'},400);
 const refAsset=await rpc('asset',{token,cdc,filename:'poa.xlsx'}),dataAsset=await rpc('asset',{token,cdc,filename:'data.json'});if(refAsset.error||dataAsset.error)throw Error('Documenti di riferimento non disponibili.');
 const refBytes=new Uint8Array(await (await stored(refAsset.path)).arrayBuffer());
 const reference=parsePoa(XLSX.read(refBytes,{type:'array',sheetRows:20001}),XLSX,'poa.xlsx');
 const data=await (await stored(dataAsset.path)).json();
 const state=await poa('state',{token,cdc,month:'all'});if(state.error)return reply(state,state.status||400);
 const batches:any[]=[],seen=new Set(),existing=new Map(state.rows.map((r:any)=>[r.month+'|'+r.key,r]));let conflicts=0,total=0;
 for(const entry of files){
  if(!(entry instanceof File)||! /\.(xlsx|xls)$/i.test(entry.name))return reply({error:'Sono ammessi solo file Excel .xlsx e .xls.'},400);
  total+=entry.size;if(total>30*1024*1024)throw Error('Massimo 30 MB per caricamento.');
  const bytes=new Uint8Array(await entry.arrayBuffer());assertWorkbookSize(bytes);
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(seen.has(sha256)||state.files.some((f:any)=>f.sha256===sha256))throw Error('File già caricato o duplicato nella selezione: '+entry.name);seen.add(sha256);
  const parsed=parsePoa(XLSX.read(bytes,{type:'array',sheetRows:20001,cellFormula:false,cellHTML:false}),XLSX,entry.name);
  parsed.rows=['N153','N148'].includes(cdc)?alignN153Rows(data,reference.rows,parsed.rows):alignRows(data,reference.rows,parsed.rows);
  for(const r of parsed.rows){const k=r.month+'|'+r.key,old:any=existing.get(k);if(old&&JSON.stringify([old.freq,old.days,old.weekDays??null,old.variants??null])!==JSON.stringify([r.freq,r.days,r.weekDays??null,r.variants??null]))conflicts++;existing.set(k,r);}
  batches.push({...parsed,sourceCount:parsed.rows.reduce((n:any,r:any)=>n+(r.variants?.length||1),0),id:crypto.randomUUID(),sha256,bytes});
 }
 if(action==='poa_preview')return reply({revision:state.revision,conflicts,files:batches.map(({bytes,rows,...b})=>({...b,count:rows.reduce((n:any,r:any)=>n+(r.variants?.length||1),0),sites:new Set(rows.map((r:any)=>r.site)).size,sample:rows.slice(0,8)}))});
 if(Number(form.get('revision'))!==state.revision)return reply({error:'L’archivio è cambiato. Ripeti l’anteprima.'},409);
 const replace=form.get('replace')==='true';if(conflicts&&!replace)return reply({error:'Conferma la sostituzione delle attività già presenti.'},409);
 // Immutable originals are uploaded before the atomic database commit. On an
 // uncertain commit result never delete objects: a successful commit may exist.
  for(const b of batches){b.path=cdc+'/poa/'+b.id+(b.filename.toLowerCase().endsWith('.xls')?'.xls':'.xlsx');const r=await fetch(`${base}/storage/v1/object/appalti-riservati/${b.path}`,{method:'POST',headers:{...serviceHeaders,'Content-Type':'application/octet-stream'},body:b.bytes});if(!r.ok)throw Error('Caricamento Excel non riuscito. Nessuna frequenza aggiornata.');}
  const result=await poa('commit',{token,cdc,revision:state.revision,replace,files:batches.map(({bytes,ignored,...b})=>b)});
  if(result.error){throw Error(result.error);}return reply(result);
}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Metodo non consentito.'},405);
 const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
 try{
  if(req.headers.get('content-type')?.startsWith('multipart/form-data'))return await uploadRequest(req,token);
  if(Number(req.headers.get('content-length')||0)>4096)return reply({error:'Richiesta troppo grande.'},413);
  const raw=await req.text();if(raw.length>4096)return reply({error:'Richiesta troppo grande.'},413);
  const b=JSON.parse(raw);
  const action=b.action;
  if(action==='poa_state'){const r=await poa('state',{token,cdc:b.cdc,month:b.month});return reply(r,r.status||200);}
  if(action==='poa_file'){const r=await poa('file',{token,cdc:b.cdc,id:b.id});if(r.error)return reply(r,r.status||400);if(!r.path)return reply({error:'File non disponibile.'},404);const signed=await fetch(`${base}/storage/v1/object/sign/appalti-riservati/${r.path}`,{method:'POST',headers:serviceHeaders,body:JSON.stringify({expiresIn:120})});if(!signed.ok)throw Error('File non disponibile.');return reply({url:base+'/storage/v1'+(await signed.json()).signedURL});}
  if(action==='operational_code'){const r=await rpc('asset',{token,cdc:'N157',filename:'app.js'});return r.error?reply(r,r.status||400):reply({code:operationalCode});}
  if(!['login','me','logout','change_pin','asset','reset_pin'].includes(action))return reply({error:'Operazione non valida.'},400);
  let payload:Record<string,unknown>={token};
  if(action==='login'){
   if(typeof b.user!=='string'||typeof b.pin!=='string'||!/^\d{8,12}$/.test(b.pin))return reply({error:'Nome o PIN non valido.'},401);
   const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('n157-login:'+ip));
   payload={user:b.user,pin:b.pin,ip:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')};
  }
  if(action==='change_pin')payload.pin=b.pin;
  if(action==='reset_pin')payload.user=b.user;
  if(action==='asset')Object.assign(payload,{cdc:b.cdc,filename:b.filename});

  const result=await rpc(action,payload);
  if(result.error)return reply({error:result.error},result.status||400);
  if(action==='asset'){
   const signed=await fetch(`${base}/storage/v1/object/sign/appalti-riservati/${result.path}`,{method:'POST',headers:serviceHeaders,body:JSON.stringify({expiresIn:120})});
   if(!signed.ok)throw Error('Document unavailable');
   const data=await signed.json();
   return reply({url:base+'/storage/v1'+data.signedURL,filename:result.filename,mime:result.mime});
  }
  return reply(result);
 }catch(e){
  const isUpload=req.headers.get('content-type')?.startsWith('multipart/form-data');
  return reply({error:e instanceof Error&&isUpload?e.message:'Servizio temporaneamente non disponibile. Riprova tra poco.'},isUpload?400:503);
 }
});
