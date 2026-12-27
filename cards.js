// Card games. A card is 0-51: rank c % 13 + 1, suit c / 13 (spades, hearts, diamonds, clubs).
const Cd = {
  r: c => c % 13 + 1, s: c => c / 13 | 0, red: c => (c / 13 | 0) === 1 || (c / 13 | 0) === 2,
  name: c => ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'][c % 13 + 1] + ' of ' + ['spades', 'hearts', 'diamonds', 'clubs'][c / 13 | 0],
  // show as much table as the longest column needs
  fit(S, zOf, w, top) { const b = Math.ceil(Math.max(innerHeight < 480 ? .9 : 2.2, ...S.t.map((c, i) => c.length ? zOf(S, i, c.length - 1) + .8 : 0)) / .8) * .8; return { w, h: b - top, y: .35, cz: (b + top) / 2 }; },
  tall: () => typeof G !== 'undefined' && G.portrait,
  // which card faces to draw: +1 large print, +2 a colour for each suit
  look: () => (Cfg.d.cards === 'large' || (Cfg.d.cards === 'auto' && (G.portrait || innerHeight < 480)) ? 1 : 0) + (Cfg.d.four ? 2 : 0),
  pack: () => shuffle([...Array(52).keys()]),
  lit(o, has) { for (const it of o.slice()) if (it.m === 'card' && has(it.k)) o.push({ k: 'lit' + it.k, m: 'lit', p: [it.p[0], it.p[1] - .004, it.p[2]], s: it.s, still: 1 }); return o; },
  item: (c, x, y, z, up, more) => ({ k: 'c' + c, m: 'card', a: [c % 13 + 1, c / 13 | 0, Cd.look()], p: [x, y + (up ? 0 : .018), z], r: [0, 0, up ? 0 : Math.PI], arc: .5, ms: 280, label: up ? Cd.name(c) : 'face-down card', ...more })
};

// Two people, one screen, secret hands: cards stay face down until the player whose turn it is says they're looking
const Pass = {
  on: (S, G) => !S.two || G.keep.seen === S.who, // may the cards in front be shown?
  btn: (S, G, name) => [[`I’m ${name}. Show my cards`, () => { G.keep.seen = S.who; Sound.tap(); G.draw(); G.hud(); }]]
};

