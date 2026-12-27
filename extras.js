// More games: Four in a row, Mancala, Sudoku, 2048, Spider and Cups

/* Four in a row. Cells run left to right from the bottom row up. */
{
  const W = 7, H = 6, LINES = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const X = x + 3 * a, Y = y + 3 * b; if (X >= 0 && X < W && Y >= 0 && Y < H) LINES.push([0, 1, 2, 3].map(k => (y + k * b) * W + x + k * a)); }
  const AT = Array.from({ length: W * H }, (_, i) => LINES.filter(l => l.includes(i))), MID = [3, 2, 4, 1, 5, 0, 6], drop = (b, x) => { let i = x; while (i < 42 && b[i]) i += W; return i; };
  const won = S => S.l === null ? null : AT[S.l].find(l => l.every(i => S.b[i] === S.b[S.l]));
  const moves = S => MID.filter(x => !S.b[35 + x]), play = (S, x) => { const b = S.b.slice(), i = drop(b, x); b[i] = S.t ? -1 : 1; return { b, t: 1 - S.t, l: i }; };
  const over = S => { const w = won(S); return w ? { win: 1 - S.t, why: 'Four in a row.' } : S.b.includes(0) ? null : { win: -1, why: 'The board is full.' }; };
  duel({
    id: 'four', snd: 'wood', name: 'Four in a row', color: '#b5452c', sides: ['Yellow', 'Red'], upright: 1, tilt: 15, noFlip: 1, view: { w: 8.2, h: 2.2, y: 7.3 }, mid: 4, moves, play, over, chips: ['#ffc53a', '#e5383b'], tag: 'Drop discs, line up four', tip: 'Tap a column to drop a disc. First to line up four wins.', seats: () => [{}, {}],
    blurb: 'Drop discs down a standing rack. Line up four to win.', rules: ['Take turns dropping a disc into a column. It falls to the lowest empty space.', 'Line up four of your colour across, down or diagonally to win.', 'The middle column is part of the most lines, so it’s worth taking early.'],
    init: () => ({ b: Array(42).fill(0), t: 0, l: null }), spots: m => [m],
    scale: 300, deepHard: 6, deep: (S, o) => Drop4.best(S.b, S.t ? -1 : 1, o), judge(S) { const m = this.deep(S, { ms: 150 * BG.time }); const v = Drop4.best.info.score; return [m, Math.abs(v) > 900 ? v * 100 : v]; }, value: S => { let v = 0; for (const l of LINES) { let a = 0, c = 0; for (const i of l) if (S.b[i] > 0) a++; else if (S.b[i] < 0) c++; if (a && !c) v += [0, 1, 8, 40][a]; else if (c && !a) v -= [0, 1, 8, 40][c]; } return v; }, rank: (S, x) => 3 - Math.abs(3 - x),
    tap(S, x, G) { if (S.b[35 + x]) return G.flash('That column is full'); Sound.place(); G.commit(play(S, x)); },
    draw(S, G) {
      const w = won(S), o = [{ k: 'rack', m: 'rack', p: [0, 0, 0], still: 1 }];
      for (let x = 0; x < W; x++) o.push({ k: 'x' + x, m: 'hit', a: [1, 7.4, 1.2], p: [x - 3, 3.7, 0], still: 1, pick: x, label: `column ${x + 1}, ${S.b.filter((v, i) => v && i % W === x).length} of 6 filled` });
      S.b.forEach((v, i) => { if (!v) return; const x = i % W - 3, y = i / W | 0; o.push({ k: 'd' + i, m: 'token', a: [v > 0 ? '#ffc53a' : '#e5383b'], p: [x, y + .75, 0], from: [x, 7.5, 0], ms: 170 + (6 - y) * 55, fall: 1 }); if (w && w.includes(i)) o.push({ k: 'w' + i, m: 'halo', a: ['#ffffff'], p: [x, y + .75, .32] }); });
      if (!w && S.l !== null) o.push({ k: 'last', m: 'halo', a: ['#2a1712', .1, .04], p: [S.l % W - 3, (S.l / W | 0) + .75, .24], d: 420 });
      (G.ui.hint || []).forEach(x => o.push({ k: 'h', m: 'halo', a: ['#ffffff', .4, .06], p: [x - 3, drop(S.b, x) / W + .75 - x / W, .1] })); return o;
    }
  });
}

