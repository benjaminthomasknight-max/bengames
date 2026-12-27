// Two-player board games. Player 0 goes first; `t` is whose turn it is.
const LEVEL = { k: 'level', label: 'Computer', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']], def: 'medium' };
const MODE = { k: 'mode', label: 'Opponent', choices: [['cpu', 'Computer'], ['two', 'Two players here'], ['online', 'Online']] };
// On a phone a crossing can be smaller than a fingertip, so the first tap aims and the second one plays
const aimBtn = (S, G) => G.ui.aim === undefined ? [] : [['Place stone', () => G.g.tap(G.S, G.ui.aim, G)]];
const aimAt = (o, S, G, n) => { const i = G.ui.aim; if (i === undefined) return; const x = i % n - (n - 1) / 2, z = (i / n | 0) - (n - 1) / 2; o.push({ k: 'aim', m: 'ghost', a: [!S.t], p: [x, 0, z], ms: 60 }, { k: 'ax', m: 'bar', a: [n - 1, .07, '#ff5a3c'], p: [0, 0, z], ms: 60, still: 1 }, { k: 'az', m: 'bar', a: [.07, n - 1, '#ff5a3c'], p: [x, 0, 0], ms: 60, still: 1 }); };
// duel() adds turn-taking, the computer and results to a set of rules
function duel(d) {
  const name = (S, G, t) => G.opt.mode === 'two' ? d.sides[t] : t === G.me ? 'You' : G.them;
  return game({
    group: 'duo', tilt: 52, ...d,
    opts: [d.here ? { ...MODE, choices: MODE.choices.slice(0, 2) } : MODE, LEVEL, { k: 'side', label: 'You play', choices: [['0', d.sides[0]], ['1', d.sides[1]]] }, ...(d.opts || [])],
    enter(G) { G.me = G.opt.mode === 'two' ? 0 : G.opt.mode === 'online' ? Net.me() : +G.opt.side; Stage.flip = G.me === 1 && !d.noFlip; },
    rest: (S, G) => G.opt.mode === 'two' || ((G.opt.mode !== 'online' || Net.ready()) && (S.t === G.me || !!d.pause?.(S))),
    result(S, G) {
      const o = d.over(S); if (!o) return null;
      if (o.win < 0) return { title: 'Draw', text: o.why, win: null };
      const two = G.opt.mode === 'two', won = two || o.win === G.me;
      return { title: two ? d.sides[o.win] + (d.pl ? ' win!' : ' wins') : won ? 'You win!' : G.them + ' wins', text: o.why, win: won };
    },
    pick: (S, L) => d.deep && (L === 'hard' || L === 'expert' || L === 'hint') ? d.deep(S, L === 'hard' ? { ms: 500, depth: d.deepHard } : { ms: (L === 'hint' ? 500 : 800) * BG.time }) : d.ai ? d.ai(S, L) : L === 'easy' && Math.random() < .3 ? d.moves(S)[rnd(d.moves(S).length)] : think(d, S, (L === 'expert' ? 1000 : L === 'hint' ? 500 : 300) * BG.time, L === 'easy' ? 1 : L === 'medium' ? (d.mid || 3) - 1 : L === 'hard' ? (d.mid || 3) + 1 : 14),
    // for looking back over a game: the best move here, and the chance (0 to 1) that player 0 wins from here
    odds: (d.scale || d.chance) && (S => { const o = d.over(S); return o ? o.win < 0 ? .5 : 1 - o.win : null; }),
    rate: d.chance ? S => { const [m, p] = d.chance(S); return { m, p: S.t ? 1 - p : p }; } : d.scale && (S => { const [m, v] = d.judge ? d.judge(S) : [think(d, S, 160 * BG.time, 14, true), think.score]; const p = 1 / (1 + Math.exp(-Math.max(-40 * d.scale, Math.min(40 * d.scale, v || 0)) / d.scale)); return { m, p: S.t ? 1 - p : p }; }),
    after: (S, m) => d.play(S, m), spots: d.spots, describe: d.describe,
    auto(G) { if (G.opt.mode === 'online' || this.rest(G.S, G)) return; G.ask4(m => { Sound.place(); G.commit(d.play(G.S, m)); }, 420); },
    hint(G) { G.ask4(m => { G.ui = { hint: d.spots(m) }; if (m === 'pass') G.flash('Nothing left to gain. Pass'); else Sound.tap(); G.draw(); }, 0, 'hint'); },
    btns(S, G) { return [...(d.btns ? d.btns.call(this, S, G) : []), ...(G.opt.mode === 'online' || S.mark ? [] : [['Hint', () => this.hint(G), !this.rest(S, G)]])]; },
    draw(S, G) { const o = d.draw.call(this, S, G); (G.ui.hint || []).forEach((q, i) => { const e = o.find(x => x && JSON.stringify(x.pick) === JSON.stringify(q)); if (e) o.push({ k: 'hint' + i, m: 'ring', a: [d.small ? .5 : .47, i ? '#ffffff' : '#ffcf3f', .06], p: [e.p[0], .12, e.p[2]] }); }); return o; },
    say(S, G) { if (G.ui && G.ui.aim !== undefined) return 'Tap again to place it, or slide to adjust'; if (d.note) { const n = d.note(S, G); if (n) return n; } const who = name(S, G, S.t); return who === 'You' ? 'Your turn' : G.opt.mode === 'online' ? who + ' to move' : who === 'Computer' ? 'Computer is thinking…' : who + ' to move'; }
  });
}

/* Chess */
{
  const V = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 }, L = ' pnbrqk';
  const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ST = [[1, 0], [-1, 0], [0, 1], [0, -1]], AL = [...DG, ...ST];
  const hit = (b, sq, by) => { // is sq attacked by side `by` (+1 white, -1 black)
    const x = sq & 7, y = sq >> 3, at = (X, Y) => X < 0 || Y < 0 || X > 7 || Y > 7 ? 0 : b[Y * 8 + X] * by;
    if (at(x - 1, y - by) === 1 || at(x + 1, y - by) === 1) return true;
    for (const [a, c] of KN) if (at(x + a, y + c) === 2) return true;
    for (const [a, c] of AL) if (at(x + a, y + c) === 6) return true;
    for (const [dirs, p] of [[DG, 3], [ST, 4]]) for (const [a, c] of dirs) for (let X = x + a, Y = y + c; X >= 0 && Y >= 0 && X < 8 && Y < 8; X += a, Y += c) { const v = b[Y * 8 + X]; if (v) { if (v * by === p || v * by === 5) return true; break; } }
    return false;
  };
  const inCheck = (S, side = S.t ? -1 : 1) => hit(S.b, S.b.indexOf(6 * side), -side);
  function pseudo(S) {
    const s = S.t ? -1 : 1, b = S.b, M = [];
    for (let i = 0; i < 64; i++) {
      const p = b[i] * s; if (p <= 0) continue; const x = i & 7, y = i >> 3;
      if (p === 1) {
        const add = t => { const Y = t >> 3; if (Y === 0 || Y === 7) for (const q of [5, 2, 4, 3]) M.push([i, t, q]); else M.push([i, t]); };
        const f = i + 8 * s; if (!b[f]) { add(f); if (y === (s > 0 ? 1 : 6) && !b[f + 8 * s]) M.push([i, f + 8 * s]); }
        for (const a of [-1, 1]) if (x + a >= 0 && x + a < 8) { const t = f + a; if (b[t] * s < 0 || t === S.e) add(t); }
      } else {
        const slide = p > 2 && p < 6;
        for (const [a, c] of p === 2 ? KN : p === 3 ? DG : p === 4 ? ST : AL) for (let X = x + a, Y = y + c; X >= 0 && Y >= 0 && X < 8 && Y < 8; X += a, Y += c) { const v = b[Y * 8 + X] * s; if (v > 0) break; M.push([i, Y * 8 + X]); if (v < 0 || !slide) break; }
        if (p === 6) { const R = s > 0 ? 0 : 56, K = s > 0 ? 1 : 4, Q = K * 2; if (i === R + 4 && (S.c & (K | Q)) && !hit(b, i, -s)) { if (S.c & K && !b[R + 5] && !b[R + 6] && b[R + 7] === 4 * s && !hit(b, R + 5, -s)) M.push([i, R + 6]); if (S.c & Q && !b[R + 1] && !b[R + 2] && !b[R + 3] && b[R] === 4 * s && !hit(b, R + 3, -s)) M.push([i, R + 2]); } }
      }
    }
    return M;
  }
  const key = S => { // en passant only makes a position different when the capture can really be played
    const ep = S.e >= 0 && moves(S).some(m => m[1] === S.e && Math.abs(S.b[m[0]]) === 1) ? S.e : -1; let a = 0xdeadbeef, b = 0x41c6ce57; for (const v of [...S.b, S.t, S.c, ep]) { a = Math.imul(a ^ (v + 9), 2654435761); b = Math.imul(b ^ (v + 9), 1597334677); a ^= a >>> 15; b ^= b >>> 13; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  function play(S, [f, t, q], fast) {
    const b = S.b.slice(), p = b[f], s = p > 0 ? 1 : -1, a = p * s, cap = b[t]; let c = S.c, e = -1;
    b[t] = q ? q * s : p; b[f] = 0;
    if (a === 1) { if (t === S.e) b[t - 8 * s] = 0; if (Math.abs(t - f) === 16) e = f + 8 * s; }
    if (a === 6) { c &= s > 0 ? 12 : 3; if (t - f === 2) { b[t - 1] = b[t + 1]; b[t + 1] = 0; } if (f - t === 2) { b[t + 1] = b[t - 2]; b[t - 2] = 0; } }
    for (const [sq, m] of [[0, 13], [7, 14], [56, 7], [63, 11]]) if (f === sq || t === sq) c &= m;
    const N = { b, t: 1 - S.t, c, e, h: a === 1 || cap ? 0 : S.h + 1 };
    if (!fast) { N.l = [f, t]; N.r = a === 1 || cap ? [] : S.r.slice(); N.r.push(key(N)); N.id = S.id.slice(); if (N.id[t]) N.id[t] = 0; if (a === 1 && t === S.e) N.id[t - 8 * s] = 0; N.id[t] = N.id[f]; N.id[f] = 0; if (a === 6 && Math.abs(t - f) === 2) { const [x, y] = t > f ? [t + 1, t - 1] : [t - 2, t + 1]; N.id[y] = N.id[x]; N.id[x] = 0; } }
    return N;
  }
  const moves = S => pseudo(S).filter(m => { const n = play(S, m, true); return !inCheck(n, S.t ? -1 : 1); });
  const over = S => {
    if (!moves(S).length) return inCheck(S) ? { win: 1 - S.t, why: 'Checkmate.' } : { win: -1, why: 'Stalemate: no legal move, and no check.' };
    if (S.h >= 100) return { win: -1, why: 'Fifty moves without a capture or pawn move.' };
    if (S.r.filter(k => k === S.r.at(-1)).length >= 3) return { win: -1, why: 'The same position came up three times.' };
    const m = S.b.filter(Boolean).map(Math.abs).sort().join(''); if (m === '66' || m === '266' || m === '366') return { win: -1, why: 'Neither side has enough pieces to checkmate.' };
    return null;
  };
  const cen = i => 3.5 - Math.max(Math.abs((i & 7) - 3.5), Math.abs((i >> 3) - 3.5));
  const value = S => { let v = 0, n = 0; for (const p of S.b) if (p && Math.abs(p) > 1) n++; for (let i = 0; i < 64; i++) { const p = S.b[i]; if (!p) continue; const s = p > 0 ? 1 : -1, a = p * s, y = s > 0 ? i >> 3 : 7 - (i >> 3), x = i & 7; let w = V[L[a]] + cen(i) * [0, 5, 14, 9, 2, 3, n > 8 ? -16 : 12][a]; if (a === 1) w += y * y * 1.6 + (y > 1 && (x === 3 || x === 4) ? 12 : 0); if (a > 1 && a < 4 && y === 0) w -= 12; if (a === 6 && n > 8) w += (x > 5 || x < 3) && y === 0 ? 30 : -y * 14; v += w * s; } return v; };
  const start = () => { const b = Array(64).fill(0), r = [4, 2, 3, 5, 6, 3, 2, 4], id = Array(64).fill(0); r.forEach((p, x) => { b[x] = p; b[8 + x] = 1; b[48 + x] = -1; b[56 + x] = -p; }); b.forEach((p, i) => { if (p) id[i] = i + 1; }); const S = { b, t: 0, c: 15, e: -1, h: 0, id, l: null, r: [] }; S.r.push(key(S)); return S; };
  const pos = i => [(i & 7) - 3.5, 0, 3.5 - (i >> 3)], sq = i => 'abcdefgh'[i & 7] + ((i >> 3) + 1), NM = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  duel({
    id: 'chess', snd: 'wood', name: 'Chess', color: '#1b6f73', sides: ['White', 'Black'], view: { w: 9.4, h: 9.4, y: .8 }, blurb: 'The full game, with castling, promotion and every kind of draw.',
    tip: 'Tap a piece to see where it can go.', tag: 'Checkmate the king', spots: m => [m[0], m[1]], seats: S => { const n = [0, 1].map(t => [0, 1, 2, 3, 4, 5].map(k => S.b.filter(p => p === (t ? -k : k)).length)), full = [0, 8, 2, 2, 2, 1], val = [0, 1, 3, 3, 5, 9], sum = t => n[t].reduce((a, c, k) => a + c * val[k], 0); return [0, 1].map(t => ({ cap: [5, 4, 3, 2, 1].flatMap(k => Array(Math.max(0, full[k] - n[1 - t][k])).fill('pnbrq'[k - 1])), x: sum(t) > sum(1 - t) ? '+' + (sum(t) - sum(1 - t)) : '' })); }, chips: ['#fff3dc', '#2b2021'],
    rules: ['Trap the enemy king so it can’t escape capture. That is checkmate.', 'Tap a piece to see where it can go, then tap a square. You can also drag.', 'To castle, move the king two squares toward a rook.', 'Stalemate, three repeats, fifty quiet moves or too few pieces make a draw.'],
    init: start, moves, over, play, value, mid: 2,
    scale: 270, judge: S => { const m = Chess.best(S, { ms: 160 * BG.time }); return [m, Chess.best.info.score]; }, describe: (S, m) => { const p = Math.abs(S.b[m[0]]), x = S.b[m[1]] || (p === 1 && m[1] === S.e); return p === 6 && Math.abs(m[1] - m[0]) === 2 ? 'castle' : `${NM[p]} ${x ? 'takes on' : 'to'} ${sq(m[1])}`; },
    ai(S, L) { // easy sees one move ahead and often drifts; medium two, hard three; expert uses all its time
      const all = moves(S); if (all.length < 2) return all[0]; if (Math.random() < ({ easy: .22, medium: .07 }[L] || 0)) return all[rnd(all.length)];
      const avoid = all.filter(m => { const o = over(play(S, m)); return o && o.win < 0; }), m = Chess.best(S, L === 'easy' ? { ms: 400, depth: 1, slack: 70, avoid } : L === 'medium' ? { ms: 600, depth: 2, slack: 35, avoid } : L === 'hard' ? { ms: 900, depth: 3, slack: 18, avoid } : { ms: (L === 'hint' ? 600 : 900) * BG.time, avoid });
      return all.find(x => x[0] === m[0] && x[1] === m[1] && (x[2] || 0) === (m[2] || 0)) || all[0];
    },
    fast: pseudo, overFast: S => inCheck(S, S.t ? 1 : -1) ? { win: S.t } : null, checked: S => inCheck(S),
    noisy: (S, m) => S.b[m[1]] !== 0 || m[2] === 5, rank: (S, m) => (S.b[m[1]] ? 10 * Math.abs(S.b[m[1]]) - Math.abs(S.b[m[0]]) + 100 : 0) + (m[2] || 0) * 9 + cen(m[1]) - cen(m[0]),
    note: (S, G) => inCheck(S) ? (G.opt.mode === 'two' ? ['White', 'Black'][S.t] + ' is in check' : S.t === G.me ? 'You are in check' : G.them + ' is in check') : '',
    grab: (S, p, G) => S.b[p] && (S.b[p] > 0) === !S.t ? ['p' + S.id[p]] : null,
    async tap(S, p, G) {
      const own = S.b[p] && (S.b[p] > 0) === !S.t, f = G.ui.sel;
      if (f === p) { G.ui = {}; return G.draw(); }
      const ms = f === undefined ? [] : moves(S).filter(m => m[0] === f && m[1] === p);
      if (ms.length) { let m = ms[0]; if (m[2]) { const q = await G.ask('Promote the pawn to', [[5, 'Queen'], [2, 'Knight'], [4, 'Rook'], [3, 'Bishop'], [0, 'Cancel']]); if (!q || G.S !== S) return; m = ms.find(x => x[2] === q) || m; } Sound.place(); return G.commit(play(S, m)); }
      if (own) { G.ui = { sel: p }; Sound.tap(); } else G.ui = {};
      G.draw();
    },
    draw(S, G) {
      const to = G.ui.sel === undefined ? [] : moves(S).filter(m => m[0] === G.ui.sel).map(m => m[1]), o = [{ k: 'frame', m: 'woodslab', a: [9.3, 9.3, .5, '#5b3420', '#3a1f10'], p: [0, -.1, 0], still: 1 }];
      for (let i = 0; i < 64; i++) { const [x, , z] = pos(i), dk = ((i & 7) + (i >> 3)) % 2 === 0, l = S.l && S.l.includes(i); o.push({ k: 's' + i, m: 'square', a: l ? ['#dfa62f', '#b27e22'] : dk ? ['#7a4a31', '#55301c'] : ['#d3ad7c', '#b58c59'], p: [x, .04, z], still: 1, pick: i, label: sq(i) + (S.b[i] ? ' ' + (S.b[i] > 0 ? 'white ' : 'black ') + NM[Math.abs(S.b[i])] : '') + (to.includes(i) ? ', can move here' : '') }); }
      for (let i = 0; i < 8; i++) o.push({ k: 'f' + i, m: 'text', a: ['abcdefgh'[i], .34, '#f0dcb8'], p: [i - 3.5, -.06, (G.me ? -4.32 : 4.32)], r: [0, G.me ? Math.PI : 0, 0], still: 1 }, { k: 'r' + i, m: 'text', a: ['' + (i + 1), .34, '#f0dcb8'], p: [G.me ? 4.32 : -4.32, -.06, 3.5 - i], r: [0, G.me ? Math.PI : 0, 0], still: 1 });
      const mate = G.done && inCheck(S); // the beaten king is laid down
      S.b.forEach((p, i) => { if (!p) return; const [x, , z] = pos(i), sel = G.ui.sel === i, down = mate && Math.abs(p) === 6 && (p > 0) === !S.t; o.push({ k: 'p' + S.id[i], m: 'chess', a: [L[Math.abs(p)], p > 0], p: down ? [x + (x < 0 ? -.45 : .45), .44, z] : [x, sel ? .32 : .05, z], ...(down ? { r: [0, .35, x < 0 ? -1.5 : 1.5], d: 420, ms: 620, fall: 1 } : { arc: Math.abs(p) === 2 ? 1.1 : .35, ms: 330 }), lift: 1, pick: i }); if (Math.abs(p) === 6 && (p > 0) === !S.t && !mate && inCheck(S)) o.push({ k: 'chk', m: 'ring', a: [.44, '#ff3b30'], p: [x, .05, z] }); });
      to.forEach(t => { const [x, , z] = pos(t); o.push({ k: 'to' + t, m: S.b[t] ? 'ring' : 'dot', a: S.b[t] ? [.44, '#ffcf3f'] : [.15, '#ffcf3f'], p: [x, .05, z] }); });
      return o;
    }, _t: { pseudo, moves, play, inCheck, start, put(b, t, c, e) { const S = { b, t, c, e, h: 0, id: b.map((p, i) => p ? i + 1 : 0), l: null, r: [] }; S.r.push(key(S)); return S; } }
  });
}

/* Checkers */
{
  const ok = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
  function moves(S) {
    const s = S.t ? -1 : 1, b = S.b, J = [], Q = [];
    const dirs = v => Math.abs(v) === 2 ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, s], [-1, s]];
    const hop = (b, i, v, path, caps) => {
      let any = false; const x = i & 7, y = i >> 3;
      for (const [a, c] of dirs(v)) { const mx = x + a, my = y + c, X = x + 2 * a, Y = y + 2 * c; if (!ok(X, Y)) continue; const m = my * 8 + mx, t = Y * 8 + X; if (b[m] * s < 0 && !b[t]) { any = true; const n = b.slice(); n[i] = 0; n[m] = 0; n[t] = v; const crown = Math.abs(v) === 1 && Y === (s > 0 ? 7 : 0); if (crown) J.push({ p: [...path, t], x: [...caps, m] }); else hop(n, t, v, [...path, t], [...caps, m]); } }
      if (!any && caps.length) J.push({ p: path, x: caps });
    };
    for (let i = 0; i < 64; i++) if (b[i] * s > 0) { hop(b, i, b[i], [i], []); for (const [a, c] of dirs(b[i])) { const X = (i & 7) + a, Y = (i >> 3) + c; if (ok(X, Y) && !b[Y * 8 + X]) Q.push({ p: [i, Y * 8 + X], x: [] }); } }
    return J.length ? J : Q;
  }
  function play(S, m) { const b = S.b.slice(), id = S.id.slice(), f = m.p[0], t = m.p.at(-1), v = b[f], y = t >> 3; b[f] = 0; m.x.forEach(i => { b[i] = 0; id[i] = 0; }); b[t] = Math.abs(v) === 1 && y === (v > 0 ? 7 : 0) ? v * 2 : v; id[t] = id[f]; id[f] = 0; return { b, id, t: 1 - S.t, q: m.x.length || Math.abs(v) === 1 ? 0 : S.q + 1, l: [f, t] }; }
  const over = S => !moves(S).length ? { win: 1 - S.t, why: S.b.some(v => S.t ? v < 0 : v > 0) ? 'The other side has no legal move.' : 'All the other pieces were captured.' } : S.q >= 80 ? { win: -1, why: 'Forty moves each without a capture or an advance.' } : null;
  duel({
    id: 'checkers', snd: 'wood', name: 'Checkers', color: '#a83a2a', sides: ['Red', 'Black'], view: { w: 9, h: 9, y: .4 }, mid: 4, moves, play, over, blurb: 'Jumps are compulsory, and a side with no move loses.',
    tip: 'Tap a piece, then a yellow dot. If you can jump, you must.', tag: 'Jump and get crowned', spots: m => [m.p[0], ...m.p.slice(1)], seats: S => [0, 1].map(t => { const c = 12 - S.b.filter(p => t ? p > 0 : p < 0).length; return { x: c ? c + ' captured' : '' }; }), chips: ['#e8432e', '#2a2a33'],
    rules: ['Move diagonally forward onto a free dark square.', 'Jump an enemy piece to capture it. If you can jump, you must, and you keep jumping while you can.', 'Reach the far side to crown a king, which also moves backward.', 'Capture everything, or leave your opponent with no move, to win.'],
    init() { const b = Array(64).fill(0), id = b.slice(); for (let i = 0; i < 64; i++) if (((i & 7) + (i >> 3)) % 2 === 0) { if (i < 24) b[i] = 1; if (i > 39) b[i] = -1; if (b[i]) id[i] = i + 1; } return { b, id, t: 0, q: 0, l: null }; },
    scale: 60, deepHard: 5, deep: (S, o) => { const m = Draft.best(S.b, S.t ? -1 : 1, o), all = moves(S); return all.find(q => q.p[0] === m.f && q.p.at(-1) === m.t && q.x.slice().sort((a, b) => a - b).join() === m.x.join()) || all[0]; }, judge(S) { const m = this.deep(S, { ms: 150 * BG.time }); return [m, Draft.best.info.score]; }, value: S => { let v = 0; S.b.forEach((p, i) => { if (!p) return; const y = i >> 3; v += p === 1 ? 100 + y * 3 + (y === 0 ? 9 : 0) : p === -1 ? -100 - (7 - y) * 3 - (y === 7 ? 9 : 0) : Math.sign(p) * (165 - Math.abs((i & 7) - 3.5) * 2 - Math.abs(y - 3.5) * 2); }); return v; }, noisy: (S, m) => m.x.length > 0,
    note: (S, G) => S.t === G.me || G.opt.mode === 'two' ? moves(S)[0]?.x.length ? (G.opt.mode === 'two' ? ['Red', 'Black'][S.t] + ' must jump' : 'You must jump') : '' : '',
    grab: (S, p) => moves(S).some(m => m.p[0] === p) ? ['p' + S.id[p]] : null,
    tap(S, p, G) {
      const u = G.ui.path || [], all = moves(S), c = all.filter(m => u.every((v, i) => m.p[i] === v));
      if (u.length) { // a tap on the final square plays the jump, unless two routes there take different pieces
        const fin = c.filter(m => m.p.at(-1) === p), next = c.filter(m => m.p[u.length] === p), one = next.find(m => m.p.length === u.length + 1), took = new Set(fin.map(m => m.x.slice().sort().join())), go = m => { Sound.place(); return G.commit(play(S, m)); };
        if (one) return go(one); if (took.size === 1) return go(fin[0]); if (next.length) { G.ui.path = [...u, p]; return G.draw(); } if (fin.length) { G.flash('Two routes lead there. Tap the first square you want to land on'); return; }
      }
      if (S.b[p] && (S.b[p] > 0) === !S.t) { if (all.some(m => m.p[0] === p)) { G.ui = { path: u[0] === p ? [] : [p] }; Sound.tap(); } else { G.flash(all[0].x.length ? 'Another piece has to jump' : 'That piece has no move'); G.ui = {}; } } else G.ui = {};
      G.draw();
    },
    draw(S, G) {
      const u = G.ui.path || [], c = u.length ? moves(S).filter(m => u.every((v, i) => m.p[i] === v)) : [], o = [{ k: 'frame', m: 'woodslab', a: [8.9, 8.9, .5, '#3a2219', '#22120c'], p: [0, -.1, 0], still: 1 }], P = i => [(i & 7) - 3.5, .05, 3.5 - (i >> 3)], can = new Set(this.rest(S, G) ? moves(S).filter(m => m.x.length).map(m => m.p[0]) : []);
      for (let i = 0; i < 64; i++) { const dk = ((i & 7) + (i >> 3)) % 2 === 0, [x, , z] = P(i); o.push({ k: 's' + i, m: 'square', a: dk ? (S.l && S.l.includes(i) ? ['#8d6a3a', '#6b4d25'] : ['#4a2f26', '#33201a']) : ['#eec9a0', '#d4a878'], p: [x, .04, z], still: 1, pick: dk ? i : undefined, label: 'abcdefgh'[i & 7] + ((i >> 3) + 1) + (S.b[i] ? (S.b[i] > 0 ? ' red' : ' black') + (Math.abs(S.b[i]) === 2 ? ' king' : '') : ' empty') }); }
      S.b.forEach((v, i) => { if (!v) return; const at = u[0] === i ? u.at(-1) : i, [x, , z] = P(at); o.push({ k: 'p' + S.id[i], lift: 1, m: 'draught', a: [v > 0 ? '#e8432e' : '#2a2a33', Math.abs(v) === 2], p: [x, u[0] === i ? .3 : .05, z], pick: i, arc: .5, ms: 330 }); if (can.has(i) && !u.length) o.push({ k: 'c' + i, m: 'ring', a: [.45, '#ffcf3f', .035], p: [x, .05, z] }); });
      new Set(c.flatMap(m => [m.p[u.length], m.p.at(-1)])).forEach(t => { if (t === undefined) return; const [x, y, z] = P(t); o.push({ k: 't' + t, m: 'dot', a: [.16, '#ffcf3f'], p: [x, y, z] }); });
      return o;
    }
  });
}