/* Klondike */
{
  const X = i => (i - 3) * (Cd.tall() ? 1.065 : 1.13), TOP = -3.6, last = a => a[a.length - 1];
  const zOf = (S, i, j) => { const n = S.t[i].length, dn = n - S.up[i]; const step = Cd.tall() ? Math.min(.52, 8.6 / Math.max(1, S.up[i] + dn * .4)) : Math.min(.4, 5.6 / Math.max(1, S.up[i] + dn * .4)); return -1.85 + Math.min(j, dn) * step * .5 + Math.max(0, j - dn) * step; };
  const lift = (S, a) => a.z === 'w' ? [last(S.wa)] : a.z === 'f' ? [last(S.f[a.i])] : S.t[a.i].slice(a.j);
  const ok = (S, a, to) => { const c = lift(S, a), h = c[0]; if (h === undefined) return false; if (to.z === 'f') return c.length === 1 && a.z !== 'f' && Cd.r(h) === S.f[Cd.s(h)].length + 1; if (a.z === 't' && a.i === to.i) return false; const b = last(S.t[to.i]); return b === undefined ? Cd.r(h) === 13 : Cd.red(b) !== Cd.red(h) && Cd.r(b) === Cd.r(h) + 1; };
  const move = (S, a, to) => { const N = BG.clone(S), c = lift(S, a); if (a.z === 'w') N.wa.pop(); else if (a.z === 'f') N.f[a.i].pop(); else { N.t[a.i].length = a.j; N.up[a.i] -= c.length; if (!N.up[a.i] && N.t[a.i].length) N.up[a.i] = 1; } if (to.z === 'f') N.f[Cd.s(c[0])].push(c[0]); else { N.t[to.i].push(...c); N.up[to.i] += c.length; } N.mv++; return N; };
  const deal = S => { const N = BG.clone(S); if (N.st.length) for (let i = 0; i < N.n && N.st.length; i++) N.wa.push(N.st.pop()); else { N.st = N.wa.reverse(); N.wa = []; N.pass++; } N.mv++; return N; };
  const srcs = S => [...(S.wa.length ? [{ z: 'w' }] : []), ...S.t.flatMap((c, i) => Array.from({ length: S.up[i] }, (_, k) => ({ z: 't', i, j: c.length - S.up[i] + k })))];
  const hint = S => { const A = srcs(S); for (const a of A) if (ok(S, a, { z: 'f' })) return [a, { z: 'f' }]; for (const a of A) for (let i = 0; i < 7; i++) if (ok(S, a, { z: 't', i }) && (a.z === 'w' || (a.j === S.t[a.i].length - S.up[a.i] && (a.j > 0 || S.t[i].length)))) return [a, { z: 't', i }]; return S.st.length + S.wa.length ? 'deal' : null; };
  game({
    id: 'klondike', leap: 1, name: 'Klondike', color: '#a5312f', group: 'solo', tilt: 66, cards: 1, snd: 'card', tag: 'Classic solitaire', tip: 'Tap a card, then where it should go. Tap it twice and it finds its own spot.', view(G) { return Cd.fit(G.S, zOf, G.portrait ? 7.6 : 8.1, -4.4); }, blurb: 'Classic solitaire. Draw one or three, with hints and auto-finish.',
    opts: [{ k: 'n', label: 'Draw', choices: [['1', 'One card'], ['3', 'Three cards']] }, { k: 'w', label: 'Deals', choices: [['yes', 'Can be won'], ['no', 'Any deal']] }],
    rules: ['Build each suit from ace to king in the four spaces at the top.', 'On the table, stack cards downward in alternating colours. Only a king can fill an empty column.', 'Tap a card, then where it should go, or drag it. Tap a selected card again to send it to its best spot.', 'Tap the stock to turn over more cards.', 'Deals marked “can be won” have been solved by the computer first, so there is always a way.'],
    init: o => { for (let k = 0; ; k++) { const d = Cd.pack(), t = []; for (let i = 0; i < 7; i++) t.push(d.splice(0, i + 1)); const S = { st: d, wa: [], f: [[], [], [], []], t, up: Array(7).fill(1), n: +o.n, mv: 0, pass: 0 }; if (o.w === 'no' || k > 40 || Patience.solve(S, 400, 30)) return S; } },
    pick: S => Patience.solve(S, 2500, 60) || Patience.solve(S, 4500, 320) || [], // every step to a win, or nothing
    hint(G) {
      const id = S => JSON.stringify([S.t, S.f, S.wa]), show = h => { G.ui = h === 'deal' ? { hint: 'deal' } : { sel: h[0], hint: h[1] }; Sound.tap(); G.draw(); }, known = (G.keep.plan || {})[id(G.S)]; if (known) return show(known);
      G.ask4(path => { if (!path.length) { const h = hint(G.S); G.flash(h ? 'I can’t see a sure win, but try this' : 'No useful move left. Try undo'); return h && show(h); } const P = G.keep.plan = {}; let s = G.S; for (const [a, to] of path) { if (a.z === 'w') for (let q = 0; last(s.wa) !== a.c && q < 99; q++) { P[id(s)] = 'deal'; s = deal(s); } const from = a.z === 'w' ? { z: 'w' } : a; P[id(s)] = [from, to]; s = move(s, from, to); } show(P[id(G.S)]); }, 0, 'hint');
    },
    result: S => S.f.every(f => f.length === 13) ? { title: 'You win!', text: `All four suits home in ${S.mv} moves.`, win: true } : null,
    say: S => `${S.mv} moves, ${S.f.reduce((a, f) => a + f.length, 0)} of 52 home`,
    btns(S, G) { const open = S.t.every((c, i) => c.length === S.up[i]); return [['Hint', () => this.hint(G)], ['Auto-finish', () => { const run = () => { const S = G.S, a = srcs(S).find(a => ok(S, a, { z: 'f' })); G.busy = false; if (a) { G.commit(move(S, a, { z: 'f' })); G.busy = !G.done; G.later(run, 90); } else if (S.st.length + S.wa.length) { G.commit(deal(S)); G.busy = true; G.later(run, 60); } }; run(); }, !open || (S.n === 3 && S.st.length + S.wa.length > 0)]]; },
    grab: (S, p) => p.z === 't' && p.j >= S.t[p.i].length - S.up[p.i] ? S.t[p.i].slice(p.j).map(c => 'c' + c) : p.z === 'w' && S.wa.length ? ['c' + last(S.wa)] : p.z === 'f' && S.f[p.i].length ? ['c' + last(S.f[p.i])] : null,
    tap(S, p, G) {
      if (p.z === 's') { if (!S.st.length && !S.wa.length) return; Sound.tap(); return G.commit(deal(S)); }
      const a = G.ui.sel, same = a && JSON.stringify(a) === JSON.stringify(p);
      if (a && !same) { const to = p.z === 't' ? { z: 't', i: p.i } : p.z === 'f' ? { z: 'f' } : null; if (to && ok(S, a, to)) { Sound.place(); return G.commit(move(S, a, to)); } }
      const live = p.z === 'w' ? S.wa.length : p.z === 'f' ? S.f[p.i].length : p.j >= S.t[p.i].length - S.up[p.i] && S.t[p.i].length;
      if (same) { if (ok(S, a, { z: 'f' })) { Sound.good(); return G.commit(move(S, a, { z: 'f' })); } for (const e of [0, 1]) for (let i = 0; i < 7; i++) if (!!S.t[i].length !== !!e && ok(S, a, { z: 't', i })) { Sound.place(); return G.commit(move(S, a, { z: 't', i })); } G.ui = {}; return G.draw(); }
      G.ui = live ? { sel: p } : {}; if (live) Sound.tap(); G.draw();
    },
    draw(S, G) {
      const o = [], a = G.ui.sel, h = G.ui.hint, sel = a ? new Set(lift(S, a)) : new Set(), up = c => sel.has(c) ? .22 : 0;
      o.push({ k: 'ss', m: 'slot', p: [X(0), 0, TOP], still: 1, pick: { z: 's' }, label: 'stock, ' + S.st.length + ' cards' });
      S.st.forEach((c, j) => o.push(Cd.item(c, X(0), j * .018, TOP, false, { pick: { z: 's' }, label: 'stock' })));
      const w0 = Math.max(0, S.wa.length - (S.n === 3 ? 3 : 1)); S.wa.forEach((c, j) => o.push(Cd.item(c, X(1) + Math.max(0, j - w0) * .3, j * .018 + up(c), TOP, true, { pick: { z: 'w' }, label: 'waste, ' + Cd.name(c) })));
      S.f.forEach((f, i) => { o.push({ k: 'fs' + i, m: 'slot', a: ['#ffffff', i], p: [X(3 + i), 0, TOP], still: 1, pick: { z: 'f', i }, label: ['spades', 'hearts', 'diamonds', 'clubs'][i] + ' home' }); f.forEach((c, j) => o.push(Cd.item(c, X(3 + i), .004 + j * .018 + (j === f.length - 1 ? up(c) : 0), TOP, true, { pick: { z: 'f', i }, ms: 320 }))); });
      S.t.forEach((col, i) => { o.push({ k: 'ts' + i, m: 'slot', p: [X(i), 0, -1.85], still: 1, pick: { z: 't', i, j: 0 }, label: 'column ' + (i + 1) }); col.forEach((c, j) => o.push(Cd.item(c, X(i), .004 + j * .019 + up(c), zOf(S, i, j), j >= col.length - S.up[i], { pick: { z: 't', i, j }, d: S.mv ? 0 : (i + j) * 45 }))); });
      if (h) { const [x, z] = h === 'deal' ? [X(0), TOP] : h.z === 'f' ? [X(3 + Cd.s(lift(S, a)[0])), TOP] : [X(h.i), S.t[h.i].length ? zOf(S, h.i, S.t[h.i].length - 1) : -1.85]; o.push({ k: 'hint', m: 'ring', a: [.75, '#ffcf3f'], p: [x, .5, z] }); }
      return Cd.lit(o, k => sel.has(+k.slice(1)));
    }, _t: { hint, move, deal, ok, srcs }
  });
}