/* Mancala (Kalah). Pits 0-5 and store 6 belong to player 0; pits 7-12 and store 13 to player 1. */
{
  const own = (t, i) => t ? i > 6 && i < 13 : i < 6, moves = S => { const r = []; for (let i = 0; i < 6; i++) if (S.b[S.t * 7 + i]) r.push([S.t * 7 + i]); return r; };
  function play(S, [p], fast) {
    const b = S.b.slice(), mine = S.t * 7 + 6, skip = 13 - S.t * 7, id = fast ? null : S.id.map(x => x.slice()), sow = []; let n = b[p], i = p; b[p] = 0; const hand = fast ? null : id[p].splice(0);
    while (n--) { i = (i + 1) % 14; if (i === skip) i = (i + 1) % 14; b[i]++; if (!fast) { const s = hand.shift(); id[i].push(s); sow.push(s); } }
    let cap = 0; if (own(S.t, i) && b[i] === 1 && b[12 - i]) { cap = b[12 - i] + 1; b[mine] += cap; b[i] = b[12 - i] = 0; if (!fast) { const g = [...id[i].splice(0), ...id[12 - i].splice(0)]; id[mine].push(...g); sow.push(...g.filter(s => !sow.includes(s))); } }
    let t = i === mine ? S.t : 1 - S.t; const empty = k => { for (let j = 0; j < 6; j++) if (b[k * 7 + j]) return false; return true; };
    if (empty(0) || empty(1)) for (const k of [0, 1]) for (let j = 0; j < 6; j++) { const q = k * 7 + j; b[k * 7 + 6] += b[q]; b[q] = 0; if (!fast) id[k * 7 + 6].push(...id[q].splice(0)); }
    return fast ? { b, t } : { b, t, id, sow, cap, again: t === S.t, l: p, mv: (S.mv || 0) + 1 };
  }
  const over = S => { for (let i = 0; i < 13; i++) if (i !== 6 && S.b[i]) return null; const [a, c] = [S.b[6], S.b[13]]; return { win: a === c ? -1 : a > c ? 0 : 1, why: `${Math.max(a, c)} to ${Math.min(a, c)}.` }; };
  const sem = S => JSON.stringify([S.b, S.t]);
  const at = i => { const s = i > 6, j = i % 7, x = j === 6 ? 4.75 : (j - 2.5) * 1.35, z = j === 6 ? 0 : 1; const [a, b] = s ? [-x, -z] : [x, z]; return Cd.tall() ? [-b, a] : [a, b]; }; // on a phone your cups run down the left to your store at the bottom
  const heap = n => { const a = n * 2.4, r = n ? .13 + .1 * Math.sqrt(n % 9) : 0; return [Math.cos(a) * r, n / 9 | 0, Math.sin(a) * r]; };
  duel({
    id: 'mancala', snd: 'stone', name: 'Mancala', color: '#5c6b2f', sides: ['First', 'Second'], tilt: 58, view: G => G.portrait ? { w: 5, h: 12.1, y: .3 } : { w: 12.1, h: 5, y: .3 }, mid: 5, moves, play, over, sem, chips: ['#f2b33d', '#3f8fd0'], tag: 'Sow and capture', tip: 'Tap one of your ringed cups to sow its stones, one by one, around the board.', seats: S => [{ big: S.b[6] }, { big: S.b[13] }],
    trace(A, B, opp) { const w = sem(B), seen = new Set(), go = (S, d) => { if (sem(S) === w) return S; if (S.t !== opp || d > 12 || over(S)) return null; const k = sem(S); if (seen.has(k)) return null; seen.add(k); for (const m of moves(S)) { const r = go(play(S, m), d + 1); if (r) return r; } return null; }; return go(A, 0); },
    blurb: 'An ancient sowing game, with stones that travel cup by cup.', rules: ['Pick up all the stones in one of your six cups and sow them one at a time, counter-clockwise. You skip the other player’s store.', 'If the last stone lands in your own store, you go again.', 'If it lands in an empty cup of yours, you capture it and everything in the cup opposite.', 'The game ends when one side is empty. Whoever has more stones wins.'],
    init: () => ({ b: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], t: 0, id: Array.from({ length: 14 }, (_, i) => i % 7 === 6 ? [] : [0, 1, 2, 3].map(k => (i - (i > 6)) * 4 + k)), sow: [], l: null }), spots: m => m,
    scale: 42, value: S => (S.b[6] - S.b[13]) * 10 + S.b.slice(0, 6).reduce((a, n) => a + n, 0) - S.b.slice(7, 13).reduce((a, n) => a + n, 0), rank: (S, m) => (S.b[m[0]] === 6 - m[0] % 7 ? 9 : 0) + m[0] % 7,
    note: (S, G) => S.again ? (S.t === G.me && G.opt.mode !== 'two' ? 'Last stone in your store: go again' : (G.opt.mode === 'two' ? ['First', 'Second'][S.t] : G.them) + ' goes again') : '',
    tap(S, i, G) { if (!own(S.t, i)) return G.flash('Pick a cup on your own side'); if (!S.b[i]) return G.flash('That cup is empty'); Sound.place(); S.id[i].forEach((_, k) => G.later(() => Sound.place(), 110 + k * 110)); G.commit(play(S, [i])); },
    draw(S, G) {
      const T = Cd.tall(), o = [{ k: 'b' + T, m: 'mancala', a: [T], still: 1 }], can = this.rest(S, G) && !over(S), C = ['#e5483f', '#f2b33d', '#3f8fd0', '#54b36a', '#a96ad0', '#f6efe2'];
      for (let i = 0; i < 14; i++) { const [x, z] = at(i), st = i % 7 === 6, own1 = i < 7; if (!st) o.push({ k: 'p' + i, m: 'pad', a: [1.3, 1.7], p: [x, .35, z], r: [0, T ? Math.PI / 2 : 0, 0], still: 1, pick: i, label: `${own1 === !G.me ? 'your' : 'their'} cup ${i % 7 + 1}, ${S.b[i]} stones` }); if (can && !st && own(S.t, i) && S.b[i]) o.push({ k: 'r' + i, m: 'ring', a: [.58, '#ffcf3f', .035], p: [x, .3, z] });
        const s = own1 ? 1 : -1, [lx, lz] = T ? [x - (st ? 0 : s * .98), z + (st ? s * 1.05 : 0)] : [x + (st ? s * 1.05 : 0), z + (st ? 0 : s * .98)]; o.push({ k: 'n' + i, m: 'sign', a: ['' + S.b[i], .8, .5, '#fff4dc', 210], p: [lx, .315, lz], r: [0, G.me ? Math.PI : 0, 0], still: 1 });
        S.id[i].forEach((q, k) => { const [a, h, c] = heap(k), n = S.sow.indexOf(q), wide = st ? 1.5 : 1; o.push({ k: 's' + q, m: 'pebble', a: [C[q % 6]], p: T ? [x + a, .14 + h * .17, z + c * wide] : [x + a * wide, .14 + h * .17, z + c], arc: 1, ms: 300, d: n < 0 ? 0 : n * 110 }); }); }
      return o;
    }
  });
}

