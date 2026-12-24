// Solo puzzles

/* Five letters */
{
  const ROW = ['qwertyuiop', 'asdfghjkl', '<zxcvbnm>'], C = { y: '#2f9e5b', m: '#e0a21b', n: '#53606b', _: '#f7f3ea' };
  const mark = (g, w) => { const r = Array(5).fill('n'), left = w.split(''); for (let i = 0; i < 5; i++) if (g[i] === w[i]) { r[i] = 'y'; left[i] = 0; } for (let i = 0; i < 5; i++) if (r[i] === 'n') { const j = left.indexOf(g[i]); if (j >= 0) { r[i] = 'm'; left[j] = 0; } } return r; };
  const known = w => WORDS.ans.includes(w) || WORDS.five.includes(w);
  const enc = w => [...w].map((c, i) => String.fromCharCode((c.charCodeAt(0) - 97 + 7 + i * 5) % 26 + 97)).join(''), dec = w => [...w].map((c, i) => String.fromCharCode((c.charCodeAt(0) - 97 - 7 - i * 5 + 104) % 26 + 97)).join('');
  game({
    id: 'fiveletters', name: 'Five letters', color: '#2b5f73', group: 'solo', tilt: 62, view: { w: 10.6, h: 11.4, y: .3 }, noUndo: 1, blurb: 'Six guesses, Canadian spellings welcome. Set one for a friend.',
    opts: [], rules: ['Guess the hidden five-letter word in six tries.', 'Green: right letter, right place. Yellow: in the word, but somewhere else. Grey: not in the word.', 'Type on a keyboard or tap the keys.', 'Choose “Set a word” to make a puzzle code for a friend.'],
    init: () => ({ w: WORDS.ans[rnd(WORDS.ans.length)], g: [] }),
    result: S => S.g.at(-1) === S.w ? { title: ['First try!', 'Brilliant!', 'Great!', 'Nicely done!', 'Got it!', 'Just in time!'][S.g.length - 1], text: `The word was “${S.w}”, in ${S.g.length} of 6.`, win: true } : S.g.length === 6 ? { title: 'Out of guesses', text: `The word was “${S.w}”.`, win: false } : null,
    say: (S, G) => `Guess ${Math.min(6, S.g.length + 1)} of 6`,
    btns: (S, G) => [['Set a word', async () => { const w = (await G.prompt('Set a word for a friend', 'Type a five-letter word. You’ll get a code they can enter here.', 'Make code')).toLowerCase(); if (!w) return; if (!/^[a-z]{5}$/.test(w) || !known(w)) return G.flash('That isn’t a five-letter word in the list'); await G.ask(`Puzzle code: ${enc(w).toUpperCase()}`, [[0, 'Done']], 'Your friend opens this game, chooses “Enter code” and types it in.'); }], ['Enter code', async () => { const c = (await G.prompt('Enter a puzzle code', 'Type the five letters your friend sent.', 'Start')).toLowerCase().trim(); if (!c) return; const w = /^[a-z]{5}$/.test(c) ? dec(c) : ''; if (!known(w)) return G.flash('That code doesn’t work. Check the letters'); G.reset({ w, g: [] }); }]],
    key(k, G) { const u = G.ui.cur || ''; if (G.done) return; if (k === '<') G.ui.cur = u.slice(0, -1); else if (k === '>') { if (u.length < 5) return G.flash('Five letters, please'); if (!known(u)) return G.flash(`“${u}” isn’t in the word list`); Sound.place(); return G.commit({ ...G.S, g: [...G.S.g, u] }); } else if (u.length < 5) { G.ui.cur = u + k; Sound.tap(); } G.draw(); },
    keydown(e, G) { const k = e.key === 'Enter' ? '>' : e.key === 'Backspace' ? '<' : /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : null; if (!k) return false; this.key(k, G); return true; },
    tap(S, p, G) { this.key(p, G); },
    draw(S, G) {
      const o = [], best = {}, u = G.ui.cur || '', n = S.g.length; S.g.forEach(g => mark(g, S.w).forEach((r, i) => { if (!best[g[i]] || r === 'y' || (r === 'm' && best[g[i]] === 'n')) best[g[i]] = r; }));
      for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) { const g = S.g[y], ch = g ? g[x] : y === n ? u[x] || '' : '', r = g ? mark(g, S.w)[x] : '_'; o.push({ k: `g${y}${x}`, m: 'letter', a: [ch.toUpperCase(), g ? C[r] : y === n ? '#ffffff' : '#a9c3cc', g ? '#fff' : '#1c2b33'], p: [(x - 2) * 1.06, 0, -5 + y * 1.06], r: [g ? Math.PI * 2 : 0, 0, 0], ms: g ? 420 : 160, d: y === n - 1 ? x * 170 : 0, arc: 0, still: 1 }); }
      ROW.forEach((r, y) => [...r].forEach((c, x) => { const w = y === 2 ? 9 : r.length, X = (x - (w - 1) / 2) * 1.05, b = best[c]; o.push({ k: 'k' + c, m: 'letter', a: [c === '<' ? 'DEL' : c === '>' ? 'OK' : c.toUpperCase(), c === '>' ? '#ff7a45' : b ? C[b] : '#fffaf0', b || c === '>' ? '#fff' : '#1c2b33', .96], p: [X, 0, 2.55 + y * 1.18], pick: c, still: 1, label: c === '<' ? 'delete' : c === '>' ? 'enter' : c }); })); return o;
    }, _t: { mark, enc, dec, known }
  });
}

