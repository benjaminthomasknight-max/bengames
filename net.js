// Online tables. Each player keeps the whole position in their own presence, stamped with a match number n
// and a move number v. The higher stamp wins, so a dropped or repeated message can't lose a move.
const Net = {
  GAMES: ['chess', 'checkers', 'reversi', 'four', 'mancala', 'gomoku', 'go', 'backgammon'],
  lobby: null, r: null, g: null, late: null, tok: null, seat: 0, boss: false, them: '', trail: [], bad: '', live: false, tables: [], onTables: null,
  nick: () => store.get('nick') || '',
  me() { return !this.g ? 0 : (this.seat + this.g.n - 1) % 2; },
  on() { return !!(G.g && this.g && G.opt.mode === 'online' && G.g.id === this.g.id); },
  ready() { return !!(this.live && this.g && this.g.st.every(Boolean)); },
  async connect() {
    if (this.lobby) return this.lobby; if (!window.claude || !claude.use) return null;
    this.wait = this.wait || Promise.race([claude.use('room'), new Promise(r => setTimeout(() => r(null), 25000))]).catch(() => null); const l = await this.wait; this.wait = null; if (!l) return null;
    if (!this.lobby) { this.lobby = l; l.onPeers(({ peers }) => { this.tables = peers.filter(p => !p.sameTab && p.presence.tb && this.GAMES.includes(p.presence.tb.g) && /^[\w-]{1,40}$/.test(p.presence.tb.r)).slice(0, 40).map(({ presence: { n, tb } }) => ({ who: this.clean(n), r: tb.r, g: tb.g, s: ['9', '13', '19'].includes(tb.s) ? tb.s : '9' })); if (this.onTables) this.onTables(); }, () => { this.lobby = null; this.lost(); }); }
    return this.lobby;
  },
  clean: s => String(s || '').replace(/[^\p{L}\p{N} .'’-]/gu, '').trim().slice(0, 16) || 'A friend',
  lost() { this.live = false; this.r = null; if (this.on()) { G.flash('The connection was lost. Reload to rejoin'); G.hud(); } },
  // A table is a name that its players carry in what they share with everyone here. (Rooms of their own aren't offered to every page.)
  table(l, name) {
    let gone = false; return {
      presence: p => gone ? Promise.resolve() : l.presence({ rm: name, ...p }), leave: () => { gone = true; return l.presence({ rm: null, t: null, q: null, g: null, e: null }); },
      onPeers: (f, err) => l.onPeers(({ peers }) => { if (!gone) f({ peers: peers.filter(p => p.sameTab || p.presence.rm === name) }); }, err)
    };
  },
  async enter(name) { // sit down at a table and listen
    const l = await this.connect(); if (!l) return false; this.r = this.table(l, name); this.name = name; this.off = this.r.onPeers(c => this.hear(c.peers), () => this.lost()); return true;
  },
  say(extra) { if (this.r) this.r.presence({ n: this.nick(), t: this.tok, g: this.g, ...extra }).catch(() => { }); if (this.g) this.save(); },
  save() { const v = JSON.stringify({ name: this.name, tok: this.tok, seat: this.seat, boss: this.boss, them: this.them, trail: this.trail, g: this.g, at: Date.now() }); try { sessionStorage.setItem('bengames.net', v); localStorage.setItem('bengames.net', v); } catch { } },
  saved(tabOnly) { try { const v = JSON.parse(sessionStorage.getItem('bengames.net') || (tabOnly ? null : localStorage.getItem('bengames.net'))); return v && v.g && Date.now() - v.at < 6 * 36e5 ? v : null; } catch { return null; } },
  async host(id, opt) {
    if (!await this.named()) return; if (!await this.connect()) return this.sorry(); this.leave(); const g = BG.games.find(x => x.id === id), o = { ...Object.fromEntries((g.opts || []).map(o => [o.k, o.def || o.choices[0][0]])), ...opt, mode: 'online' };
    this.tok = this.id(); this.seat = +o.side || 0; this.boss = true; this.them = ''; if (!await this.enter('t-' + this.id())) return this.sorry();
    const st = [null, null]; st[this.seat] = this.tok; this.g = { id, opt: { mode: 'online', n: o.n }, n: 1, v: 0, S: g.init(o), st, x: null }; this.say(); this.lobby.presence({ n: this.nick(), tb: { r: this.name, g: id, s: o.n || '' } }).catch(() => { }); this.show();
  },
  async join(t) {
    if (!await this.named()) return; this.leave(); this.tok = this.id(); this.boss = false; this.g = null; this.pending = t; if (!await this.enter(t.r)) return this.sorry(); this.say({ g: null, q: this.tok });
    this.jt = setTimeout(() => { if (this.pending === t) { this.leave(); G.tell('Couldn’t join', 'That table has closed or just filled up. Try another one.'); } }, 9000);
  },
  async resume(v) {
    if (!await this.connect()) return this.sorry(); this.leave(true); Object.assign(this, { tok: v.tok, seat: v.seat, boss: v.boss, them: v.them, trail: v.trail || [], g: v.g }); if (!await this.enter(v.name)) return this.sorry(); this.say();
    if (!this.g.st.every(Boolean)) this.lobby.presence({ n: this.nick(), tb: { r: this.name, g: this.g.id, s: this.g.opt.n || '' } }).catch(() => { }); this.show();
  },
  SAY: ['Hello!', 'Good move', 'Oops', 'Let me think', 'Good game', 'Thank you'], said: 0,
  async chat() { const i = await G.modal(`Say something to ${this.them}`, '', [], this.SAY.map((t, i) => [i + 1, t])); if (i && this.r) { this.r.presence({ e: [i - 1, ++this.said] }).catch(() => { }); G.flash('You: ' + this.SAY[i - 1]); } },
  leave(keep) { if (this.off) this.off(); this.off = null; if (this.r) this.r.leave().catch(() => { }); this.r = null; this.live = false; clearTimeout(this.jt); this.pending = this.late = null; this.g = null; this.trail = []; if (this.lobby) this.lobby.presence({ tb: null }).catch(() => { }); if (!keep) try { sessionStorage.removeItem('bengames.net'); localStorage.removeItem('bengames.net'); } catch { } },
  id: () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => (b % 36).toString(36)).join(''),
  async named() { if (this.nick()) return true; const n = await G.prompt('What should other players call you?', '', 'Continue', 16); if (!n) return false; store.set('nick', this.clean(n)); return true; },
  sorry() { return G.tell('Online play isn’t available', 'Open BenGames on claude.ai while signed in. If someone shared it with you, they need to have invited you by email or be in your organization.'); },
  hear(peers) {
    const oth = peers.filter(p => !p.sameTab && p.presence.t);
    if (this.pending) { for (const p of oth) { const g = p.presence.g; if (!g || !this.GAMES.includes(g.id) || !Array.isArray(g.st)) continue; const s = g.st.indexOf(this.tok); if (s < 0 || !this.stamp(g)) continue; const o = this.optOf(g), d = BG.games.find(x => x.id === g.id), opp = 1 - (s + g.n - 1) % 2; let S = null; try { S = this.start(d, g.S, opp, o); } catch { } if (S && (g.x === null || g.x === undefined || g.x === opp)) { this.pending = null; this.seat = s; this.trail = [S]; this.g = { id: g.id, opt: o, n: g.n, v: g.v, S, st: g.st.slice(0, 2), x: g.x === opp ? opp : null }; this.them = this.clean(p.presence.n); this.live = true; this.say({ q: null }); this.show(); Sound.good(); return; } } return; }
    if (!this.g) return;
    if (this.boss && this.g.st.includes(null)) { const c = oth.find(p => typeof p.presence.q === 'string' && p.presence.q === p.presence.t); if (!c) return; this.g.st[1 - this.seat] = c.presence.t; this.them = this.clean(c.presence.n); this.live = true; this.lobby.presence({ tb: null }).catch(() => { }); this.say(); Sound.good(); G.flash(this.them + ' joined your table'); if (this.on()) { G.draw(); G.settle(); } return; }
    const op = oth.find(p => p.presence.t === this.g.st[1 - this.seat]), was = this.live; this.live = !!op; if (op) this.them = this.clean(op.presence.n);
    if (this.on() && was !== this.live) { G.flash(this.them + (this.live ? ' is back' : ' lost their connection')); G.draw(); }
    const e = op && op.presence.e; if (Array.isArray(e) && this.SAY[e[0]] && Number.isInteger(e[1])) { if (this.heard !== undefined && e[1] !== this.heard) { Sound.good(); if (this.on()) G.flash(`${this.them}: ${this.SAY[e[0]]}`); } this.heard = e[1]; } else if (op) this.heard = 0;
    if (op && op.presence.g) this.take(op.presence.g);
  },
  optOf: g => ({ mode: 'online', n: g.opt && ['9', '13', '19'].includes(g.opt.n) ? g.opt.n : '9' }),
  // Never trust a position from another page. Work out how the other player could have got there by legal play and keep our
  // own copy of that; if they couldn't have, ignore it. Several quick moves can arrive as one, so this looks past one move.
  sem: (d, S) => d.sem ? d.sem(S) : JSON.stringify([S.b, S.t]),
  reach(d, A, B, opp) {
    if (d.trace) return d.trace(A, B, opp); const w = this.sem(d, B), n = S => S.b.filter(Boolean).length; if (this.sem(d, A) === w) return A;
    const go = S => { if (S.t !== opp || d.over(S)) return null; for (const m of d.moves(S)) { if (typeof m === 'number' && !B.b[m]) continue; const N = d.play(S, m); if (this.sem(d, N) === w) return N; if (N.t === opp && n(N) < n(B)) { const r = go(N); if (r) return r; } } return null; }; return go(A);
  },
  start(d, B, opp, o) { for (const A of d.starts ? d.starts(B) : [d.init(o)]) { const r = this.reach(d, A, B, opp); if (r) return r; } return null; },
  // Both players can act at once, so the other side may have built on an earlier position of mine that they hadn't seen past.
  from(d, B, opp) { for (const A of [this.g.S, ...this.trail.slice().reverse()]) { const r = this.reach(d, A, B, opp); if (r) return r; } return null; },
  stamp: g => Number.isInteger(g.n) && g.n > 0 && g.n < 1e4 && Number.isInteger(g.v) && g.v >= 0 && g.v < 1e6,
  side(n) { return (this.seat + n - 1) % 2; },
  // The other side started again while our copy of the last game was still going. That happens when their winning move and the
  // new game arrive together, but nobody should be able to wipe out a game they are losing, so ask.
  async askNew() {
    if (this.asked || !this.late || !this.on()) return; this.asked = true; const g = this.g; let v; try { v = await G.ask(`${this.them} started a new game`, [[1, 'Join it'], [0, 'Leave the table']], 'The last one hadn’t finished on your side.'); } finally { this.asked = false; }
    if (this.g !== g || !this.late) return; if (v) { const h = this.late; this.late = null; this.take(h, true); } else if (v === 0) { this.leave(); G.fresh({}); } else G.hud();
  },
  take(h, sure) {
    const g = this.g; if (h.id !== g.id || !this.stamp(h) || h.n < g.n || (h.n === g.n && h.v < g.v)) return; const d = BG.games.find(x => x.id === g.id), again = h.n > g.n, me = this.side(h.n), x = h.x === 0 || h.x === 1 ? h.x : null; let S = null;
    if (again && !sure && g.x === null && !(d.over ? d.over(g.S) : d.result(g.S, G))) { this.late = h; if (this.on()) { G.hud(); this.askNew(); } return; }
    try {
      if (!again && h.v === g.v) { if (x === g.x && this.sem(d, h.S) === this.sem(d, g.S)) { this.trail = [g.S]; return; } if (this.boss) return; }
      const okx = x === null ? again || g.x !== 1 - me : x === 1 - me || (!again && x === g.x);
      if (okx) S = again ? this.start(d, h.S, 1 - me, g.opt) : this.from(d, h.S, 1 - me) || (this.trail.length ? null : this.start(d, h.S, 1 - me, g.opt));
    } catch { }
    if (!S) { const k = h.n + '.' + h.v; if (this.on() && this.bad !== k) { this.bad = k; G.flash(`${this.them} sent a move the rules don’t allow, so it was ignored`); } return; }
    const quit = !again && g.x === me && x === null; this.trail = [S]; Object.assign(g, { n: h.n, v: h.v + (quit ? 1 : 0), S, x: quit ? me : x }); this.say(); // a resignation survives a move that crossed it
    if (!this.on()) return; if (again) { G.flash(this.them + ' started a new game'); G.netStart(); } else { Sound.place(); G.commit(g.S, { wall: 1, remote: 1 }); }
  },
  push(S) { if (this.trail.length) this.trail = [...this.trail, S].slice(-60); this.g.v++; this.g.S = S; this.say(); },
  resign() { this.g.x = this.me(); this.g.v++; this.say(); G.settle(true); },
  rematch() { const d = BG.games.find(x => x.id === this.g.id); this.trail = []; this.late = null; Object.assign(this.g, { n: this.g.n + 1, v: 0, S: d.init(this.g.opt), x: null }); this.say(); G.netStart(); },
  result() { const x = this.g ? this.g.x : null; return x === null ? null : x === this.me() ? { title: 'You resigned', text: `${this.them} wins.`, win: false } : { title: 'You win!', text: `${this.them} resigned.`, win: true }; },
  show() { if ($('#dlg').open) $('#dlg').close(); this.want = true; if (location.hash === '#' + this.g.id) route(); else location.hash = this.g.id; },
  status() { if (!this.g) return 'Connecting…'; if (!this.g.st.every(Boolean)) return 'Waiting for someone to join. They open BenGames and choose Play online'; if (!this.live) return `Waiting for ${this.them} to reconnect`; return this.late ? `${this.them} started a new game` : ''; },
  async dialog() { // open tables, and buttons to start one
    const name = document.createElement('input'), lab = document.createElement('label'), list = document.createElement('div'), start = document.createElement('div'), h = t => { const e = document.createElement('p'); e.className = 'sub'; e.textContent = t; return e; };
    name.id = 'nick'; name.maxLength = 16; name.value = this.nick(); name.autocomplete = 'nickname'; name.placeholder = 'Type a name'; lab.textContent = 'Your name'; lab.htmlFor = 'nick'; name.oninput = () => store.set('nick', name.value.trim() ? this.clean(name.value) : ''); list.className = 'rows'; start.className = 'rows two';
    const need = () => { if (this.nick()) return true; name.focus(); name.classList.add('need'); return false; }, btn = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => need() && f(b); return b; };
    this.GAMES.forEach(id => start.append(btn(BG.games.find(g => g.id === id).name, () => { $('#dlg').close(); this.host(id, {}); })));
    let state = 'Connecting…'; const draw = () => { list.replaceChildren(...(this.lobby && this.tables.length ? this.tables.map(t => btn(`Join ${t.who}: ${BG.games.find(g => g.id === t.g).name}${t.g === 'go' ? ' ' + String(t.s).slice(0, 2) + ' × ' + String(t.s).slice(0, 2) : ''}`, b => { b.disabled = true; b.textContent = 'Joining…'; this.join(t); })) : [h(state)])); };
    this.onTables = draw; draw(); const p = G.modal('Play online', '', [lab, name, h('Open tables'), list, h('Or start your own table'), start], [[0, 'Close']]); this.connect().then(l => { state = l ? 'Nobody is waiting right now. Start a table and ask a friend to open BenGames.' : 'Online play isn’t available here. Open BenGames on claude.ai while signed in.'; if (!l) start.querySelectorAll('button').forEach(b => { b.disabled = true; }); draw(); }); await p; this.onTables = null;
  }
};