/* Sudoku */
{
  const R = i => i / 9 | 0, C = i => i % 9, Q = i => (i / 27 | 0) * 3 + (i % 9 / 3 | 0), ALL = [...Array(81).keys()], PEER = ALL.map(i => ALL.filter(j => j !== i && (R(i) === R(j) || C(i) === C(j) || Q(i) === Q(j))));
  function count(g, lim) { // how many ways to finish, stopping at lim
    const r = Array(9).fill(0), c = Array(9).fill(0), q = Array(9).fill(0); for (let i = 0; i < 81; i++) if (g[i]) { const b = 1 << g[i]; r[R(i)] |= b; c[C(i)] |= b; q[Q(i)] |= b; } let n = 0;
    const go = () => { let at = -1, best = 10, free = 0; for (let i = 0; i < 81; i++) if (!g[i]) { const m = 1022 & ~(r[R(i)] | c[C(i)] | q[Q(i)]); let k = 0; for (let x = m; x; x &= x - 1) k++; if (k < best) { best = k; at = i; free = m; if (k < 2) break; } } if (at < 0) return ++n >= lim; for (let v = 1; v < 10; v++) if (free >> v & 1) { const b = 1 << v; g[at] = v; r[R(at)] |= b; c[C(at)] |= b; q[Q(at)] |= b; const stop = go(); g[at] = 0; r[R(at)] &= ~b; c[C(at)] &= ~b; q[Q(at)] &= ~b; if (stop) return true; } return false; }; go(); return n;
  }
  const full = () => { const g = Array(81).fill(0), go = i => { if (i === 81) return true; const bad = new Set(PEER[i].map(j => g[j])); for (const v of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) if (!bad.has(v)) { g[i] = v; if (go(i + 1)) return true; g[i] = 0; } return false; }; go(0); return g; };
  // squares that can be filled by looking for the only number that fits, or the only place for a number
  const easy = p => { const g = p.slice(); for (let go = true; go;) { go = false; const can = i => { const s = new Set(PEER[i].map(j => g[j])); return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(v => !s.has(v)); }; for (let i = 0; i < 81; i++) if (!g[i]) { const k = can(i); if (k.length === 1) { g[i] = k[0]; go = true; } } for (const f of [R, C, Q]) for (let u = 0; u < 9; u++) { const cells = ALL.filter(i => f(i) === u && !g[i]); for (let v = 1; v < 10; v++) { const w = cells.filter(i => !g[i] && can(i).includes(v)); if (w.length === 1 && !ALL.some(i => f(i) === u && g[i] === v)) { g[w[0]] = v; go = true; } } } } return g.every(Boolean); };
  function make(n, want) { for (;;) { const w = full(), g = w.slice(); let left = 81; for (const i of shuffle(ALL.slice(0, 41))) { const pair = i === 40 ? [40] : [i, 80 - i]; if (left - pair.length < n) continue; const keep = pair.map(j => g[j]); pair.forEach(j => { g[j] = 0; }); if (count(g, 2) > 1) pair.forEach((j, k) => { g[j] = keep[k]; }); else left -= pair.length; } const e = easy(g); if (want === 'hard' ? !e || left < 27 : e) return { w, g }; } }
  const clash = S => { const r = new Set(); S.v.forEach((v, i) => { if (v && PEER[i].some(j => S.v[j] === v)) r.add(i); }); return r; };
  game({
    daily: { d: 'medium' }, id: 'sudoku', name: 'Sudoku', color: '#28606b', group: 'solo', tilt: 66, clock: 1, high: 0, view: G => G.portrait ? { w: 9.7, h: 14.1, y: .2, cz: 2.1 } : { w: 14.6, h: 9.8, y: .2, cx: 2.4 }, tag: 'Nine of everything', blurb: 'Every puzzle has one answer. Notes, hints and three levels.', tip: 'Tap a square, then a number. Turn on Notes to pencil in maybes.',
    opts: [{ k: 'd', label: 'Level', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], def: 'easy' }], rules: ['Fill the grid so that every row, column and three-by-three box holds 1 to 9 once each.', 'Tap a square, then a number. Tap the same number again to clear it.', 'With Notes on, numbers go in small as reminders. They tidy themselves up as you fill squares in.', 'Clashing numbers turn red. Hint fills in one square for you.'],
    init: o => { const { w, g } = make({ easy: 40, medium: 32, hard: 24 }[o.d] || 34, o.d); return { w, g, v: g.slice(), n: Array(81).fill(0), hc: 0, m: 1 }; },
    result: (S, G) => S.v.every((v, i) => v === S.w[i]) ? { title: 'Solved!', text: `${G.time()}${S.hc ? `, with ${S.hc} hint${S.hc > 1 ? 's' : ''}` : ', no hints'}.`, win: true } : null, brag: (S, G) => [`solved in ${G.time()}${S.hc ? `, ${S.hc} hint${S.hc > 1 ? 's' : ''}` : ''}`],
    say: (S, G) => S.v.every(Boolean) ? 'Something doesn’t fit yet' : `${S.v.filter(v => !v).length} to go, ${G.time()}`,
    btns(S, G) { return [[G.keep.note ? 'Notes: on' : 'Notes: off', () => { G.keep.note = !G.keep.note; G.draw(); }], ['Erase', () => this.put(S, 0, G), G.ui.at === undefined || !!S.g[G.ui.at] || !(S.v[G.ui.at] || S.n[G.ui.at])], ['Hint', () => { let i = G.ui.at; if (i === undefined || S.v[i] === S.w[i]) { const wrong = ALL.filter(j => S.v[j] && S.v[j] !== S.w[j]), open = ALL.filter(j => !S.v[j]).map(j => [new Set(PEER[j].map(k => S.v[k])).size, j]).sort((a, b) => b[0] - a[0]); i = wrong.length ? wrong[0] : open[0][1]; } Sound.good(); this.set(S, i, S.w[i], G, S.hc + 1); }]]; },
    set(S, i, v, G, hc = S.hc) { const N = { ...S, v: S.v.slice(), n: S.n.slice(), hc }; N.v[i] = v; N.n[i] = 0; if (v) PEER[i].forEach(j => { N.n[j] &= ~(1 << v); }); G.commit(N); G.ui.at = i; G.draw(); },
    put(S, v, G) { const i = G.ui.at; if (i === undefined) return G.flash('Pick a square first'); if (S.g[i]) return G.flash('That number is part of the puzzle'); if (v && G.keep.note) { if (S.v[i]) return; Sound.tap(); const n = S.n.slice(); n[i] ^= 1 << v; G.commit({ ...S, n }); G.ui.at = i; return G.draw(); } const nv = v && S.v[i] !== v ? v : 0; Sound.place(); if (nv && nv !== S.w[i] && PEER[i].some(j => S.v[j] === nv)) Sound.bad(); if (!v && !S.v[i]) { const n = S.n.slice(); n[i] = 0; G.commit({ ...S, n }); G.ui.at = i; return G.draw(); } this.set(S, i, nv, G); },
    keydown(e, G) { const S = G.S; if (/^[1-9]$/.test(e.key)) { this.put(S, +e.key, G); return true; } if (['Backspace', 'Delete', '0'].includes(e.key)) { if (G.ui.at !== undefined && !S.g[G.ui.at]) this.put(S, 0, G); return true; } if (e.key.toLowerCase() === 'n') { G.keep.note = !G.keep.note; G.draw(); return true; } const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key]; if (d) { const i = G.ui.at ?? 40, j = i + d; if (j >= 0 && j < 81 && !(Math.abs(d) === 1 && R(i) !== R(j))) { G.ui.at = G.ui.at === undefined ? 40 : j; G.draw(); $('#live').textContent = `row ${R(G.ui.at) + 1}, column ${C(G.ui.at) + 1}, ${S.v[G.ui.at] || 'empty'}`; } return true; } return false; },
    tap(S, p, G) { if (typeof p === 'string') return this.put(S, +p.slice(1), G); G.ui.at = G.ui.at === p ? undefined : p; Sound.tap(); G.draw(); },
    draw(S, G) {
      const P = G.portrait, o = [{ k: 'base', m: 'slab', a: [9.7, 9.7, .3, '#123840', .3, .7], p: [0, -.32, 0], still: 1 }], bad = clash(S), at = G.ui.at, v0 = at === undefined ? 0 : S.v[at], X = x => (x - 4) * 1.02 + ((x / 3 | 0) - 1) * .1;
      for (let i = 0; i < 81; i++) {
        const v = S.v[i], given = !!S.g[i], near = at !== undefined && PEER[at].includes(i), c = i === at ? '#ffcf3f' : v && v === v0 ? '#f6cf6a' : near ? given ? '#a5c9c4' : '#b5dbe0' : given ? '#dccfb4' : '#fbf6ea', p = [X(C(i)), 0, X(R(i))];
        o.push({ k: 't' + i, m: 'letter', a: [v ? '' + v : '', c, bad.has(i) ? '#d5232c' : given ? '#2a1712' : '#1668c4', .97], p: [p[0], i === at ? .1 : 0, p[2]], pick: i, still: 1, ms: 120, label: `row ${R(i) + 1}, column ${C(i) + 1}, ${v || 'empty'}${given ? ', given' : ''}` });
        if (!v && S.n[i]) o.push({ k: 'n' + i, m: 'notes', a: [S.n[i]], p: [p[0], i === at ? .38 : .28, p[2]], still: 1 });
      }
      for (let v = 1; v < 10; v++) { const left = 9 - S.v.filter(x => x === v).length, q = P ? [((v - 1) % 5 - 2 + (v > 5 ? .5 : 0)) * 1.88, 0, v < 6 ? 6.15 : 8] : [6.6 + ((v - 1) % 3) * 1.72, 0, ((v - 1) / 3 | 0) * 1.72 - 1.72]; o.push({ k: 'k' + v, m: 'letter', a: ['' + v, left <= 0 ? '#5f8a92' : G.keep.note ? '#ffe08a' : '#ff7a45', G.keep.note && left > 0 ? '#2a1712' : '#fff', 1.62], p: q, pick: 'k' + v, still: 1, label: `number ${v}, ${left} left` }); } return o;
    }, _t: { make, count, easy, clash }
  });
}