/* Word cross */
{
  const has = (L, w) => { const a = L.split(''); return [...w].every(c => { const i = a.indexOf(c); if (i < 0) return false; a[i] = 0; return true; }); };
  function layout(ws) { // place words so that each new one crosses an old one
    const g = new Map(), W = [], K = (x, y) => x + ',' + y, box = [0, 0, 0, 0];
    const fits = (w, x, y, d) => { let cross = 0; const dx = d ? 0 : 1, dy = d ? 1 : 0; if (g.has(K(x - dx, y - dy)) || g.has(K(x + dx * w.length, y + dy * w.length))) return 0; for (let i = 0; i < w.length; i++) { const X = x + dx * i, Y = y + dy * i, c = g.get(K(X, Y)); if (c) { if (c !== w[i]) return 0; cross++; } else if (g.has(K(X + dy, Y + dx)) || g.has(K(X - dy, Y - dx))) return 0; } const nb = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + dx * (w.length - 1)), Math.max(box[3], y + dy * (w.length - 1))]; if (nb[2] - nb[0] > 11 || nb[3] - nb[1] > 8) return 0; return cross ? 100 * cross - (nb[2] - nb[0]) - 1.3 * (nb[3] - nb[1]) : 0; };
    const put = (w, x, y, d) => { for (let i = 0; i < w.length; i++) g.set(K(x + (d ? 0 : i), y + (d ? i : 0)), w[i]); W.push({ w, x, y, d }); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + (d ? 0 : w.length - 1)); box[3] = Math.max(box[3], y + (d ? w.length - 1 : 0)); };
    put(ws[0], 0, 0, 0); for (const w of ws.slice(1)) { if (W.length >= 13) break; let b = 0, at = null; for (const [k, c] of g) for (let i = 0; i < w.length; i++) if (w[i] === c) { const [x, y] = k.split(',').map(Number); for (const d of [0, 1]) { const X = x - (d ? 0 : i), Y = y - (d ? i : 0), v = fits(w, X, Y, d); if (v > b) { b = v; at = [w, X, Y, d]; } } } if (at) put(...at); }
    W.forEach(v => { v.x -= box[0]; v.y -= box[1]; }); return { W, w: box[2] - box[0] + 1, h: box[3] - box[1] + 1 };
  }
  const make = () => { const six = WORDS.common.filter(w => w.length === 6); for (;;) { const base = six[rnd(six.length)], sub = WORDS.common.filter(w => has(base, w)); if (sub.length < 9) continue; const l = layout([base, ...shuffle(sub.filter(w => w !== base)).sort((a, b) => b.length - a.length)]); if (l.W.length < 8) continue; return { L: shuffle(base.split('')).join(''), ...l, f: [], hi: [], bo: [], hc: 0 }; } };
  const cells = S => { const m = {}; S.W.forEach(v => { for (let i = 0; i < v.w.length; i++) { const k = (v.x + (v.d ? 0 : i)) + ',' + (v.y + (v.d ? i : 0)); m[k] = m[k] || { c: v.w[i], on: 0 }; if (S.f.includes(v.w)) m[k].on = 1; } }); S.hi.forEach(k => { m[k].on = m[k].on || 2; }); return m; };
  const settle = S => { const m = cells(S); S.W.forEach(v => { if (!S.f.includes(v.w) && [...v.w].every((_, i) => m[(v.x + (v.d ? 0 : i)) + ',' + (v.y + (v.d ? i : 0))].on)) S.f.push(v.w); }); return S; };
  game({
    id: 'wordcross', name: 'Word cross', color: '#b2541c', group: 'solo', tilt: 64, view: { w: 12.4, h: 13.4, cz: .2 }, noUndo: 1, blurb: 'Six letters, one crossword, a new grid every time.',
    opts: [], rules: ['Make words from the six letters to fill the crossword.', 'Tap letters or type, then press Enter.', 'Real words that aren’t in the grid count as bonus words.', 'A hint reveals one letter.'], init: make,
    result: S => S.W.every(v => S.f.includes(v.w)) ? { title: 'Grid complete!', text: (S.hc ? S.hc + (S.hc > 1 ? ' hints' : ' hint') : 'No hints') + `, ${S.bo.length} bonus ${S.bo.length === 1 ? 'word' : 'words'}.`, win: true } : null,
    say: S => `${S.f.length} of ${S.W.length} words` + (S.bo.length ? `, ${S.bo.length} bonus` : ''),
    btns(S, G) { return [['Enter', () => this.submit(G)], ['Clear', () => { G.ui = {}; G.draw(); }], ['Shuffle', () => { G.ui = {}; G.commit({ ...S, L: shuffle(S.L.split('')).join('') }); }], ['Hint', () => { const m = cells(S), c = Object.keys(m).filter(k => !m[k].on); Sound.good(); G.commit(settle({ ...BG.clone(S), hi: [...S.hi, c[rnd(c.length)]], hc: S.hc + 1 })); }]]; },
    submit(G) { const S = G.S, w = (G.ui.u || []).map(i => S.L[i]).join(''); if (w.length < 3) return G.flash('Words have at least three letters'); G.ui = {}; if (S.f.includes(w) || S.bo.includes(w)) G.flash('Already found'); else if (S.W.some(v => v.w === w)) { Sound.good(); return G.commit(settle({ ...BG.clone(S), f: [...S.f, w] })); } else if (WORDS.common.includes(w) || WORDS.extra.includes(w)) { Sound.good(); G.commit({ ...S, bo: [...S.bo, w] }); return G.flash(`Bonus word: ${w}`); } else { Sound.bad(); G.flash(`“${w}” isn’t in the word list`); } G.draw(); },
    keydown(e, G) { if (e.key === 'Enter') { this.submit(G); return true; } const u = G.ui.u || []; if (e.key === 'Backspace') { G.ui.u = u.slice(0, -1); G.draw(); return true; } const c = e.key.toLowerCase(); if (/^[a-z]$/.test(c)) { const i = [...G.S.L].findIndex((x, i) => x === c && !u.includes(i)); if (i >= 0) this.tap(G.S, i, G); return true; } return false; },
    tap(S, i, G) { const u = G.ui.u || []; G.ui.u = u.includes(i) ? u.filter(x => x !== i) : [...u, i]; Sound.tap(); G.draw(); },
    draw(S, G) {
      const o = [], m = cells(S), u = G.ui.u || [], sc = Math.min(1, 9.2 / S.h, 12 / S.w); for (const k in m) { const [x, y] = k.split(',').map(Number), c = m[k]; o.push({ k: 'g' + k, m: 'letter', a: [c.on ? c.c.toUpperCase() : '', c.on === 1 ? '#fffaf0' : c.on ? '#ffd98a' : '#7f3509', '#5b2707'], p: [(x - (S.w - 1) / 2) * sc, 0, -6.2 + sc / 2 + (9.2 - S.h * sc) / 2 + y * sc], r: [c.on ? Math.PI * 2 : 0, 0, 0], s: sc, ms: 420, d: (x + y) * 25, still: 1 }); }
      [...S.L].forEach((c, i) => { const j = u.indexOf(i); o.push({ k: 'l' + i, m: 'letter', a: [c.toUpperCase(), j < 0 ? '#fffaf0' : '#ffc53a', '#5b2707', 1.5], p: j < 0 ? [(i - 2.5) * 1.72, 0, 5.7] : [(j - (u.length - 1) / 2) * 1.3, .2, 3.95], s: j < 0 ? 1 : .8, pick: i, arc: .4, ms: 200, label: c }); }); return o;
    }, _t: { make, cells, settle }
  });
}

