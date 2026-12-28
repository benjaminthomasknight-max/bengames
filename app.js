// The shell: menu, game screen, saving, undo, input
const Cfg = { d: { cards: 'auto', four: false, tips: true, ...(store.get('set') || {}) }, set(k, v) { this.d[k] = v; store.set('set', this.d); } };
const ORDER = 'chess tactics checkers four three dots ladders reversi backgammon mancala go gomoku cribbage thirtyone klondike spider freecell tiles sudoku fiveletters wordcross merge gems mines fluid cups copycat life hockey bowling balloons tower hopper swing thrust hospital'.split(' ');
BG.games.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
// kids.html is this same app with only the games for small children, two word games more, and no way out to other pages
const DAILY = ['tactics', 'tiles', 'fiveletters', 'wordcross', 'sudoku', 'freecell'];
// games two people can play on one device, and the ones a small child can enjoy, best first
const KIDS = 'ladders balloons hockey bowling three cups copycat tower hopper hospital dots four'.split(' '), twoUp = g => (g.opts || []).some(o => o.k === 'mode' && o.choices.some(c => c[0] === 'two'));
if (SMALL) { KIDS.unshift('spell', 'hunt'); BG.games = KIDS.map(id => BG.games.find(g => g.id === id)); }
// the name at the top. A link such as kids.html#name=Sam puts a child's name there on that device only; what follows a # is never sent to the web server
const NAMED = /^#name=/, APP = !SMALL ? 'BenGames' : (() => { if (NAMED.test(location.hash)) { let n = ''; try { n = decodeURIComponent(location.hash.slice(6)).trim(); } catch { } if (/^\p{L}[\p{L}' -]{0,19}$/u.test(n)) store.set('who', n); history.replaceState(history.state, '', location.pathname + location.search); } const w = store.get('who'); return w ? w + 'Games' : 'KidGames'; })();
const LINK = 'https://claude.ai/artifact/W3j2WVYHJy4CVsdhgX6MJ7';
const Day = { // one set of puzzles a day, the same for everyone
  key: (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  all: () => store.get('daily') || {}, today() { return this.all()[this.key()] || {}; },
  mark(id, r) { const a = this.all(), k = this.key(); a[k] = { ...a[k], [id]: r }; store.set('daily', a); },
  streak() { const a = this.all(), d = new Date(); if (!a[this.key(d)]) d.setDate(d.getDate() - 1); let n = 0; while (a[this.key(d)]) { n++; d.setDate(d.getDate() - 1); } return n; },
  best() { let top = 0, n = 0, last = null; for (const k of Object.keys(this.all()).sort()) { const t = Date.parse(k + 'T12:00'); n = last !== null && Math.round((t - last) / 864e5) === 1 ? n + 1 : 1; last = t; top = Math.max(top, n); } return top; },
  words: () => new Date().toLocaleDateString('en-CA', { day: 'numeric', month: 'long' })
};

// The computer player lives in a worker. If the browser won't start one, it thinks here instead.
const Brain = {
  w: null, up: null, n: 0, gen: 0, wait: new Map(),
  start() { this.up = new Promise(ok => { const t = setTimeout(() => ok(null), 5000); try { const w = this.w = new Worker('brain.js'); w.onmessage = e => { const m = e.data; if (m.ready) { clearTimeout(t); return ok(w); } const f = this.wait.get(m.n); this.wait.delete(m.n); if (f) f(m); }; w.onerror = () => { clearTimeout(t); ok(null); this.wait.forEach(f => f({ bad: true })); this.wait.clear(); this.up = Promise.resolve(null); }; } catch { clearTimeout(t); ok(null); } }); },
  drop() { this.gen++; if (!this.wait.size) return; const f = [...this.wait.values()]; this.wait.clear(); f.forEach(g => g({ drop: true })); if (this.w) this.w.terminate(); this.start(); },
  async ask(id, S, L) {
    if (!this.up) this.start(); const gen = this.gen, w = await this.up; if (gen !== this.gen) return null; if (!w) return this.here(id, S, L);
    const r = await new Promise(ok => { const n = ++this.n, t = setTimeout(() => { this.wait.delete(n); ok({ bad: true }); }, 20000); this.wait.set(n, m => { clearTimeout(t); ok(m); }); w.postMessage({ n, id, S, L }); }); return r.drop ? null : r.bad ? this.here(id, S, L) : r.m;
  },
  async here(id, S, L) { const g = BG.games.find(x => x.id === id), nap = () => new Promise(r => setTimeout(r, 0)); await nap(); if (g.hunt) { const it = g.hunt(S, L); for (;;) { const r = it.next(); if (r.done) return r.value; await nap(); } } return BG.choose(id, S, L); }
};

const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
const PIECE = { p: 'M12 4a3.2 3.2 0 0 1 2 5.7c.3 3 1.6 5.300 3 7.300H7c1.400-2 2.700-4.300 3-7.300A3.200 3.200 0 0 1 12 4z', n: 'M8.500 17c-.2-3 2.700-4 2.900-6.200L8.300 12.200 5.800 10.500l3-5.300 1-2.200 1.600 1.800C15.800 5.200 18.300 9 17.600 17z', b: 'M12 2.500a1.400 1.400 0 0 1 1 2.400c2 1.500 3.300 3.500 3.300 5.600 0 1.600-.8 2.800-2 3.500L15 17H9l.7-3c-1.200-.7-2-1.900-2-3.500 0-2.100 1.300-4.100 3.300-5.600a1.400 1.400 0 0 1 1-2.400z', r: 'M6 4h2.500v2H11V4h2v2h2.500V4H18v5l-2 1.500.7 6.500H7.300l.7-6.500L6 9z', q: 'M4.500 6.500l4 4L9 4.500l3 5 3-5 .5 6 4-4L17 17H7z' };
const glyph = t => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PIECE[t]}M6 18.300h12V21H6z"/></svg>`;

