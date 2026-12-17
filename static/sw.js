const prefix=`drapefree:${self.registration.scope}:`
const version=`${prefix}__VERSION__`
const entries=/*ASSETS*/[]
const local=path=>new URL(path,self.registration.scope).href
const known=new Set(entries.map(([path])=>local(path)))
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 let count=0
 try{
  for(const [path,expected] of entries){
   const url=local(path)
   const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'})
   if(!response.ok)throw Error(`Cannot cache ${path}`)
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer()))
   if(Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')!==expected)throw Error(`Integrity error: ${path}`)
   await cache.put(url,response)
   count++
   for(const client of await self.clients.matchAll({includeUncontrolled:true}))client.postMessage({progress:Math.round(count/entries.length*100)})
  }
 }catch(e){await caches.delete(version);throw e}
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return
 const url=new URL(event.request.url)
 if(url.pathname===new URL(self.registration.scope).pathname)url.pathname+='index.html'
 if(!known.has(url.href))return
 event.respondWith(caches.open(version).then(cache=>cache.match(url.href)).then(response=>response||fetch(event.request)))
})