/* Gem match */
{
  const N = 8; let uid = 1; const gem = t => ({ t, i: uid++ });
  const runs = b => { const hit = new Set(), t = i => b[i] ? b[i].t : -1; let bonus = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [a, c] of [[1, 0], [0, 1]]) { const i = y * N + x; if (t(i) < 0 || (x - a >= 0 && y - c >= 0 && t((y - c) * N + x - a) === t(i))) continue; let n = 1; while (x + a * n < N && y + c * n < N && t((y + c * n) * N + x + a * n) === t(i)) n++; if (n > 2) { bonus += (n - 3) * 40; for (let k = 0; k < n; k++) hit.add((y + c * k) * N + x + a * k); } } return { hit, bonus }; };
  const swap = (b, i, j) => { const c = b.slice(); [c[i], c[j]] = [c[j], c[i]]; return c; };
  const moves = b => { const r = []; for (let i = 0; i < 64; i++) for (const j of [i % N < 7 ? i + 1 : -1, i + 8 < 64 ? i + 8 : -1]) if (j > 0 && runs(swap(b, i, j)).hit.size) r.push([i, j]); return r; };
  const fresh = () => { for (;;) { const b = []; for (let i = 0; i < 64; i++) { let t; do t = rnd(6); while ((i % N > 1 && b[i - 1].t === t && b[i - 2].t === t) || (i > 15 && b[i - 8].t === t && b[i - 16].t === t)); b.push(gem(t)); } if (moves(b).length > 2) return b; } };
  const drop = b => { const c = Array(64).fill(null); for (let x = 0; x < N; x++) { let y = 7; for (let k = 7; k >= 0; k--) if (b[k * 8 + x]) c[y-- * 8 + x] = b[k * 8 + x]; for (let n = 1; y >= 0; y--, n++) c[y * 8 + x] = { ...gem(rnd(6)), n }; } return c; };
  const goal = l => 700 + l * 500;
  game({
    id: 'gems', name: 'Gem match', color: '#3a3357', group: 'solo', tilt: 60, view: { w: 9, h: 9, y: .5 }, noUndo: 1, blurb: 'Twenty swaps to hit each level’s target. Chains score more.',
    opts: [], rules: ['Swap two neighbouring gems to line up three or more of a kind.', 'Longer lines and chain reactions score more.', 'Reach the target before you run out of swaps to go up a level.'],
    init: () => ({ b: fresh(), sc: 0, mv: 20, lv: 1, tot: 0 }),
    result: S => S.mv <= 0 && S.sc < goal(S.lv) ? { title: `Level ${S.lv}`, text: `You scored ${S.tot + S.sc} in total.`, win: false, best: S.tot + S.sc } : null,
    say: S => `Level ${S.lv}: ${S.sc} of ${goal(S.lv)}, ${S.mv} swaps left`,
    btns: (S, G) => [['Hint', () => { const m = moves(S.b); G.ui = { h: m[rnd(m.length)] }; G.draw(); }]],
    enter(G) { G.S.b.forEach(g => { uid = Math.max(uid, g.i + 1); }); },
    grab: (S, p) => S.b[p] ? ['g' + S.b[p].i] : null,
    async swap(i, j, G) {
      const S = G.S; let b = swap(S.b, i, j); G.ui = {}; G.busy = true; const show = b => G.draw({ ...S, b, sc }); let sc = S.sc; show(b);
      if (!runs(b).hit.size) { Sound.bad(); await G.wait(260); G.busy = false; G.draw(); return G.flash('No match there'); }
      await G.wait(230); for (let c = 1; ; c++) { const r = runs(b); if (!r.hit.size) break; sc += (r.hit.size * 10 + r.bonus) * c; Sound.good(); b = b.map((g, k) => r.hit.has(k) ? null : g); show(b); if (!await G.wait(210)) return; b = drop(b); show(b); if (!await G.wait(330)) return; }
      b = b.map(g => ({ t: g.t, i: g.i })); if (!moves(b).length) { b = fresh(); G.flash('No swaps left, so here are new gems'); } G.busy = false;
      let N2 = { ...S, b, sc, mv: S.mv - 1 }; if (sc >= goal(S.lv)) { Sound.win(); Stage.party(); G.flash(`Level ${S.lv} done!`); N2 = { b, sc: 0, mv: 20, lv: S.lv + 1, tot: S.tot + sc }; } G.commit(N2);
    },
    tap(S, p, G) { const a = G.ui.sel; if (a !== undefined && a !== p && Math.abs(a % 8 - p % 8) + Math.abs((a >> 3) - (p >> 3)) === 1) return this.swap(a, p, G); G.ui = a === p ? {} : { sel: p }; Sound.tap(); G.draw(); },
    draw(S, G) { const o = [{ k: 'b', m: 'slab', a: [8.9, 8.9, .4, '#241f3a', .5, .6], p: [0, -.42, 0], still: 1 }]; for (let i = 0; i < 64; i++) { const x = i % 8 - 3.5, z = (i >> 3) - 3.5, g = S.b[i]; o.push({ k: 'c' + i, m: 'slab', a: [.95, .95, .05, (i % 8 + (i >> 3)) % 2 ? '#4a4270' : '#413a64', .12, .6], p: [x, -.02, z], still: 1, pick: i, label: `column ${i % 8 + 1}, row ${(i >> 3) + 1}, ` + (g ? ['red', 'blue', 'yellow', 'green', 'purple', 'orange'][g.t] : 'empty') }); if (g) o.push({ k: 'g' + g.i, m: 'gem', a: [g.t], p: [x, G.ui.sel === i ? .3 : .02, z], pick: i, ms: g.n ? 300 : 230, from: g.n ? [x, .02, -4.5 - g.n] : undefined }); } (G.ui.h || []).forEach((i, k) => o.push({ k: 'h' + k, m: 'ring', a: [.46, '#ffffff'], p: [i % 8 - 3.5, .04, (i >> 3) - 3.5] })); return o; }
  });
}

