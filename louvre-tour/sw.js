// Offline cache for the Louvre tour. Bump VERSION when files change.
const VERSION='louvre-tour-v4';
const CORE=['./','index.html','stops.json','opencv.js','manifest.json','icon-180.png','icon-512.png','media.json','config.json','media/demo-anim.mp4','media/demo-voice.mp3','media/demo.vtt'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(CORE.map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

// A response is only cached if it is a real, complete file: museum / café Wi-Fi login pages
// often answer 200 with an HTML page, or redirect, and must never replace the app's files.
function good(req,r){
  if(!r||!r.ok||r.status!==200||r.redirected||r.type==='opaque') return false;
  const ct=(r.headers.get('content-type')||'').toLowerCase(), p=new URL(req.url).pathname;
  if(/\.json$/.test(p)) return ct.includes('json');
  if(/\.js$/.test(p)) return ct.includes('javascript');
  if(/\.(png|mp4|mp3|vtt)$/.test(p)) return !ct.includes('html');
  return true;
}
const timeout=(ms)=>new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms));

self.addEventListener('fetch',e=>{
  const req=e.request, u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==location.origin) return;
  // Range requests (Safari video/audio) go straight to the network; offline media lives in the app's own storage.
  if(req.headers.has('range')) return;
  // opencv.js is large and never changes: cache first.
  if(u.pathname.endsWith('opencv.js')){e.respondWith(caches.match(req).then(r=>r||fetch(req).then(r=>{if(good(req,r)){const cp=r.clone();caches.open(VERSION).then(c=>c.put(req,cp))}return r})));return}
  // Everything else: try the network for 3 s (so updates arrive), otherwise use the saved copy.
  e.respondWith((async()=>{
    const cached=await caches.match(req,{ignoreSearch:true});
    try{
      const r=await Promise.race([fetch(req),timeout(cached?3000:15000)]);
      if(good(req,r)){const cp=r.clone(); caches.open(VERSION).then(c=>c.put(req,cp)); return r}
      return cached||r;
    }catch(err){ if(cached) return cached; throw err }
  })());
});