/* Free Cell */
{
  const X = i => (i - 3.5) * (Cd.tall() ? 1.05 : 1.13), TOP = -3.4, last = a => a[a.length - 1];
  const zOf = (S, i, j) => -1.65 + j * (Cd.tall() ? Math.min(.56, 8.6 / Math.max(1, S.t[i].length - 1)) : Math.min(.4, 5 / Math.max(1, S.t[i].length - 1)));
  const run = (col, j) => { for (let k = j; k < col.length - 1; k++) if (Cd.red(col[k]) === Cd.red(col[k + 1]) || Cd.r(col[k]) !== Cd.r(col[k + 1]) + 1) return false; return true; };
  const lift = (S, a) => a.z === 'c' ? S.c[a.i] === null ? [] : [S.c[a.i]] : S.t[a.i].slice(a.j);
  const room = (S, to) => (S.c.filter(c => c === null).length + 1) * 2 ** S.t.filter((c, i) => !c.length && i !== to).length;
  const why = (S, a, to) => { const c = lift(S, a), h = c[0]; if (h === undefined) return 'x'; if (a.z === 't' && !run(S.t[a.i], a.j)) return 'Those cards aren’t in order'; if (to.z === 'f') return c.length === 1 && Cd.r(h) === S.f[Cd.s(h)] + 1 ? '' : 'x'; if (to.z === 'c') return c.length === 1 && S.c[to.i] === null ? '' : 'x'; if (a.z === 't' && a.i === to.i) return 'x'; const b = last(S.t[to.i]); if (b !== undefined && (Cd.red(b) === Cd.red(h) || Cd.r(b) !== Cd.r(h) + 1)) return 'x'; return c.length <= room(S, S.t[to.i].length ? -1 : to.i) ? '' : `Only room to move ${room(S, S.t[to.i].length ? -1 : to.i)} at once`; };
  const move = (S, a, to) => { const N = BG.clone(S), c = lift(S, a); if (a.z === 'c') N.c[a.i] = null; else N.t[a.i].length = a.j; if (to.z === 'f') N.f[Cd.s(c[0])]++; else if (to.z === 'c') N.c[to.i] = c[0]; else N.t[to.i].push(...c); N.mv++; return N; };
  const tops = S => [...S.c.map((c, i) => c === null ? null : { z: 'c', i }), ...S.t.map((c, i) => c.length ? { z: 't', i, j: c.length - 1 } : null)].filter(Boolean);
  const any = S => tops(S).some(a => [{ z: 'f' }, ...S.c.map((_, i) => ({ z: 'c', i })), ...S.t.map((_, i) => ({ z: 't', i }))].some(t => !(a.z === 'c' && t.z === 'c') && !why(S, a, t)));
  game({
    id: 'freecell', leap: 1, name: 'Free Cell', color: '#255e94', group: 'solo', tilt: 66, cards: 1, snd: 'card', tag: 'Every card in view', tip: 'Every card is in view. Tap a card twice to send it to its best spot.', brag: S => [`Deal ${S.n} solved in ${S.mv} moves`], view(G) { return Cd.fit(G.S, zOf, G.portrait ? 8.5 : 9.2, -4.2); }, blurb: 'Every card is face up. Almost every deal can be won.',
    opts: [], rules: ['Build each suit from ace to king at the top right.', 'Stack downward in alternating colours. Any card can fill an empty column.', 'The four cells at the top left each hold one card. More empty cells let you move longer runs at once.', 'Tap a selected card again to send it to its best spot.'],
    init: () => { let n = 1 + rnd(32000), s = n; const d = [...Array(52).keys()], t = Array.from({ length: 8 }, () => []); for (let i = 0; i < 52; i++) { s = (s * 214013 + 2531011) % 2147483648; const j = (s >> 16) % (52 - i), c = d[j]; d[j] = d[51 - i]; t[i % 8].push([3, 2, 1, 0][c % 4] * 13 + (c >> 2)); } return { c: [null, null, null, null], f: [0, 0, 0, 0], t, mv: 0, n }; },
    result: S => S.f.every(n => n === 13) ? { title: 'You win!', text: `Deal ${S.n} solved in ${S.mv} moves.`, win: true } : any(S) ? null : { title: 'No moves left', text: 'Undo a few moves, or try another deal.', win: false },
    say: S => `Deal ${S.n}, ${S.mv} moves`,
    pick: S => Solver.solve(S, 5000) || [], // the whole way to a win, or nothing
    hint(G) { const id = S => JSON.stringify([S.c, S.f, S.t]), show = m => { G.ui = { sel: m[0], hint: m[1] }; Sound.tap(); G.draw(); }, known = (G.keep.plan || {})[id(G.S)]; if (known) return show(known); G.ask4(path => { if (!path.length) return G.flash('No way to win from here that I can find. Try undo'); G.keep.plan = {}; let s = G.S; for (const m of path) { G.keep.plan[id(s)] = m; s = move(s, ...m); } show(path[0]); }, 0, 'hint'); },
    btns(S, G) { const easy = S.t.every(c => c.every((v, k) => !k || Cd.r(c[k - 1]) >= Cd.r(v))); return [['Hint', () => this.hint(G)], ['Auto-finish', () => { const go = () => { const S = G.S, a = tops(S).find(a => !why(S, a, { z: 'f' })); G.busy = false; if (a) { G.commit(move(S, a, { z: 'f' })); G.busy = !G.done; G.later(go, 90); } }; go(); }, !easy]]; },
    grab: (S, p) => p.z === 'c' && S.c[p.i] !== null ? ['c' + S.c[p.i]] : p.z === 't' && S.t[p.i].length && run(S.t[p.i], p.j) ? S.t[p.i].slice(p.j).map(c => 'c' + c) : null,
    tap(S, p, G) {
      const a = G.ui.sel, same = a && JSON.stringify(a) === JSON.stringify(p), go = to => { Sound.place(); G.commit(move(S, a, to)); };
      if (a && !same) { const w = why(S, a, p.z === 't' ? { z: 't', i: p.i } : p); if (!w) return go(p.z === 't' ? { z: 't', i: p.i } : p); if (w !== 'x') { G.flash(w); G.ui = {}; return G.draw(); } }
      if (same) { if (!why(S, a, { z: 'f' })) return go({ z: 'f' }); for (const e of [0, 1]) for (let i = 0; i < 8; i++) if (!!S.t[i].length !== !!e && !why(S, a, { z: 't', i })) return go({ z: 't', i }); if (a.z === 't') { const i = S.c.indexOf(null); if (i >= 0 && !why(S, a, { z: 'c', i })) return go({ z: 'c', i }); } G.ui = {}; return G.draw(); }
      const live = p.z !== 'f' && lift(S, p).length; if (live && p.z === 't' && !run(S.t[p.i], p.j)) { G.flash('Those cards aren’t in order'); G.ui = {}; return G.draw(); }
      G.ui = live ? { sel: p } : {}; if (live) Sound.tap(); G.draw();
    },
    draw(S, G) {
      const o = [], a = G.ui.sel, sel = a ? new Set(lift(S, a)) : new Set(), up = c => sel.has(c) ? .22 : 0;
      S.c.forEach((c, i) => { o.push({ k: 'cs' + i, m: 'slot', p: [X(i), 0, TOP], still: 1, pick: { z: 'c', i }, label: 'free cell ' + (i + 1) }); if (c !== null) o.push(Cd.item(c, X(i), .004 + up(c), TOP, true, { pick: { z: 'c', i } })); });
      S.f.forEach((n, i) => { o.push({ k: 'fs' + i, m: 'slot', a: ['#ffffff', i], p: [X(4 + i), 0, TOP], still: 1, pick: { z: 'f', i }, label: ['spades', 'hearts', 'diamonds', 'clubs'][i] + ' home' }); for (let j = 0; j < n; j++) o.push(Cd.item(i * 13 + j, X(4 + i), .004 + j * .018, TOP, true, { pick: { z: 'f', i }, ms: 320 })); });
      S.t.forEach((col, i) => { o.push({ k: 'ts' + i, m: 'slot', p: [X(i), 0, -1.65], still: 1, pick: { z: 't', i, j: 0 }, label: 'column ' + (i + 1) }); col.forEach((c, j) => o.push(Cd.item(c, X(i), .004 + j * .019 + up(c), zOf(S, i, j), true, { pick: { z: 't', i, j }, d: S.mv ? 0 : (i + j) * 35 }))); });
      const h = G.ui.hint; if (h && a) { const c = lift(S, a)[0], [x, z] = h.z === 'f' ? [X(4 + Cd.s(c)), TOP] : h.z === 'c' ? [X(h.i), TOP] : [X(h.i), S.t[h.i].length ? zOf(S, h.i, S.t[h.i].length - 1) : -1.65]; o.push({ k: 'hint', m: 'ring', a: [.75, '#ffcf3f'], p: [x, .5, z] }); }
      return Cd.lit(o, k => sel.has(+k.slice(1)));
    }, _t: { why, move, tops }
  });
}

