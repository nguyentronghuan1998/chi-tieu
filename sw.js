/* Giữ trang để mở khi mất mạng và nhận bản mới. Không đụng tới sổ (kho "so-chi-tieu").
   Trang được cất trong IndexedDB riêng, không dùng Cache Storage, vì các app khác cùng địa chỉ github.io có thể dọn sạch Cache Storage. */
const BAN='1.3';
const db=()=>new Promise((ok,no)=>{const q=indexedDB.open('so-chi-tieu-trang',1);q.onupgradeneeded=()=>q.result.createObjectStore('trang');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const act=async(mode,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('trang',mode),q=f(t.objectStore('trang'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
// chỉ nhận trang đúng bản này, vì máy chủ có thể trả sw.js mới kèm trang cũ
const fetchPage=async()=>{const r=await fetch('./index.html?ban='+encodeURIComponent(BAN),{cache:'reload'});if(!r.ok)throw Error('http '+r.status);const t=await r.text();if(!t.includes('<meta name="ban" content="'+BAN+'">'))throw Error('trang chưa đúng bản');return t};
const store=t=>act('readwrite',s=>s.put(t,BAN));
const page=t=>new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8'}});
self.addEventListener('install',e=>e.waitUntil(fetchPage().then(store).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await act('readwrite',s=>{const q=s.getAllKeys();q.onsuccess=()=>q.result.forEach(k=>{if(k!==BAN)s.delete(k)})});await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
  if(e.request.mode!=='navigate'||!e.request.url.startsWith(self.registration.scope))return;
  e.respondWith((async()=>{const t=await act('readonly',s=>s.get(BAN)).catch(()=>null);if(t)return page(t);
    const r=await fetch(e.request);if(r.ok)e.waitUntil(fetchPage().then(store).catch(()=>{}));return r})());
});
self.addEventListener('message',e=>{if(e.data==='ban')e.ports[0]?.postMessage(BAN)});
