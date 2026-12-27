// Games a small child can play with a grown-up: no reading, big targets, short turns. This file also runs in the computer player's worker.
const ANIMALS = ['Duck', 'Frog', 'Pig', 'Elephant'], COLOURS = ['#ffcf33', '#4cc05c', '#ff9dbb', '#6fb1ee'];
// the two boards for snakes and ladders. Squares run left to right, then back again, from the bottom left
const TRAIL = {
  s: { w: 6, h: 5, up: [[2, 11], [8, 17], [15, 28]], down: [[13, 1], [24, 14], [29, 20]] },
  l: { w: 10, h: 10, up: [[3, 24], [9, 31], [20, 42], [36, 57], [45, 66], [63, 84], [71, 90]], down: [[28, 8], [38, 16], [52, 33], [61, 40], [78, 55], [88, 67], [97, 76]] }
};
for (const B of Object.values(TRAIL)) { B.n = B.w * B.h; B.at = n => { const y = (n - 1) / B.w | 0, x = (n - 1) % B.w; return [(y % 2 ? B.w - 1 - x : x) - (B.w - 1) / 2, (B.h - 1) / 2 - y]; }; B.to = n => { const l = [...B.up, ...B.down].find(l => l[0] === n); return l ? l[1] : 0; }; }

/* Snakes and ladders. S.p holds each player's square (0 is the start), S.go the steps still to walk. */
{
  const roll = S => ({ ...S, die: 1 + rnd(6), rn: (S.rn || 0) + 1, go: -1 });
  game({
    id: 'ladders', snd: 'wood', name: 'Snakes and ladders', color: '#2f7d5b', group: 'duo', tilt: 58, noUndo: 1, tag: 'Roll, climb and slide', blurb: 'Roll the die and race to the star. All luck, so a four-year-old can win.', tip: 'Tap the die, or anywhere on the board, to roll.',
    sides: ANIMALS, chips: COLOURS, seats: null,
    opts: [{ k: 'mode', label: 'Players', choices: [['two', 'Together here'], ['cpu', 'Computer']] }, { k: 'n', label: 'How many are playing here', choices: [['2', 'Two'], ['3', 'Three'], ['4', 'Four']] }, { k: 'z', label: 'Board', choices: [['s', 'Short, to 30'], ['l', 'Long, to 100']] }],
    rules: ['Tap the die to roll. Your animal walks that many squares.', 'Land at the foot of a ladder and you climb it. Land on a snake’s head and you slide down to its tail.', 'The first animal to reach the star wins. You don’t need an exact roll.', 'Two, three or four people can play on one device.'],
    view: G => { const B = TRAIL[G.S.z]; return G.portrait ? { w: B.w + .7, h: B.h + (B.w > 6 ? 3.4 : 2.7), y: .5, cz: B.w > 6 ? 1.35 : 1 } : { w: B.w + (B.w > 6 ? 5.4 : 4), h: B.h + .8, y: .6, cx: B.w > 6 ? 0 : 0 }; },
    init: o => { const n = o.mode === 'cpu' ? 2 : +o.n || 2; return { z: o.z in TRAIL ? o.z : 's', p: Array(n).fill(0), t: 0, die: 6, go: 0 }; },
    enter(G) { G.me = 0; },
    result(S, G) { const w = S.p.indexOf(TRAIL[S.z].n); if (w < 0 || S.go) return null; const cpu = G.opt.mode === 'cpu'; return { title: `${ANIMALS[w]} wins!`, text: cpu && w ? 'Good race. Roll again?' : `${ANIMALS[w]} reached the star first.`, win: cpu ? !w : true }; },
    say(S, G) { const w = ANIMALS[S.t]; if (S.go < 0) return `${w} rolls…`; if (S.go || S.slide) return `${w} moves ${S.die}`; return G.opt.mode === 'cpu' && S.t ? `${w} is about to roll` : `${w}’s turn. Tap to roll`; },
    // one step at a time, so a child can count along
    auto(G) {
      const S = G.S, B = TRAIL[S.z], step = (N, ms, f) => { G.busy = true; G.later(() => { G.busy = false; if (f) f(); G.commit(N); }, ms); };
      if (S.go < 0) return step({ ...S, go: S.die }, 1150);
      if (S.go) { const p = S.p.slice(); p[S.t]++; const go = p[S.t] === B.n ? 0 : S.go - 1; return step({ ...S, p, go, ...(go || p[S.t] === B.n ? {} : { land: 1 }) }, 300, () => Sound.note(330 * 2 ** ((S.die - S.go) * 2 / 12), .18)); }
      if (S.land) { const to = B.to(S.p[S.t]); if (!to) return step({ ...S, land: 0, slide: 0, t: (S.t + 1) % S.p.length }, 420); const p = S.p.slice(), up = to > p[S.t]; p[S.t] = to; return step({ ...S, p, slide: up ? 1 : -1, land: 2 }, 480, () => { up ? Sound.good() : Sound.lose(); G.flash(up ? 'Up the ladder!' : 'Down the snake!'); }); }
      if (G.opt.mode === 'cpu' && S.t) step(roll(S), 800);
    },
    turn(G) { const S = G.S; if (G.busy || S.go || S.land || G.done || (G.opt.mode === 'cpu' && S.t)) return; G.commit(roll(S)); },
    btns(S, G) { return [['Roll', () => this.turn(G), !!(S.go || S.land || (G.opt.mode === 'cpu' && S.t))]]; },
    keydown(e, G) { if (e.key === ' ' || e.key === 'Enter') { this.turn(G); return true; } return false; }, tap(S, p, G) { this.turn(G); },
    draw(S, G) {
      const B = TRAIL[S.z], big = B.w > 6, P = G.portrait, n = S.p.length, o = [{ k: 'b' + S.z, m: 'trail', a: [S.z], still: 1 }, { k: 'pad', m: 'pad', a: [40, 40], p: [0, .02, 0], still: 1, pick: 'roll', label: 'roll the die' }], sz = big ? 1 : .95;
      const wait = i => P ? [(i - (n - 1) / 2) * 1.05 - (big ? 2.2 : 1), B.h / 2 + (big ? 1.5 : 1.2)] : [-B.w / 2 - (big ? 1.3 : 1.05), B.h / 2 - .6 - i * 1.15];
      const D = P ? [B.w / 2 - (big ? 1.5 : 1.05), B.h / 2 + (big ? 1.5 : 1.2)] : [B.w / 2 + (big ? 1.5 : 1.15), B.h / 2 - 1];
      S.p.forEach((q, i) => {
        const mates = S.p.map((x, j) => j).filter(j => S.p[j] === q), k = mates.indexOf(i), m = mates.length, [x, z] = q ? B.at(q) : wait(i), off = q && m > 1 ? [(k % 2 - .5) * .42, m > 2 ? ((k / 2 | 0) - .5) * .4 : 0] : [0, 0], me = i === S.t && !G.done;
        o.push({ k: 'a' + i, m: 'animal', a: [i], p: [x + off[0], .02, z + off[1] + (q ? .1 : 0)], s: (q ? m > 1 ? .72 : .92 : 1.05) * sz, arc: S.slide && i === S.t ? .3 : .45, ms: S.slide && i === S.t ? 900 : 260, still: 1 });
        if (me) o.push({ k: 'ring', m: 'ring', a: [.42, '#ffffff', .05], p: [x + off[0], .03, z + off[1] + (q ? .1 : 0)], ms: S.slide ? 900 : 260 });
      });
      const s = big ? 2 : 1.6; o.push({ k: 'dp', m: 'slab', a: [1.9, 1.9, .16, COLOURS[S.t], .3, .6], p: [D[0], -.2, D[1]], s: big ? 1.25 : 1, still: 1, pick: 'roll', label: `roll for ${ANIMALS[S.t]}` });
      o.push({ k: 'die' + (S.rn || 0), m: 'die', a: [S.die], p: [D[0], -.02, D[1]], r: [0, .3, 0], s, pick: 'roll', ...(S.go < 0 ? { from: [D[0] + (P ? -3 : 2), 3.5, D[1] + (P ? 1.5 : 3)], fr: [9 + S.die, 4, 11], ms: 950, roll: .35 } : {}), label: `the die shows ${S.die}` });
      return o;
    }, _t: { roll }
  });
}