const G = {
  g: null, S: null, ui: {}, opt: {}, keep: {}, hist: [], i: 0, busy: false, done: false, me: 0, portrait: false, sec: 0, run: 0, timers: new Set(), day: null, duo: false, relay: [], touch: false,
  get root() { return Stage.root; }, get them() { return this.opt.mode === 'online' ? Net.them || 'Your friend' : 'Computer'; },
  get slot() { return 'game.' + this.g.id + (this.day ? '.day' : this.duo ? '.two' : ''); }, get ok() { return 'opt.' + this.g.id + (this.duo ? '.two' : ''); }, // two people sharing a screen have a saved game and settings of their own
  save() { if (this.rv) return; if (this.g && !this.g.live && this.opt.mode !== 'online') { const c = Math.max(0, Math.min(this.i, this.hist.length - 120)); store.set(this.slot, { opt: this.opt, hist: this.hist.slice(c, c + 120), i: this.i - c, sec: this.sec, over: this.done, at: Date.now(), day: this.day || undefined }); } },
  later(f, ms) { const r = this.run, t = setTimeout(() => { this.timers.delete(t); if (r === this.run) f(); }, calm ? ms * .6 : ms); this.timers.add(t); },
  wait(ms) { const r = this.run; return new Promise(ok => setTimeout(() => ok(r === this.run), ms)); },
  stop() { this.run++; this.timers.forEach(clearTimeout); this.timers.clear(); this.busy = this.asking = false; Brain.drop(); $('#play').classList.remove('think'); },
  // ask the computer player for a move, and use it if nothing else happened meanwhile
  ask4(f, least = 0, L = this.opt.level) {
    const run = this.run, t0 = performance.now(); this.busy = true; this.asking = L === 'hint'; $('#play').classList.add('think'); setTimeout(() => { if (run === this.run && this.asking) this.hud(); }, 350);
    Brain.ask(this.g.id, this.S, L).then(m => { if (run !== this.run) return; this.later(() => { this.busy = this.asking = false; $('#play').classList.remove('think'); if (m === null || m === undefined) return this.hud(); f(m); this.hud(); }, Math.max(0, least - performance.now() + t0)); });
  },
  // on small touch boards the first tap only aims; the second plays
  aimed(i, least = 34) { if (!this.touch || this.ui.aim === i || Stage.gap(...this.g.cell()) >= least) return false; this.ui = { aim: i }; Sound.tap(); this.draw(); return true; },
  commit(S, o = {}) {
    if (this.rv) Look.end(true); if (this.opt.mode === 'two' && this.S && this.S.t !== S.t) this.quiet = performance.now() + 600; // a double tap must not play the next person's turn
    const net = this.opt.mode === 'online'; if (net) { if (!o.remote) Net.push(S); o = {}; }
    if (o.wall) { this.hist = [S]; this.i = 0; } else { this.hist.length = this.i + 1; this.hist.push(S); if (this.hist.length > 240) this.hist.shift(); this.i = this.hist.length - 1; }
    this.S = S; this.ui = {}; this.tip(null); this.settle(true);
  },
  settle(fresh) { // draw the current state, then find out whose move it is
    if (this.rv) Look.end(true);
    const net = this.opt.mode === 'online', r = (net && Net.result()) || this.g.result(this.S, this), was = this.done; this.done = !!r; if (r) $('#tip').hidden = true; this.draw(); this.save();
    if (r) { this.busy = false; if (fresh && !was) this.finish(r); this.banner(r); } else { this.banner(null); if (this.g.auto) this.g.auto(this); }
    this.hud();
  },
  get ranked() { return (this.g.opts || []).some(o => o.k === 'level') && this.opt.mode === 'cpu'; },
  finish(r) {
    const k = 'stat.' + this.g.id, s = store.get(k) || { p: 0, w: 0 }, add = o => { o.p++; o.run = r.win ? (o.run || 0) + 1 : r.win === false ? 0 : o.run || 0; if (r.win) o.w++; };
    if (this.opt.mode !== 'two') { add(s); if (this.ranked) { s.lv = s.lv || {}; add(s.lv[this.opt.level] = s.lv[this.opt.level] || { p: 0, w: 0 }); } } if (r.best !== undefined) best(this.g.id, r.best); store.set(k, s);
    if (this.day && (r.win || this.g.id === 'fiveletters')) Day.mark(this.g.id, { win: !!r.win, note: this.g.brag ? this.g.brag(this.S, this)[0] : '' });
    this.later(() => { if (r.win) { Sound.win(); if (this.g.leap) Stage.cascade(); else if (!this.g.soft || this.day) Stage.party(); } else if (r.win === false) Sound.lose(); }, 350);
  },
  draw(S = this.S, now) { if (!this.g || this.g.live || !S || !ready) return; const v = this.g.view, nv = typeof v === 'function' ? v.call(this.g, this) : v, k = JSON.stringify(nv) + this.portrait, items = this.g.draw(S, this).filter(Boolean), fresh = k !== this.vk; if (fresh) { this.vk = k; const t = nv.tilt || this.g.tilt || 55; Stage.setView({ ...nv, tilt: this.portrait && !this.g.upright ? Math.min(78, t + 13) : innerHeight < 480 && this.g.cards ? 80 : t }); this.floor(items); } Stage.sync(items, now); if (this.fk) { const e = Stage.objs.get(this.fk); Stage.mark(e ? e.it : null); } this.hud(); },
  undo(d) { if (this.rv) return Look.go(this.rv.j + d); if (!this.canUndo(d)) return; this.stop(); let i = this.i + d; const g = this.g; if (g.rest) while (i > 0 && i < this.hist.length - 1 && !g.rest(this.hist[i], this)) i += d; this.i = i; this.S = this.hist[i]; this.ui = {}; Sound.tap(); this.settle(); },
  canUndo(d) { if (this.rv) return false; const j = this.i + d; if (!this.g || this.opt.mode === 'online' || this.g.noUndo || this.g.live || j < 0 || j >= this.hist.length) return false; if (d < 0 && this.g.rest) { for (let i = j; i >= 0; i--) if (this.g.rest(this.hist[i], this)) return true; return false; } return true; },
  flash(t) { const e = $('#flash'); e.textContent = t; e.classList.add('on'); clearTimeout(this.ft); this.ft = setTimeout(() => e.classList.remove('on'), 2200); $('#live').textContent = t; },
  status(t) { if (t !== this.st) { this.st = t; $('#status').textContent = t; } },
  tip(t) { $('#tip').hidden = !t; if (t) $('#tip span').textContent = t; else if (this.g) store.set('seen.' + this.g.id, 1); },
  seats() { // who is playing, whose turn it is, and what they have taken
    const g = this.g, d = g.seats && !g.live && this.S ? g.seats(this.S, this) : null, two = this.opt.mode === 'two', top = two ? 1 : 1 - this.me; $('#play').classList.toggle('pair', two);
    [[top, '#seat1'], [1 - top, '#seat0']].forEach(([t, q]) => {
      const e = $(q); e.hidden = !d; if (!d) return; const s = d[t], who = s.name || (two ? (g.sides || ['Cream', 'Dark'])[t] : t === this.me ? 'You' : this.them), cpu = !two && t !== this.me && this.ranked, on = !this.done && this.S.t === t && !this.S.mark, sig = JSON.stringify([s, who, cpu && this.opt.level, on, g.chips]);
      if (e.dataset.sig === sig) return; e.dataset.sig = sig; e.classList.toggle('on', on); const [i, b, l, c, x, n] = e.children; i.style.background = g.chips[t]; b.textContent = who; l.hidden = !cpu || SMALL; l.textContent = LEVELS[this.opt.level] || ''; c.innerHTML = (s.cap || []).map(glyph).join(''); c.style.color = g.chips[1 - t]; x.textContent = s.x || ''; n.textContent = s.big ?? ''; n.hidden = s.big === undefined;
    });
  },
  async level() { const L = await this.ask('How strong should the computer be?', Object.entries(LEVELS), 'You can change this at any time, even in the middle of a game.'); if (!L || L === this.opt.level) return; this.opt.level = L; this.save(); this.hud(); this.flash('Computer set to ' + LEVELS[L].toLowerCase()); },
  hud() {
    if (!this.g) return; const g = this.g; const net = this.opt.mode === 'online' && !g.live; if (!g.live && !this.S) return; $('#undo').hidden = $('#redo').hidden = !!(g.noUndo || g.live || net); $('#undo').disabled = !this.canUndo(-1); $('#redo').disabled = !this.canUndo(1);
    const list = g.live ? (this.lb ? this.lb() : []) : this.done ? [] : [...(g.btns && (!net || Net.ready()) ? g.btns(this.S, this) : []), ...(!net || !Net.g ? [] : Net.g.st.every(Boolean) ? [...(Net.late ? [['Join new game', () => Net.askNew()]] : []), ['Say…', () => Net.chat()], ['Resign', async () => { if (await this.ask('Resign this game?', [[1, 'Resign'], [0, 'Keep playing']])) Net.resign(); }]] : [['Close table', () => { Net.leave(); this.fresh({}); }]])], box = $('#extra'), sig = list.map(b => b[0] + !!b[2]).join();
    this.lf = list.map(b => b[1]); if (sig !== this.bs) { this.bs = sig; box.replaceChildren(...list.map((b, i) => { const e = document.createElement('button'); e.textContent = b[0]; e.disabled = !!b[2]; e.onclick = () => { if (!this.busy || g.live) this.lf[i](); }; return e; })); }
    if (!g.live && !this.done) this.status((net && Net.status()) || (this.asking ? 'Looking for the best move…' : g.say(this.S, this))); this.seats();
    if (!g.live) document.title = (net && Net.ready() && !this.done && this.S.t === this.me ? 'Your turn: ' : '') + (this.day ? 'Daily ' + g.name.toLowerCase() : g.name) + ' – ' + APP;
  },
  big(t) { const e = $('#big'); t = t === undefined ? '' : String(t); if (e.textContent !== t) e.textContent = t; e.hidden = !t; },
  buttons(f) { this.lb = f; this.hud(); },
  record() { if (!this.ranked) return ''; const s = ((store.get('stat.' + this.g.id) || {}).lv || {})[this.opt.level]; return s && s.w ? ` You’ve won ${s.w} of ${s.p} on ${this.opt.level}` + (s.run > 1 ? `, ${s.run} in a row.` : '.') : ''; },
  banner(r, again) {
    $('#look').hidden = true; const b = $('#result'); b.hidden = !r; $('#back2').hidden = !(r && this.g.rate && this.hist.length > 4); $('#status').hidden = !!r; if (!r) return; $('#rt').textContent = r.title; const net = this.opt.mode === 'online'; $('#rx').textContent = r.text + (this.g.live || net ? '' : this.record());
    const a = $('#again'), o = $('#other'); a.textContent = r.next || (this.day ? 'Copy result' : this.g.next || 'Play again'); a.onclick = again || (this.day ? () => this.brag() : net ? () => Net.rematch() : () => this.fresh(this.opt)); o.hidden = true;
    if (this.day) { o.hidden = false; o.textContent = 'More puzzles'; o.onclick = leave; }
    else if (this.ranked && !again && !SMALL) { const L = Object.keys(LEVELS), i = L.indexOf(this.opt.level), j = r.win ? i + 1 : r.win === false ? i - 1 : -1; if (L[j]) { o.hidden = false; o.textContent = 'Try ' + LEVELS[L[j]].toLowerCase(); o.onclick = () => this.fresh({ ...this.opt, level: L[j] }); } }
    $('#live').textContent = r.title + ' ' + r.text;
  },
  async brag() { const t = `BenGames daily, ${Day.words()}\n${this.g.name}: ` + (this.g.brag ? this.g.brag(this.S, this).filter(Boolean).join('\n') : 'done') + '\n' + LINK; try { await navigator.clipboard.writeText(t); this.flash('Copied. Paste it to a friend'); } catch { const a = document.createElement('textarea'); a.id = 'copy'; a.value = t; a.rows = 8; a.readOnly = true; const p = this.modal('Your result', 'Select the text to copy it.', [a], [[1, 'Done', true]]); a.select(); await p; } },
  end(o, again) {
    this.done = true; const two = this.opt.mode === 'two';
    if (two && o.score !== undefined) { // one after the other: keep the first score and hand over, then compare
      const [a, b] = this.g.sides, L = this.relay; L.push(o); if (L.length === 1) { Sound.good(); o = { title: `${a}: ${o.show}`, text: `Now it’s ${b}’s turn.`, next: `${b}’s turn` }; }
      else { const [x, y] = L.map(q => q.score * (o.low ? -1 : 1)); this.relay = []; o = { title: x === y || L[0].show === L[1].show ? 'A tie!' : `${x > y ? a : b} wins!`, text: `${a} ${L[0].show}, ${b} ${L[1].show}.`, win: true }; Stage.party(); }
    }
    if (o.win) { Sound.win(); } if (!two) { const k = 'stat.' + this.g.id, s = store.get(k) || { p: 0, w: 0 }; s.p++; store.set(k, s); } this.banner(o, () => { this.clearEnd(); again(); }); this.at = performance.now(); this.restart = again; },
  clearEnd() { this.done = false; this.banner(null); this.tip(null); },
  time(sec = this.sec) { const s = Math.floor(sec); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; },
  sunAt(x, y, z, r) { const s = Stage.sun; s.target.position.set(x, y, z); s.position.set(x - r * .6, y + r * 1.7, z + r * .8); const c = s.shadow.camera; if (c.right !== r * 1.3) { c.left = c.bottom = -r * 1.3; c.right = c.top = r * 1.3; c.near = .1; c.far = r * 5; c.updateProjectionMatrix(); } },
  // dialogs
  modal(title, text, body, btns) { return new Promise(ok => { const d = $('#dlg'); $('#dt').textContent = title; $('#dx').textContent = text || ''; $('#dx').hidden = !text; $('#db').replaceChildren(...body); const f = $('#df'); f.replaceChildren(...btns.map(([v, l, main]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l; if (main) b.className = 'main'; b.onclick = () => { d.onclose = null; d.close(); ok(v); }; return b; })); if (d.open) d.close(); d.onclose = () => { if (!d.open) ok(undefined); }; d.showModal(); d.scrollTop = 0; }); },
  ask(title, ch, text) { return this.modal(title, text, [], ch.map(([v, l], i) => [v, l, ch.length === 1 || i === 0])); },
  tell(title, text) { return this.modal(title, text, [], [[1, 'OK', true]]); },
  async prompt(title, text, go, max = 5) { const i = document.createElement('input'); i.id = max > 5 ? 'nick' : 'ask'; i.maxLength = max; i.autocomplete = 'off'; i.setAttribute('aria-label', title); i.spellcheck = false; const p = this.modal(title, text, [i], [[1, go, true], [0, 'Cancel']]); i.focus(); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#df .main').click(); } }; return (await p) ? i.value.trim() : ''; },
  rules() { const g = this.g, u = document.createElement('ul'); u.append(...g.rules.map(r => { const l = document.createElement('li'); l.textContent = r; return l; })); const s = store.get('stat.' + g.id), out = [u]; if (s && s.lv) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'Your record: ' + Object.keys(LEVELS).filter(l => s.lv[l]).map(l => `${s.lv[l].w} of ${s.lv[l].p} on ${l}`).join(', '); out.push(p); } return this.modal('How to play ' + g.name, '', out, [[1, 'Got it', true]]); },
  pick(op, pick, tog = () => { }) { return op.map(o => { if (SMALL && o.k === 'mode') o = { ...o, choices: o.choices.filter(c => c[0] !== 'online') }; const f = document.createElement('fieldset'), l = document.createElement('legend'); l.textContent = o.label; f.append(l); f.dataset.k = o.k; o.choices.forEach(([v, t]) => { const a = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); r.type = 'radio'; r.name = o.k; r.id = 'opt-' + o.k + v; r.checked = pick[o.k] === v; r.onchange = () => { pick[o.k] = v; tog(); if (o.go) o.go(v); }; s.textContent = t; a.append(r, s); f.append(a); }); return f; }); },
  settings() {
    const yn = [['yes', 'On'], ['no', 'Off']], b = v => v ? 'yes' : 'no', g = this.g, cards = g && g.cards, redraw = () => { if (this.g && !this.g.live) this.draw(); };
    const op = [{ k: 'sound', label: 'Sound', choices: yn, go: v => { if ((v === 'yes') !== Sound.on) Sound.toggle(); Sound.good(); } }, ...(navigator.vibrate && matchMedia('(pointer:coarse)').matches ? [{ k: 'shake', label: 'Vibration', choices: yn, go: v => { Sound.shake = v === 'yes'; } }] : []),
      ...(g && !(g.live && !g.still) ? [{ k: 'top', label: 'Camera', choices: [['no', 'Angled'], ['yes', 'From above']], go: v => { Stage.top = v === 'yes'; } }] : []),
      { k: 'cards', label: 'Card faces', choices: [['auto', 'Large on phones'], ['large', 'Large'], ['classic', 'Classic']], go: v => { Cfg.set('cards', v); redraw(); } }, { k: 'four', label: 'Suit colours', choices: [['no', 'Red and black'], ['yes', 'Four colours']], go: v => { Cfg.set('four', v === 'yes'); redraw(); } },
      { k: 'fps', label: 'Frame rate', choices: [['no', 'Hidden'], ['yes', 'Shown']], go: v => { Cfg.set('fps', v === 'yes'); meter(); } },
      ...(!g || g.id === 'fiveletters' || g.id === 'fluid' ? [{ k: 'cb', label: 'Colour-blind help', choices: [['no', 'Off'], ['yes', 'On']], go: v => { Cfg.set('cb', v === 'yes'); redraw(); } }] : [])];
    const btns = [[0, 'Done', true]]; if (document.fullscreenEnabled) btns.push([1, document.fullscreenElement ? 'Leave full screen' : 'Full screen']);
    this.modal('Settings', '', this.pick(SMALL ? op.filter(o => ['sound', 'shake', 'top'].includes(o.k)) : cards || !g ? op : op.filter(o => o.k !== 'cards' && o.k !== 'four'), { sound: b(Sound.on), shake: b(Sound.shake), top: b(ready && Stage.top), cards: Cfg.d.cards, four: b(Cfg.d.four), cb: b(Cfg.d.cb), fps: b(Cfg.d.fps) }), btns).then(v => { if (v) (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { }); });
  },
  async setup() {
    const g = this.g, op = (g.opts || []).filter(o => !(this.duo && o.k === 'mode')); if (this.opt.mode === 'online' && !g.live) { if (!await this.ask('Leave the online game?', [[1, 'Leave'], [0, 'Keep playing']], Net.g && Net.g.st.every(Boolean) && !this.done ? 'You can’t come back to it after this.' : '')) return; Net.leave(); return this.fresh({}); } if (g.live && !op.length) { this.clearEnd(); return this.open(g.id, null, this.duo); }
    if (this.day) { if (await this.ask('Play an ordinary game?', [[1, 'Ordinary game'], [0, 'Stay here']], 'Today’s puzzle is saved, and there’s a new one tomorrow.')) location.hash = g.id; return; }
    if (!op.length) { if (this.done || this.hist.length < 2) return this.fresh({}); return (await this.ask('Start a new game?', [[1, 'New game'], [0, 'Keep playing']], 'This game will be lost.')) ? this.fresh({}) : 0; }
    const pick = { ...this.opt }, body = this.pick(op, pick, () => tog()), tog = () => body.forEach(f => { if (f.dataset.k === 'level') f.hidden = pick.mode !== 'cpu' && !!pick.mode; if (f.dataset.k === 'side') f.hidden = pick.mode === 'two'; }); tog();
    if (await this.modal('New game', '', body, [[1, 'Start', true], [0, 'Cancel']])) { if (g.live) { store.set(this.ok, pick); this.clearEnd(); return this.open(g.id, null, this.duo); } pick.mode === 'online' ? Net.host(g.id, pick) : this.fresh(pick); }
  },
  fresh(opt) { if (this.rv) Look.end(true); this.stop(); this.opt = { ...this.defs(), ...opt, ...(this.duo ? { mode: 'two' } : {}) }; this.sec = 0; this.done = false; this.vk = ''; if (ready) Stage.flip = false; store.set(this.ok, this.day ? store.get(this.ok) : this.opt.mode === 'online' ? { ...this.opt, mode: 'cpu' } : this.opt); const make = () => this.g.init(this.opt), S = this.day ? seeded('bengames ' + this.day + ' ' + this.g.id, make) : make(); this.reset(S); },
  netStart() { this.stop(); this.day = null; this.duo = false; this.opt = { ...this.defs(), ...Net.g.opt }; this.vk = ''; Stage.flip = false; this.done = false; this.reset(Net.g.S, true); if (Net.late) Net.askNew(); },
  reset(S, quiet) { if (this.rv) Look.end(true); this.stop(); this.done = false; this.hist = [S]; this.i = 0; this.S = S; this.ui = {}; if (this.g.enter) this.g.enter(this); if (ready && Stage.objs.size) Stage.sync([], true); this.settle(!quiet); },
  defs() { return Object.fromEntries((this.g.opts || []).map(o => [o.k, (SMALL && (o.k === 'level' ? 'easy' : o.k === 'mode' && (o.choices.find(c => c[0] !== 'two') || [])[0])) || o.def || o.choices[0][0]])); },
  open(id, day, duo) {
    const g = BG.games.find(x => x.id === id); if (!g) return home(); if (Net.pending && !Net.want) Net.leave(); this.close(); this.S = null; this.g = g; this.day = day ? Day.key() : null; this.duo = !!duo && twoUp(g); this.relay = []; this.lb = null; this.bs = null; this.st = null; this.vk = ''; this.keep = {}; this.fk = null; this.done = false; this.opt = {}; this.banner(null); $('#tip').hidden = true;
    document.title = g.name + ' – ' + APP; $('#menu').hidden = true; $('#play').hidden = false; $('#play').style.setProperty('--c', g.color); document.body.classList.add('playing'); $('#gname').textContent = g.name; if (this.day || this.duo) $('#gname').append(el('small', '', this.day ? 'Daily puzzle' : 'Two players')); store.set('last', id); scrollTo(0, 0); $('#extra').replaceChildren(); [0, 1].forEach(i => { $('#seat' + i).hidden = true; $('#seat' + i).dataset.sig = ''; });
    if (!ready) { this.status(ready === null ? 'Loading…' : 'This browser can’t show 3D graphics. Try another browser or turn on hardware acceleration.'); return; }
    Stage.place($('#stage')); Stage.clear(); if (g.live) Stage.bg = g.color; Sound.kind = g.snd || ''; this.portrait = upright();
    if (g.live) { this.opt = { ...this.defs(), ...(store.get(this.ok) || ((this.duo || SMALL) && g.small)), ...(this.duo ? { mode: 'two' } : {}) }; Stage.setView({ tilt: g.tilt || 55, ...(this.portrait && g.tall || g.view) }); this.h = g.mount(this); Stage.frame = dt => !document.hidden && !$('#dlg').open && this.h.frame(dt); this.hud(); return; }
    if (g.seats) this.hudSpace();
    if (Net.want && Net.g && Net.g.id === id) { Net.want = false; return this.netStart(); } Net.want = false;
    const s = store.get(this.slot); if (s && s.hist && s.hist.length && (!this.day || s.day === this.day)) { try { this.opt = { ...this.defs(), ...s.opt }; this.hist = s.hist; this.i = Math.min(s.i, s.hist.length - 1); this.S = this.hist[this.i]; this.sec = s.sec || 0; this.ui = {}; if (g.enter) g.enter(this); this.done = !!s.over; this.settle(); return; } catch (e) { console.error(e); } }
    this.fresh(this.day ? g.daily || {} : store.get(this.ok) || ((this.duo || SMALL) && g.small) || {}); if (g.tip && Cfg.d.tips && !store.get('seen.' + id)) this.tip(g.tip);
  },
  // what the table should look like under these things: how high its top is, and which board rests on it
  floor(items) { const g = this.g; let y = 0, rest = null, big = 12; for (const it of items) { const f = BASE[it.m]; if (!f) continue; const s = it.s || 1, [w, d, b] = f(it.a || []), p = it.p || [0, 0, 0]; y = Math.min(y, p[1] + b * s); if (w * d * s * s > big) { big = w * d * s * s; rest = [p[0], p[2], w * s / 2, d * s / 2]; } } Stage.set({ c: g.color, kind: g.cards || g.felt ? 'felt' : 'wood', y: y - .012, rest, ...g.table }); },
  hudSpace() { [0, 1].forEach(i => { $('#seat' + i).hidden = false; }); Stage.place($('#stage')); this.portrait = upright(); },
  close() { if (this.rv) Look.end(true); if (this.letgo) this.letgo(true); this.stop(); this.big(); $('#map').hidden = true; if (this.h && this.h.up) this.h.up(); this.h = null; if (this.g && this.S) this.save(); this.g = null; if ($('#dlg').open) $('#dlg').close(); }
};
/* Looking back over a finished game: who was winning, what went wrong, and what would have been better */
const Look = {
  start() {
    const g = G.g; G.stop(); $('#result').hidden = true; $('#look').hidden = false; $('#tip').hidden = true; $('#status').hidden = true; $('#tools').hidden = true;
    G.rv = { j: G.i, back: G.i, H: G.hist.slice(0, G.i + 1), R: [], run: G.run }; this.go(G.i); this.work(G.rv);
  },
  // rate every position, the one on screen first
  async work(v) {
    const id = G.g.id, g = G.g; v.H.forEach((S, k) => { const o = g.odds(S); if (o !== null) v.R[k] = { p: o }; });
    for (;;) { if (G.rv !== v) return; let k = [v.j - 1, v.j].find(k => k >= 0 && !v.R[k]); if (k === undefined) k = v.H.findIndex((S, i) => !v.R[i]); if (k < 0) break; const r = await Brain.ask(id, v.H[k], 'rate'); if (G.rv !== v) return; v.R[k] = r || { p: .5 }; this.show(); }
    v.all = true; this.show();
  },
  // how good was the move that led to position j
  mark(v, j) {
    const A = v.R[j - 1], B = v.R[j]; if (j < 1 || !A || !B || v.H[j - 1].mark) return null; const s = v.H[j - 1], t = s.t, w = p => t ? 1 - p : p, loss = w(A.p) - w(B.p), key = S => JSON.stringify(S.b), same = A.m !== undefined && A.m !== null && key(G.g.after(s, A.m)) === key(v.H[j]);
    return { t, loss, m: A.m, c: same ? 'Best move' : loss < .04 ? 'Good move' : loss < .1 ? 'Slightly off' : loss < .22 ? 'Mistake' : 'Big mistake' };
  },
  bad(m) { return m && /istake/.test(m.c); },
  who(t) { return G.opt.mode === 'two' ? G.g.sides[t] : t === G.me ? 'You' : G.them; },
  go(j) { const v = G.rv; v.j = Math.max(0, Math.min(v.H.length - 1, j)); G.S = v.H[v.j]; G.i = v.j; Sound.tap(); this.show(true); },
  show(moved) {
    const v = G.rv, j = v.j, m = this.mark(v, j), g = G.g; let head = 'Start of the game', text = 'Step through the game, or drag along the chart.', ring = null;
    if (j) {
      const s = v.H[j - 1], who = this.who(s.t), did = g.describe && v.H[j].l ? g.describe(s, v.H[j].l) : ''; head = `Move ${j}, ${who === 'You' ? 'you' : who}` + (m ? ': ' + m.c.toLowerCase() : ''); text = m ? '' : s.mark ? 'Counting the score.' : 'Looking at this move…';
      if (did) text = did[0].toUpperCase() + did.slice(1) + '. ' + text; if (m && m.c !== 'Best move' && m.m !== null && m.m !== undefined && m.loss >= .04) { const spots = g.spots(m.m); ring = spots; text += !spots.length ? 'Passing was better.' : (g.describe ? `Better was ${g.describe(s, m.m)}` : 'The ring on the board shows a better move') + (g.describe ? ', shown by the rings.' : '.'); }
    }
    if (v.all && j === v.H.length - 1) { const mine = v.H.map((_, k) => this.mark(v, k)).filter(x => x && (G.opt.mode === 'two' || x.t === G.me)), n = c => mine.filter(x => x.c === c).length, b = n('Big mistake'), k = n('Mistake'); head = 'The whole game'; text = `${G.opt.mode === 'two' ? 'Between you: ' : 'You played '}the best move ${n('Best move')} time${n('Best move') === 1 ? '' : 's'} out of ${mine.length}, with ${b + k ? [b && `${b} big mistake${b > 1 ? 's' : ''}`, k && `${k} ${b ? 'smaller one' : 'mistake'}${k > 1 ? 's' : ''}`].filter(Boolean).join(' and ') : 'no mistakes'}.`; ring = null; }
    $('#lt b').textContent = head; $('#lt span').textContent = text; const sig = j + JSON.stringify(ring); if (moved || sig !== v.sig) { v.sig = sig; G.ui = ring ? { hint: ring } : {}; G.draw(); }
    const n = v.H.length - 1, flip = G.me === 1 && G.opt.mode !== 'two', up = k => { const r = v.R[k]; return r ? flip ? 1 - r.p : r.p : null; }, X = k => (k / n * 296 + 2).toFixed(1), Y = p => (50 - p * 46).toFixed(1);
    let path = '', last = null; for (let k = 0; k <= n; k++) { const p = up(k); if (p === null) { if (last !== null) break; continue; } path += `${path ? 'L' : 'M'}${X(k)} ${Y(p)}`; last = k; }
    const dots = v.H.map((_, k) => { const q = this.mark(v, k); return this.bad(q) && (G.opt.mode === 'two' || q.t === G.me) && up(k) !== null ? `<path d="M${X(k)} ${Y(up(k))}h.01" stroke="${q.c === 'Mistake' ? '#ffcf3f' : '#ff5a3c'}" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''; }).join('');
    $('#lg').innerHTML = (last !== null ? `<path d="${path}L${X(last)} 54L2 54z" fill="#f3e6d8"/>` : '') + `<path d="M0 27H300" stroke="#9b8a80" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>${dots}<path d="M${X(j)} 0V54" stroke="#e2462c" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
    const lg = $('#lg'); lg.setAttribute('aria-valuemin', 0); lg.setAttribute('aria-valuemax', n); lg.setAttribute('aria-valuenow', j); const p = up(j); lg.setAttribute('aria-valuetext', `Move ${j}` + (p === null ? '' : `, ${Math.round(p * 100)} percent for ${G.opt.mode === 'two' ? g.sides[0] : 'you'}`));
    $('#lb [data-j="-1"]').disabled = !j; $('#lb [data-j="1"]').disabled = j === n; $('#lm').disabled = this.next() < 0; $('#lp').disabled = j === n; $('#lp').hidden = G.opt.mode === 'online';
  },
  next() { const v = G.rv, n = v.H.length, ok = k => { const m = this.mark(v, k); return this.bad(m) && (G.opt.mode === 'two' || m.t === G.me); }; for (let i = 1; i <= n; i++) { const k = (v.j + i) % n; if (k !== v.j && ok(k)) return k; } return -1; },
  end(quiet) { const v = G.rv; G.rv = null; $('#look').hidden = true; $('#tools').hidden = false; $('#status').hidden = false; G.i = v.back; G.S = G.hist[G.i]; G.ui = {}; if (!quiet) { G.stop(); G.done = true; G.settle(); } },
  resume() { const j = G.rv.j; this.end(true); G.stop(); G.done = false; G.i = j; G.S = G.hist[j]; G.settle(); G.flash('Carry on from here'); }
};
// how many pictures a second this device is managing, for anyone who wants to know. A still table isn't drawn at all, so it reads as resting
let ticking = 0; const meter = () => { clearInterval(ticking); const e = $('#fps'), on = Cfg.d.fps; e.hidden = !on; if (on) ticking = setInterval(() => { const v = ready && Stage.speed; e.textContent = v ? v + ' fps' : 'Resting'; }, 400); };
// the boards that stand on a table: width, depth and how far they reach down
const BASE = { slab: a => [a[0], a[1], 0], woodslab: a => [a[0], a[1], -a[2]], grid: a => { const w = a[2] || a[0] + .6; return [w, w, -.7]; }, mancala: a => a[0] ? [4.6, 11.7, -.34] : [11.7, 4.6, -.34], rack: () => [8, 2.6, 0] };
const upright = () => innerWidth < innerHeight * .8;
let ready = null; // null while the 3D library loads, then true or false

/* Input on the stage */
function bindStage(cv) {
  let d = null; const live = () => G.g && G.g.live, on = new Map(); let pin = null;
  const span = () => { const [a, b] = [...on.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  cv.style.touchAction = 'none';
  // forget every finger: used when a game closes or the page loses focus, where a lift can go unseen
  G.letgo = quiet => { if (d) { clearTimeout(d.lp); if (d.keys && !quiet && G.S && !live()) { G.ui = {}; G.draw(); } } d = pin = null; Stage.held = false; on.clear(); };
  const slack = () => G.touch && (G.duo || KIDS.includes(G.g.id)) ? 22 : 9; // small fingers slide a little
  const hit = it => { if (!it || G.done || G.busy || !G.g.tap || performance.now() < (G.quiet || 0) || (G.g.rest && !G.g.rest(G.S, G))) return; G.g.tap(G.S, it.pick, G); };
  // tapping the picture starts another go, but not with two people or a small child still tapping: they get to see who won, and use the button
  const onward = () => G.opt.mode !== 'two' && G.g.id !== 'balloons' && performance.now() - G.at > 700 && G.restart, more = () => { if (onward()) { G.clearEnd(); G.restart(); } };
  const many = () => live() && G.h && G.h.multi; // games for two people at one screen hear every finger
  cv.addEventListener('pointerdown', e => {
    if (many()) { G.touch = e.pointerType === 'touch'; cv.focus({ preventScroll: true }); if (G.done) return more(); try { cv.setPointerCapture(e.pointerId); } catch { } G.h.down(e.clientX, e.clientY, e.pointerId, e.pointerType); return; }
    if (!G.g) return; if (e.isPrimary) { if (d) clearTimeout(d.lp); d = pin = null; on.clear(); } on.set(e.pointerId, { x: e.clientX, y: e.clientY }); G.touch = e.pointerType === 'touch';
    if (on.size === 2 && !live()) { if (d) { clearTimeout(d.lp); if (d.keys) { G.ui = {}; G.draw(); } d = null; } pin = { ...span(), id: e.pointerId, t: performance.now(), it: Stage.pickAt(e.clientX, e.clientY) }; return; } // two fingers zoom, but a tap beside a resting finger is still a tap
    if (!e.isPrimary && !(live() ? G.h && G.h.any : on.size < 2)) return; try { cv.setPointerCapture(e.pointerId); } catch { } cv.focus({ preventScroll: true }); G.fk = null; Stage.mark(null);
    d = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, b: e.button, mv: false };
    if (live()) { if (G.done) { d = null; return more(); } d.cap = G.h.down && G.h.down(e.clientX, e.clientY); return; }
    d.it = Stage.pickAt(e.clientX, e.clientY);
    if (d.it && G.g.alt && e.button === 0) d.lp = setTimeout(() => { if (d && !d.mv && !G.busy && !G.done && G.g && G.g.alt) { d.used = true; Sound.buzz(15); G.g.alt(G.S, d.it.pick, G); } }, 380);
  });
  cv.addEventListener('pointermove', e => {
    if (many()) { if (G.h.move) G.h.move(e.clientX, e.clientY, e.pointerId, e.pointerType); return; }
    if (on.has(e.pointerId)) on.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pin && on.size >= 2) { const s = span(); if (pin.id !== undefined) { if (Math.abs(s.d - pin.d) < 24 && Math.hypot(s.x - pin.x, s.y - pin.y) < 18) return; pin = s; return; } Stage.pan(s.x - pin.x, s.y - pin.y); if (pin.d > 10) Stage.zoomAt(s.d / pin.d, s.x, s.y); pin = s; return; }
    if (!d || e.pointerId !== d.id) return; const x = e.clientX, y = e.clientY;
    if (live()) { if (d.cap) G.h.move && G.h.move(x, y); else Stage.orbit(x - d.lx, y - d.ly); d.lx = x; d.ly = y; return; }
    if (!d.mv && Math.hypot(x - d.x, y - d.y) > slack()) {
      d.mv = true; clearTimeout(d.lp); if (d.used) return;
      const can = d.it && !G.busy && !G.done && G.g.grab && (!G.g.rest || G.g.rest(G.S, G)) && G.g.grab(G.S, d.it.pick, G);
      if (can) { G.ui = {}; G.g.tap(G.S, d.it.pick, G); Stage.settle(); d.keys = can; const p = Stage.planeAt(d.x, d.y, .5); d.h = (p ? [...can, ...can.map(k => 'lit' + k)] : []).map(k => { const o = Stage.objs.get(k); return o && { o, p: o.o.position.clone().sub(p) }; }).filter(Boolean); }
      else if (G.ui.aim !== undefined && Stage.zoom === 1) d.aim = true;
    }
    if (d.mv && d.keys) { const p = Stage.planeAt(x, y, .5); if (p) d.h.forEach(({ o, p: q }) => { if (!o.loose) { o.loose = true; Stage.out(o.o); Stage.held = true; } o.o.position.set(p.x + q.x, q.y + .5 + .75, p.z + q.z); }); Stage.dirty(); }
    else if (d.aim) { const it = Stage.pickAt(x, y); if (it && it.pick !== G.ui.aim && !G.busy && !(G.g.free && !G.g.free(G.S, it.pick))) { const n = G.ui; G.ui = {}; const s = G.S; G.g.tap(G.S, it.pick, G); if (G.S === s && G.ui.aim === undefined) { G.ui = n; G.draw(); } } }
    else if (d.mv && G.g.swipe) { const w = Math.abs(x - d.x), h = Math.abs(y - d.y); if (!d.swiped && Math.max(w, h) > 26 && !G.busy && !G.done) { d.swiped = true; G.g.swipe(w > h ? x > d.x ? 'right' : 'left' : y > d.y ? 'down' : 'up', G); } }
    else if (d.mv && !d.used) Stage.zoom > 1 ? Stage.pan(x - d.lx, y - d.ly) : Stage.orbit(x - d.lx, y - d.ly); d.lx = x; d.ly = y;
  });
  const up = e => {
    if (many()) { if (G.h.up) G.h.up(e.pointerId); return; }
    on.delete(e.pointerId); if (pin) { const p = pin; if (!on.size) pin = null; if (e.pointerId === p.id && e.type === 'pointerup' && performance.now() - p.t < 700 && G.g && !live()) hit(p.it); return; }
    if (!d || e.pointerId !== d.id) return; const q = d; d = null; Stage.held = false; clearTimeout(q.lp); if (live()) { if (G.h && G.h.up) G.h.up(); return; } if (q.used || !G.g) return;
    if (q.keys && G.g.fling && e.type === 'pointerup') { const dx = e.clientX - q.x, dy = e.clientY - q.y; G.ui = {}; if (Math.hypot(dx, dy) > 14) G.g.fling(q.it.pick, Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * 8, G); else G.draw(); return; }
    if (q.keys) { const n = G.S, t = e.type === 'pointerup' && Stage.pickAt(e.clientX, e.clientY, q.keys); if (t && JSON.stringify(t.pick) !== JSON.stringify(q.it.pick)) G.g.tap(G.S, t.pick, G); if (G.S === n && !G.busy) { G.ui = {}; G.draw(); } return; }
    if (q.mv || e.type !== 'pointerup' || q.b === 2) return; hit(q.it);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { if (!G.g || G.g.live) return; e.preventDefault(); Stage.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('contextmenu', e => { e.preventDefault(); if (!G.g || G.done || G.busy || !G.g.alt) return; const it = Stage.pickAt(e.clientX, e.clientY); if (it && !(d && d.used)) { if (d) d.used = true; G.g.alt(G.S, it.pick, G); } });
}
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
function walk(dir) { // move the keyboard pointer to the nearest thing that way
  const all = [], seen = new Set(); for (const e of Stage.objs.values()) if (e.it.pick !== undefined) { const j = JSON.stringify(e.it.pick); if (seen.has(j)) continue; seen.add(j); all.push(e.it); } if (!all.length) return;
  const cur = G.fk && Stage.objs.get(G.fk); let b = null; if (!cur) b = all.sort((x, y) => Math.hypot(...Stage.screen(x.p || [0, 0, 0])) - Math.hypot(...Stage.screen(y.p || [0, 0, 0])))[0];
  else { const c = Stage.screen(cur.it.p), [dx, dy] = dir; let bd = 1e9; for (const it of all) { if (JSON.stringify(it.pick) === JSON.stringify(cur.it.pick)) continue; const s = Stage.screen(it.p), a = (s[0] - c[0]) * dx + (s[1] - c[1]) * dy, o = Math.abs((s[0] - c[0]) * dy) + Math.abs((s[1] - c[1]) * dx); if (a < .004) continue; const v = a + o * 2.4; if (v < bd) { bd = v; b = it; } } } if (b) { G.fk = b.k; Stage.mark(b); $('#live').textContent = b.label || ''; }
}
addEventListener('keydown', e => {
  if (!G.g || !ready || $('#dlg').open) return; G.touch = false; const g = G.g, btn = e.target.closest && e.target.closest('button,a');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return G.undo(e.shiftKey ? 1 : -1); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (btn && (e.key === 'Enter' || e.key === ' ')) return;
  if (g.live) { if (G.done) { if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat && performance.now() - G.at > (G.opt.mode === 'two' ? 3000 : 700)) { e.preventDefault(); G.clearEnd(); G.restart(); } return; } if (G.h && G.h.key && !(e.repeat && e.code === 'Space') && G.h.key(e.code, true)) e.preventDefault(); return; }
  if (G.rv) { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); Look.go(G.rv.j + d); } else if (e.key === 'Escape') Look.end(); return; }
  if (G.done) return; if (g.keydown && !G.busy && g.keydown(e, G)) return e.preventDefault();
  if (DIR[e.key]) { e.preventDefault(); return walk(DIR[e.key]); } if (e.key === 'Escape') { G.ui = {}; return G.draw(); }
  const f = G.fk && Stage.objs.get(G.fk); if (f && !G.busy && (!g.rest || g.rest(G.S, G))) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.tap(G.S, f.it.pick, G); } else if (e.key.toLowerCase() === 'f' && g.alt) g.alt(G.S, f.it.pick, G); }
});
addEventListener('keyup', e => { if (G.g && G.g.live && G.h && G.h.key) G.h.key(e.code, false); });
const release = () => { if (G.h) { if (G.h.up) G.h.up(); if (G.h.rest) G.h.rest(); } else if (G.g && G.letgo) G.letgo(); };
addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
setInterval(() => { if (G.g && G.g.clock && !G.done && !document.hidden && G.S && G.S.m && !$('#dlg').open) { G.sec++; G.hud(); if (G.sec % 5 === 0) G.save(); } }, 1000);