/* Reversi */
{
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const flips = (b, i, s) => { if (b[i]) return []; const o = []; for (const [a, c] of D) { let x = (i & 7) + a, y = (i >> 3) + c; const r = []; while (x >= 0 && y >= 0 && x < 8 && y < 8 && b[y * 8 + x] === -s) { r.push(y * 8 + x); x += a; y += c; } if (r.length && x >= 0 && y >= 0 && x < 8 && y < 8 && b[y * 8 + x] === s) o.push(...r); } return o; };
  const can = (b, s) => { const r = []; for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, s).length) r.push(i); return r; };
  const play = (S, i) => { const s = S.t ? -1 : 1, b = S.b.slice(); flips(b, i, s).forEach(j => { b[j] = s; }); b[i] = s; const t = can(b, -s).length ? 1 - S.t : S.t; return { b, t, l: i, skip: t === S.t && can(b, s).length > 0 }; };
  const moves = S => can(S.b, S.t ? -1 : 1), cnt = (S, v) => S.b.filter(x => x === v).length;
  const W = [100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5]; W.push(...W.slice().reverse());
  duel({
    id: 'reversi', snd: 'wood', name: 'Reversi', color: '#9a5a12', sides: ['Black', 'White'], view: { w: 9, h: 9, y: .3 }, mid: 3, moves, play, blurb: 'Trap a line of discs and they all turn to your colour.',
    tip: 'Tap a yellow dot to trap a line of discs and flip them.', tag: 'Flip the most discs', spots: m => [m], seats: S => [{ big: cnt(S, 1) }, { big: cnt(S, -1) }], chips: ['#1d1d25', '#fbf7ee'],
    rules: ['Place a disc so that a line of enemy discs is caught between it and another of yours. They all flip.', 'Dots show where you can play. If you have no move, your turn is skipped.', 'When nobody can move, whoever has more discs wins.', 'Corners can never be flipped back, so they are worth fighting for.'],
    init: () => { const b = Array(64).fill(0); b[27] = b[36] = -1; b[28] = b[35] = 1; return { b, t: 0, l: null }; },
    over: S => { if (moves(S).length) return null; const a = cnt(S, 1), c = cnt(S, -1); return { win: a === c ? -1 : a > c ? 0 : 1, why: `Black ${a}, White ${c}.` }; },
    overFast: S => can(S.b, S.t ? -1 : 1).length ? null : { win: (d => d === 0 ? -1 : d > 0 ? 0 : 1)(S.b.reduce((a, v) => a + v, 0)) },
    scale: 130, deepHard: 4, deep: (S, o) => Rev.best(S.b, S.t ? -1 : 1, o), judge(S) { const m = this.deep(S, { ms: 150 * BG.time }); return [m, Rev.best.info.score]; }, value: S => { let v = 0, n = 0; for (let i = 0; i < 64; i++) if (S.b[i]) { v += S.b[i] * W[i]; n++; } v += 8 * (can(S.b, 1).length - can(S.b, -1).length); if (n > 52) v += 12 * S.b.reduce((a, x) => a + x, 0); return v; }, rank: (S, i) => W[i],
    note: (S, G) => (S.skip ? (G.opt.mode === 'two' ? ['White', 'Black'][S.t] : S.t === G.me ? G.them : 'You') + ' had no move. ' : '') + (S.skip ? (G.opt.mode === 'two' ? ['Black', 'White'][S.t] + ' again' : S.t === G.me ? 'Your turn again' : G.them + ' again') : ''),
    tap(S, i, G) { if (!moves(S).includes(i)) return S.b[i] ? 0 : G.flash('That wouldn’t flip anything'); Sound.place(); G.commit(play(S, i)); },
    draw(S, G) {
      const o = [{ k: 'b', m: 'woodslab', a: [9, 9, .5, '#4a2d1c', '#2e190d'], p: [0, -.12, 0], still: 1 }], P = i => [(i & 7) - 3.5, .05, (i >> 3) - 3.5], mv = this.rest(S, G) ? moves(S) : [], [lx, , lz] = S.l === null ? [] : P(S.l);
      for (let i = 0; i < 64; i++) { const [x, , z] = P(i); o.push({ k: 's' + i, m: 'slab', a: [.97, .97, .14, '#1e8a5b', .05, .7], p: [x, -.12, z], still: 1, pick: i, label: 'abcdefgh'[i & 7] + ((i >> 3) + 1) + (S.b[i] ? S.b[i] > 0 ? ' black' : ' white' : mv.includes(i) ? ' playable' : ' empty') }); if (S.b[i]) o.push({ k: 'd' + i, m: 'disc', p: [x, .11, z], r: [0, 0, S.b[i] > 0 ? 0 : Math.PI], pick: i, arc: 0, ms: 380, d: S.l === null || i === S.l ? 0 : 60 * Math.max(Math.abs(x - lx), Math.abs(z - lz)), from: [x, 1.6, z], fr: [0, 0, S.b[i] > 0 ? 0 : Math.PI] }); }
      mv.forEach(i => o.push({ k: 'm' + i, m: 'dot', a: [.12, '#ffd34d'], p: [P(i)[0], .03, P(i)[2]] }));
      if (S.l !== null) o.push({ k: 'l' + S.l, m: 'dot', a: [.07, '#ff5a3c'], p: [lx, .15, lz], d: 200 });
      return o;
    }
  });
}