/* Three in a row, with ducks and frogs */
{
  const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], win = b => L.find(l => b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]), moves = S => S.b.map((v, i) => v ? -1 : i).filter(i => i >= 0), play = (S, i) => { const b = S.b.slice(); b[i] = S.t ? -1 : 1; return { b, t: 1 - S.t, l: i }; };
  const over = S => { const w = win(S.b); return w ? { win: S.b[w[0]] > 0 ? 0 : 1, why: 'Three in a row.' } : S.b.includes(0) ? null : { win: -1, why: 'The board is full.' }; }, rules = { moves, play, over, value: () => 0 };
  const makes = (S, s) => moves(S).find(i => { const b = S.b.slice(); b[i] = s; return win(b); });
  duel({
    id: 'three', here: 1, pl: 1, snd: 'wood', name: 'Three in a row', color: '#4a8f3c', sides: ['Ducks', 'Frogs'], noFlip: 1, tilt: 54, view: { w: 4.5, h: 4.5, y: .8 }, ...rules, chips: ['#ffcf33', '#4cc05c'], seats: () => [{}, {}], tag: 'Ducks against frogs', tip: 'Tap a square to put your animal there. Three in a line wins.', blurb: 'Noughts and crosses with ducks and frogs. A good first board game.',
    rules: ['Take turns putting an animal on an empty square.', 'Get three of yours in a line, across, down or corner to corner, to win.', 'If the other side has two in a line, block the third square.'],
    init: () => ({ b: Array(9).fill(0), t: 0, l: null }), spots: m => [m],
    ai(S, L) { const s = S.t ? -1 : 1, all = moves(S), any = () => all[rnd(all.length)], w = makes(S, s), b = makes(S, -s); if (L === 'easy') return w !== undefined && rand() < .5 ? w : any(); if (L === 'medium') return w ?? (rand() < .75 ? b : undefined) ?? any(); if (L === 'hard' && all.length > 7 && rand() < .5) return any(); return think({ ...this, ...rules }, S, 250, 9); },
    tap(S, i, G) { if (S.b[i]) return; Sound.place(); G.commit(play(S, i)); },
    draw(S, G) {
      const w = win(S.b), o = [{ k: 'b', m: 'woodslab', a: [4.4, 4.4, .4, '#8a5a34', '#5c3820'], p: [0, -.1, 0], still: 1 }], P = i => [(i % 3 - 1) * 1.36, 0, ((i / 3 | 0) - 1) * 1.36];
      for (let i = 0; i < 9; i++) { const [x, , z] = P(i), v = S.b[i], on = w && w.includes(i); o.push({ k: 's' + i, m: 'slab', a: [1.26, 1.26, .16, on ? '#ffe28a' : i % 2 ? '#8fd47a' : '#a8e08f', .12, .7], p: [x, -.13, z], still: 1, pick: i, label: `row ${(i / 3 | 0) + 1}, column ${i % 3 + 1}, ${v ? v > 0 ? 'duck' : 'frog' : 'empty'}` }); if (v) o.push({ k: 'a' + i, m: 'animal', a: [v > 0 ? 0 : 1], p: [x, on ? .06 : .04, z], s: 1.15, from: [x, 2.6, z], ms: 330, fall: 1, r: on ? [0, .5, 0] : [0, 0, 0] }); } return o;
    }, _t: { win, moves, play, over }
  });
}

