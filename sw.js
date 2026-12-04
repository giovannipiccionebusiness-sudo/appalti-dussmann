'use strict';
const CACHE_PREFIX='appalti-dussmann-shell-';
const CACHE_NAME=CACHE_PREFIX+'v33';
const ROOT=new URL('./',self.location.href);
const SHELL=['./','index.html','style.css?v=33','access.js?v=30','boot.js?v=32','layout.js?v=28','n153.js?v=32','activity-catalog.mjs?v=30','activity-presentation.mjs?v=30','poa.js?v=30','presidio-math.mjs?v=17','poa-core.mjs?v=30','n153-poa.mjs?v=30','activity-catalog.mjs','pwa.js?v=7','logo-dussmann.jpg','app-icon-180.png?v=5','app-icon-192.png?v=5','app-icon-512.png?v=5','app-icon-maskable-512.png?v=5'].map(p=>new URL(p,ROOT).href);
const ASSETS=new Set(SHELL);
// The installation manifest must always be fresh, including for old cached URLs.
const MANIFEST_PATH=new URL('manifest.webmanifest',ROOT).pathname;
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)));
  await self.clients.claim();
 })());
});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 // Only the public shell is cached. Auth, signed URLs and all protected data
 // pass directly to the network. Other apps on the same origin are untouched.
 if(req.method!=='GET'||url.origin!==ROOT.origin||req.headers.has('authorization'))return;
 if(url.pathname===MANIFEST_PATH){event.respondWith(fetch(req,{cache:'no-store'}));return;}
 const isRoot=url.pathname===ROOT.pathname||url.pathname===new URL('index.html',ROOT).pathname;
 if(req.mode==='navigate'&&isRoot){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_NAME);
   try{
    const response=await fetch(req);
    if(response.ok){await cache.put(ROOT.href,response.clone());return response}
    return await cache.match(ROOT.href)||response;
   }catch{return await cache.match(ROOT.href)||new Response('Connessione assente. Riprova quando sei online.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
  })());
  return;
 }
 if(!ASSETS.has(url.href))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME),stored=await cache.match(req);
  if(stored)return stored;
  const response=await fetch(req);
  if(response.ok)await cache.put(req,response.clone());
  return response;
 })());
});
