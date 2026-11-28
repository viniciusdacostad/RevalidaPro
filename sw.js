const V="rp-d8931c9d24";const FILES=["./", "index.html", "manifest.webmanifest", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "data/plataforma.json", "data/prescricoes.json", "data/referencias.json", "data/verbetes.json", "temas/ap.html", "temas/ap.json", "temas/bil.html", "temas/bil.json", "temas/div.html", "temas/div.json", "temas/dm.html", "temas/dm.json", "temas/has.html", "temas/has.json", "temas/hep.html", "temas/hep.json", "temas/hiv.html", "temas/hiv.json", "temas/pan.html", "temas/pan.json", "temas/pe.html", "temas/pe.json", "temas/tb.html", "temas/tb.json", "temas/trauma.html", "temas/trauma.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(u.origin!==location.origin){e.respondWith(caches.open(V+"-ext").then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==="opaque")c.put(r,res.clone());return res;}).catch(()=>m))));return;}
  if(r.mode==="navigate"){e.respondWith(fetch(r).then(res=>{caches.open(V).then(c=>c.put("index.html",res.clone()));return res;}).catch(()=>caches.match("index.html")));return;}
  e.respondWith(caches.match(r,{ignoreSearch:true}).then(m=>m||fetch(r).then(res=>{if(res.ok)caches.open(V).then(c=>c.put(r,res.clone()));return res;})));
});