/* Gomoku */
{
  const N = 15, D = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const line = (b, i, s) => { for (const [a, c] of D) { const r = [i]; for (const d of [1, -1]) { let x = i % N + a * d, y = (i / N | 0) + c * d; while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === s) { r.push(y * N + x); x += a * d; y += c * d; } } if (r.length >= 5) return r; } return null; };
  const worth = (b, i, s) => { let v = 0; for (const [a, c] of D) { let n = 1, open = 0, gap = 0; for (const d of [1, -1]) { let x = i % N + a * d, y = (i / N | 0) + c * d; const inn = () => x >= 0 && y >= 0 && x < N && y < N; while (inn() && b[y * N + x] === s) { n++; x += a * d; y += c * d; } if (inn() && !b[y * N + x]) { open++; x += a * d; y += c * d; let k = 0; while (inn() && b[y * N + x] === s) { k++; x += a * d; y += c * d; } gap = Math.max(gap, k); } } v += n >= 5 ? 1e6 : n === 4 ? open === 2 ? 1e5 : open ? 12000 : 0 : n + gap >= 4 && open ? 11000 : n === 3 ? open === 2 ? 9000 : open ? 700 : 0 : n + gap >= 3 && open === 2 ? 2600 : n === 2 ? open === 2 ? 420 : open ? 60 : 0 : open === 2 ? 20 + gap * 40 : 4; } return v; };
  const near = b => { const r = new Set(); b.forEach((v, i) => { if (!v) return; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) { const X = i % N + x, Y = (i / N | 0) + y; if (X >= 0 && Y >= 0 && X < N && Y < N && !b[Y * N + X]) r.add(Y * N + X); } }); return r.size ? [...r] : [112]; };
  const top = (b, s, n) => near(b).map(i => { const a = worth(b, i, s), d = worth(b, i, -s); return [a >= 1e6 ? 1e8 : d >= 1e6 ? 1e7 : a * 1.15 + d, i, a]; }).sort((x, y) => y[0] - x[0]).slice(0, n);
  duel({
    id: 'gomoku', snd: 'stone', name: 'Gomoku', color: '#2f5f86', sides: ['Black', 'White'], view: { w: 15.8, h: 15.8 }, tilt: 60, blurb: 'Five in a row on a fifteen-line board.',
    tip: 'Tap where two lines cross. First to five in a row wins.', tag: 'Five in a row', spots: m => [m], small: 1, seats: () => [{}, {}], chips: ['#1c1c22', '#fbf8f1'], cell: () => [[0, 0, 0], [1, 0, 0]],
    rules: ['Take turns placing a stone where two lines cross.', 'The first to get five or more in a row wins, in any direction.', 'Watch for an open row of three: left alone, it becomes four and can’t be stopped.'],
    init: () => ({ b: Array(N * N).fill(0), t: 0, l: null }), moves: S => S.b.map((v, i) => v ? -1 : i).filter(i => i >= 0),
    play: (S, i) => { const b = S.b.slice(); b[i] = S.t ? -1 : 1; return { b, t: 1 - S.t, l: i }; },
    over: S => S.l !== null && line(S.b, S.l, S.b[S.l]) ? { win: 1 - S.t, why: 'Five in a row.' } : S.b.includes(0) ? null : { win: -1, why: 'The board is full.' },
    ai(S, L) {
      const s = S.t ? -1 : 1; if (L === 'hard') return Five.best(S.b, s, { ms: 700 * BG.time, depth: 4, fours: 0 }); if (L === 'expert' || L === 'hint') return Five.best(S.b, s, { ms: (L === 'hint' ? 700 : 1100) * BG.time });
      const b = S.b.slice(), c = top(b, s, 6); if (c[0][0] >= 1e7) return c[0][1]; return c[L === 'medium' || Math.random() < .55 ? 0 : rnd(Math.min(4, c.length))][1];
    },
    scale: 80, judge: S => { const m = Five.best(S.b, S.t ? -1 : 1, { ms: 160 * BG.time }); return [m, S.b.some(Boolean) ? Five.best.info.score : 0]; },
    btns: aimBtn, tap(S, i, G) { if (S.b[i]) return; if (G.aimed(i)) return; Sound.place(); G.commit(this.play(S, i)); },
    draw(S, G) { const w = S.l !== null && line(S.b, S.l, S.b[S.l]), o = [{ k: 'g', m: 'grid', a: [N, [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]], still: 1 }]; for (let i = 0; i < N * N; i++) { const x = i % N - 7, z = (i / N | 0) - 7; o.push({ k: 'x' + i, m: 'pad', a: [.98, .98], p: [x, .01, z], still: 1, pick: i, label: `column ${i % N + 1}, row ${(i / N | 0) + 1}` + (S.b[i] ? S.b[i] > 0 ? ' black' : ' white' : ' empty') }); if (S.b[i]) o.push({ k: 's' + i, m: 'stone', a: [S.b[i] > 0], p: [x, 0, z], from: [x, 2.2, z], ms: 200 }); } aimAt(o, S, G, N); if (S.l !== null && !w) o.push({ k: 'last', m: 'dot', a: [.12, '#ff5a3c'], p: [S.l % N - 7, .38, (S.l / N | 0) - 7], d: 120 }); if (w) w.forEach(i => o.push({ k: 'w' + i, m: 'ring', a: [.48, '#ffcf3f'], p: [i % N - 7, .1, (i / N | 0) - 7] })); return o; }
  });
}