/* 2048 */
{
  const D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }; let uid = 1;
  const add = b => { const e = b.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (e.length) b[e[rnd(e.length)]] = { v: rnd(10) ? 2 : 4, i: uid++, new: 1 }; return b; };
  function slide(S, dir) {
    const [dx, dy] = D[dir], b = Array(16).fill(null), gone = []; let sc = S.sc, any = false; const ord = [...Array(16).keys()]; if (dx > 0 || dy > 0) ord.reverse();
    for (const i of ord) { const t = S.b[i]; if (!t) continue; let x = i % 4, y = i >> 2, j = i; for (;;) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X > 3 || Y > 3 || b[Y * 4 + X]) break; x = X; y = Y; } j = y * 4 + x; const X = x + dx, Y = y + dy, n = X >= 0 && Y >= 0 && X < 4 && Y < 4 ? b[Y * 4 + X] : null; if (n && n.v === t.v && !n.m) { b[Y * 4 + X] = { v: t.v * 2, i: n.i, m: 1 }; gone.push({ v: t.v, i: t.i, at: Y * 4 + X }); sc += t.v * 2; any = true; } else { b[j] = { v: t.v, i: t.i }; if (j !== i) any = true; } }
    if (!any) return null; add(b); return { b, sc, gone, won: S.won || b.some(t => t && t.v >= 2048), top: Math.max(...b.map(t => t ? t.v : 0)) };
  }
  const stuck = S => !Object.keys(D).some(d => { const keep = uid, r = slide(S, d); uid = keep; return r; });
  // the best way to slide, found by looking a few moves ahead and averaging over where the new block could land
  const RUN = Object.fromEntries(Object.entries({ left: i => i, right: i => (i & 12) + 3 - (i & 3), up: i => (i & 3) * 4 + (i >> 2), down: i => (3 - (i & 3)) * 4 + (i >> 2) }).map(([d, f]) => [d, [...Array(16).keys()].map(f)]));
  const push = (b, R) => { const o = new Uint8Array(16); let ch = false; for (let r = 0; r < 4; r++) { let w = 0, l = 0; for (let k = 0; k < 4; k++) { const v = b[R[r * 4 + k]]; if (!v) continue; if (l === v) { o[R[r * 4 + w - 1]] = v + 1; l = 0; ch = true; } else { if (w !== k) ch = true; o[R[r * 4 + w++]] = v; l = v; } } } return ch ? o : null; };
  const rateB = b => { let free = 0, v = 0; for (let i = 0; i < 16; i++) if (!b[i]) free++; for (const R of [RUN.left, RUN.up]) for (let r = 0; r < 4; r++) { let up = 0, dn = 0, eq = 0; for (let k = 0; k < 3; k++) { const x = b[R[r * 4 + k]], y = b[R[r * 4 + k + 1]]; if (x === y && x) eq++; if (x > y) dn += x ** 3.5 - y ** 3.5; else up += y ** 3.5 - x ** 3.5; } v += eq * 700 - Math.min(up, dn) * 1.1; for (let k = 0; k < 4; k++) v -= b[R[r * 4 + k]] ** 3.2 * .3; } return v + free * 270 + 20000; };
  const see = (b, d) => { let top = 0; for (const R of Object.values(RUN)) { const n = push(b, R); if (n) top = Math.max(top, fall(n, d)); } return top; }, fall = (b, d) => { if (d <= 0) return rateB(b); const E = []; for (let i = 0; i < 16; i++) if (!b[i]) E.push(i); let v = 0; for (const i of E) { b[i] = 1; v += .9 * see(b, d - 1); if (E.length < 5) { b[i] = 2; v += .1 * see(b, d - 1); } else v += .1 * rateB(b); b[i] = 0; } return v / E.length; };
  const advise = S => { const b = Uint8Array.from(S.b, t => t ? Math.log2(t.v) : 0), free = b.filter(x => !x).length; let m = null, bv = -1; for (const [d, R] of Object.entries(RUN)) { const n = push(b, R); if (!n) continue; const v = fall(n, free > 5 ? 1 : free > 1 ? 2 : 3); if (v > bv) { bv = v; m = d; } } return m; };
  const COL = { 2: '#f7ead7', 4: '#f4d9b0', 8: '#f7b267', 16: '#f79d65', 32: '#f4845f', 64: '#f25c54', 128: '#e9c23f', 256: '#8cc152', 512: '#37a88a', 1024: '#3a86d8', 2048: '#8a56d6', 4096: '#d64a9b' };
  game({
    id: 'merge', name: '2048', color: '#a3472f', group: 'solo', high: 1, tilt: 54, view: { w: 6, h: 6, y: 1 }, tag: 'Slide and double', blurb: 'Slide the blocks together. Matching numbers merge and grow taller.', tip: 'Swipe, or use the arrow keys. Matching blocks merge into one that’s twice as big.', opts: [],
    rules: ['Swipe in a direction and every block slides that way.', 'Two blocks with the same number merge into one worth both.', 'A new block appears after each move. When nothing can move, the game ends.', 'Reach 2048, then keep going for a higher score.'],
    init: () => { uid = 1; return { b: add(add(Array(16).fill(null))), sc: 0, gone: [], top: 0 }; }, result: S => stuck(S) ? { title: S.won ? 'What a run!' : 'No moves left', text: `Score ${S.sc}, biggest block ${Math.max(...S.b.map(t => t.v))}.`, win: !!S.won, best: S.sc } : null, brag: S => [`score ${S.sc}`],
    say: S => `Score ${S.sc}` + (best('merge') ? `, best ${best('merge')}` : ''), enter() { uid = 1e6 + rnd(1e6); },
    btns: (S, G) => [['Hint', () => { const d = advise(S); Sound.tap(); if (d) G.flash('Slide ' + d); }]],
    swipe(d, G) { const S = G.S, N = slide(S, d); if (!N) return; N.gone.length ? Sound.good() : Sound.tap(); if (N.won && !S.won) G.flash('2048! Keep going'); G.commit(N); }, keydown(e, G) { const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key]; if (!d) return false; this.swipe(d, G); return true; },
    draw(S) {
      const o = [{ k: 'base', m: 'slab', a: [5.7, 5.7, .4, '#5c2417', .3, .7], p: [0, -.5, 0], still: 1 }], X = i => (i % 4 - 1.5) * 1.34, Z = i => ((i >> 2) - 1.5) * 1.34; for (let i = 0; i < 16; i++) o.push({ k: 'c' + i, m: 'slab', a: [1.22, 1.22, .08, '#7c3826', .16, .8], p: [X(i), -.12, Z(i)], still: 1 });
      S.b.forEach((t, i) => { if (t) o.push({ k: 'b' + t.i, m: 'block', a: [t.v, COL[t.v] || '#2a1712', t.v < 8 ? '#5c2417' : '#fff'], p: [X(i), 0, Z(i)], ms: 130, ...(t.new ? { d: 90 } : {}), label: `${t.v} in row ${(i >> 2) + 1}, column ${i % 4 + 1}` }); }); S.gone.forEach(t => o.push({ k: 'b' + t.i, m: 'block', a: [t.v, COL[t.v] || '#2a1712', t.v < 8 ? '#5c2417' : '#fff'], p: [X(t.at), -.05, Z(t.at)], ms: 130 })); return o;
    }, _t: { slide, stuck, advise }
  });
}