/* Fluid mix */
{
  const COL = ['#e63946', '#2f7de1', '#ffc53a', '#2fae66', '#8e4fd8', '#ff7b2e', '#21c1c9', '#f27ab8', '#8a5a34', '#f4f1ea'], c = u => u / 4 | 0;
  const amt = (v, a, b) => { const A = v[a], B = v[b]; if (a === b || !A.length || B.length > 3) return 0; const k = c(A.at(-1)); if (B.length && c(B.at(-1)) !== k) return 0; let n = 0; while (n < A.length && c(A[A.length - 1 - n]) === k) n++; return Math.min(n, 4 - B.length); };
  const pour = (v, a, b) => { const w = v.map(x => x.slice()); for (let n = amt(v, a, b); n--;) w[b].push(w[a].pop()); return w; };
  const done = v => v.every(x => !x.length || (x.length === 4 && x.every(u => c(u) === c(x[0]))));
  const mv = v => { const r = []; for (let a = 0; a < v.length; a++) { const A = v[a]; if (!A.length || (A.length === 4 && A.every(u => c(u) === c(A[0])))) continue; const pure = A.every(u => c(u) === c(A[0])); let e = 0; for (let b = 0; b < v.length; b++) if (amt(v, a, b)) { if (!v[b].length) { if (pure || e) continue; e = 1; } r.push([a, b]); } } return r; };
  function solve(v, lim = 20000) { const seen = new Set(), st = [[v, null]]; let n = 0; while (st.length && n++ < lim) { const [x, p] = st.pop(); if (done(x)) { const path = []; for (let q = p; q; q = q.up) path.unshift(q); return path; } const k = x.map(q => q.map(c).join('')).sort().join('|'); if (seen.has(k)) continue; seen.add(k); for (const m of mv(x).sort((a, b) => !!x[a[1]].length - !!x[b[1]].length)) st.push([pour(x, ...m), { m, from: x, up: p }]); } return null; }
  game({
    id: 'fluid', name: 'Fluid mix', color: '#93345a', group: 'solo', tilt: 36, view: G => { const n = G.S.v.length, k = Math.min(n, G.portrait ? (n < 11 ? 5 : 4) : 12), r = Math.ceil(n / k); return { w: k * 1.5, h: (r - 1) * 5.2 + 1.4, y: 3.4 }; }, blurb: 'Pour until every vial holds one colour. Every puzzle can be solved.',
    opts: [{ k: 'n', label: 'Colours', choices: [['5', 'Five'], ['7', 'Seven'], ['10', 'Ten']], def: '7' }, { k: 'mark', label: 'Labels', choices: [['no', 'Colour only'], ['yes', 'Add numbers']] }],
    rules: ['Tap a vial to pick it up, then tap where to pour it.', 'You can pour onto the same colour, or into an empty vial.', 'Finish with each vial empty or full of one colour.', 'Turn on numbers in New game if colours are hard to tell apart.'],
    init: o => { for (;;) { const u = shuffle([...Array(o.n * 4).keys()]), v = []; for (let i = 0; i < +o.n; i++) v.push(u.splice(0, 4)); v.push([], []); if (!done(v) && solve(v)) return { v, mv: 0 }; } },
    result: S => done(S.v) ? { title: 'Sorted!', text: `Done in ${S.mv} pours.`, win: true } : mv(S.v).length ? null : { title: 'Stuck', text: 'No pour is possible. Undo a few steps, or start again.', win: false }, say: S => `${S.mv} pours`,
    btns: (S, G) => [['Hint', () => { const id = v => v.map(x => x.join('.')).join('|'); let m = (G.keep.plan || {})[id(S.v)]; if (!m) { const path = solve(S.v); if (!path || !path.length) return G.flash('This can’t be solved from here. Try undo'); G.keep.plan = Object.fromEntries(path.map(p => [id(p.from), p.m])); m = path[0].m; } G.ui = { sel: m[0], h: m[1] }; G.draw(); }]],
    tap(S, i, G) { const a = G.ui.sel; if (a !== undefined && amt(S.v, a, i)) { Sound.place(); return G.commit({ v: pour(S.v, a, i), mv: S.mv + 1 }); } if (a !== undefined && a !== i && S.v[a].length) { G.flash(S.v[i].length > 3 ? 'That vial is full' : 'Colours don’t match'); G.ui = {}; } else G.ui = a === i || !S.v[i].length ? {} : { sel: i }; Sound.tap(); G.draw(); },
    draw(S, G) { const o = [], n = S.v.length, k = Math.min(n, G.portrait ? (n < 11 ? 5 : 4) : 12), rows = Math.ceil(n / k); S.v.forEach((v, i) => { const r = i / k | 0, inR = r === rows - 1 ? n - k * r : k, x = (i - r * k - (inR - 1) / 2) * 1.5, z = (r - (rows - 1) / 2) * 5.2, y = G.ui.sel === i ? .55 : 0; o.push({ k: 'v' + i, m: 'vial', a: [3.1], p: [x, y, z], pick: i, label: `vial ${i + 1}, ` + (v.length ? v.map(u => c(u) + 1).join(' ') : 'empty') }); if (G.ui.h === i) o.push({ k: 'h', m: 'ring', a: [.62, '#ffffff'], p: [x, .02, z] }); v.forEach((u, j) => { o.push({ k: 'u' + u, m: 'liquid', a: [COL[c(u)], j === 0], p: [x, y + .02 + j * .72, z], arc: 2.2, ms: 420, d: (3 - j) * 30 }); if (G.opt.mark === 'yes') o.push({ k: 'n' + u, m: 'sign', a: ['' + (c(u) + 1), .5, .5, c(u) === 9 || c(u) === 2 ? '#222' : '#fff', 220], p: [x, y + .4 + j * .72, z + .47], r: [Math.PI / 2, 0, 0], arc: 2.2, ms: 420, d: (3 - j) * 30 }); }); }); return o; }, _t: { solve, pour, mv, done }
  });
}