/* Menu */
let filter = 'all', words = '';
const link = g => '#' + (filter === 'two' || filter === 'kids' ? twoUp(g) ? 'two-' : '' : '') + g.id;
const shown = () => { const like = store.get('liked') || [], w = words.toLowerCase().trim().split(/\s+/).filter(Boolean), L = BG.games.filter(g => (filter === 'all' || g.group === filter || (filter === 'two' && twoUp(g)) || (filter === 'kids' && KIDS.includes(g.id)) || (filter === 'liked' && like.includes(g.id))) && w.every(x => (g.name + ' ' + (g.tag || '') + ' ' + g.blurb).toLowerCase().includes(x))); return filter === 'kids' ? L.sort((a, b) => KIDS.indexOf(a.id) - KIDS.indexOf(b.id)) : L; };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const lapTime = b => `${b / 60 | 0}:${(b % 60).toFixed(1).padStart(4, '0')}`;
function tile(g, href, note, line) { const a = el('a'), im = el('img'), b = el('b', '', g.name); a.href = href; a.style.setProperty('--c', g.color); im.src = `thumbs/${g.id}.jpg`; im.alt = ''; im.width = 480; im.height = 360; im.loading = 'lazy'; a.append(im, b); if (line) a.append(el('span', '', line)); if (note) a.append(el('i', '', note)); return a; }
const saved = (g, two) => { const v = !g.live && store.get('game.' + g.id + (two ? '.two' : '')); return v && !v.over && v.hist && (v.hist.length > 1 || v.i > 0 || (g.id === 'backgammon' && v.at)) ? v : null; };
function cards() {
  // games you were in the middle of, latest first
  const mid = BG.games.flatMap(g => [[g, saved(g), ''], [g, saved(g, true), 'two-']]).filter(x => x[1]).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 8), online = !SMALL && (Net.g || (Net.saved() || {}).g); $('#resume').hidden = !mid.length;
  $('#resume .row').replaceChildren(...mid.map(([g, v, two]) => { let t = ''; try { t = v.opt && (g.opts || []).some(o => o.k === 'level') ? (v.opt.mode === 'two' ? 'Two players' : `Computer, ${v.opt.level || 'medium'}`) : g.say(v.hist[v.i], { time: () => G.time(v.sec || 0), opt: v.opt || {}, me: 0 }); } catch { } return tile(g, '#' + two + g.id, '', two ? 'Two players' : t); }));
  $('#duo .row').replaceChildren(...[...KIDS.filter(id => twoUp(BG.games.find(g => g.id === id))), ...BG.games.filter(g => twoUp(g) && !KIDS.includes(g.id)).map(g => g.id)].map(id => { const g = BG.games.find(x => x.id === id); return tile(g, '#two-' + id, KIDS.includes(id) ? 'Easy to learn' : '', g.tag); }));
  // today's puzzles
  const now = Day.today(), n = Day.streak(); $('#streak').textContent = n > 1 ? `${n} days in a row.` : ''; $('#daily').replaceChildren(...(SMALL ? [] : DAILY).map(id => { const g = BG.games.find(x => x.id === id), r = now[id], s = store.get(`game.${id}.day`), part = s && s.day === Day.key() && !s.over && s.hist.length > 1; const a = tile(g, '#daily-' + id, '', r ? 'Done' + (r.note ? ', ' + r.note : '') : part ? 'In progress' : 'Play today’s'); if (r) a.classList.add('ok'); return a; }));
  const like = store.get('liked') || []; if (filter === 'liked' && !like.length) filter = 'all'; const list = shown(); $('#filter [data-f=liked]').hidden = !like.length; $('#none').hidden = !!list.length; $('#lucky').disabled = !list.length;
  $('#games').replaceChildren(...list.map(g => { const s = store.get('stat.' + g.id), b = store.get('best.' + g.id), a = tile(g, link(g), saved(g, link(g).startsWith('#two-')) ? 'In progress' : g.badge ? g.badge() : g.live || g.high ? (b ? 'Best ' + (g.id === 'thrust' ? lapTime(b) : b) : '') : s && s.w ? `Won ${s.w} of ${s.p}` : ''); a.append(el('span', 'long', g.blurb), el('span', 'short', g.tag || '')); if (s && s.lv && Object.values(s.lv).some(x => x.w)) { const e = el('em', '', ...Object.keys(LEVELS).map(l => el('u', s.lv[l] && s.lv[l].w ? 'y' : ''))); e.title = 'Computer beaten on ' + Object.keys(LEVELS).filter(l => s.lv[l] && s.lv[l].w).join(', '); a.append(e); } const h = el('button', 'heart', '♥'), on = like.includes(g.id); h.type = 'button'; h.setAttribute('aria-pressed', on); h.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${g.name} ${on ? 'from' : 'to'} favourites`); h.onclick = () => { const l = store.get('liked') || []; store.set('liked', l.includes(g.id) ? l.filter(x => x !== g.id) : [...l, g.id]); cards(); const again = $(`#games [data-h="${g.id}"]`); if (again) again.focus(); }; h.dataset.h = g.id; return el('div', 'tile', a, h); }));
  document.querySelectorAll('#filter button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === filter)); $('#cont').hidden = !online;
  if (online) { const c = $('#cont'); c.textContent = 'Back to online ' + BG.games.find(g => g.id === online.id).name; c.onclick = () => { if (Net.g) Net.show(); else { c.textContent = 'Connecting…'; Net.resume(Net.saved()).then(home1); } }; }
}
/* Your record: what you have won, and a way to carry it to another device */
const Rec = {
  num: (v, top = 1e6) => Number.isFinite(v) && v >= 0 && v <= top ? v : 0,
  pack() { const d = {}; for (const g of BG.games) for (const k of ['stat.', 'best.']) { const v = store.get(k + g.id); if (v !== null) d[k + g.id] = v; } d.daily = Day.all(); const t = store.get('tactics'); if (t) d.tactics = t; let t8 = ''; for (const b of new TextEncoder().encode(JSON.stringify(d))) t8 += String.fromCharCode(b); return 'BENGAMES1.' + btoa(t8); },
  // take in a backup. Only known games and plain numbers get through, and whichever side has played more wins
  unpack(txt) {
    let d; try { const m = txt.replace(/\s+/g, '').match(/^BENGAMES1\.([A-Za-z0-9+/=]+)$/); const raw = atob(m[1]); let s = raw; try { s = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, c => c.charCodeAt(0))); } catch { } d = JSON.parse(s); } catch { return false; } if (!d || typeof d !== 'object') return false; const n = this.num, one = x => ({ p: n(x.p) | 0, w: n(x.w) | 0, run: n(x.run) | 0 });
    for (const g of BG.games) { const s = d['stat.' + g.id], o = store.get('stat.' + g.id), b = d['best.' + g.id], c = store.get('best.' + g.id); if (s && typeof s === 'object' && (!o || n(s.p) > o.p)) { const v = one(s); if (s.lv && typeof s.lv === 'object') { v.lv = {}; for (const l of Object.keys(LEVELS)) if (s.lv[l]) v.lv[l] = one(s.lv[l]); } store.set('stat.' + g.id, v); } if (n(b) && (c === null || (g.id === 'thrust' ? b < c : b > c))) store.set('best.' + g.id, b); }
    if (d.daily && typeof d.daily === 'object') { const a = Day.all(), end = Day.key(new Date(Date.now() + 2 * 864e5)); for (const k of Object.keys(d.daily)) if (/^20\d\d-[01]\d-[0-3]\d$/.test(k) && k > '2026' && k <= end && Date.parse(k + 'T12:00')) for (const id of DAILY) { const r = (d.daily[k] || {})[id]; if (r && !(a[k] || {})[id]) a[k] = { ...a[k], [id]: { win: !!r.win, note: String(r.note || '').slice(0, 60) } }; } store.set('daily', a); }
    const t = d.tactics, u = store.get('tactics'), seen = t && Array.isArray(t.seen) ? [...new Set(t.seen.filter(x => typeof x === 'string' && /^[a-z0-9]{1,8}$/.test(x)))].slice(-600) : []; if (seen.length > (u ? u.seen.length : 0)) store.set('tactics', { r: n(t.r, 4000) >= 300 ? t.r : u ? u.r : 800, run: n(t.run) | 0, seen }); best.mem = {}; return true;
  },
  async open() {
    const out = [], all = Day.all(), line = (t, c = 'sub') => { const p = el('p', c, t); out.push(p); }; let won = 0; const rows = [];
    for (const g of BG.games) { const s = store.get('stat.' + g.id), b = store.get('best.' + g.id); if (!s && b === null) continue; let t = ''; if (g.badge && g.badge()) t = `${g.badge()}, ${s ? s.w : 0} solved`; else if (g.live || g.high) t = b === null ? '' : 'Best ' + (g.id === 'thrust' ? lapTime(b) : b); else if (s) { const top = s.lv && Object.keys(LEVELS).filter(l => s.lv[l] && s.lv[l].w).pop(); t = `Won ${s.w} of ${s.p}` + (top ? `, up to ${LEVELS[top].toLowerCase()}` : ''); } if (s && !g.live) won += s.w; if (t) rows.push(el('li', '', el('b', '', g.name), el('span', '', t))); }
    const cal = el('div', 'cal'), d = new Date(); d.setDate(d.getDate() - 27); let days = 0; for (let i = 0; i < 28; i++) { const n = Object.keys(all[Day.key(d)] || {}).length, u = el('u', n ? 'n' + Math.min(3, Math.ceil(n / 2)) : ''); if (n) days++; u.title = `${d.toLocaleDateString('en-CA', { day: 'numeric', month: 'short' })}: ${n} of ${DAILY.length}`; cal.append(u); d.setDate(d.getDate() + 1); } cal.setAttribute('role', 'img'); cal.setAttribute('aria-label', `Daily puzzles done on ${days} of the last 28 days`);
    line(rows.length ? `${won} game${won === 1 ? '' : 's'} won. Daily puzzles: ${Day.streak()} in a row now, ${Day.best()} at best.` : 'Nothing here yet. Play something and it will show up.'); if (days) { line('The last four weeks of daily puzzles'); out.push(cal); } if (rows.length) out.push(el('ul', 'rec', ...rows));
    const v = await G.modal('Your record', '', out, [[0, 'Done', true], ...(rows.length ? [[1, 'Copy a backup']] : []), [2, 'Restore']]);
    if (v === 1) { const t = this.pack(); try { await navigator.clipboard.writeText(t); await G.tell('Backup copied', 'Send it to yourself. On the other device, open Your record, choose Restore and paste it in.'); } catch { const a = document.createElement('textarea'); a.id = 'copy'; a.value = t; a.rows = 6; a.readOnly = true; const p = G.modal('Your backup', 'Copy this text and keep it. On the other device, choose Restore and paste it in.', [a], [[1, 'Done', true]]); a.select(); await p; } }
    if (v === 2) { const a = document.createElement('textarea'); a.id = 'copy'; a.rows = 6; a.setAttribute('aria-label', 'Backup text'); const p = G.modal('Restore a backup', 'Paste the text you copied on the other device. Nothing you’ve already done here is lost.', [a], [[1, 'Restore', true], [0, 'Cancel']]); a.focus(); if (await p) { const ok = this.unpack(a.value); await G.tell(ok ? 'Restored' : 'That didn’t work', ok ? 'Your record is up to date on this device.' : 'The text isn’t a BenGames backup, or part of it is missing.'); if (ok) cards(); } }
  }
};
let routed = false, eye = null; // watches whether the picture at the top is on screen
function hero() {
  if (!ready) return; Stage.place($('#hero')); Stage.clear(); if (SMALL) return zoo(); Stage.bg = '#e2462c'; const w = Stage.cam.aspect; Stage.setView(w < 1.3 ? { w: 8.6, h: 5, y: 2.1, tilt: 24, cz: .3 } : { w: 11.5, h: 4.4, y: 2, tilt: 24 });
  Stage.sync([
    { k: 'kn', m: 'chess', a: ['n', true], p: [-.9, 0, .3], r: [0, -.5, 0], s: 1.9 }, { k: 'q', m: 'chess', a: ['q', false], p: [.9, 0, -.9], s: 1.9 }, { k: 'pw', m: 'chess', a: ['p', false], p: [2.3, 0, .9], s: 1.7 },
    ...[[1, 0, -4.1, -.6, .5], [13, 1, -3.4, -.9, .2], [12, 2, -2.7, -1, -.1]].map(([r, s, x, z, a], i) => ({ k: 'c' + i, m: 'card', a: [r, s], p: [x, .8 + i * .03, z], r: [1.12, 0, a], s: 1.25 })),
    { k: 'd1', m: 'die', a: [5], p: [-2.6, 0, 1.5], r: [0, .5, 0], s: 1.15 }, { k: 'd2', m: 'die', a: [6], p: [-3.9, 0, 1.5], r: [0, -.3, 0], s: 1.15 }, { k: 'g1', m: 'gem', a: [1], p: [3.6, .05, 1.3], s: 1.6 }, { k: 'g2', m: 'gem', a: [2], p: [4.7, 0, .3], s: 1.5 }, { k: 'g3', m: 'gem', a: [3], p: [.7, 0, 1.75], s: 1.1 },
    { k: 's1', m: 'stone', a: [true], p: [-1.2, 0, 2.05], s: 1.1 }, { k: 's2', m: 'stone', a: [false], p: [-.4, 0, 2.2], s: 1.1 }, { k: 'dr', m: 'draught', a: ['#f7d046', true], p: [4.1, 0, -1.4], s: 1.7 }, { k: 'v', m: 'vial', a: [3.1], p: [2.7, 0, -1.2], s: .72 }, ...[0, 1, 2].map(j => ({ k: 'l' + j, m: 'liquid', a: [['#2f7de1', '#ffc53a', '#2fae66'][j], j === 0], p: [2.7, .015 + j * .52, -1.2], s: .72 }))
  ], true);
  if (!calm) { let t = 0; const o = k => Stage.objs.get(k).o; let vis = true; if (eye) eye.disconnect(); eye = new IntersectionObserver(e => { vis = e.at(-1).isIntersecting; }); eye.observe($('#hero')); Stage.frame = dt => { if (!vis) return false; t += dt; o('g1').rotation.y = t * .8; o('g2').rotation.y = -t * .7; o('g3').rotation.y = t; o('kn').rotation.y = -.5 + Math.sin(t * .6) * .35; o('q').rotation.y = t * .3; }; }
}
function zoo() { // the picture on kids.html
  Stage.bg = '#5a3aa0'; Stage.setView({ w: 10, h: 4, y: 1.5, tilt: 24 });
  Stage.sync([...[0, 1, 2, 3].map(i => ({ k: 'z' + i, m: 'animal', a: [i], p: [(i - 1.5) * 2.5, 0, -.3], r: [0, (1.5 - i) * .16, 0], s: 2.3 })), ...['A', 'B', 'C'].map((c, i) => ({ k: 'l' + c, m: 'letter', a: [c, ['#ffd23f', '#5fd38a', '#6fb1ee'][i], '#2a1746'], p: [(i - 1) * 2.4, 0, 1.75], r: [.35, (1 - i) * .15, 0], s: 1.15 }))], true);
  if (!calm) { let t = 0; Stage.frame = dt => { if (scrollY > innerHeight) return false; t += dt; for (let i = 0; i < 4; i++) { const e = Stage.objs.get('z' + i); if (e) e.o.position.y = Math.max(0, Math.sin(t * 2.4 - i * 1.1)) ** 3 * .35; } }; }
}
function home() { G.close(); document.title = APP; $('#play').hidden = true; $('#menu').hidden = false; document.body.classList.remove('playing'); cards(); hero(); }
const home1 = () => { if (!G.g && !$('#menu').hidden && !Net.g) home(); };
// Back to the menu without leaving the game behind in the history, so the phone's own back gesture doesn't open it again
const installed = () => matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches && window === window.top;
function leave() { if (!location.hash) return home(); if (installed() && history.state && history.state.menu) history.back(); else location.replace('#'); }
function route() { if (SMALL && NAMED.test(location.hash)) return location.reload(); if (installed() && location.hash && !$('#menu').hidden && history.length > 1 && !history.state && routed) history.replaceState({ menu: 1 }, ''); routed = true; const h = location.hash.slice(1), id = h.replace(/^(daily|two)-/, ''), day = h.startsWith('daily-'), two = h.startsWith('two-'); if (BG.games.some(g => g.id === id) && (!day || DAILY.includes(id))) G.open(id, day, two); else home(); }
{
  if (SMALL) $('#top h1').textContent = APP;
  $('#filter').onclick = e => { const f = e.target.dataset.f; if (f) { filter = f; cards(); } };
  $('#find').oninput = e => { words = e.target.value; cards(); }; $('#find').onkeydown = e => { if (e.key === 'Enter') { const g = shown()[0]; if (g) location.hash = link(g); } }; $('#lucky').onclick = () => { const L = shown(); if (L.length) location.hash = link(L[rnd(L.length)]); };
  $('#online').onclick = () => Net.dialog(); $('#rec').onclick = () => Rec.open(); $('#set0').onclick = $('#set').onclick = () => G.settings();
  $('#undo').onclick = () => G.undo(-1); $('#redo').onclick = () => G.undo(1); $('#new').onclick = () => { if (ready) G.setup(); }; $('#how').onclick = () => G.rules();
  document.querySelectorAll('.lv').forEach(b => { b.onclick = () => G.level(); }); $('#tip button').onclick = () => G.tip(null); $('#fit').onclick = () => Stage.whole();
  $('#back2').onclick = () => Look.start(); $('#lx').onclick = () => Look.end(); $('#lp').onclick = () => Look.resume(); $('#lm').onclick = () => { const k = Look.next(); if (k >= 0) Look.go(k); }; document.querySelectorAll('#lb [data-j]').forEach(b => { b.onclick = () => Look.go(G.rv.j + +b.dataset.j); });
  { const lg = $('#lg'), at = e => { const r = lg.getBoundingClientRect(), n = G.rv.H.length - 1, j = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * n); if (j !== G.rv.j) Look.go(j); }; lg.onpointerdown = e => { lg.setPointerCapture(e.pointerId); at(e); }; lg.onpointermove = e => { if (lg.hasPointerCapture(e.pointerId)) at(e); }; }
  $('#back').onclick = leave;
  addEventListener('hashchange', route); route(); Brain.start(); // the menu works before the 3D library has arrived
  const three = window.THREE ? Promise.resolve() : new Promise((ok, no) => { const s = $('#three'); s.onload = ok; s.onerror = no; if (window.THREE) ok(); });
  const start = async () => {
    try { await three; Kit.boot(); Stage.init($('#hero')); ready = true; bindStage(Stage.ren.domElement); Stage.ren.domElement.tabIndex = 0; Stage.ren.domElement.setAttribute('aria-label', 'Game board. Use the arrow keys to move and Enter to choose.'); Stage.ren.domElement.setAttribute('role', 'application'); } catch (e) { console.error(e); ready = false; $('#hero').hidden = true; }
    try { await Promise.race([document.fonts.load('40px "Titan One"'), new Promise(r => setTimeout(r, 2500))]); } catch { }
    Stage.onresize = () => { const p = upright(); if (G.g && G.S && !G.g.live && p !== G.portrait) { G.portrait = p; G.draw(G.S, true); } else G.portrait = p; }; Stage.onzoom = z => { $('#fit').hidden = z <= 1.001; };
    route(); const v = !SMALL && Net.saved(true); if (v && location.hash === '#' + v.g.id) Net.resume(v);
  };
  start(); meter();
}
