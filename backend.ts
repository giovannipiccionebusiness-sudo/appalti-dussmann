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
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Metodo non consentito.'},405);
 if(Number(req.headers.get('content-length')||0)>4096)return reply({error:'Richiesta troppo grande.'},413);
 try{
  const raw=await req.text();if(raw.length>4096)return reply({error:'Richiesta troppo grande.'},413);
  const b=JSON.parse(raw);
  const action=b.action;
  if(!['login','me','logout','change_pin','asset','reset_pin'].includes(action))return reply({error:'Operazione non valida.'},400);
  const token=(req.headers.get('authorization')||'').replace(/^Bearer /,'');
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
 }catch{
  return reply({error:'Servizio temporaneamente non disponibile. Riprova tra poco.'},503);
 }
});