/* Spider solitaire. 104 cards: card n has rank n % 13 + 1; suits depend on the level. */
{
  const r = c => c % 13 + 1, last = a => a[a.length - 1], X = i => (i - 4.5) * (Cd.tall() ? 1.03 : 1.1), TOP = -3.5;
  const zOf = (S, i, j) => { const n = S.t[i].length, dn = n - S.up[i], room = Cd.tall() ? 10.5 : 6, st = Math.min(Cd.tall() ? .6 : .42, room / Math.max(1, S.up[i] + dn * .35)); return (Cd.tall() ? -2 : -1.8) + Math.min(j, dn) * st * .42 + Math.max(0, j - dn) * st; };
  const suit = (S, c) => S.n === 1 ? 0 : S.n === 2 ? (c / 13 | 0) % 2 : (c / 13 | 0) % 4, run = (S, i, j) => { const a = S.t[i]; for (let k = j; k < a.length - 1; k++) if (r(a[k]) !== r(a[k + 1]) + 1 || suit(S, a[k]) !== suit(S, a[k + 1])) return false; return true; };
  const ok = (S, a, i) => { if (a.i === i || a.j < S.t[a.i].length - S.up[a.i] || !run(S, a.i, a.j)) return false; const b = last(S.t[i]); return b === undefined || r(b) === r(S.t[a.i][a.j]) + 1; };
  const tidy = N => { for (let i = 0; i < 10; i++) { const a = N.t[i], j = a.length - 13; if (j >= 0 && j >= a.length - N.up[i] && r(a[j]) === 13 && run(N, i, j)) { N.done.push(a.splice(j)); N.up[i] -= 13; } if (!N.up[i] && a.length) N.up[i] = 1; } return N; };
  const dealt = S => { const N = BG.clone(S); for (let i = 0; i < 10; i++) { N.t[i].push(N.st.pop()); N.up[i]++; } N.mv++; return tidy(N); };
  const move = (S, a, i) => { const N = BG.clone(S), c = N.t[a.i].splice(a.j); N.up[a.i] -= c.length; N.t[i].push(...c); N.up[i] += c.length; N.mv++; return tidy(N); };
  // how promising a table looks: tidy runs, face-down cards uncovered and empty columns are good
  const worth = S => { let v = S.done.length * 130; for (let i = 0; i < 10; i++) { const a = S.t[i], n = a.length, dn = n - S.up[i]; if (!n) { v += 26; continue; } v -= dn * 7.5; if (!dn) v += 6; let len = 1; for (let k = dn + 1; k < n; k++) { if (r(a[k - 1]) === r(a[k]) + 1) { if (suit(S, a[k - 1]) === suit(S, a[k])) { v += 3 + len * .5; len++; } else { v += .8; len = 1; } } else { v -= 3; len = 1; } } if (!dn && r(a[0]) === 13) v += 4; } return v; };
  const tries = S => { const out = []; let gap = false; for (let k = 0; k < 10; k++) { const hole = !S.t[k].length; if (hole && gap) continue; if (hole) gap = true; for (let i = 0; i < 10; i++) for (let j = S.t[i].length - 1; j >= S.t[i].length - S.up[i] && j >= 0; j--) { if (!run(S, i, j)) break; if (hole && j === 0) continue; if (ok(S, { i, j }, k)) out.push([{ i, j }, k]); } } return out; };
  const slim = S => ({ t: S.t, up: S.up, st: [], done: S.done.map(() => []), n: S.n, mv: 0 });
  // a deal needs a card in every column, so when nothing else helps, fill the gaps first
  function fill(S) { const out = []; let s = S; while (s.t.some(c => !c.length)) { const M = tries(s).filter(m => !s.t[m[1]].length).map(m => [worth(slim(move(s, ...m))), m]).sort((a, b) => b[0] - a[0]); if (!M.length) return []; out.push(M[0][1]); s = move(s, ...M[0][1]); } return [...out, 'deal']; }
  function hint(S) { // look a few moves ahead and suggest the first step of the best line
    const s0 = slim(S), base = worth(s0), seen = new Set([JSON.stringify(s0.t)]); let front = [{ s: s0, m: null }], best = null, bv = base + .4;
    for (let d = 0; d < 5 && front.length; d++) { const next = []; for (const f of front) for (const m of tries(f.s)) { const q = move(f.s, ...m), k = JSON.stringify(q.t); if (seen.has(k)) continue; seen.add(k); const v = worth(q) - (d + 1) * .3, x = { s: q, m: f.m || m, v }; if (v > bv) { bv = v; best = x.m; } next.push(x); } front = next.sort((a, b) => b.v - a.v).slice(0, 26); }
    return best ? [best] : S.st.length ? fill(S) : [];
  }
  game({
    id: 'spider', leap: 1, snd: 'card', cards: 1, name: 'Spider', color: '#1f6b4a', group: 'solo', tilt: 66, view(G) { return Cd.fit(G.S, zOf, G.portrait ? 10.5 : 11.2, -4.3); }, tag: 'Solitaire with two packs', blurb: 'Two packs and ten columns. One, two or four suits.', tip: 'Build runs from king down to ace. Tap a card twice to send it to its best spot.',
    opts: [{ k: 'n', label: 'Suits', choices: [['1', 'One (easiest)'], ['2', 'Two'], ['4', 'Four (hardest)']] }], rules: ['Stack cards downward from king to ace. Any suit will do, but only a run of one suit can be picked up together.', 'A full run from king to ace in one suit leaves the table. Clear all eight runs to win.', 'When you’re stuck, tap the stock to deal one card onto every column. Every column needs at least one card first.'],
    init: o => { const n = +o.n, d = shuffle([...Array(104).keys()]), t = []; for (let i = 0; i < 10; i++) t.push(d.splice(0, i < 4 ? 6 : 5)); return { t, up: Array(10).fill(1), st: d, done: [], n, mv: 0 }; },
    result: S => S.done.length === 8 ? { title: 'You win!', text: `All eight runs in ${S.mv} moves.`, win: true } : null, say: S => `${S.done.length} of 8 runs, ${S.mv} moves, ${S.st.length / 10} deals left`, brag: S => [`won in ${S.mv} moves`],
    pick: S => Weaver.solve(S, 4000, 90) || Weaver.solve(S, 5000, 260) || [],
    hint(G) { const id = S => JSON.stringify(S.t), show = h => { G.ui = h === 'deal' ? { hint: 'deal' } : { sel: h[0], hint: h[1] }; Sound.tap(); G.draw(); }, known = (G.keep.plan || {})[id(G.S)]; if (known) return show(known); G.ask4(path => { const sure = path.length; if (!sure) { path = hint(G.S); G.flash(path.length ? 'I can’t see a sure win, but try this' : 'No useful move left. Try undo'); if (!path.length) return; } const P = G.keep.plan = {}; let s = G.S; for (const m of path) { P[id(s)] = m; s = m === 'deal' ? dealt(s) : move(s, ...m); } show(path[0]); }, 0, 'hint'); },
    deal(S, G) { if (!S.st.length) return; if (S.t.some(c => !c.length)) return G.flash('Fill every empty column first'); Sound.place(); G.commit(dealt(S)); },
    btns(S, G) { return [['Hint', () => this.hint(G)], ['Deal', () => this.deal(S, G), !S.st.length]]; },
    grab: (S, p) => p.z === 't' && S.t[p.i].length && p.j >= S.t[p.i].length - S.up[p.i] && run(S, p.i, p.j) ? S.t[p.i].slice(p.j).map(c => 'c' + c) : null,
    tap(S, p, G) {
      if (p.z === 's') return this.deal(S, G); const a = G.ui.sel, same = a && a.i === p.i && a.j === p.j; if (a && !same && ok(S, a, p.i)) { Sound.place(); return G.commit(move(S, a, p.i)); }
      if (same) { const at = [...Array(10).keys()].filter(i => ok(S, a, i)).sort((x, y) => { const v = i => { const b = last(S.t[i]); return b === undefined ? 0 : suit(S, b) === suit(S, S.t[a.i][a.j]) ? 2 : 1; }; return v(y) - v(x); }); if (at.length) { Sound.place(); return G.commit(move(S, a, at[0])); } G.ui = {}; return G.draw(); }
      const live = S.t[p.i].length && p.j >= S.t[p.i].length - S.up[p.i]; if (live && !run(S, p.i, p.j)) { G.flash('Only a run of one suit moves together'); G.ui = {}; return G.draw(); } G.ui = live ? { sel: { i: p.i, j: p.j } } : {}; if (live) Sound.tap(); G.draw();
    },
    draw(S, G) {
      const o = [], a = G.ui.sel, h = G.ui.hint, it = (c, x, y, z, up, more) => ({ ...Cd.item(suit(S, c) * 13 + c % 13, x, y, z, up, more), k: 'c' + c }), left = S.st.length / 10;
      o.push({ k: 'ss', m: 'slot', p: [X(0), 0, TOP], still: 1, pick: { z: 's' }, label: `stock, ${left} deals left` }); S.st.forEach((c, j) => o.push(it(c, X(0) + (j / 10 | 0) * .16, j * .01, TOP, false, { pick: { z: 's' }, label: 'stock' }))); S.done.forEach((run, i) => run.forEach((c, j) => o.push(it(c, X(9) - (7 - i) * .62, .004 + j * .008 + i * .02, TOP, true, { ms: 420, d: (12 - j) * 25 }))));
      S.t.forEach((col, i) => { o.push({ k: 'ts' + i, m: 'slot', p: [X(i), 0, zOf(S, i, 0)], still: 1, pick: { z: 't', i, j: 0 }, label: 'column ' + (i + 1) }); col.forEach((c, j) => o.push(it(c, X(i), .004 + j * .015 + (a && a.i === i && j >= a.j ? .22 : 0), zOf(S, i, j), j >= col.length - S.up[i], { pick: { z: 't', i, j }, d: S.mv ? 0 : (i + j * 3) * 22 }))); });
      if (h !== undefined) { const [x, z] = h === 'deal' ? [X(0), TOP] : [X(h), S.t[h].length ? zOf(S, h, S.t[h].length - 1) : zOf(S, h, 0)]; o.push({ k: 'hint', m: 'ring', a: [.7, '#ffcf3f'], p: [x, .5, z] }); } if (a) { const on = new Set(S.t[a.i].slice(a.j).map(c => 'c' + c)); Cd.lit(o, k => on.has(k)); } return o;
    }, _t: { hint, move, ok, tidy }
  });
}