/* Go */
{
  const NB = {}; const nb = n => NB[n] || (NB[n] = Array.from({ length: n * n }, (_, i) => { const x = i % n, y = i / n | 0, r = []; if (x) r.push(i - 1); if (x < n - 1) r.push(i + 1); if (y) r.push(i - n); if (y < n - 1) r.push(i + n); return r; }));
  const mk = new Int32Array(400); let mv = 0;
  const chain = (b, i, A) => { const c = b[i], st = [i]; let libs = 0, last = -1; mv++; mk[i] = mv; for (let q = 0; q < st.length; q++) for (const j of A[st[q]]) { if (mk[j] === mv) continue; if (!b[j]) { mk[j] = mv; libs++; last = j; } else if (b[j] === c) { mk[j] = mv; st.push(j); } } return { st, libs, last }; };
  // put a stone on b in place. Returns captured stones, or null if it is suicide
  const put = (b, i, s, A) => { b[i] = s; let cap = []; for (const j of A[i]) if (b[j] === -s) { const c = chain(b, j, A); if (!c.libs) { c.st.forEach(k => { b[k] = 0; }); cap = cap.concat(c.st); } } if (!cap.length && !chain(b, i, A).libs) { b[i] = 0; return null; } return cap; };
  const eye = (b, i, s, n, A) => { for (const j of A[i]) if (b[j] !== s) return false; const x = i % n, y = i / n | 0; let bad = 0, edge = 0; for (const a of [-1, 1]) for (const c of [-1, 1]) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= n || Y >= n) edge = 1; else if (b[Y * n + X] === -s) bad++; } return bad + edge < 2; };
  const area = (b, n, A) => { const own = b.slice(), seen = new Set(); for (let i = 0; i < b.length; i++) if (!b[i] && !seen.has(i)) { const st = [i]; let k = 0, w = 0; seen.add(i); for (let q = 0; q < st.length; q++) for (const j of A[st[q]]) { if (b[j] > 0) k = 1; else if (b[j] < 0) w = 1; else if (!seen.has(j)) { seen.add(j); st.push(j); } } const v = k && !w ? 1 : w && !k ? -1 : 0; st.forEach(j => { own[j] = v; }); } return own; };
  const legal = (S, i) => { if (S.b[i] || i === S.ko) return false; const b = S.b.slice(); return !!put(b, i, S.t ? -1 : 1, nb(S.n)); };
  function play(S, m) {
    if (m === 'pass') { const N = { ...S, t: 1 - S.t, ko: -1, l: null, ps: S.ps + 1 }; if (N.ps === 2) { N.mark = true; N.dead = guess(S); N.ok = []; } return N; }
    if (m === 'done') return { ...S, fin: true };
    if (m === 'resume') return { ...S, mark: false, ps: 0, dead: [], ok: [] };
    const A = nb(S.n), b = S.b.slice(), s = S.t ? -1 : 1, cap = put(b, m, s, A), c = chain(b, m, A), cp = S.cap.slice(); cp[S.t] += cap.length;
    return { ...S, b, t: 1 - S.t, l: m, ps: 0, cap: cp, ko: cap.length === 1 && c.st.length === 1 && c.libs === 1 ? cap[0] : -1 };
  }
  const guess = S => { const o = GoMind.owners(S.b, S.n, S.n > 13 ? 120 : 300), A = nb(S.n), d = new Set(); S.b.forEach((v, i) => { if (v && !d.has(i)) { const c = chain(S.b, i, A).st; if (c.reduce((a, j) => a + o[j], 0) / c.length * v < -.35) c.forEach(j => d.add(j)); } }); return [...d]; };
  const score = S => { const b = S.b.map((v, i) => (S.dead || []).includes(i) ? 0 : v), a = area(b, S.n, nb(S.n)); return { own: a, k: a.filter(v => v > 0).length, w: a.filter(v => v < 0).length + 6.5 }; };
  function* hunt(S, L) { // the search itself is GoMind, in mind.js. It works in short slices, so the page keeps responding
    const n = S.n, s = S.t ? -1 : 1, big = n > 9 ? 2 : 1, how = { easy: { games: 45 * big, ms: 600 }, medium: { games: 130 * big, ms: 1500 }, hard: { games: 2500 * big, ms: 3500 }, expert: { ms: n > 9 ? 5500 : 4200 }, hint: { ms: 2200 } }[L];
    if (S.ps === 1) { const sc = score({ ...S, dead: guess(S) }), lead = (sc.k - sc.w) * s; if (lead > 0) return 'pass'; }
    if (n > 9 && L !== 'easy') { // big boards: take an empty corner first
      const far = 5, open = []; for (const a of [0, 1]) for (const c of [0, 1]) { const at = (x, y) => (c ? n - 1 - y : y) * n + (a ? n - 1 - x : x); let free = true; for (let x = 0; x <= far; x++) for (let y = 0; y <= far; y++) if (S.b[at(x, y)]) free = false; if (free) open.push([at(3, 3), at(3, 3), at(2, 3), at(3, 2)]); }
      if (open.length) return open[rnd(open.length)][rnd(4)];
    }
    const r = yield* GoMind.hunt(S.b, n, s, S.ko, S.l, how), list = r.list, full = S.b.filter(Boolean).length / S.b.length; if (!list.length) return 'pass';
    if (full > .45 && list[0].w < .06) return 'pass';
    let live = list; if (full > .4) { const o = GoMind.owners(S.b, n, 200); live = list.filter(c => o[c.m] * s < .9 && (L === 'easy' || c.n >= list[0].n * .08)); if (!live.length) return 'pass'; }
    return live[L === 'easy' ? Math.min(live.length - 1, rnd(4) ? 0 : rnd(10)) : L === 'medium' && !rnd(4) ? Math.min(live.length - 1, rnd(5)) : 0].m;
  }
  const ai = (S, L) => { const it = hunt(S, L); let r; do r = it.next(); while (!r.done); return r.value; };
  const srt = a => (a || []).slice().sort((x, y) => x - y), sem = S => JSON.stringify([S.b, S.t, S.ps, !!S.mark, srt(S.dead), srt(S.ok), !!S.fin]);
  // Online: rebuild the other player's position B from A using only things they are allowed to do. Null if they couldn't.
  function trace(A, B, opp) {
    const w = sem(B), nbr = nb(A.n), marks = M => {
      const d = srt(B.dead), k = srt(B.ok), in_ = new Set(d); if (JSON.stringify([M.b, M.t]) !== JSON.stringify([B.b, B.t]) || in_.size !== d.length || !k.every(x => x === 0 || x === 1)) return null;
      if (!d.every(i => M.b[i] && chain(M.b, i, nbr).st.every(j => in_.has(j)))) return null;
      const mine = srt(M.ok).includes(1 - opp) && srt(M.dead).join() === d.join(); if ((k.includes(1 - opp) || B.fin) && !mine) return null;
      return { ...M, dead: d, ok: k, fin: !!B.fin };
    };
    if (sem(A) === w) return A; if (A.fin) return null; if (A.mark) { if (B.mark) return marks(A); A = play(A, 'resume'); if (sem(A) === w) return A; }
    if (A.t !== opp) return null; for (let i = 0; i < A.b.length; i++) if (B.b[i] && legal(A, i)) { const N = play(A, i); if (sem(N) === w) return N; }
    if (!A.ps) { const N = play(A, 'pass'); return sem(N) === w ? N : null; }
    const P = { ...A, t: 1 - A.t, ko: -1, l: null, ps: 2, mark: true, dead: [], ok: [] }; if (B.mark) return marks(P); const N = play(P, 'resume'); return sem(N) === w ? N : null;
  }
  const ST = { 9: [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]], 13: [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]], 19: [3, 9, 15].flatMap(x => [3, 9, 15].map(y => [x, y])) };
  duel({
    id: 'go', snd: 'stone', name: 'Go', color: '#7c2f3e', sides: ['Black', 'White'], tilt: 60, view: (G) => ({ w: +G.opt.n + 1, h: +G.opt.n + 1 }), blurb: 'Surround territory. Scores itself when both players pass.',
    opts: [{ k: 'n', label: 'Board', choices: [['9', '9 × 9'], ['13', '13 × 13'], ['19', '19 × 19']] }],
    tip: 'Tap where two lines cross. Surround more of the board than your opponent.', tag: 'Surround territory', spots: m => m === 'pass' ? [] : [m], small: 1, seats: S => [0, 1].map(t => ({ x: S.cap[t] ? S.cap[t] + ' captured' : '' })), chips: ['#1c1c22', '#fbf8f1'], cell: () => [[0, 0, 0], [1, 0, 0]],
    rules: ['Place stones where lines cross. A group with no empty point beside it is captured.', 'You can’t play a move with no liberties, or immediately retake a single stone (ko).', 'Pass when there is nothing left to gain. After two passes, likely dead stones are marked; tap a group to change that.', 'Your score is your stones plus the empty points only you surround. White adds 6.5 for going second.'],
    init: o => ({ n: +o.n, b: Array(o.n * o.n).fill(0), t: 0, l: null, ko: -1, ps: 0, cap: [0, 0] }),
    chance(S) { const n = S.n, s = S.t ? -1 : 1; if (S.mark) { const c = score(S); return [null, (c.k - c.w) * s > 0 ? 1 : 0]; } const it = GoMind.hunt(S.b, n, s, S.ko, S.l, { games: n > 13 ? 250 : 500, ms: 900 }); let r; do r = it.next(); while (!r.done); const l = r.value.list; return l.length ? [l[0].m, l[0].w] : ['pass', (score({ ...S, dead: guess(S) }).k - score({ ...S, dead: guess(S) }).w) * s > 0 ? 1 : 0]; },
    moves: S => S.b.map((_, i) => i).filter(i => legal(S, i)), play, ai, hunt, sem, trace, pause: S => S.mark,
    over: S => { if (!S.fin) return null; const c = score(S); return { win: c.k > c.w ? 0 : 1, why: `Black ${c.k}, White ${c.w}.` }; },
    note(S, G) { if (S.mark) { const c = score(S), k = S.ok || []; return `Black ${c.k}, White ${c.w}. ` + (G.opt.mode === 'online' && k.length ? k.includes(G.me) ? `Waiting for ${G.them} to accept` : `${G.them} accepted this score` : 'Tap a group to mark it dead or alive.'); } if (S.ps === 1) return (S.t === G.me && G.opt.mode !== 'two' ? G.them + ' passed. ' : 'Pass. ') + (S.t === G.me || G.opt.mode === 'two' ? 'Pass too, or play on' : ''); return ''; },
    btns(S, G) { return S.fin ? [] : S.mark ? [['Accept score', () => { const k = [...new Set([...(S.ok || []), G.me])]; G.commit(G.opt.mode === 'online' && k.length < 2 ? { ...S, ok: k } : play(S, 'done')); }, G.opt.mode === 'online' && (S.ok || []).includes(G.me)], ['Keep playing', () => G.commit(play(S, 'resume'))]] : [...aimBtn(S, G), ['Pass', () => G.commit(play(S, 'pass')), !this.rest(S, G)]]; },
    tap(S, i, G) { if (S.mark) { if (S.fin || !S.b[i]) return; const c = chain(S.b, i, nb(S.n)).st, d = new Set(S.dead), off = d.has(i); c.forEach(j => off ? d.delete(j) : d.add(j)); return G.commit({ ...S, dead: [...d], ok: [] }); } if (S.b[i]) return; if (!legal(S, i)) return G.flash(i === S.ko ? 'Ko: play somewhere else first' : 'That stone would have no liberties'); if (G.aimed(i)) return; Sound.place(); G.commit(play(S, i)); },
    draw(S, G) { const n = S.n, h = (n - 1) / 2, o = [{ k: 'g' + n, m: 'grid', a: [n, ST[n]], still: 1 }], c = S.mark ? score(S) : null; for (let i = 0; i < n * n; i++) { const x = i % n - h, z = (i / n | 0) - h, dead = S.mark && S.dead.includes(i); o.push({ k: 'x' + n + i, m: 'pad', a: [.98, .98], p: [x, .01, z], still: 1, pick: i, label: `column ${i % n + 1}, row ${(i / n | 0) + 1}` + (S.b[i] ? S.b[i] > 0 ? ' black' : ' white' : ' empty') }); if (S.b[i]) o.push({ k: 's' + i, m: 'stone', a: [S.b[i] > 0], p: [x, 0, z], s: dead ? .55 : 1, from: [x, 2, z], ms: 200 }); if (c && c.own[i] && (!S.b[i] || dead)) o.push({ k: 'o' + i, m: 'letter', a: ['', c.own[i] > 0 ? '#1c1c22' : '#fbf8f1', '', .3], p: [x, dead ? .3 : 0, z] }); } aimAt(o, S, G, n); if (S.l !== null) o.push({ k: 'last', m: 'dot', a: [.13, '#ff5a3c'], p: [S.l % n - h, .38, (S.l / n | 0) - h], d: 120 }); return o; }, _t: { ai, play, score }
  });
}

