/* Chess puzzles. Every one has been checked with Stockfish: only one move works at each step. */
const PZ = (typeof PUZZLES === 'string' ? PUZZLES : '').split('\n').filter(Boolean).map(l => { const [f, m, r, k] = l.split('|'); return { f, m: m.split(' '), r: +r, k }; });
{
  const C = BG.games.find(g => g.id === 'chess'), T = C._t, at = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 8, Q = { n: 2, b: 3, r: 4, q: 5 }, WORTH = [0, 1, 3, 3, 5, 9, 0];
  const read = f => { const [p, t, c, e] = f.split(' '), b = Array(64).fill(0); p.split('/').forEach((row, y) => { let x = 0; for (const ch of row) if (ch > '0' && ch < '9') x += +ch; else { const k = ' pnbrqk'.indexOf(ch.toLowerCase()); b[(7 - y) * 8 + x++] = ch < 'a' ? k : -k; } }); return T.put(b, t === 'b' ? 1 : 0, (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0), e === '-' ? -1 : at(e)); };
  const want = (S, k = S.k) => { const m = S.z.m[k]; return m && [at(m), at(m.slice(2)), ...(m[4] ? [Q[m[4]]] : [])]; };
  const put = (S, m) => ({ ...T.play(S, m), z: S.z, k: S.k + 1, me: S.me, miss: S.miss, hc: S.hc, bal: S.bal, rt: S.rt, day: S.day });
  const bal = (b, t) => b.reduce((a, p) => a + Math.sign(p) * WORTH[Math.abs(p)], 0) * (t ? -1 : 1), left = S => Math.ceil((S.z.m.length - S.k) / 2), side = t => t ? 'Black' : 'White';
  const id = z => { let h = 7; for (const c of z.f) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return (h >>> 0).toString(36); };
  const mine = () => store.get('tactics') || { r: 800, seen: [], run: 0 };
  // your rating moves the way a chess rating does: a hard puzzle solved cleanly is worth more
  const score = (S, ok) => { if (S.rt !== null || S.day) return S; const u = mine(), d = Math.round(36 * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((S.z.r - u.r) / 400)))) || (ok ? 1 : -1); u.r = Math.max(300, u.r + d); u.run = ok ? u.run + 1 : 0; u.seen = [...u.seen, id(S.z)].slice(-600); store.set('tactics', u); return { ...S, rt: d }; };
  game({
    id: 'tactics', name: 'Chess puzzles', color: '#24566b', group: 'solo', snd: 'wood', noUndo: 1, soft: 1, next: 'Next puzzle', tilt: 52, view: { w: 9.4, h: 9.4, y: .8 }, tag: 'Find the winning move', blurb: 'Real positions with one winning move. Your rating climbs as you solve them.', tip: 'There is one winning move. Tap a piece, then where it goes.',
    opts: [{ k: 'lv', label: 'Puzzles', choices: [['auto', 'Match my level'], ['easy', 'Easier'], ['hard', 'Harder']] }], daily: { lv: 'day' },
    rules: ['Each position has exactly one winning move. Find it, and the ones after it.', 'If it says checkmate in 2, you have two moves to do it. Otherwise the aim is to win a piece or more.', 'The other side answers with its best move.', 'Solve it first time and your rating goes up. A wrong move or a hint costs a little, and you can still finish the puzzle.'],
    badge: () => { const u = store.get('tactics'); return u && u.seen.length ? 'Rating ' + u.r : ''; },
    init(o) {
      let z; if (o.lv === 'day') { const L = PZ.filter(p => p.r > 750 && p.r < 1500 && p.m.length > 1), day = rnd(2 ** 30), h = p => Math.imul(parseInt(id(p), 36) ^ day, 2654435761) >>> 0; z = L.reduce((a, p) => h(p) < h(a) ? p : a); } // adding puzzles later hardly ever changes a day's pick
      else { const u = mine(), seen = new Set(u.seen), aim = u.r + (o.lv === 'easy' ? -250 : o.lv === 'hard' ? 250 : 0), L = PZ.filter(p => !seen.has(id(p))), pool = (L.length ? L : PZ).map(p => [Math.abs(p.r - aim), p]).sort((a, b) => a[0] - b[0]).slice(0, 14); z = pool[rnd(pool.length)][1]; }
      return this._read(z, o.lv === 'day' ? 1 : 0);
    },
    _read(z, day = 0) { const S = read(z.f); return { ...S, z, k: 0, me: S.t, miss: 0, hc: 0, bal: bal(S.b, S.t), rt: null, day }; },
    enter(G) { G.me = G.S.me; Stage.flip = G.me === 1; }, rest: S => S.t === S.me,
    result(S) {
      if (S.k < S.z.m.length) return null; const clean = !S.miss && !S.hc, up = bal(S.b, S.me) - S.bal, u = mine(), won = S.z.k === 'm' ? 'Checkmate.' : up >= 8 ? 'You come out a queen ahead.' : up >= 5 ? 'You come out a rook ahead.' : up >= 3 ? 'You come out a piece ahead.' : up > 0 ? 'You come out ahead, with more to come.' : 'That leaves you with a winning position.';
      return { title: clean ? 'Solved first time!' : 'Solved', text: won + (S.day || S.rt === null ? '' : ` Your rating is ${u.r} (${S.rt > 0 ? '+' : '−'}${Math.abs(S.rt)})` + (clean && u.run > 2 ? `, ${u.run} in a row.` : '.')), win: true };
    },
    say: S => S.t !== S.me ? 'Good. Here comes the reply…' : (S.k ? 'Right! ' : side(S.me) + ' to play. ') + (S.z.k === 'm' ? `Checkmate in ${left(S)}.` : S.k ? 'What next?' : 'Win a piece or more.'),
    brag: S => [S.miss || S.hc ? `solved with ${[S.miss && `${S.miss} wrong move${S.miss > 1 ? 's' : ''}`, S.hc && `${S.hc} hint${S.hc > 1 ? 's' : ''}`].filter(Boolean).join(' and ')}` : 'solved first time'],
    btns: (S, G) => [['Hint', () => { const m = want(S), two = G.ui.hint; Sound.tap(); G.commit({ ...score(S, false), hc: S.hc + (two ? 0 : 1) }); G.ui = { hint: two ? [m[0], m[1]] : [m[0]] }; G.draw(); }, S.t !== S.me], ...(S.day ? [] : [['Skip', () => { if (S.rt === null) score(S, false); G.fresh(G.opt); }]])],
    auto(G) { const S = G.S; if (S.t === S.me || S.k >= S.z.m.length) return; G.busy = true; G.later(() => { G.busy = false; Sound.place(); G.commit(put(S, want(S))); }, 620); },
    grab: (S, p, G) => S.t === S.me ? C.grab(S, p, G) : null,
    async tap(S, p, G) {
      const own = S.b[p] && (S.b[p] > 0) === !S.t, f = G.ui.sel; if (f === p) { G.ui = {}; return G.draw(); }
      const ms = f === undefined ? [] : T.moves(S).filter(m => m[0] === f && m[1] === p); if (!ms.length) { if (own) { G.ui = { sel: p }; Sound.tap(); } else G.ui = {}; return G.draw(); }
      let m = ms[0]; if (m[2]) { const q = await G.ask('Promote the pawn to', [[5, 'Queen'], [2, 'Knight'], [4, 'Rook'], [3, 'Bishop'], [0, 'Cancel']]); if (!q || G.S !== S) return; m = ms.find(x => x[2] === q) || m; }
      const w = want(S), n = put(S, m), end = C.odds(n), right = m.join() === w.join() || (S.z.k === 'm' && end !== null && end === 1 - S.me); G.ui = {};
      if (right) { Sound.place(); const last = S.k + 1 >= S.z.m.length; if (!last) Sound.good(); return G.commit(last ? score(n, true) : n); }
      G.busy = true; G.draw(n); Sound.bad(); if (!await G.wait(520)) return; G.busy = false; G.commit({ ...score(S, false), miss: S.miss + 1 }); G.flash('Not that one. Try again');
    },
    draw: (S, G) => C.draw(S, G)
  });
}