/* Dots and boxes: close a pen and one of your animals moves in. Fences: the flat ones first, row by row, then the upright ones. */
{
  const flat = S => (S.n + 1) * S.n, sides = (S, x, y) => { const h = flat(S); return [y * S.n + x, (y + 1) * S.n + x, h + y * (S.n + 1) + x, h + y * (S.n + 1) + x + 1]; }, count = (S, k) => sides(S, k % S.n, k / S.n | 0).filter(e => S.b[e]).length, pens = (S, e) => { const r = []; for (let k = 0; k < S.n * S.n; k++) if (sides(S, k % S.n, k / S.n | 0).includes(e)) r.push(k); return r; };
  const NEAR = {}, near = (S, e) => (NEAR[S.n + ',' + e] = NEAR[S.n + ',' + e] || pens(S, e)), moves = S => S.b.map((v, i) => v ? -1 : i).filter(i => i >= 0), sum = (S, v) => S.c.filter(x => x === v).length;
  const play = (S, e) => { const s = S.t ? -1 : 1, b = S.b.slice(), c = S.c.slice(), N = { ...S, b, c, l: e }; b[e] = s; let got = 0; for (const k of near(S, e)) if (!c[k] && count(N, k) === 4) { c[k] = s; got++; } N.t = got ? S.t : 1 - S.t; N.again = got; return N; };
  const over = S => { if (S.b.includes(0)) return null; const a = sum(S, 1), b = sum(S, -1); return { win: a === b ? -1 : a > b ? 0 : 1, why: `${Math.max(a, b)} pens to ${Math.min(a, b)}.` }; };
  const value = S => { let v = 0; S.c.forEach((x, k) => { if (x) v += x * 100; else if (count(S, k) === 3) v += S.t ? -45 : 45; }); return v; };
  const takes = S => moves(S).filter(e => near(S, e).some(k => !S.c[k] && count(S, k) === 3)), safe = S => moves(S).filter(e => !near(S, e).some(k => count(S, k) === 2)), rules = { moves, play, over, value, rank: (S, e) => near(S, e).reduce((a, k) => a + [0, 0, -3, 9][Math.min(3, count(S, k))], 0) };
  duel({
    id: 'dots', here: 1, pl: 1, snd: 'wood', name: 'Dots and boxes', color: '#8a5a2b', sides: ['Pigs', 'Elephants'], noFlip: 1, tilt: 60, ...rules, chips: ['#ff9dbb', '#6fb1ee'], tag: 'Fence in the most pens', tip: 'Tap a gap between two posts to put up a fence. Close a pen and it’s yours.', blurb: 'Put up fences and close the pens. Close one and you go again.', view: G => ({ w: G.S.n * 1.5 + .9, h: G.S.n * 1.5 + .9, y: .5 }), seats: S => [{ big: sum(S, 1) }, { big: sum(S, -1) }],
    opts: [{ k: 'z', label: 'Pens', choices: [['3', '3 × 3'], ['4', '4 × 4'], ['5', '5 × 5']] }],
    rules: ['Take turns putting a fence between two posts.', 'Close the fourth side of a pen and one of your animals moves in. Then you go again.', 'When every fence is up, whoever has more pens wins.', 'Try not to put up the third side of a pen, because that hands it to the other player.'],
    init: o => { const n = +o.z || 3; return { n, b: Array(2 * n * (n + 1)).fill(0), c: Array(n * n).fill(0), t: 0, l: null }; }, spots: m => [m],
    ai(S, L) { const all = moves(S), of = a => a[rnd(a.length)], t = takes(S), s = safe(S); if (L === 'easy') return t.length && rand() < .6 ? of(t) : of(all); if (t.length && (L === 'medium' || s.length > 3)) return of(t); if (s.length && (L === 'medium' || s.length > 7)) return of(s); if (L === 'medium') return of(all); return think({ ...this, ...rules }, S, (L === 'hard' ? 350 : 900) * BG.time, L === 'hard' ? 4 : 14); },
    note: (S, G) => S.again && S.b.includes(0) ? (G.opt.mode === 'two' ? ['Pigs', 'Elephants'][S.t] + ' go again' : S.t === G.me ? 'You closed a pen, so go again' : 'Computer goes again') : '',
    tap(S, e, G) { if (S.b[e]) return; const N = play(S, e); N.again ? Sound.good() : Sound.place(); G.commit(N); },
    draw(S, G) {
      const n = S.n, U = 1.5, C = i => (i - n / 2) * U, o = [{ k: 'g', m: 'slab', a: [n * U + .7, n * U + .7, .3, '#6fae52', .3, .8], p: [0, -.31, 0], still: 1 }], H = flat(S);
      for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) o.push({ k: `p${x}.${y}`, m: 'post', p: [C(x), 0, C(y)], still: 1 });
      S.c.forEach((v, k) => { const x = C(k % n) + U / 2, z = C(k / n | 0) + U / 2; o.push({ k: 'q' + k, m: 'slab', a: [1.24, 1.24, .05, v ? v > 0 ? '#ffc4d6' : '#b5d8f7' : '#83c263', .1, .8], p: [x, -.03, z], still: 1 }); if (v) o.push({ k: 'a' + k, m: 'animal', a: [v > 0 ? 2 : 3], p: [x, .03, z], from: [x, 2.4, z], ms: 340, d: 160, fall: 1 }); });
      S.b.forEach((v, e) => { const up = e >= H, q = up ? e - H : e, x = up ? C(q % (n + 1)) : C(q % n) + U / 2, z = up ? C(q / (n + 1) | 0) + U / 2 : C(q / n | 0), r = [0, up ? Math.PI / 2 : 0, 0]; if (v) o.push({ k: 'f' + e, m: 'fence', a: [v > 0 ? '#e86a92' : '#3f86cf'], p: [x, 0, z], r, s: 1.45, from: [x, 1.5, z], ms: 200 }); else o.push({ k: 'l' + e, m: 'slab', a: [.95, .16, .06, '#4c8a37', .07, .8], p: [x, -.02, z], r, still: 1 }, { k: 'x' + e, m: 'pad', a: [1.05, .85], p: [x, .1, z], r, still: 1, pick: e, label: `${up ? 'upright' : 'level'} fence ${q + 1}, empty` }); if (e === S.l) o.push({ k: 'last', m: 'dot', a: [.09, '#ffffff'], p: [x, .62, z], d: 160 }); }); return o;
    }, _t: { moves, play, over, count, sides, takes, safe }
  });
}

