# Run this after changing any file: it writes sw.js again, with the list of files and a version made from their contents.
import hashlib,json,glob,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
# kids.html is index.html with only the games for small children: no puzzles of the day, no online play and no links to other pages
import re
h=open('index.html').read()
def swap(a,b,n=1,rx=False):
    global h
    k=len(re.findall(a,h,re.S)) if rx else h.count(a); assert k==n,(a,k)
    h=re.sub(a,lambda m:b,h,flags=re.S) if rx else h.replace(a,b)
swap('<html lang="en-CA">','<!-- Written by update-sw.py from index.html. Change that file, not this one. -->\n<html lang="en-CA" data-kids>')
swap('<title>BenGames</title>','<title>KidGames</title>'); swap(r'<meta name="claude:search"[^>]*>\n','<meta name="description" content="Fourteen 3D games for small children, part of BenGames.">\n',1,True)
swap('content="#e2462c"','content="#5a3aa0"'); swap('manifest.webmanifest','kids.webmanifest'); swap('icons/icon-192.png','icons/kids-192.png'); swap('icons/apple-180.png','icons/kids-180.png'); swap('app-title" content="BenGames"','app-title" content="KidGames"')
swap('<header id="top"><div><h1>BenGames</h1><p>Games in 3D. Play the computer, someone beside you or a friend online.</p>','<header id="top" style="background:#5a3aa0"><div><h1>KidGames</h1><p>Pick a picture and play.</p>')
swap('<button id="online">','<button id="online" hidden>'); swap('<button id="rec">','<button id="rec" hidden>')
swap(r'<section class="band" id="more">.*?</section>\n','',1,True); swap('<section class="band"><h2>Today’s puzzles</h2>','<section class="band" hidden><h2>Today’s puzzles</h2>')
m=re.search(r'<section class="band" id="duo">.*?</section>\n',h,re.S)[0]; swap(m,''); swap('<h2>All games</h2><div id="pick">','<h2>Games</h2><div id="pick" hidden>')
swap('<div id="games"></div>\n','<div id="games"></div>\n'+m.replace('Play together, here','Play together').replace('Two people, one screen. The first ones suit small children.','Two people, one screen.'))
swap(r'<footer>.*?</footer>','<footer>Games save themselves on this device.</footer>',1,True); swap('</style>\n<header','#menu .heart{display:none}#menu{--side:max(16px,4vw)}\n</style>\n<header') if '</style>\n<header' in h else None
swap('<script src="puzzles.js"></script>\n','<script src="puzzles.js"></script>\n<script src="letters.js"></script>\n')
# a phone that already has BenGames can hand this page older copies of the shared files. pwa.js then fetches the new ones and opens the page again; until then, say so
swap('<script src="engine.js"></script>\n','<script src="engine.js"></script>\n<script>if (typeof SMALL === "undefined") document.documentElement.classList.add("old");</script>\n')
swap('</style>\n<header','.old body>*{display:none}.old body::before{content:"Getting ready. This needs internet the first time.";display:block;padding:40vh 24px;text-align:center;font:700 20px Nunito,sans-serif}\n</style>\n<header')
assert 'https://' not in h,'a link out of kids.html'
open('kids.html','w').write(h)
F=sorted(f for f in ['index.html','kids.html','manifest.webmanifest','kids.webmanifest']+glob.glob('*.js')+glob.glob('fonts/*.woff2')+glob.glob('icons/*')+glob.glob('thumbs/*') if f!='sw.js')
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
  e.respondWith(caches.open(HERE).then(c => c.match(r, { ignoreSearch: true })).then(hit => hit || fetch(r).catch(async x => { if (r.mode === 'navigate') { const page = await (await caches.open(HERE)).match(/\\/kids(\\.html)?$/.test(new URL(r.url).pathname) ? 'kids.html' : './'); if (page) return page; } throw x; })));
});
''' % (v, ', '.join("'%s'"%f for f in F))
open('sw.js','w').write(js); print(v,len(F))