/* Cribbage */
const Crib = {
  v: c => Math.min(10, Cd.r(c)),
  // points in four cards plus the cut, as [points, reason] pairs
  score(h, cut, crib) {
    const a = cut === null ? h : [...h, cut], out = []; let f = 0, p = 0;
    for (let m = 1; m < 1 << a.length; m++) { let s = 0; for (let i = 0; i < a.length; i++) if (m >> i & 1) s += this.v(a[i]); if (s === 15) f += 2; }
    if (f) out.push([f, 'fifteens']);
    for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) if (Cd.r(a[i]) === Cd.r(a[j])) p += 2; if (p) out.push([p, 'pairs']);
    const n = Array(15).fill(0); a.forEach(c => n[Cd.r(c)]++); for (let i = 1, l = 0, w = 1; i < 15; i++) if (n[i]) { l++; w *= n[i]; } else { if (l > 2) out.push([l * w, 'runs']); l = 0; w = 1; }
    if (h.length === 4 && h.every(c => Cd.s(c) === Cd.s(h[0]))) { const five = cut !== null && Cd.s(cut) === Cd.s(h[0]); if (five) out.push([5, 'flush']); else if (!crib) out.push([4, 'flush']); }
    if (cut !== null && h.some(c => Cd.r(c) === 11 && Cd.s(c) === Cd.s(cut))) out.push([1, 'his nobs']);
    return out;
  },
  total(h, cut, crib) { return this.score(h, cut, crib).reduce((a, x) => a + x[0], 0); },
  peg(seq) { // points for the last card laid
    const s = seq.reduce((a, c) => a + this.v(c), 0), out = []; if (s === 15) out.push([2, 'fifteen']); if (s === 31) out.push([2, 'thirty-one']);
    let k = 1; while (k < seq.length && Cd.r(seq.at(-1 - k)) === Cd.r(seq.at(-1))) k++; if (k > 1) out.push([[0, 0, 2, 6, 12][k], ['', '', 'a pair', 'three of a kind', 'four of a kind'][k]]);
    for (let l = seq.length; l > 2; l--) { const r = seq.slice(-l).map(Cd.r).sort((a, b) => a - b); if (r.every((x, i) => !i || x === r[i - 1] + 1)) { out.push([l, 'a run of ' + l]); break; } } return out;
  }
};
{
  const C = Crib, sum = q => q.reduce((a, c) => a + C.v(c), 0), names = S => S.two ? ['Red', 'Blue'] : ['You', 'Computer'];
  const deal = S => { const d = Cd.pack(); return { ...S, h: [d.splice(0, 6), d.splice(0, 6)].map(h => h.sort((a, b) => Cd.r(a) - Cd.r(b))), deck: d, cut: null, crib: [], ph: 'toss', seq: [], run: [], pl: [[], []], t: 1 - S.dl, go: [0, 0], who: 0, ts: 0, kp: null, note: S.two ? `${names(S)[S.dl]} deals and gets the crib.` : S.dl ? 'Computer deals. It gets the crib.' : 'You deal. The crib is yours.' }; };
  const add = (S, w, n) => { if (!n || S.sc.some(x => x >= 121)) return; S.pv[w] = S.sc[w]; S.sc[w] = Math.min(121, S.sc[w] + n); };
  const why = r => r.map(x => x[1]).join(', ');
  function lay(S0, w, c) {
    const S = BG.clone(S0), nm = names(S); S.h[w].splice(S.h[w].indexOf(c), 1); S.pl[w].push(c); S.seq.push(c); S.run.push(c); const r = C.peg(S.seq), n = r.reduce((a, x) => a + x[0], 0); add(S, w, n); S.note = `${nm[w]} played ${Cd.name(c)}` + (n ? `: ${n} for ${why(r)}` : ''); S.lastBy = w;
    const s = sum(S.seq), left = S.h[0].length + S.h[1].length;
    if (s === 31) { S.seq = []; S.go = [0, 0]; } else if (!left) { add(S, w, 1); S.note += n ? ', and 1 for last card' : ': 1 for last card'; }
    if (!left) { S.ph = 'show'; S.step = 0; S.seq = []; return S; }
    S.t = 1 - w; S.who = S.t; return S;
  }
  const can = (S, w) => S.h[w].filter(c => sum(S.seq) + C.v(c) <= 31);
  const toss = (h, mine) => { let best = null, bv = -99; for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) { const k = h.filter((_, x) => x !== i && x !== j); let v = 0, n = 0; for (let c = 0; c < 52; c += 3) if (!h.includes(c)) { v += C.total(k, c, false); n++; } v /= n; const t = [h[i], h[j]]; let g = C.total(t, null, false); if (t.some(c => Cd.r(c) === 5)) g += 1.5; v += (mine ? .8 : -.9) * g; if (v > bv) { bv = v; best = t; } } return best; };
  // the best card for w to lay: points now, without setting up an easy 15, 31 or run for the other side
  const choose = (S, w) => can(S, w).map(c => { const q = [...S.seq, c], s = sum(q); let v = C.peg(q).reduce((a, x) => a + x[0], 0) * 3; if (s === 5 || s === 21) v -= 2; if (s > 15 && s !== 21) v += .5; if (Cd.r(c) === 5 && !S.seq.length) v -= 3; if (S.seq.length && S.h[w].length > 1 && s < 28 && S.h[w].some(d => d !== c && Cd.r(d) === Cd.r(c)) && Cd.r(c) !== Cd.r(S.seq.at(-1))) v += .6; return [v + C.v(c) * .05, c]; }).sort((a, b) => b[0] - a[0])[0][1];
  // where things sit: [board scale, board z, your hand z and size, their hand z and size, play row z, cut card x, z, crib x]
  const lay2 = () => Cd.tall() ? { k: .76, bz: -2.7, me: [4.1, 1.14, 1.17], op: [-4.62, .82, .72], run: [.35, 1.5], cut: [-2.6, -.72], crib: 2.6, sw: .78 } : { k: 1, bz: -2.12, me: [3.9, 1, 1.12], op: [-4.15, 1, 1.12], run: [.55, 1.25], cut: [-4, .9], crib: 4, sw: .62 };
  const spot = (w, n) => { const L = lay2(), m = Math.max(1, Math.min(121, n)), r = Math.min(2, (m - 1) / 40 | 0), c = (m - 1) - r * 40; return [(n < 1 ? -4.35 : (r % 2 ? 39 - c : c) * .205 - 4) * L.k, L.bz + (.4 + r * -.42 + (w ? -.1 : .1)) * L.k]; };
  game({
    id: 'cribbage', name: 'Cribbage', color: '#6f4321', group: 'duo', tilt: 62, cards: 1, snd: 'card', tag: 'First to 121', tip: 'Tap two cards for the crib. Keep the ones that make fifteens, pairs and runs.', chips: ['#e5383b', '#2a6fdb'], seats: S => [0, 1].map(t => ({ big: S.sc[t], x: (S.dl === t ? 'dealer' : '') })), view: G => G.portrait ? { w: 7.15, h: 10.5, cz: -.05 } : { w: 9.6, h: 10.2, cz: -.1 }, noUndo: 1, blurb: 'Pegging, the show and the crib, first to exactly 121.',
    opts: [{ k: 'mode', label: 'Opponent', choices: [['cpu', 'Computer'], ['two', 'Two players here']] }], sides: ['Red', 'Blue'], rules: ['Put two of your six cards in the crib, which belongs to the dealer.', 'Take turns laying cards without passing 31. Score for fifteens, pairs, runs, thirty-one and the last card.', 'Then hands are counted with the turned-up card: 2 for each fifteen and each pair, 1 per card in a run, 4 or 5 for a flush, 1 for the jack of the turned suit.', 'The first to 121 wins immediately, even mid-hand.', 'With two players here, cards stay face down until you press the button that says who you are. Then pass the screen over.'],
    init: o => deal({ sc: [0, 0], pv: [0, 0], dl: rnd(2), two: o.mode === 'two' ? 1 : 0 }), enter(G) { G.me = 0; },
    result: S => { const w = S.sc.findIndex(x => x >= 121); return w < 0 ? null : { title: S.two ? names(S)[w] + ' wins!' : w ? 'Computer wins' : 'You win!', text: `121 to ${S.sc[1 - w]}` + (S.sc[1 - w] < 91 ? '. That’s a skunk.' : '.'), win: S.two ? true : !w }; },
    say(S, G) { if (S.two && S.ph !== 'show') { const n = names(S)[S.who]; if (!Pass.on(S, G)) return `${S.note.replace(/\.$/, '')}. Pass to ${n}`; return S.ph === 'toss' ? `${S.note} ${n}, pick two cards for it.` : `${S.note}. ${n} to play, count ${sum(S.seq)}`; } if (S.ph === 'toss') return S.note + ' Pick two cards for it.'; if (S.ph === 'show') return S.note; const m = can(S, 0).length; return S.note + (S.t === 0 && m ? '. Your turn, ' : '. ') + 'count ' + sum(S.seq); },
    auto(G) {
      const S = G.S, nm = names(S); if (S.ph !== 'play') return; const w = S.t;
      if (!can(S, w).length) { G.busy = true; return G.later(() => { G.busy = false; const N = BG.clone(S); if (can(S, 1 - w).length) { N.t = 1 - w; N.note = nm[w] + (w || S.two ? ' says go' : ' can’t play'); } else { if (N.seq.length) { add(N, S.lastBy, 1); N.note = nm[S.lastBy] + (S.lastBy || S.two ? ' gets' : ' get') + ' 1 for the last card'; } N.seq = []; N.t = 1 - S.lastBy; if (!N.h[N.t].length) N.t = 1 - N.t; } N.who = N.t; G.commit(N); }, 1100); }
      if (w === 0 || S.two) return; G.busy = true;
      G.later(() => { G.busy = false; Sound.place(); G.commit(lay(S, 1, choose(S, 1))); }, 950);
    },
    btns(S, G) {
      const V = S.two ? S.who : 0; if (S.ph !== 'show' && !Pass.on(S, G)) return Pass.btn(S, G, names(S)[V]);
      if (S.ph === 'toss') return [['Put 2 in the crib', () => { if (S.two && !S.ts) { const N = BG.clone(S), u = G.ui.toss; N.h[0] = N.h[0].filter(c => !u.includes(c)); N.crib = u.slice(); N.ts = 1; N.who = 1; Sound.place(); return G.commit(N); } const N = BG.clone(S), t = S.two ? G.ui.toss : toss(N.h[1], S.dl === 1), mine = S.two ? S.crib : G.ui.toss; N.h[0] = N.h[0].filter(c => !mine.includes(c)); N.h[1] = N.h[1].filter(c => !t.includes(c)); N.crib = [...mine, ...t]; N.kp = [N.h[0].slice(), N.h[1].slice()]; N.cut = N.deck.pop(); N.ph = 'play'; N.who = N.t; N.note = 'Turned up the ' + Cd.name(N.cut); if (Cd.r(N.cut) === 11) { add(N, S.dl, 2); N.note += `: 2 to ${S.two ? names(S)[S.dl] : S.dl ? 'the computer' : 'you'}`; } Sound.place(); G.commit(N); }, (G.ui.toss || []).length !== 2], ['Hint', () => { const t = toss(S.h[V], S.dl === V), k = S.h[V].filter(c => !t.includes(c)), n = C.total(k, null, false); G.ui = { toss: t }; Sound.tap(); G.draw(); G.hud(); G.flash(n ? `Give these two. The four you keep score ${n} already` : 'Give these two. The rest have the best chance of improving'); }]];
      if (S.ph === 'show') return [[['Count hands', 'Next', 'Count the crib', 'Next deal'][S.step], () => { const N = BG.clone(S); if (S.step === 3) { G.keep.seen = null; return G.commit(deal({ sc: N.sc, pv: N.pv, dl: 1 - S.dl, two: S.two })); } const w = S.step === 0 ? 1 - S.dl : S.dl, cr = S.step === 2, r = C.score(cr ? S.crib : S.kp[w], S.cut, cr), n = r.reduce((a, x) => a + x[0], 0); add(N, w, n); N.note = (S.two ? `${names(S)[w]}’s ${cr ? 'crib' : 'hand'}` : cr ? (S.dl ? 'Computer’s crib' : 'Your crib') : w ? 'Computer’s hand' : 'Your hand') + `: ${n}` + (n ? ' (' + r.map(x => x[0] + ' ' + x[1]).join(', ') + ')' : ''); N.step++; n ? Sound.good() : Sound.tap(); G.commit(N); }]];
      return [['Hint', () => { const c = choose(S, V), n = C.peg([...S.seq, c]).reduce((a, x) => a + x[0], 0); G.ui = { hint: c }; Sound.tap(); G.draw(); G.flash(`Play the ${Cd.name(c)}` + (n ? ` for ${n}` : '')); }, S.t !== V || !can(S, V).length]];
    },
    tap(S, p, G) { const V = S.two ? S.who : 0; if (S.ph !== 'show' && !Pass.on(S, G)) return G.flash('Press the button when you have the screen'); if (S.ph === 'toss') { const u = G.ui.toss || []; G.ui.toss = u.includes(p) ? u.filter(c => c !== p) : u.length < 2 ? [...u, p] : [u[1], p]; Sound.tap(); G.draw(); G.hud(); } else if (S.ph === 'play' && S.t === V) { if (!can(S, V).includes(p)) return G.flash('That would go past 31'); Sound.place(); G.commit(lay(S, V, p)); } },
    draw(S, G) {
      const o = [], L = lay2(), row = (h, w, up, more) => { const [z, sc, gap] = w ? L.op : L.me; h.forEach((c, i) => o.push(Cd.item(c, (i - (h.length - 1) / 2) * gap * (h.length > 5 || !Cd.tall() || w ? 1 : 1.18), .01 + i * .004, z, up, { s: sc * (h.length > 5 || !Cd.tall() || w ? 1 : 1.18), ...(more ? more(c) : {}) }))); }, vis = S.ph === 'show', T = G.ui.toss || [], V = S.two ? S.who : 0, open = Pass.on(S, G);
      o.push({ k: 'pb', m: 'woodslab', a: [9.1, 1.7, .3, '#c98f45', '#8f5c22'], p: [0, .3 * L.k, L.bz], s: L.k, still: 1 }, { k: 'ph', m: 'pegs', a: [], p: [0, .305 * L.k, L.bz], s: L.k, still: 1 });
      for (const w of [0, 1]) { const [x, z] = spot(w, S.sc[w]), [a, b] = spot(w, S.pv[w] || 0), c = w ? '#2a6fdb' : '#e5383b'; o.push({ k: 'pg' + w, m: 'peg', a: [c], p: [x, .28 * L.k, z], s: L.k, arc: .6, ms: 700 }, { k: 'pp' + w, m: 'peg', a: [c], p: [S.pv[w] ? a : -4.35 * L.k, .28 * L.k, S.pv[w] ? b : z + (w ? -.28 : .28) * L.k], s: L.k, arc: .6, ms: 500 }); }
      if (vis) { row(S.kp[1], 1, true); row(S.kp[0], 0, true); S.crib.forEach((c, i) => o.push(Cd.item(c, S.step >= 3 ? (i - 1.5) * 1.12 * (L.k < 1 ? 1.1 : 1) + (L.k < 1 ? .9 : 0) : L.crib, .01 + i * .02, S.step >= 3 ? L.run[1] - .2 : L.cut[1], S.step >= 3, { s: L.k < 1 && S.step >= 3 ? 1.05 : 1 }))); }
      else {
        row(S.h[1 - V], 1, false); row(S.h[V], 0, open, c => ({ pick: c, ...(open && S.ph === 'play' && S.t === V && !can(S, V).includes(c) ? { label: Cd.name(c) + ', too high to play' } : {}) }));
        [...T, ...(G.ui.hint !== undefined ? [G.ui.hint] : [])].forEach(c => { const it = o.find(x => x.k === 'c' + c); if (it) it.p = [it.p[0], .15, it.p[2] - .55]; });
        S.run.forEach((c, i) => { const cur = i >= S.run.length - S.seq.length, w = S.pl[1 - V].includes(c); o.push(Cd.item(c, (i - 3.5) * L.sw + (cur ? .2 : 0), .01 + i * .02, w ? L.run[0] : L.run[1], true, { s: (cur ? 1 : .82) * (L.k < 1 ? 1.08 : 1) })); }); S.crib.forEach((c, i) => o.push(Cd.item(c, L.crib, .01 + i * .02, L.k < 1 ? L.cut[1] : S.dl ? -.1 : 2.1, false, { s: .8 })));
      }
      const [cx, cz] = L.cut; for (let i = 0; i < 4; i++) o.push({ k: 'dk' + i, m: 'card', a: [0, 0], p: [cx, i * .018, cz], still: 1 }); if (S.cut !== null) o.push(Cd.item(S.cut, cx, .08, cz, true));
      return o;
    }, _t: { deal, lay, can, toss, sum }
  });
}

