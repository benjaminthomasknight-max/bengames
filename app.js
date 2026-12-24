// The shell: menu, game screen, saving, undo, input
const G = {
  g: null, S: null, ui: {}, opt: {}, keep: {}, hist: [], i: 0, busy: false, done: false, me: 0, portrait: false, sec: 0, run: 0, timers: new Set(),
  get root() { return Stage.root; }, get them() { return this.opt.mode === 'online' ? Net.them || 'Your friend' : 'Computer'; },
  save() { if (this.g && !this.g.live && this.opt.mode !== 'online') { const c = Math.max(0, Math.min(this.i, this.hist.length - 120)); store.set('game.' + this.g.id, { opt: this.opt, hist: this.hist.slice(c, c + 120), i: this.i - c, sec: this.sec, over: this.done }); } },
  later(f, ms) { const r = this.run, t = setTimeout(() => { this.timers.delete(t); if (r === this.run) f(); }, calm ? ms * .6 : ms); this.timers.add(t); },
  wait(ms) { const r = this.run; return new Promise(ok => setTimeout(() => ok(r === this.run), ms)); },
  stop() { this.run++; this.timers.forEach(clearTimeout); this.timers.clear(); this.busy = false; },
  commit(S, o = {}) {
    const net = this.opt.mode === 'online'; if (net) { if (!o.remote) Net.push(S); o = { wall: 1 }; }
    if (o.wall) { this.hist = [S]; this.i = 0; } else { this.hist.length = this.i + 1; this.hist.push(S); if (this.hist.length > 240) this.hist.shift(); this.i = this.hist.length - 1; }
    this.S = S; this.ui = {}; this.settle(true);
  },
  settle(fresh) { // draw the current state, then find out whose move it is
    const net = this.opt.mode === 'online', r = (net && Net.result()) || this.g.result(this.S, this), was = this.done; this.done = !!r; this.draw(); this.save();
    if (r) { this.busy = false; if (fresh && !was) this.finish(r); this.banner(r); } else { this.banner(null); if (this.g.auto) this.g.auto(this); }
    this.hud();
  },
  finish(r) { const k = 'stat.' + this.g.id, s = store.get(k) || { p: 0, w: 0 }; s.p++; if (r.win) s.w++; if (r.best !== undefined) best(this.g.id, r.best); store.set(k, s); this.later(() => { if (r.win) { Sound.win(); Stage.party(); } else if (r.win === false) Sound.lose(); }, 350); },
  draw(S = this.S, now) { if (!this.g || this.g.live || !S) return; const v = this.g.view, nv = typeof v === 'function' ? v.call(this.g, this) : v, k = JSON.stringify(nv) + this.portrait; if (k !== this.vk) { this.vk = k; const t = nv.tilt || this.g.tilt || 55; Stage.setView({ ...nv, tilt: this.portrait && this.g.id !== 'fluid' ? Math.min(78, t + 13) : t }); } Stage.sync(this.g.draw(S, this).filter(Boolean), now); if (this.fk) { const e = Stage.objs.get(this.fk); Stage.mark(e ? e.it : null); } this.hud(); },
  undo(d) { if (!this.canUndo(d)) return; this.stop(); let i = this.i + d; const g = this.g; if (g.rest) while (i > 0 && i < this.hist.length - 1 && !g.rest(this.hist[i], this)) i += d; if (g.rest && !g.rest(this.hist[i], this) && d < 0 && i === 0) { } this.i = i; this.S = this.hist[i]; this.ui = {}; Sound.tap(); this.settle(); },
  canUndo(d) { const j = this.i + d; if (!this.g || this.opt.mode === 'online' || this.g.noUndo || this.g.live || j < 0 || j >= this.hist.length) return false; if (d < 0 && this.g.rest) { for (let i = j; i >= 0; i--) if (this.g.rest(this.hist[i], this)) return true; return false; } return true; },
  flash(t) { const e = $('#flash'); e.textContent = t; e.classList.add('on'); clearTimeout(this.ft); this.ft = setTimeout(() => e.classList.remove('on'), 2200); $('#live').textContent = t; },
  status(t) { if (t !== this.st) { this.st = t; $('#status').textContent = t; } },
  hud() {
    if (!this.g) return; const g = this.g; const net = this.opt.mode === 'online' && !g.live; if (!g.live && !this.S) return; $('#undo').hidden = $('#redo').hidden = !!(g.noUndo || g.live || net); $('#undo').disabled = !this.canUndo(-1); $('#redo').disabled = !this.canUndo(1);
    const list = g.live ? (this.lb ? this.lb() : []) : this.done ? [] : [...(g.btns && (!net || Net.ready()) ? g.btns(this.S, this) : []), ...(!net || !Net.g ? [] : Net.g.st.every(Boolean) ? [['Resign', async () => { if (await this.ask('Resign this game?', [[1, 'Resign'], [0, 'Keep playing']])) Net.resign(); }]] : [['Close table', () => { Net.leave(); this.fresh({}); }]])], box = $('#extra'), sig = list.map(b => b[0] + !!b[2]).join();
    this.lf = list.map(b => b[1]); if (sig !== this.bs) { this.bs = sig; box.replaceChildren(...list.map((b, i) => { const e = document.createElement('button'); e.textContent = b[0]; e.disabled = !!b[2]; e.onclick = () => { if (!this.busy || g.live) this.lf[i](); }; return e; })); }
    if (!g.live && !this.done) this.status((net && Net.status()) || g.say(this.S, this));
  },
  buttons(f) { this.lb = f; this.hud(); },
  banner(r, again) { const b = $('#result'); b.hidden = !r; $('#status').hidden = !!r; if (!r) return; $('#rt').textContent = r.title; $('#rx').textContent = r.text; $('#again').onclick = again || (() => this.opt.mode === 'online' ? Net.rematch() : this.fresh(this.opt)); $('#live').textContent = r.title + ' ' + r.text; },
  end(o, again) { this.done = true; if (o.win) { Sound.win(); if (this.g.id !== 'thrust') setTimeout(() => 0); } const k = 'stat.' + this.g.id, s = store.get(k) || { p: 0, w: 0 }; s.p++; store.set(k, s); this.banner(o, () => { this.clearEnd(); again(); }); this.at = performance.now(); this.restart = again; },
  clearEnd() { this.done = false; this.banner(null); },
  time() { const s = Math.floor(this.sec); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; },
  sunAt(x, y, z, r) { const s = Stage.sun; s.target.position.set(x, y, z); s.position.set(x - r * .6, y + r * 1.7, z + r * .8); const c = s.shadow.camera; if (c.right !== r * 1.3) { c.left = c.bottom = -r * 1.3; c.right = c.top = r * 1.3; c.near = .1; c.far = r * 5; c.updateProjectionMatrix(); } },
  // dialogs
  modal(title, text, body, btns) { return new Promise(ok => { const d = $('#dlg'); $('#dt').textContent = title; $('#dx').textContent = text || ''; $('#dx').hidden = !text; $('#db').replaceChildren(...body); const f = $('#df'); f.replaceChildren(...btns.map(([v, l, main]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; if (main) b.className = 'main'; b.onclick = () => { d.onclose = null; d.close(); ok(v); }; return b; })); d.onclose = () => ok(undefined); if (d.open) d.close(); d.onclose = () => ok(undefined); d.showModal(); }); },
  ask(title, ch, text) { return this.modal(title, text, [], ch.map(([v, l], i) => [v, l, ch.length === 1 || i === 0])); },
  tell(title, text) { return this.modal(title, text, [], [[1, 'OK', true]]); },
  async prompt(title, text, go, max = 5) { const i = document.createElement('input'); i.id = max > 5 ? 'nick' : 'ask'; i.maxLength = max; i.autocomplete = 'off'; i.setAttribute('aria-label', title); i.spellcheck = false; const p = this.modal(title, text, [i], [[1, go, true], [0, 'Cancel']]); i.focus(); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#df .main').click(); } }; return (await p) ? i.value.trim() : ''; },
  rules() { const g = this.g, u = document.createElement('ul'); u.append(...g.rules.map(r => { const l = document.createElement('li'); l.textContent = r; return l; })); return this.modal('How to play ' + g.name, '', [u], [[1, 'Got it', true]]); },
  async setup() {
    const g = this.g, op = g.opts || []; if (this.opt.mode === 'online' && !g.live) { if (!await this.ask('Leave the online game?', [[1, 'Leave'], [0, 'Keep playing']], Net.g && Net.g.st.every(Boolean) && !this.done ? 'You can’t come back to it after this.' : '')) return; Net.leave(); return this.fresh({}); } if (g.live) { this.clearEnd(); return this.open(g.id); }
    if (!op.length) { if (this.done || this.hist.length < 2) return this.fresh({}); return (await this.ask('Start a new game?', [[1, 'New game'], [0, 'Keep playing']], 'This game will be lost.')) ? this.fresh({}) : 0; }
    const pick = { ...this.opt }, body = op.map(o => { const f = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = o.label; f.append(l); f.dataset.k = o.k; o.choices.forEach(([v, t]) => { const a = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); r.type = 'radio'; r.name = o.k; r.id = 'opt-' + o.k + v; r.checked = pick[o.k] === v; r.onchange = () => { pick[o.k] = v; tog(); }; s.textContent = t; a.append(r, s); f.append(a); }); return f; }), tog = () => body.forEach(f => { if (f.dataset.k === 'level') f.hidden = pick.mode !== 'cpu' && !!pick.mode; if (f.dataset.k === 'side') f.hidden = pick.mode === 'two'; }); tog();
    if (await this.modal('New game', '', body, [[1, 'Start', true], [0, 'Cancel']])) pick.mode === 'online' ? Net.host(g.id, pick) : this.fresh(pick);
  },
  fresh(opt) { this.stop(); this.opt = { ...this.defs(), ...opt }; this.sec = 0; this.done = false; this.vk = ''; Stage.flip = false; const S = this.g.init(this.opt); this.reset(S); },
  netStart() { this.stop(); this.opt = { ...this.defs(), ...Net.g.opt }; this.vk = ''; Stage.flip = false; this.done = false; this.reset(Net.g.S, true); },
  reset(S, quiet) { this.stop(); this.done = false; this.hist = [S]; this.i = 0; this.S = S; this.ui = {}; if (this.g.enter) this.g.enter(this); Stage.objs.size && Stage.sync([], true); this.settle(!quiet); },
  defs() { return Object.fromEntries((this.g.opts || []).map(o => [o.k, o.def || o.choices[0][0]])); },
  open(id) {
    const g = BG.games.find(x => x.id === id); if (!g) return home(); this.close(); this.S = null; this.g = g; this.lb = null; this.bs = null; this.st = null; this.vk = ''; this.keep = {}; this.fk = null; this.done = false; this.banner(null);
    document.title = g.name + ' – BenGames'; $('#menu').hidden = true; $('#play').hidden = false; $('#play').style.setProperty('--c', g.color); document.body.classList.add('playing'); $('#gname').textContent = g.name; $('#view').hidden = !!(g.live && !g.still); store.set('last', id); scrollTo(0, 0);
    if (!ready) { this.status('This browser can’t show 3D graphics. Try another browser or turn on hardware acceleration.'); return; }
    Stage.place($('#stage')); Stage.clear(); $('#view').setAttribute('aria-pressed', false); Stage.bg = g.color; this.portrait = Stage.cam.aspect < .8;
    if (g.live) { Stage.setView({ tilt: g.tilt || 55, ...g.view }); this.h = g.mount(this); Stage.frame = dt => { if (!document.hidden && !$('#dlg').open) this.h.frame(dt); }; this.hud(); return; }
    if (Net.want && Net.g && Net.g.id === id) { Net.want = false; return this.netStart(); } Net.want = false; this.opt = {};
    const s = store.get('game.' + id); if (s && s.hist && s.hist.length) { try { this.opt = { ...this.defs(), ...s.opt }; this.hist = s.hist; this.i = Math.min(s.i, s.hist.length - 1); this.S = this.hist[this.i]; this.sec = s.sec || 0; this.ui = {}; if (g.enter) g.enter(this); this.done = !!s.over; this.settle(); return; } catch (e) { console.error(e); } }
    this.fresh({});
  },
  close() { this.stop(); if (this.h && this.h.up) this.h.up(); this.h = null; if (this.g) this.save(); this.g = null; if ($('#dlg').open) $('#dlg').close(); }
};
let ready = false;

