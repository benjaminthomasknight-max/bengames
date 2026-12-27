# Run this after changing any file: it writes sw.js again, with the list of files and a version made from their contents.
import hashlib,json,glob,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
F=sorted(f for f in ['index.html','manifest.webmanifest']+glob.glob('*.js')+glob.glob('fonts/*.woff2')+glob.glob('icons/*')+glob.glob('thumbs/*') if f!='sw.js')
v=hashlib.sha256(b''.join(open(f,'rb').read() for f in F)).hexdigest()[:10]
js='''// Keeps a copy of BenGames on the device, so an installed copy opens at once and works without internet.
// Written by update-sw.py, which gives VERSION a new value when any file changes. Devices then fetch everything again in the background,
// and pwa.js switches over while the menu is showing, never in the middle of a game.
const VERSION = '%s', NAME = 'bengames-files-', HERE = NAME + VERSION;
const FILES = ['./', %s];
self.addEventListener('install', e => e.waitUntil(caches.open(HERE).then(c => Promise.all(FILES.map(async f => { const r = await fetch(f + '?v=' + VERSION, { cache: 'reload' }); if (!r.ok) throw Error(f); await c.put(f, r); })))));
self.addEventListener('message', e => { if (e.data === 'switch') self.skipWaiting(); });
// clear older copies. Other pages can share this address, so touch nothing but our own
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith(NAME) && k !== HERE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(HERE).then(c => c.match(r, { ignoreSearch: true })).then(hit => hit || fetch(r).catch(async x => { if (r.mode === 'navigate') { const page = await (await caches.open(HERE)).match('./'); if (page) return page; } throw x; })));
});
''' % (v, ', '.join("'%s'"%f for f in F))
open('sw.js','w').write(js); print(v,len(F))