/* Thirty-one */
{
  const val = c => Cd.r(c) === 1 ? 11 : Math.min(10, Cd.r(c));
  const score = h => { if (Cd.r(h[0]) === Cd.r(h[1]) && Cd.r(h[1]) === Cd.r(h[2])) return 30.5; const s = [0, 0, 0, 0]; h.forEach(c => { s[Cd.s(c)] += val(c); }); return Math.max(...s); };
  const best = h => { let v = -1, k = 0; h.forEach((_, i) => { const x = score(h.filter((_, j) => j !== i)) - val(h[i]) * .001; if (x > v) { v = x; k = i; } }); return [k, v]; };
  const nm = (S, i) => (S.two ? ['Red', 'Blue', 'Green', 'Gold'] : ['You', 'Ada', 'Bruno', 'Cleo'])[i], next = (S, i) => { do i = (i + 1) % S.n; while (!S.lv[i]); return i; };
  const deal = S => { const d = Cd.pack(); return { ...S, h: S.lv.map(l => l > 0 ? d.splice(0, 3) : []), disc: [d.pop()], deck: d, ph: 'draw', kn: null, t: S.st, who: S.st, turns: 0, note: '' }; };
  function end(S0, by31) { const S = BG.clone(S0), sc = S.h.map((h, i) => S.lv[i] ? score(h) : 99), lo = Math.min(...sc); S.lost = S.lv.map((l, i) => !l ? 0 : by31 !== undefined ? (i === by31 ? 0 : 1) : sc[i] === lo ? (i === S.kn ? 2 : 1) : 0); S.lv = S.lv.map((l, i) => Math.max(0, l - S.lost[i])); if (S.lv.every(l => !l)) S.lv = S0.lv.map((l, i) => S.lost[i] ? 1 : 0); S.ph = 'end'; S.sc = sc; const say = (n, what) => { const w = S.lost.map((l, i) => l === n ? nm(S, i) : '').filter(Boolean).join(', ').replace(/, (\w+)$/, ' and $1'); return w && `${w} ${w === 'You' || w.includes(' and ') ? 'lose' : 'loses'} ${what}`; }; S.note = (by31 !== undefined ? `${nm(S, by31)} made 31! ` : '') + [say(2, '2 lives for knocking and coming last'), say(1, 'a life')].filter(Boolean).join(', and '); return S; }
  const turn = S => { S.t = S.who = next(S, S.t); S.turns++; S.ph = 'draw'; return S.t === S.kn ? end(S) : S; };
  const draw = (S, from) => { const N = BG.clone(S); if (!N.deck.length) { const t = N.disc.pop(); N.deck = shuffle(N.disc); N.disc = [t]; } N.h[N.t].push(from === 'disc' ? N.disc.pop() : N.deck.pop()); N.got = from; N.ph = 'drop'; return N; };
  const drop = (S, i) => { const N = BG.clone(S), w = N.t; N.disc.push(...N.h[w].splice(i, 1)); return score(N.h[w]) === 31 ? end(N, w) : turn(N); };
  // what a good player would do in w's place: knock, take the face-up card, or draw from the deck
  const plan = (S, w) => { const now = score(S.h[w]), wt = best([...S.h[w], S.disc.at(-1)])[1]; return S.kn === null && S.turns >= S.n && now >= 29 - Math.min(6, S.turns / S.n * 1.2) ? 'knock' : wt >= now + 3 || (wt >= 28 && wt > now) ? 'disc' : 'deck'; };
  game({
    id: 'thirtyone', name: 'Thirty-one', color: '#7b2f5b', group: 'duo', tilt: 62, cards: 1, snd: 'card', tag: 'Collect one suit', tip: 'Draw a card, then tap one to discard. Collect a single suit and get close to 31.', view: G => G.portrait ? { w: 6.9, h: 11.6, cz: .1 } : { w: 9.4, h: 10.4 }, noUndo: 1, blurb: 'Three cards, three lives, and up to three opponents.',
    opts: [{ k: 'mode', label: 'Opponent', choices: [['cpu', 'Computer'], ['two', 'People here']] }, { k: 'n', label: 'Players', choices: [['2', 'Two'], ['3', 'Three'], ['4', 'Four']], def: '3' }], small: { n: '2' }, sides: ['Red', 'Blue'],
    rules: ['Get as close to 31 as you can in one suit. Aces are 11 and face cards 10. Three of a kind counts as 30½.', 'On your turn, draw from the deck or the discard pile, then discard one card.', 'Knock instead of drawing if you think you’re ahead. Everyone else gets one more turn.', 'The lowest hand loses a life, or two if they knocked. Exactly 31 ends the round at once. Last player with lives wins.', 'With people here, cards stay face down until you press the button that says who you are. Then pass the screen on.'],
    init: o => deal({ n: +o.n, lv: Array(+o.n).fill(3), st: 0, two: o.mode === 'two' ? 1 : 0 }),
    result: S => S.ph !== 'end' ? null : S.two ? S.lv.filter(Boolean).length > 1 ? null : { title: `${nm(S, S.lv.findIndex(Boolean))} wins!`, text: S.note + '.', win: true } : !S.lv[0] ? { title: 'You’re out', text: S.note + '.', win: false } : S.lv.slice(1).every(l => !l) ? { title: 'You win!', text: 'You’re the last one with lives left.', win: true } : null,
    say: (S, G) => S.ph === 'end' ? S.note : S.two ? (S.kn !== null ? nm(S, S.kn) + ' knocked. ' : '') + (!Pass.on(S, G) ? `Pass to ${nm(S, S.t)}` : S.ph === 'draw' ? `${nm(S, S.t)} has ${score(S.h[S.t])}. Draw a card` + (S.kn === null ? ' or knock' : '') : 'Tap a card to discard it') : (S.kn !== null ? nm(S, S.kn) + ' knocked. ' : '') + (S.t ? nm(S, S.t) + ' is thinking…' : S.ph === 'draw' ? `You have ${score(S.h[0])}. Draw a card` + (S.kn === null ? ' or knock' : '') : 'Tap a card to discard it'),
    auto(G) { const S = G.S; if (S.ph === 'end' || S.t === 0 || S.two) return; G.busy = true; G.later(() => { G.busy = false; const w = S.t; if (S.ph === 'draw') { const a = plan(S, w); if (a === 'knock') { Sound.bad(); const N = BG.clone(S); N.kn = w; return G.commit(turn(N)); } Sound.tap(); return G.commit(draw(S, a)); } Sound.place(); G.commit(drop(S, best(S.h[w])[0])); }, 750); },
    btns(S, G) { const V = S.two ? S.t : 0; if (S.ph !== 'end' && !Pass.on(S, G)) return Pass.btn(S, G, nm(S, V)); return S.ph === 'end' ? [['Next round', () => { G.keep.seen = null; let s = (S.st + 1) % S.n; while (!S.lv[s]) s = (s + 1) % S.n; G.commit(deal({ n: S.n, lv: S.lv, st: s, two: S.two })); }]] : [['Knock', () => { Sound.place(); const N = BG.clone(S); N.kn = V; G.commit(turn(N)); }, S.t !== V || S.ph !== 'draw' || S.kn !== null], ['Hint', () => { Sound.tap(); if (S.ph === 'draw') { const a = plan(S, V); G.ui = { hint: a }; G.draw(); return G.flash(a === 'knock' ? 'Knock. You’re probably ahead' : a === 'disc' ? `Take the ${Cd.name(S.disc.at(-1))}` : 'Draw from the deck'); } const c = S.h[V][best(S.h[V])[0]]; G.ui = { hint: c }; G.draw(); G.flash(`Discard the ${Cd.name(c)}`); }, S.t !== V]]; },
    tap(S, p, G) { const V = S.two ? S.t : 0; if (S.t !== V || S.ph === 'end') return; if (!Pass.on(S, G)) return G.flash('Press the button when you have the screen'); if (S.ph === 'draw') { if (p === 'deck' || p === 'disc') { Sound.tap(); G.commit(draw(S, p)); } else G.flash('Draw a card first'); } else if (typeof p === 'number') { Sound.place(); G.commit(drop(S, S.h[V].indexOf(p))); } },
    draw(S, G) {
      const T = Cd.tall(), H = G.ui.hint, o = [], P = T ? [null, null, [[0, 4.5], [0, -4.6]], [[0, 4.5], [-1.75, -4.6], [1.75, -4.6]], [[0, 4.5], [-1.8, -2.3], [0, -4.9], [1.8, -2.3]]][S.n] : [null, null, [[0, 3.6], [0, -3.7]], [[0, 3.6], [-2.9, -3.7], [2.9, -3.7]], [[0, 3.6], [-3.1, -2.1], [0, -4.1], [3.1, -2.1]]][S.n], fin = S.ph === 'end', dz = T ? S.n === 4 ? 1 : .2 : .2, ds = T ? 1.25 : 1, dx = T ? .95 : .75;
      const V = S.two && !fin ? S.t : 0, open = Pass.on(S, G); S.h.forEach((h, me) => { const w = (me - V + S.n) % S.n, [x, z] = P[w], g = w ? S.n === 4 ? .62 : .8 : T ? 1.62 : 1.12, sm = w ? .84 : T ? 1.5 : 1; h.forEach((c, i) => o.push(Cd.item(c, x + (i - (h.length - 1) / 2) * g, .01 + i * .02, z + (w === 0 && c === H ? -.6 : w === 0 && S.ph === 'drop' && i === 3 ? -.25 : 0), (!w && open) || fin, { s: sm, pick: w ? undefined : c, d: S.turns ? 0 : (i * S.n + w) * 60 }))); o.push({ k: 'nm' + w, m: 'sign', a: [nm(S, me) + (fin && S.sc[me] < 99 ? ' ' + String(S.sc[me]).replace('.5', '½') : ''), T ? 3 : 2.4, T ? .62 : .5, S.t === me && !fin ? '#ffd86b' : '#ffffff', 190], p: [x, .01, z + (w ? 1.05 : T ? -1.6 : -1.25)], still: 1 }); for (let i = 0; i < 3; i++) o.push({ k: 'lf' + w + i, m: 'coin', a: [i < S.lv[me] ? '#ffc53a' : '#54213f'], p: [x + (i - 1) * .52 + (w || !T ? 0 : 1.7), 0, z + (w ? 1.58 : T ? -1.6 : -1.75)], still: 1 }); });
      const n = Math.min(12, S.deck.length); o.push({ k: 'dsl', m: 'slot', p: [-dx, 0, dz], s: ds, still: 1, pick: 'deck', label: 'deck' }, { k: 'xsl', m: 'slot', p: [dx, 0, dz], s: ds, still: 1, pick: 'disc', label: 'discard pile' });
      S.deck.forEach((c, i) => o.push(Cd.item(c, -dx, i * .012, dz, false, { s: ds, pick: 'deck', label: 'deck', from: [-dx, 0, dz] }))); S.disc.forEach((c, i) => o.push(Cd.item(c, dx, .004 + i * .018, dz, true, { s: ds, pick: 'disc', label: 'discard, ' + Cd.name(c) }))); if (H === 'deck' || H === 'disc') o.push({ k: 'hint', m: 'ring', a: [.95 * ds, '#ffcf3f', .06], p: [H === 'deck' ? -dx : dx, .3, dz] }); return o;
    }, _t: { end, score, best, draw, drop }
  });
}
