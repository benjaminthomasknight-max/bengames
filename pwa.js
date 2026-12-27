// BenGames as an app: on its own web address, a phone or computer can install it, and it then works without internet.
{
  // keep a copy of every file on the device (see sw.js). Some places, like claude.ai, don't allow this, and the games play there as usual
  try { if (navigator.serviceWorker && location.protocol === 'https:') keep(navigator.serviceWorker); } catch { }
  function keep(sw) {
    let reg = null, fresh = false; const first = !sw.controller, idle = () => !$('#menu').hidden && !$('#dlg').open && !Net.g;
    // a new version waits until the menu is showing, then the page opens again with it
    const step = () => { if (!idle()) return; if (fresh) { fresh = false; location.reload(); } else if (reg && reg.waiting && sw.controller) reg.waiting.postMessage('switch'); };
    sw.addEventListener('controllerchange', () => { if (first && !fresh && !step.seen) { step.seen = true; return; } fresh = true; step(); });
    sw.register('sw.js').then(r => { reg = r; r.addEventListener('updatefound', () => { const w = r.installing; if (w) w.addEventListener('statechange', step); }); step(); }).catch(() => { });
    addEventListener('hashchange', () => setTimeout(step)); document.addEventListener('visibilitychange', () => { if (!document.hidden && reg) { step(); reg.update().catch(() => { }); } });
  }
  const b = document.getElementById('install'); let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; });
  addEventListener('appinstalled', () => { ask = null; b.hidden = true; });
  b.onclick = async () => { const e = ask; ask = null; b.hidden = true; if (e) try { await e.prompt(); } catch { } };
  // an installed copy asks the device not to clear its saved games when space runs low
  try { if (matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch { }
}