/* Cups: a memory game */
{
  const THINGS = [['chess', ['n', true]], ['gem', [0]], ['gem', [1]], ['die', [5]], ['gem', [3]], ['draught', ['#e8432e', true]], ['chess', ['q', false]], ['gem', [2]], ['peg', ['#2a6fdb']], ['mine', [false]], ['gem', [4]], ['chess', ['r', true]], ['flag', []], ['coin', ['#ffc53a']], ['gem', [5]], ['stone', [true]], ['peg', ['#2fae66']], ['die', [1]]], NAME = ['knight', 'red gem', 'blue gem', 'five', 'green gem', 'crowned draught', 'black queen', 'yellow gem', 'blue peg', 'mine', 'purple gem', 'white rook', 'flag', 'gold coin', 'orange gem', 'black stone', 'green peg', 'one'], BIG = { gem: 1, chess: .72, die: .9, draught: .95, peg: 1.5, mine: 1.05, flag: 1, coin: 1.7, stone: .95 }, SZ = { t: 4, s: 6, m: 10, l: 15 };
  THINGS.push(...[0, 1, 2, 3].map(i => ['animal', [i]])); NAME.push('duck', 'frog', 'pig', 'elephant'); BIG.animal = .95; // the smallest table hides only the animals
  game({
    id: 'cups', name: 'Cups', color: '#7a3f8f', group: 'solo', noUndo: 1, tilt: 50, view: G => { const n = G.S.c.length, w = G.portrait ? (n > 20 ? 5 : n < 9 ? 2 : 4) : n > 20 ? 6 : n > 12 ? 5 : 4, h = n / w; return { w: w * 1.3 + .3, h: h * 1.3 + .3, y: .9 }; }, tag: 'Find the pairs', blurb: 'Something is hidden under every cup. Find all the pairs.', tip: 'Tap two cups. If they hide the same thing, you keep the pair.',
    small: { z: 't' }, opts: [{ k: 'z', label: 'Cups', choices: [['t', '8, with animals'], ['s', '12'], ['m', '20'], ['l', '30']], def: 'm' }, { k: 'mode', label: 'Players', choices: [['one', 'Just me'], ['two', 'Two players']] }], sides: ['Yellow', 'Blue'], chips: ['#ffc53a', '#3a86d8'], rules: ['Tap a cup to look underneath, then try to find its twin.', 'If the two match, they stay up. If not, both cups go back down.', 'With two players, a match gives you another turn. Most pairs wins.'],
    init: o => { const n = SZ[o.z] || 10, k = o.z === 't' ? [18, 19, 20, 21] : shuffle([...THINGS.keys()].slice(0, 18)).slice(0, n); return { c: shuffle([...k, ...k]), f: [], a: [], n: 0, t: 0, p: [0, 0] }; }, seats: (S, G) => G.opt.mode === 'two' ? [{ big: S.p[0] }, { big: S.p[1] }] : null,
    result: (S, G) => S.f.length < S.c.length ? null : G.opt.mode === 'two' ? { title: S.p[0] === S.p[1] ? 'A tie' : (S.p[0] > S.p[1] ? 'Yellow' : 'Blue') + ' wins', text: `${Math.max(...S.p)} pairs to ${Math.min(...S.p)}.`, win: S.p[0] === S.p[1] ? null : true } : { title: 'All found!', text: `${S.c.length / 2} pairs in ${S.n} tries.`, win: true },
    say: (S, G) => G.opt.mode === 'two' ? ['Yellow', 'Blue'][S.t] + (S.a.length === 1 ? ', find its twin' : ' to look') : `${S.f.length / 2} of ${S.c.length / 2} pairs, ${S.n} tries`, brag: S => [`${S.c.length / 2} pairs in ${S.n} tries`],
    auto(G) { const S = G.S; if (S.a.length < 2) return; G.busy = true; const [i, j] = S.a, hit = S.c[i] === S.c[j]; G.later(() => { G.busy = false; hit ? Sound.good() : Sound.tap(); const p = S.p.slice(); if (hit) p[S.t]++; G.commit({ ...S, a: [], f: hit ? [...S.f, i, j] : S.f, t: hit || G.opt.mode !== 'two' ? S.t : 1 - S.t, p }); }, hit ? 420 : 1050); },
    tap(S, i, G) { if (S.a.length > 1 || S.a.includes(i) || S.f.includes(i)) return; Sound.place(); G.commit({ ...S, a: [...S.a, i], n: S.n + (S.a.length === 1) }); },
    draw(S, G) { const o = [], n = S.c.length, w = G.portrait ? (n > 20 ? 5 : n < 9 ? 2 : 4) : n > 20 ? 6 : n > 12 ? 5 : 4, h = n / w; S.c.forEach((c, i) => { const x = (i % w - (w - 1) / 2) * 1.3, z = ((i / w | 0) - (h - 1) / 2) * 1.3, up = S.a.includes(i), got = S.f.includes(i), [m, a] = THINGS[c]; o.push({ k: 'm' + i, m: 'slab', a: [1.12, 1.12, .08, got ? '#a86bbd' : '#643275', .2, .8], p: [x, -.09, z], still: 1, pick: i, label: `cup ${i + 1}` + (up || got ? ', ' + NAME[c] : '') }); if (up || got) o.push({ k: 'o' + i, m, a, p: [x, 0, z], s: BIG[m], from: [x, 0, z] }); if (!got) o.push({ k: 'c' + i, m: 'cup', a: [(i % w + (i / w | 0)) % 2 ? '#ff8a5b' : '#ffb24a'], p: [x, up ? 1.35 : 0, z - (up ? .45 : 0)], r: [up ? -.7 : 0, 0, 0], ms: 260, pick: i, d: S.n || S.a.length ? 0 : i * 25 }); }); return o; }
  });
}