/* Backgammon */
{
  // Player 0 (cream) moves 24→1; player 1 (dark) moves 1→24. p[i] > 0 means player 0's checkers.
  const sg = t => t ? -1 : 1;
  const home = (S, t) => !S.bar[t] && S.p.every((v, i) => v * sg(t) <= 0 || (t ? i > 17 : i < 6));
  function step(S, f, d) { // f: 0-23, or 'bar'. Returns the destination, 'off', or null
    const t = S.t, s = sg(t), to = f === 'bar' ? (t ? d - 1 : 24 - d) : f - s * d;
    if (f === 'bar' ? !S.bar[t] : S.bar[t] || S.p[f] * s <= 0) return null;
    if (to >= 0 && to < 24) return S.p[to] * s < -1 ? null : to;
    if (!home(S, t)) return null; const ex = t ? f + d === 24 : f - d === -1; if (ex) return 'off';
    for (let i = 0; i < 6; i++) { const q = t ? 18 + i : 5 - i; if (q === f) return 'off'; if (S.p[q] * s > 0) return null; } return null;
  }
  function apply(S, f, d) { const t = S.t, s = sg(t), to = step(S, f, d), N = { ...S, p: S.p.slice(), bar: S.bar.slice(), off: S.off.slice(), dice: S.dice.slice(), l: to }; N.dice.splice(N.dice.indexOf(d), 1); if (f === 'bar') N.bar[t]--; else N.p[f] -= s; if (to === 'off') N.off[t]++; else { if (N.p[to] === -s) { N.p[to] = 0; N.bar[1 - t]++; N.hit = 1; } N.p[to] += s; } return N; }
  const srcs = S => S.bar[S.t] ? ['bar'] : S.p.map((v, i) => v * sg(S.t) > 0 ? i : -1).filter(i => i >= 0);
  const steps = S => { const r = []; for (const d of new Set(S.dice)) for (const f of srcs(S)) if (step(S, f, d) !== null) r.push([f, d]); return r; };
  const depth = S => { let m = 0; const n = S.dice.length; if (!n) return 0; for (const [f, d] of steps(S)) { m = Math.max(m, 1 + depth(apply(S, f, d))); if (m === n) break; } return m; };
  const legal = S => { if (!S.dice.length) return []; const m = depth(S); if (!m) return []; let r = steps(S).filter(([f, d]) => 1 + depth(apply(S, f, d)) === m); if (m === 1 && S.dice.length === 2 && S.dice[0] !== S.dice[1]) { const hi = Math.max(...S.dice), h = r.filter(x => x[1] === hi); if (h.length) r = h; } return r; };
  const pips = (S, t) => S.bar[t] * 25 + S.p.reduce((a, v, i) => a + Math.max(0, v * sg(t)) * (t ? 24 - i : i + 1), 0);
  const val = (S, t) => { const s = sg(t), o = 1 - t; let v = (pips(S, o) - pips(S, t)) * 1 + S.off[t] * 6 + S.bar[o] * 16 - S.bar[t] * 16, run = 0; for (let k = 0; k < 24; k++) { const i = t ? 23 - k : k, n = S.p[i] * s; if (n >= 2) { v += k < 6 ? 5 : k < 12 ? 3 : 1; run++; if (run > 2) v += run * 2; } else run = 0; if (n === 1) { let shots = S.bar[o] ? 3 : 0; for (let d = 1; d < 12; d++) { const j = i - s * d; if (j >= 0 && j < 24 && S.p[j] * s < 0) shots += d < 7 ? 2.2 : .7; } v -= shots * (24 - k) * .11; } if (n > 4) v -= (n - 4) * 1.5; } return v; };
  const roll = (S, a = 1 + rnd(6), b = 1 + rnd(6)) => ({ ...S, dice: a === b ? [a, a, a, a] : [a, b], show: [a, b], rolled: true, rn: (S.rn || 0) + 1, hit: 0 });
  const pass = S => ({ ...S, t: 1 - S.t, dice: [], rolled: false, l: null });
  const first = (a, b) => { const p = Array(24).fill(0); p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5; p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5; return roll({ p, bar: [0, 0], off: [0, 0], t: a > b ? 0 : 1, dice: [], l: null }, a, b); };
  const dieOk = d => Number.isInteger(d) && d > 0 && d < 7, sem = S => JSON.stringify([S.p, S.bar, S.off, S.dice.slice().sort(), S.t, !!S.rolled]);
  // Online: find a run of legal steps by `opp` from A to B, using the dice B shows. Null if there is none.
  function trace(A, B, opp) {
    const w = sem(B), q = [A], seen = new Set([sem(A)]); if (seen.has(w)) return A;
    for (let i = 0; i < q.length && i < 20000; i++) { const s = q[i]; if (s.t !== opp || s.off.includes(15)) continue; let N; if (!s.rolled) N = B.show && B.show.length === 2 && B.show.every(dieOk) ? [roll(s, ...B.show)] : []; else { const l = legal(s); N = l.length ? l.map(m => apply(s, ...m)) : [pass(s)]; } for (const n of N) { const k = sem(n); if (k === w) return n; if (!seen.has(k)) { seen.add(k); q.push(n); } } }
    return null;
  }
  const board = (S, t) => { const b = new Int8Array(50), s = sg(t); for (let i = 0; i < 24; i++) { const v = S.p[i] * s; if (v > 0) b[t ? 23 - i : i] = v; else if (v < 0) b[25 + (t ? i : 23 - i)] = -v; } b[24] = S.bar[t]; b[49] = S.bar[1 - t]; return b; };
  let plan = null;
  function pick(S, L) { // try every way to use the whole roll, choose the best place to end up, and play the first step toward it
    const id = s => s.t + ':' + s.p.join() + '|' + s.bar + '|' + s.off + '|' + s.dice; if (plan && plan.L === L && plan.at.has(id(S))) return plan.at.get(id(S));
    const ends = [], seen = new Set(), go = (s, path) => { const l = legal(s); if (!l.length) { ends.push({ s, path }); return; } for (const [f, d] of l) { const n = apply(s, f, d), k = id(n); if (seen.has(k)) continue; seen.add(k); go(n, [...path, [id(s), [f, d]]]); } }; go(S, []);
    const net = L !== 'easy' && L !== 'medium' && typeof Bgn !== 'undefined' && Bgn.wake(), t = S.t;
    for (const e of ends) e.v = net ? Bgn.after(board(e.s, t)) + (L === 'hard' ? Math.random() * .08 : 0) : val(e.s, t) + Math.random() * (L === 'easy' ? 40 : 12); ends.sort((a, b) => b.v - a.v);
    if (net && L !== 'hard' && ends.length > 1) { const c = ends.filter((e, i) => i < 9 && e.v > ends[0].v - .16); if (c.length > 1) { for (const e of c) e.v = Bgn.deep(board(e.s, t)); c.sort((a, b) => b.v - a.v); ends[0] = c[0]; } }
    plan = { L, at: new Map(ends[0].path) }; return ends[0].path[0][1];
  }
  const xy = (i, n) => { const bot = i < 12, c = bot ? 11 - i : i - 12, x = c - 5.5 + (c > 5 ? .62 : -.62); const k = n % 5, up = (n / 5 | 0); return [x, up * .21 + .02, (bot ? 1 : -1) * (5.55 - k * .84)]; };
  game({
    id: 'backgammon', snd: 'wood', name: 'Backgammon', color: '#1f4f66', group: 'duo', tilt: 60, view: G => G.portrait ? { w: 16.9, h: 12.7, y: .4, cx: .9, turn: true } : { w: 19.6, h: 12.7, y: .4, cx: -.45 }, blurb: 'Race, hit and bear off, with gammons counted.',
    opts: [MODE, LEVEL], pick, tip: 'Roll, tap a ringed checker, then tap a dot.', tag: 'Race for home', seats: S => [0, 1].map(t => ({ x: pips(S, t) + ' to go' + (S.off[t] ? `, ${S.off[t]} off` : '') })), chips: ['#f4e4c4', '#33272c'], rules: ['The two sides race in opposite directions, each toward the home corner at the bottom of their own view.', 'Each die moves one checker. Doubles are played four times.', 'Land on a single enemy checker to send it to the bar. It must re-enter before anything else moves.', 'Once all 15 are in your home corner, bear them off. First to clear the board wins; if the loser has borne off none, it’s a gammon.'],
    init: () => { let a, b; do { a = 1 + rnd(6); b = 1 + rnd(6); } while (a === b); return first(a, b); }, sem, trace, starts: B => { const [a, b] = B.show; return dieOk(a) && dieOk(b) && a !== b ? [first(a, b)] : []; },
    enter(G) { G.me = G.opt.mode === 'online' ? Net.me() : 0; Stage.flip = G.me === 1; }, rest: (S, G) => G.opt.mode === 'two' || (S.t === G.me && (G.opt.mode !== 'online' || Net.ready())),
    result(S, G) { const w = S.off.findIndex(n => n === 15); if (w < 0) return null; const g = !S.off[1 - w], two = G.opt.mode === 'two'; return { title: two ? ['Cream', 'Dark'][w] + ' wins' : w === G.me ? 'You win!' : G.them + ' wins', text: g ? 'A gammon: the other side bore off nothing.' : 'All 15 checkers borne off.', win: two || w === G.me }; },
    auto(G) {
      const S = G.S, net = G.opt.mode === 'online'; if (net && !this.rest(S, G)) return; if (S.rolled && !legal(S).length) { G.busy = true; return G.later(() => { G.busy = false; G.commit(pass(S)); }, S.dice.length ? 1300 : 350); }
      if (this.rest(S, G)) return; G.busy = true;
      if (!S.rolled) return G.later(() => { G.busy = false; Sound.tap(); G.commit(roll(S), { wall: 1 }); }, 700); G.ask4(m => { Sound.place(); G.commit(apply(G.S, ...m)); }, 620);
    },
    say(S, G) { const two = G.opt.mode === 'two', mine = S.t === G.me, me = two ? ['Cream', 'Dark'][S.t] : mine ? 'You' : G.them; if (!S.rolled) return two ? me + ' to roll' : mine ? 'Your turn to roll' : me + ' is rolling…'; if (!legal(S).length) return S.dice.length ? me + (me === 'You' ? ' have' : ' has') + ' no legal move' : ''; return !mine && !two ? me + ' is moving…' : (S.bar[S.t] ? 'Bring the checker in from the bar' : (two ? me + ': move ' : 'Move ') + S.dice.join(' and ')); },
    btns(S, G) { return [['Roll dice', () => { Sound.tap(); G.commit(roll(S), { wall: 1 }); }, S.rolled || !this.rest(S, G)], ...(G.opt.mode === 'online' ? [] : [['Hint', () => G.ask4(m => { Sound.tap(); G.ui = { sel: m[0], hint: step(G.S, ...m) }; G.draw(); }, 0, 'hint'), !S.rolled || !this.rest(S, G) || !legal(S).length]])]; },
    grab(S, p, G) { if (!S.rolled) return null; const f = p === 'bar' ? 'bar' : p; if (!legal(S).some(m => m[0] === f)) return null; return f === 'bar' ? ['b' + S.t + (S.bar[S.t] - 1)] : ['c' + f + '-' + (Math.abs(S.p[f]) - 1)]; },
    tap(S, p, G) {
      if (!S.rolled) return G.flash('Roll the dice first'); const L = legal(S), f = G.ui.sel;
      if (f !== undefined) { const m = L.filter(x => x[0] === f && step(S, f, x[1]) === p); if (m.length) { Sound.place(); const N = apply(S, ...m.sort((a, b) => a[1] - b[1])[0]); return G.commit(N); } for (const x of L.filter(x => x[0] === f)) { const n = apply(S, ...x), to = step(S, f, x[1]); if (to !== 'off') { const y = legal(n).find(y => y[0] === to && step(n, to, y[1]) === p); if (y) { Sound.place(); G.commit(n); return G.commit(apply(n, ...y)); } } } }
      G.ui = f === p ? {} : L.some(x => x[0] === p) ? { sel: p } : {}; if (G.ui.sel !== undefined) Sound.tap(); else if (f === undefined && p !== 'off' && S.p[p] * sg(S.t) > 0) G.flash('That checker can’t move'); G.draw();
    },
    draw(S, G) {
      const o = [{ k: 'b', m: 'woodslab', a: [14.6, 12.3, .7, '#5a2f1b', '#38190b'], p: [0, .3, 0], still: 1 }, { k: 'tray', m: 'woodslab', a: [1.7, 12.3, .4, '#5a2f1b', '#38190b'], p: [8.3, 0, 0], still: 1 }], C = ['#ead8b2', '#33272c'], f = G.ui.sel, tg = f === undefined ? [] : legal(S).filter(m => m[0] === f).map(m => step(S, f, m[1])), can = this.rest(S, G) && S.rolled && f === undefined ? new Set(legal(S).map(m => m[0])) : new Set();
      for (const s of [-1, 1]) o.push({ k: 'h' + s, m: 'slab', a: [6.3, 11.5, .1, '#d9b98a', .08, .8], p: [s * 3.62, .24, 0], still: 1 });
      for (let i = 0; i < 24; i++) { const [x, , z] = xy(i, 0), bt = i < 12; o.push({ k: 'pt' + i, m: 'point', a: [i % 2 ? '#a63d2f' : '#2f5d62', false], p: [x, .345, bt ? 5.7 : -5.7], r: [0, bt ? 0 : Math.PI, 0], still: 1 }, { k: 'pd' + i, m: 'pad', a: [1, 5], p: [x, .36, bt ? 3.2 : -3.2], still: 1, pick: i, label: `point ${i + 1}, ` + (S.p[i] ? Math.abs(S.p[i]) + (S.p[i] > 0 ? ' cream' : ' dark') : 'empty') }); for (let n = 0; n < Math.abs(S.p[i]); n++) { const [a, y, c] = xy(i, n), last = n === Math.abs(S.p[i]) - 1; o.push({ k: 'c' + i + '-' + n, m: 'draught', a: [C[S.p[i] > 0 ? 0 : 1], false, .4], p: [a, y + .34 + (last && f === i ? .35 : 0), c], pick: i, ms: 240 }); if (last && can.has(i)) o.push({ k: 'r' + i, m: 'ring', a: [.43, '#ffcf3f', .03], p: [a, y + .54, c] }); } if (tg.includes(i)) { const [a, y, c] = xy(i, Math.abs(S.p[i])); o.push({ k: 't' + i, m: 'dot', a: [.2, '#ffcf3f'], p: [a, y + .36, c] }); } }
      for (const t of [0, 1]) { for (let n = 0; n < S.bar[t]; n++) { const last = n === S.bar[t] - 1; o.push({ k: 'b' + t + n, m: 'draught', a: [C[t], false, .4], p: [0, .34 + (last && f === 'bar' && t === S.t ? .3 : 0), (t ? 1 : -1) * (1 + n * .85)], pick: 'bar' }); } for (let n = 0; n < S.off[t]; n++) o.push({ k: 'o' + t + n, m: 'draught', a: [C[t], false, .4], p: [8.3, .02 + (n % 5) * .21, (t ? -1 : 1) * (1.6 + (n / 5 | 0) * 1.2)] }); }
      if (S.bar[S.t]) o.push({ k: 'bp', m: 'pad', a: [.9, 11], p: [0, .33, 0], still: 1, pick: 'bar', label: 'bar' });
      o.push({ k: 'op', m: 'pad', a: [1.4, 11], p: [8.3, .01, 0], still: 1, pick: 'off', label: 'bear off' }); if (tg.includes('off')) o.push({ k: 'to', m: 'bar', a: [1.5, 11.2, '#ffcf3f'], p: [8.3, .005, 0], still: 1 });
      if (typeof G.ui.hint === 'number') { const [a, , c] = xy(G.ui.hint, Math.abs(S.p[G.ui.hint])); o.push({ k: 'hint', m: 'ring', a: [.43, '#ffffff', .05], p: [a, .36, c] }); }
      if (S.show) { const x = S.t ? -3.6 : 3.6, left = S.dice.slice(); S.show.forEach((d, i) => { const used = S.show[0] === S.show[1] ? S.dice.length <= (i ? 0 : 2) && S.rolled : !left.includes(d); o.push({ k: 'd' + i + (S.rn % 2), m: 'die', a: [d], p: [x + (i - .5) * 1.15, .35, .1 - i * .15], r: [0, .3 + i * .8 + S.rn, 0], s: S.rolled && used ? .62 : 1, from: [x * 1.9, 3.2, 3], fr: [9 + d, 4, 11 + i * 2], ms: 950, d: i * 70, roll: .35 }); }); }
      return o;
    }, _t: { legal, apply, roll, pass, val }
  });
}