/* Input on the stage */
function bindStage(cv) {
  let d = null; const live = () => G.g && G.g.live;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => {
    if (!G.g || !e.isPrimary) return; cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true }); G.fk = null; Stage.mark(null);
    d = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, b: e.button, mv: false };
    if (live()) { if (G.done) { if (performance.now() - G.at > 700 && G.restart) { G.clearEnd(); G.restart(); } d = null; return; } d.cap = G.h.down && G.h.down(e.clientX, e.clientY); return; }
    d.it = Stage.pickAt(e.clientX, e.clientY);
    if (d.it && G.g.alt && e.button === 0) d.lp = setTimeout(() => { if (d && !d.mv && !G.busy && !G.done) { d.used = true; if (navigator.vibrate) navigator.vibrate(15); G.g.alt(G.S, d.it.pick, G); } }, 420);
  });
  cv.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return; const x = e.clientX, y = e.clientY;
    if (live()) { if (d.cap) G.h.move && G.h.move(x, y); else Stage.orbit(x - d.lx, y - d.ly); d.lx = x; d.ly = y; return; }
    if (!d.mv && Math.hypot(x - d.x, y - d.y) > 9) {
      d.mv = true; clearTimeout(d.lp); if (d.used) return;
      const can = d.it && !G.busy && !G.done && G.g.grab && (!G.g.rest || G.g.rest(G.S, G)) && G.g.grab(G.S, d.it.pick, G);
      if (can) { G.ui = {}; G.g.tap(G.S, d.it.pick, G); Stage.settle(); d.keys = can; const p = Stage.planeAt(d.x, d.y, .5); d.h = (p ? can : []).map(k => { const o = Stage.objs.get(k); return o && { o, p: o.o.position.clone().sub(p) }; }).filter(Boolean); }
    }
    if (d.mv && d.keys) { const p = Stage.planeAt(x, y, .5); if (p) d.h.forEach(({ o, p: q }) => { o.loose = true; o.o.position.set(p.x + q.x, q.y + .5 + .75, p.z + q.z); }); Stage.dirty(); }
    else if (d.mv && !d.used) Stage.orbit(x - d.lx, y - d.ly); d.lx = x; d.ly = y;
  });
  const up = e => {
    if (!d || e.pointerId !== d.id) return; const q = d; d = null; clearTimeout(q.lp); if (live()) { if (G.h && G.h.up) G.h.up(); return; } if (q.used || !G.g) return;
    if (q.keys) { const n = G.S, t = e.type === 'pointerup' && Stage.pickAt(e.clientX, e.clientY, q.keys); if (t && JSON.stringify(t.pick) !== JSON.stringify(q.it.pick)) G.g.tap(G.S, t.pick, G); if (G.S === n && !G.busy) { G.ui = {}; G.draw(); } return; }
    if (q.mv || e.type !== 'pointerup' || !q.it || G.done || G.busy) return; if (G.g.rest && !G.g.rest(G.S, G)) return;
    if (q.b === 2) return; G.g.tap && G.g.tap(G.S, q.it.pick, G);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => { e.preventDefault(); if (!G.g || G.done || G.busy || !G.g.alt) return; const it = Stage.pickAt(e.clientX, e.clientY); if (it && !(d && d.used)) { if (d) d.used = true; G.g.alt(G.S, it.pick, G); } });
}
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
function walk(dir) { // move the keyboard pointer to the nearest thing that way
  const all = [], seen = new Set(); for (const e of Stage.objs.values()) if (e.it.pick !== undefined) { const j = JSON.stringify(e.it.pick); if (seen.has(j)) continue; seen.add(j); all.push(e.it); } if (!all.length) return;
  const cur = G.fk && Stage.objs.get(G.fk); let b = null; if (!cur) b = all.sort((x, y) => Math.hypot(...Stage.screen(x.p || [0, 0, 0])) - Math.hypot(...Stage.screen(y.p || [0, 0, 0])))[0];
  else { const c = Stage.screen(cur.it.p), [dx, dy] = dir; let bd = 1e9; for (const it of all) { if (JSON.stringify(it.pick) === JSON.stringify(cur.it.pick)) continue; const s = Stage.screen(it.p), a = (s[0] - c[0]) * dx + (s[1] - c[1]) * dy, o = Math.abs((s[0] - c[0]) * dy) + Math.abs((s[1] - c[1]) * dx); if (a < .004) continue; const v = a + o * 2.4; if (v < bd) { bd = v; b = it; } } } if (b) { G.fk = b.k; Stage.mark(b); $('#live').textContent = b.label || ''; }
}
addEventListener('keydown', e => {
  if (!G.g || $('#dlg').open) return; const g = G.g, btn = e.target.closest && e.target.closest('button,a');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return G.undo(e.shiftKey ? 1 : -1); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (btn && (e.key === 'Enter' || e.key === ' ')) return;
  if (g.live) { if (G.done) { if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat && performance.now() - G.at > 700) { e.preventDefault(); G.clearEnd(); G.restart(); } return; } if (G.h && G.h.key && !(e.repeat && e.code === 'Space') && G.h.key(e.code, true)) e.preventDefault(); return; }
  if (G.done) return; if (g.keydown && !G.busy && g.keydown(e, G)) return e.preventDefault();
  if (DIR[e.key]) { e.preventDefault(); return walk(DIR[e.key]); } if (e.key === 'Escape') { G.ui = {}; return G.draw(); }
  const f = G.fk && Stage.objs.get(G.fk); if (f && !G.busy && (!g.rest || g.rest(G.S, G))) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.tap(G.S, f.it.pick, G); } else if (e.key.toLowerCase() === 'f' && g.alt) g.alt(G.S, f.it.pick, G); }
});
addEventListener('keyup', e => { if (G.g && G.g.live && G.h && G.h.key) G.h.key(e.code, false); });
addEventListener('blur', () => { if (G.h && G.h.up) G.h.up(); });
setInterval(() => { if (G.g && G.g.clock && !G.done && !document.hidden && G.S && G.S.m && !$('#dlg').open) { G.sec++; G.hud(); if (G.sec % 5 === 0) G.save(); } }, 1000);