/* Minesweeper */
{
  const near = (S, i) => { const x = i % S.w, y = i / S.w | 0, r = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Y = y + b; if ((a || b) && X >= 0 && Y >= 0 && X < S.w && Y < S.h) r.push(Y * S.w + X); } return r; };
  const cnt = (S, i) => near(S, i).filter(j => S.m[j]).length, SZ = { s: [9, 9, 10], m: [16, 16, 40], l: [30, 16, 99] };
  function open(S0, i) { const S = BG.clone(S0); if (!S.m) { const safe = new Set([i, ...near(S, i)]), p = shuffle([...Array(S.w * S.h).keys()].filter(j => !safe.has(j))).slice(0, S.n); S.m = Array(S.w * S.h).fill(0); p.forEach(j => { S.m[j] = 1; }); } const go = [i]; if (S.o[i]) { if (near(S, i).filter(j => S.f[j]).length !== cnt(S, i)) return null; go.push(...near(S, i).filter(j => !S.f[j] && !S.o[j])); if (go.length < 2) return null; } while (go.length) { const j = go.pop(); if (S.o[j] || S.f[j]) continue; S.o[j] = 1; if (S.m[j]) { S.x = j; continue; } if (!cnt(S, j)) go.push(...near(S, j)); } return S; }
  const CL = ['', '#1766c2', '#1f8a4c', '#cf2e2e', '#5b2ea6', '#9a3412', '#0f7c86', '#222', '#666'];
  game({
    id: 'mines', name: 'Minesweeper', color: '#46626f', group: 'solo', tilt: 62, clock: 1, view: G => { const t = G.portrait && G.S.w > G.S.h, w = t ? G.S.h : G.S.w, h = t ? G.S.w : G.S.h; return { w: w + .5, h: h + .5, y: .3 }; }, blurb: 'Your first tap is always safe. Three sizes, timed.',
    opts: [{ k: 'z', label: 'Size', choices: [['s', '9 × 9'], ['m', '16 × 16'], ['l', '30 × 16']] }],
    rules: ['Open every square that isn’t a mine. A number tells you how many of its neighbours are mines.', 'Hold a square, right-click it, or turn on Flag to mark a mine.', 'Tap a number that already has all its flags to open the rest around it.', 'Hit a mine and it’s over, though undo is there if you want it.'],
    init: o => { const [w, h, n] = SZ[o.z]; return { w, h, n, m: null, o: Array(w * h).fill(0), f: Array(w * h).fill(0), x: null }; },
    result: (S, G) => S.x !== null ? { title: 'Boom', text: 'That one was a mine.', win: false } : S.m && S.o.every((v, i) => v || S.m[i]) ? { title: 'Field cleared!', text: `Finished in ${G.time()}.`, win: true } : null,
    say: (S, G) => `${S.n - S.f.filter(Boolean).length} mines left, ${G.time()}`, btns: (S, G) => [[G.keep.flag ? 'Flag: on' : 'Flag: off', () => { G.keep.flag = !G.keep.flag; G.hud(); }]],
    alt(S, i, G) { if (S.o[i]) return; const f = S.f.slice(); f[i] = f[i] ? 0 : 1; Sound.tap(); G.commit({ ...S, f }); },
    tap(S, i, G) { if (G.keep.flag && !S.o[i]) return this.alt(S, i, G); if (S.f[i]) return; const n = open(S, i); if (!n) return; n.x === null ? Sound.place() : Sound.lose(); G.commit(n); },
    draw(S, G) { const o = [], turn = G.portrait && S.w > S.h, end = G.done; for (let i = 0; i < S.w * S.h; i++) { let x = i % S.w - (S.w - 1) / 2, z = (i / S.w | 0) - (S.h - 1) / 2; if (turn) [x, z] = [z, x]; const n = S.o[i] && S.m && !S.m[i] ? cnt(S, i) : 0, boom = S.m && S.m[i] && (S.o[i] || (S.x !== null && !S.f[i])); const lb = `column ${i % S.w + 1}, row ${(i / S.w | 0) + 1}, `; if (!S.o[i] && !boom) o.push({ k: 'c' + i, m: 'cover', a: [(i % S.w + (i / S.w | 0)) % 2 ? '#8fc1d4' : '#a5d3e3'], p: [x, 0, z], pick: i, still: 1, label: lb + (S.f[i] ? 'flagged' : 'closed') }); else o.push({ k: 'o' + i, m: 'slab', a: [.96, .96, .06, S.x === i ? '#ffb3a8' : '#eee7da', .06, .8], p: [x, 0, z], pick: n ? i : undefined, still: 1, label: lb + (n || 'clear') }); if (n) o.push({ k: 'n' + i, m: 'text', a: ['' + n, .74, CL[n]], p: [x, .065, z], still: 1 }); if (S.f[i]) o.push({ k: 'f' + i, m: 'flag', p: [x, .32, z], from: [x, 1.6, z], ms: 180 }); if (boom) o.push({ k: 'm' + i, m: 'mine', a: [S.x === i], p: [x, .05, z] }); } return o; }, _t: { open, cnt }
  });
}