/* Copy cat: watch the animals jump, then tap them in the same order */
{
  const NOTE = [392, 494, 587, 784], more = S => ({ ...S, q: [...S.q, rnd(4)], k: 0, show: 1 });
  game({
    id: 'copycat', name: 'Copy cat', color: '#5a4aa8', group: 'solo', noUndo: 1, high: 1, tilt: 50, tag: 'Watch, then copy', blurb: 'The animals jump and sing. Tap them in the same order.', tip: 'Watch which animals jump, then tap them in the same order.', view: { w: 5.2, h: 5, y: 1.7 },
    opts: [{ k: 'mode', label: 'Players', choices: [['one', 'Just me'], ['two', 'Two players']] }, { k: 'pace', label: 'Speed', choices: [['slow', 'Slow'], ['quick', 'Quick']] }], sides: ['Yellow', 'Blue'], chips: ['#ffc53a', '#3a86d8'],
    rules: ['Watch and listen. The animals jump one after another.', 'Tap them in the same order. Get it right and one more jump is added.', 'You have three hearts. A wrong tap costs one, and you see the jumps again.', 'With two players you take turns, and the last one with hearts wins.'],
    init: () => more({ q: [], t: 0, h: [3, 3], k: 0 }), enter(G) { G.me = 0; },
    seats: (S, G) => G.opt.mode === 'two' ? [0, 1].map(t => ({ x: '♥'.repeat(S.h[t]) || 'out' })) : null,
    result(S, G) { const two = G.opt.mode === 'two', out = S.h.findIndex(x => !x), n = S.q.length - 1; return out < 0 || S.show ? null : two ? { title: `${['Yellow', 'Blue'][1 - out]} wins!`, text: `You copied ${n} in a row between you.`, win: true } : { title: `${n} in a row`, text: n > 4 ? 'What a memory!' : 'Have another go?', win: n > 4, best: n }; },
    say(S, G) { const who = G.opt.mode === 'two' ? ['Yellow', 'Blue'][S.t] : ''; return S.show ? (who ? who + ', watch…' : 'Watch…') : `${who ? who + ', your' : 'Your'} turn: ${S.k} of ${S.q.length}` + (who ? '' : '  ' + '♥'.repeat(S.h[0])); },
    auto(G) { const S = G.S; if (!S.show && S.k >= S.q.length && !G.done) { G.later(() => { if (G.S === S) G.commit(more({ ...S, t: G.opt.mode === 'two' ? 1 - S.t : 0 })); }, 900); return; } if (!S.show) return; G.busy = true; const gap = Math.max(300, (G.opt.pace === 'quick' ? 520 : 800) - S.q.length * 12); S.q.forEach((a, i) => { G.later(() => { G.ui = { on: a }; Sound.note(NOTE[a], .32); G.draw(); }, 750 + i * gap); G.later(() => { G.ui = {}; G.draw(); }, 750 + i * gap + gap * .62); }); G.later(() => { G.busy = false; G.commit({ ...S, show: 0 }); }, 750 + S.q.length * gap + 60); },
    tap(S, a, G) {
      if (S.show || G.busy) return; const hop = () => { G.ui = { on: a }; G.draw(); G.later(() => { G.ui = {}; G.draw(); }, 230); }, two = G.opt.mode === 'two';
      if (S.q[S.k] !== a) { const h = S.h.slice(); h[S.t]--; Sound.bad(); G.commit({ ...S, h, k: 0, show: h[S.t] ? 1 : 0 }); return hop(); }
      Sound.note(NOTE[a], .28); if (S.k + 1 < S.q.length) { G.commit({ ...S, k: S.k + 1 }); return hop(); }
      G.commit({ ...S, k: S.k + 1 }); hop(); G.busy = true; G.later(() => { G.busy = false; Sound.good(); G.flash(['Yes!', 'Great!', 'Well done!', 'Super!'][rnd(4)]); G.commit(more({ ...S, t: two ? 1 - S.t : 0 })); }, 420);
    },
    keydown(e, G) { const i = '1234'.indexOf(e.key); if (i < 0) return false; this.tap(G.S, i, G); return true; },
    draw(S, G) { return [0, 1, 2, 3].flatMap(i => { const x = (i % 2 - .5) * 2.4, z = ((i / 2 | 0) - .5) * 2.3, on = G.ui.on === i; return [{ k: 'p' + i, m: 'slab', a: [2.2, 2.1, .2, on ? '#ffffff' : ['#c9971a', '#2f8a3f', '#c95f82', '#3f78b5'][i], .35, .6], p: [x, -.2, z], still: 1, pick: i, label: ANIMALS[i].toLowerCase() }, { k: 'a' + i, m: 'animal', a: [i], p: [x, on ? .55 : 0, z + .1], s: on ? 1.95 : 1.75, ms: 130, pick: i, label: ANIMALS[i].toLowerCase() }]; }); }
  });
}