/* Menu */
let filter = 'all';
function cards() {
  $('#games').innerHTML = BG.games.filter(g => filter === 'all' || g.group === filter).map(g => { const s = store.get('stat.' + g.id), v = !g.live && store.get('game.' + g.id), b = store.get('best.' + g.id), on = v && !v.over && v.hist.length > 1; const n = on ? 'In progress' : g.live || g.id === 'gems' ? (b ? 'Best ' + (g.id === 'thrust' ? `${b / 60 | 0}:${(b % 60).toFixed(1).padStart(4, '0')}` : b) : '') : s && s.p ? `Won ${s.w} of ${s.p}` : ''; return `<a href="#${g.id}" style="--c:${g.color}"><img src="thumbs/${g.id}.jpg" alt="" loading="lazy" width="480" height="360"><b>${g.name}</b><span>${g.blurb}</span>${n ? `<i>${n}</i>` : ''}</a>`; }).join('');
  document.querySelectorAll('#filter button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filter));
}
function hero() {
  if (!ready) return; Stage.place($('#hero')); Stage.clear(); Stage.bg = '#e2462c'; const w = Stage.cam.aspect; Stage.setView(w < 1.3 ? { w: 8.6, h: 5, y: 2.1, tilt: 24, cz: .3 } : { w: 11.5, h: 4.4, y: 2, tilt: 24 });
  const P = Math.PI; Stage.sync([
    { k: 'kn', m: 'chess', a: ['n', true], p: [-.9, 0, .3], r: [0, -.5, 0], s: 1.9 }, { k: 'q', m: 'chess', a: ['q', false], p: [.9, 0, -.9], s: 1.9 }, { k: 'pw', m: 'chess', a: ['p', false], p: [2.3, 0, .9], s: 1.7 },
    ...[[1, 0, -4.1, -.6, .5], [13, 1, -3.4, -.9, .2], [12, 2, -2.7, -1, -.1]].map(([r, s, x, z, a], i) => ({ k: 'c' + i, m: 'card', a: [r, s], p: [x, .8 + i * .03, z], r: [1.12, 0, a], s: 1.25 })),
    { k: 'd1', m: 'die', a: [5], p: [-2.6, 0, 1.5], r: [0, .5, 0], s: 1.15 }, { k: 'd2', m: 'die', a: [6], p: [-3.9, 0, 1.5], r: [0, -.3, 0], s: 1.15 }, { k: 'g1', m: 'gem', a: [1], p: [3.6, .05, 1.3], s: 1.6 }, { k: 'g2', m: 'gem', a: [2], p: [4.7, 0, .3], s: 1.5 }, { k: 'g3', m: 'gem', a: [3], p: [.7, 0, 1.75], s: 1.1 },
    { k: 's1', m: 'stone', a: [true], p: [-1.2, 0, 2.05], s: 1.1 }, { k: 's2', m: 'stone', a: [false], p: [-.4, 0, 2.2], s: 1.1 }, { k: 'dr', m: 'draught', a: ['#f7d046', true], p: [4.1, 0, -1.4], s: 1.7 }, { k: 'v', m: 'vial', a: [3.1], p: [2.7, 0, -1.2], s: .72 }, ...[0, 1, 2].map(j => ({ k: 'l' + j, m: 'liquid', a: [['#2f7de1', '#ffc53a', '#2fae66'][j], j === 0], p: [2.7, .015 + j * .52, -1.2], s: .72 }))
  ], true);
  if (!calm) { let t = 0; const o = k => Stage.objs.get(k).o; let vis = true; new IntersectionObserver(e => { vis = e[0].isIntersecting; }).observe($('#hero')); Stage.frame = dt => { if (!vis) return; t += dt; o('g1').rotation.y = t * .8; o('g2').rotation.y = -t * .7; o('g3').rotation.y = t; o('kn').rotation.y = -.5 + Math.sin(t * .6) * .35; o('q').rotation.y = t * .3; }; }
}
function home() { G.close(); document.title = 'BenGames'; $('#play').hidden = true; $('#menu').hidden = false; document.body.classList.remove('playing'); const l = BG.games.find(g => g.id === store.get('last')), c = $('#cont'), n = Net.g || (Net.saved() || {}).g; c.hidden = !l && !n; c.onclick = null; if (n) { c.href = '#' + n.id; c.textContent = 'Back to online ' + BG.games.find(g => g.id === n.id).name; c.onclick = e => { e.preventDefault(); if (Net.g) Net.show(); else { c.textContent = 'Connecting…'; Net.resume(Net.saved()).then(home1); } }; } else if (l) { c.href = '#' + l.id; c.textContent = 'Continue ' + l.name; } cards(); hero(); }
const home1 = () => { if (!G.g && !$('#menu').hidden && !Net.g) home(); };
function route() { const id = location.hash.slice(1); if (BG.games.some(g => g.id === id)) G.open(id); else home(); }
{
  $('#filter').onclick = e => { const f = e.target.dataset.f; if (f) { filter = f; cards(); } };
  $('#online').onclick = () => Net.dialog();
  $('#undo').onclick = () => G.undo(-1); $('#redo').onclick = () => G.undo(1); $('#new').onclick = () => G.setup(); $('#how').onclick = () => G.rules();
  $('#view').onclick = () => { Stage.top = !Stage.top; $('#view').setAttribute('aria-pressed', Stage.top); };
  const snd = () => { $('#snd').setAttribute('aria-pressed', Sound.on); $('#snd').lastElementChild.textContent = Sound.on ? 'Sound on' : 'Sound off'; }; $('#snd').onclick = () => { Sound.toggle(); snd(); Sound.good(); }; snd();
  $('#back').onclick = () => { if (location.hash) location.hash = ''; else home(); };
  const start = async () => {
    try { Stage.init($('#hero')); ready = true; bindStage(Stage.ren.domElement); Stage.ren.domElement.tabIndex = 0; Stage.ren.domElement.setAttribute('aria-label', 'Game board. Use the arrow keys to move and Enter to choose.'); Stage.ren.domElement.setAttribute('role', 'application'); } catch (e) { console.error(e); $('#hero').hidden = true; }
    try { await Promise.race([document.fonts.load('40px "Titan One"'), new Promise(r => setTimeout(r, 2500))]); } catch { }
    Stage.onresize = a => { const p = a < .8; if (G.g && G.S && !G.g.live && p !== G.portrait) { G.portrait = p; G.draw(G.S, true); } else G.portrait = p; }; addEventListener('hashchange', route); route(); const v = Net.saved(true); if (v && location.hash === '#' + v.g.id) Net.resume(v);
  };
  start();
}
