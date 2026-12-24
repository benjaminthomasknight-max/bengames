// Stronger thinking for chess, and a solver for Free Cell. Loaded by the page and by the worker.

/* Chess: alpha-beta search with a memory of positions already seen.
   Squares are 0x88: rank * 16 + file, so stepping off the board always sets a bit in 0x88. */
const Chess = (() => {
  const B = new Int8Array(128), KN = [14, 18, 31, 33, -14, -18, -31, -33], DG = [15, 17, -15, -17], ST = [1, -1, 16, -16], AL = [...DG, ...ST];
  const rnd32 = () => (Math.random() * 4294967296) | 0, ZA = Array.from({ length: 13 }, () => Int32Array.from({ length: 128 }, rnd32)), ZB = Array.from({ length: 13 }, () => Int32Array.from({ length: 128 }, rnd32)), CA = Int32Array.from({ length: 16 }, rnd32), CB = Int32Array.from({ length: 16 }, rnd32), SA = rnd32(), SB = rnd32();
  const BITS = 18, N = 1 << BITS, tk = new Int32Array(N), ts = new Int16Array(N), tm = new Int32Array(N), td = new Int8Array(N), tf = new Uint8Array(N);
  // piece values by square, for the middle game and the end game, from white's side
  const MG = Array.from({ length: 7 }, () => new Int16Array(128)), EG = Array.from({ length: 7 }, () => new Int16Array(128)), PH = [0, 0, 1, 1, 2, 4, 0];
  for (let r = 0; r < 8; r++) for (let x = 0; x < 8; x++) {
    const s = r * 16 + x, c = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(r - 3.5)), mid = x > 2 && x < 5;
    MG[1][s] = 84 + [0, 0, 3, 8, 20, 42, 75, 0][r] + (mid ? r === 3 ? 20 : r === 2 ? 8 : r === 1 ? -14 : 6 : x === 0 || x === 7 ? -6 : 0); EG[1][s] = 100 + [0, 0, 6, 16, 36, 70, 115, 0][r];
    MG[2][s] = 318 + c * 14 - (r ? 0 : 12) - (x === 0 || x === 7 ? 14 : 0); EG[2][s] = 296 + c * 10; MG[3][s] = 334 + c * 8 - (r ? 0 : 12) + (r === 1 && (x === 1 || x === 6) ? 10 : 0); EG[3][s] = 312 + c * 5;
    MG[4][s] = 478 + (r === 6 ? 18 : 0) + (mid ? 7 : 0); EG[4][s] = 526 + (r === 6 ? 8 : 0); MG[5][s] = 1000 + c * 2 - (r > 2 && r < 6 ? 6 : 0); EG[5][s] = 960 + c * 9;
    MG[6][s] = r ? -r * 24 - 10 : x < 3 || x === 6 ? 28 : x === 7 ? 18 : -6; EG[6][s] = c * 20 - 24;
  }
  let side, cas, ep, half, ha, hb, mg, eg, ph, kW, kB, end, nodes, ply0; const stack = [], path = new Int32Array(400), killA = new Int32Array(128), killB = new Int32Array(128), hist = new Int32Array(13 * 128);
  const put = (s, p) => { B[s] = p; const a = p < 0 ? -p : p; ha ^= ZA[p + 6][s]; hb ^= ZB[p + 6][s]; ph += PH[a]; if (p > 0) { mg += MG[a][s]; eg += EG[a][s]; if (a === 6) kW = s; } else { mg -= MG[a][s ^ 112]; eg -= EG[a][s ^ 112]; if (a === 6) kB = s; } };
  const off = s => { const p = B[s], a = p < 0 ? -p : p; B[s] = 0; ha ^= ZA[p + 6][s]; hb ^= ZB[p + 6][s]; ph -= PH[a]; if (p > 0) { mg -= MG[a][s]; eg -= EG[a][s]; } else { mg += MG[a][s ^ 112]; eg += EG[a][s ^ 112]; } };
  function hit(s, by) { // is square s attacked by side `by`?
    let t = s - by * 16; if (!((t - 1) & 136) && B[t - 1] === by) return true; if (!((t + 1) & 136) && B[t + 1] === by) return true;
    for (let i = 0; i < 8; i++) { t = s + KN[i]; if (!(t & 136) && B[t] === 2 * by) return true; t = s + AL[i]; if (!(t & 136) && B[t] === 6 * by) return true; }
    for (let i = 0; i < 4; i++) { let d = DG[i]; t = s + d; while (!(t & 136)) { const p = B[t] * by; if (p) { if (p === 3 || p === 5) return true; break; } if (B[t]) break; t += d; } d = ST[i]; t = s + d; while (!(t & 136)) { const p = B[t] * by; if (p) { if (p === 4 || p === 5) return true; break; } if (B[t]) break; t += d; } } return false;
  }
  const checked = () => hit(side > 0 ? kW : kB, -side);
  // moves are numbers: from | to << 7 | promotion << 14 | kind << 17 (1 en passant, 2 castle, 3 double step)
  function gen(caps) {
    const M = [], s = side;
    for (let f = 0; f < 120; f++) {
      if (f & 136) { f += 7; continue; } const p = B[f] * s; if (p <= 0) continue;
      if (p === 1) {
        const last = s > 0 ? 7 : 0; let t = f + 16 * s; if (!(t & 136) && !B[t]) { if (t >> 4 === last) { M.push(f | t << 7 | 5 << 14); if (!caps) M.push(f | t << 7 | 2 << 14, f | t << 7 | 4 << 14, f | t << 7 | 3 << 14); } else if (!caps) { M.push(f | t << 7); if (f >> 4 === (s > 0 ? 1 : 6) && !B[t + 16 * s]) M.push(f | (t + 16 * s) << 7 | 3 << 17); } }
        for (let d = -1; d < 2; d += 2) { t = f + 16 * s + d; if (t & 136) continue; if (B[t] * s < 0) { if (t >> 4 === last) { M.push(f | t << 7 | 5 << 14); if (!caps) M.push(f | t << 7 | 2 << 14, f | t << 7 | 4 << 14, f | t << 7 | 3 << 14); } else M.push(f | t << 7); } else if (t === ep) M.push(f | t << 7 | 1 << 17); }
      } else {
        const D = p === 2 ? KN : p === 3 ? DG : p === 4 ? ST : AL, slide = p > 2 && p < 6;
        for (let i = 0; i < D.length; i++) { let t = f + D[i]; while (!(t & 136)) { const q = B[t] * s; if (q > 0) break; if (q < 0) { M.push(f | t << 7); break; } if (!caps) M.push(f | t << 7); if (!slide) break; t += D[i]; } }
        if (p === 6 && !caps) { const r = s > 0 ? 0 : 112, K = s > 0 ? 1 : 4, Q = K * 2; if (f === r + 4 && cas & (K | Q) && !hit(f, -s)) { if (cas & K && !B[r + 5] && !B[r + 6] && !hit(r + 5, -s)) M.push(f | (r + 6) << 7 | 2 << 17); if (cas & Q && !B[r + 1] && !B[r + 2] && !B[r + 3] && !hit(r + 3, -s)) M.push(f | (r + 2) << 7 | 2 << 17); } }
      }
    } return M;
  }
  const RIGHTS = new Uint8Array(128).fill(15); RIGHTS[0] = 13; RIGHTS[7] = 14; RIGHTS[4] = 12; RIGHTS[112] = 7; RIGHTS[119] = 11; RIGHTS[116] = 3;
  function make(m) { // false if it leaves the king in check (and then nothing changed)
    const f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, k = m >> 17, p = B[f], cap = B[t]; stack.push(m, cap, cas, ep, half, ha, hb, mg, eg, ph, kW, kB);
    if (cap) off(t); off(f); put(t, pr ? pr * side : p); if (k === 1) off(t - 16 * side); else if (k === 2) { const [a, b] = t > f ? [t + 1, t - 1] : [t - 2, t + 1], r = B[a]; off(a); put(b, r); }
    ha ^= CA[cas]; hb ^= CB[cas]; cas &= RIGHTS[f] & RIGHTS[t]; ha ^= CA[cas]; hb ^= CB[cas]; if (ep >= 0) { ha ^= ZA[6][ep]; hb ^= ZB[6][ep]; } ep = k === 3 ? f + 16 * side : -1; if (ep >= 0) { ha ^= ZA[6][ep]; hb ^= ZB[6][ep]; }
    half = cap || p === side ? 0 : half + 1; side = -side; ha ^= SA; hb ^= SB; if (hit(side > 0 ? kB : kW, side)) { undo(); return false; } return true;
  }
  function undo() {
    const a = stack.splice(-12), m = a[0], f = m & 127, t = m >> 7 & 127, k = m >> 17; side = -side; const p = B[t]; B[f] = m >> 14 & 7 ? side : p; B[t] = a[1]; if (k === 1) B[t - 16 * side] = -side; else if (k === 2) { if (t > f) { B[t + 1] = B[t - 1]; B[t - 1] = 0; } else { B[t - 2] = B[t + 1]; B[t + 1] = 0; } }
    [, , cas, ep, half, ha, hb, mg, eg, ph, kW, kB] = a;
  }
  const pf = [new Int8Array(10), new Int8Array(10)], far = [new Int8Array(10), new Int8Array(10)];
  function evaluate() { // material and placement, then pawns, rooks, bishops and the king's cover
    let a = mg, b = eg, bw = 0, bb = 0; const w = pf[0], k = pf[1], fw = far[0], fk = far[1]; w.fill(0); k.fill(0); fw.fill(9); fk.fill(-1);
    for (let r = 1; r < 7; r++) for (let x = 0; x < 8; x++) { const p = B[r * 16 + x]; if (p === 1) { w[x + 1]++; if (r < fw[x + 1]) fw[x + 1] = r; } else if (p === -1) { k[x + 1]++; if (r > fk[x + 1]) fk[x + 1] = r; } }
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue; } const p = B[s]; if (!p) continue; const x = (s & 7) + 1, r = s >> 4;
      if (p === 1) { if (w[x] > 1) { a -= 8; b -= 14; } if (!w[x - 1] && !w[x + 1]) { a -= 10; b -= 12; } if (fk[x] < r + 1 && fk[x - 1] < r + 1 && fk[x + 1] < r + 1) { const z = r * r; a += z * 1.2; b += z * 3 + (r > 3 ? 6 * (dist(kB, s + 16) - dist(kW, s + 16)) : 0); } }
      else if (p === -1) { if (k[x] > 1) { a += 8; b += 14; } if (!k[x - 1] && !k[x + 1]) { a += 10; b += 12; } if (fw[x] > r - 1 && fw[x - 1] > r - 1 && fw[x + 1] > r - 1) { const z = (7 - r) * (7 - r); a -= z * 1.2; b -= z * 3 + (r < 4 ? 6 * (dist(kW, s - 16) - dist(kB, s - 16)) : 0); } }
      else if (p === 3) { bw++; const n = reach(s, DG); a += n * 4 - 22; b += n * 4 - 22; } else if (p === -3) { bb++; const n = reach(s, DG); a -= n * 4 - 22; b -= n * 4 - 22; }
      else if (p === 4) { if (!w[x]) a += k[x] ? 12 : 24; const n = reach(s, ST); a += n * 2 - 12; b += n * 4 - 24; } else if (p === -4) { if (!k[x]) a -= w[x] ? 12 : 24; const n = reach(s, ST); a -= n * 2 - 12; b -= n * 4 - 24; }
      else if (p === 6 && ph > 8) { let c = 0; if (r < 2) for (let d = 15; d < 18; d++) if (!(s + d & 136) && B[s + d] === 1) c++; a += c * 11 - (w[x] ? 0 : 20); } else if (p === -6 && ph > 8) { let c = 0; if (r > 5) for (let d = 15; d < 18; d++) if (!(s - d & 136) && B[s - d] === -1) c++; a -= c * 11 - (k[x] ? 0 : 20); }
    }
    if (bw > 1) { a += 24; b += 40; } if (bb > 1) { a -= 24; b -= 40; } const q = Math.min(24, ph); let v = (a * q + b * (24 - q)) / 24;
    let np = 0; for (let x = 1; x < 9; x++) np += v > 0 ? w[x] : k[x]; if (!np && ph < 4 && Math.abs(b) < 420) v /= 12; // one bishop or knight can't win alone
    else if (ph < 9 && Math.abs(b) > 350) { const l = v > 0 ? kB : kW, d = Math.max(Math.abs((l & 7) - 3.5), Math.abs((l >> 4) - 3.5)); v += (v > 0 ? 1 : -1) * (d * 14 + (7 - dist(kW, kB)) * 8); } // when far ahead, drive the bare king to the edge
    return Math.round(v * side) + 8;
  }
  const dist = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4)));
  const reach = (s, D) => { let n = 0; for (let i = 0; i < 4; i++) { let t = s + D[i]; while (!(t & 136)) { n++; if (B[t]) break; t += D[i]; } } return n; };
  const VAL = [0, 100, 320, 330, 500, 950, 9000];
  function sorted(M, best, ply) { const v = M.map(m => { const c = B[m >> 7 & 127], p = Math.abs(B[m & 127]); return m === best ? 1e9 : c || m >> 17 === 1 ? 1e7 + VAL[Math.abs(c) || 1] * 16 - VAL[p] / 10 + (m >> 14 & 7) * 900 : m >> 14 & 7 ? 9e6 + (m >> 14 & 7) : m === killA[ply] ? 8e6 : m === killB[ply] ? 7e6 : hist[(B[m & 127] + 6) * 128 + (m >> 7 & 127)]; }); return M.map((m, i) => i).sort((a, b) => v[b] - v[a]).map(i => M[i]); }
  function quiet(a, b, ply) { // follow captures until things settle
    if ((++nodes & 1023) === 0 && performance.now() > end) throw 0; const st = evaluate(); if (st >= b || ply > 60) return st; if (st > a) a = st; let top = st;
    for (const m of sorted(gen(true), 0, 127)) { if (!(m >> 14 & 7) && st + VAL[Math.abs(B[m >> 7 & 127]) || 1] + 140 < a) continue; if (!make(m)) continue; const v = -quiet(-b, -a, ply + 1); undo(); if (v > top) top = v; if (v > a) a = v; if (a >= b) break; } return top;
  }
  function search(d, a, b, ply, nul) {
    if ((++nodes & 1023) === 0 && performance.now() > end) throw 0; if (half >= 100) return 0; for (let i = ply0 + ply - 4, n = half; i >= 0 && n >= 4; i -= 2, n -= 2) if (path[i] === ha) return 0; path[ply0 + ply] = ha;
    const chk = checked(); if (chk) d++; if (d <= 0) return quiet(a, b, ply); if (ply > 60) return evaluate();
    const k = ha & N - 1; let best = 0; if (tk[k] === hb) { best = tm[k]; if (td[k] >= d) { let v = ts[k]; if (v > 29000) v -= ply; else if (v < -29000) v += ply; const f = tf[k]; if (f === 1 || f === 2 && v >= b || f === 3 && v <= a) return v; } }
    if (nul && !chk && d > 2 && b < 29000 && ph > 2 && evaluate() >= b) { const e = ep, h = half, A = ha, Z = hb; if (ep >= 0) { ha ^= ZA[6][ep]; hb ^= ZB[6][ep]; } ep = -1; half = 0; side = -side; ha ^= SA; hb ^= SB; let v; try { v = -search(d - 3, -b, 1 - b, ply + 1, false); } finally { side = -side; ep = e; half = h; ha = A; hb = Z; } if (v >= b) return b; }
    let top = -1e9, n = 0, bm = 0; const a0 = a;
    for (const m of sorted(gen(false), best, ply)) {
      const cap = B[m >> 7 & 127] || m >> 14; if (!make(m)) continue; n++; let v;
      if (n === 1) v = -search(d - 1, -b, -a, ply + 1, true); else { const cut = d > 2 && n > 3 && !cap && !chk ? n > 12 ? 2 : 1 : 0; v = -search(d - 1 - cut, -a - 1, -a, ply + 1, true); if (v > a && cut) v = -search(d - 1, -a - 1, -a, ply + 1, true); if (v > a && v < b) v = -search(d - 1, -b, -a, ply + 1, true); }
      undo(); if (v > top) { top = v; bm = m; } if (v > a) a = v; if (a >= b) { if (!cap && ply < 126) { if (killA[ply] !== m) { killB[ply] = killA[ply]; killA[ply] = m; } hist[(B[m & 127] + 6) * 128 + (m >> 7 & 127)] += d * d; } break; }
    }
    if (!n) return chk ? ply - 30000 : 0; tk[k] = hb; tm[k] = bm; td[k] = Math.min(d, 100); tf[k] = top >= b ? 2 : top > a0 ? 1 : 3; ts[k] = top > 29000 ? top + ply : top < -29000 ? top - ply : top; return top;
  }
  const load = S => { B.fill(0); ha = hb = mg = eg = ph = 0; stack.length = 0; for (let i = 0; i < 64; i++) if (S.b[i]) put((i >> 3) * 16 + (i & 7), S.b[i]); side = S.t ? -1 : 1; cas = S.c; ep = S.e < 0 ? -1 : (S.e >> 3) * 16 + (S.e & 7); half = S.h; ha ^= CA[cas]; hb ^= CB[cas]; if (ep >= 0) { ha ^= ZA[6][ep]; hb ^= ZB[6][ep]; } if (side < 0) { ha ^= SA; hb ^= SB; } ply0 = 0; };
  // pick a move. `avoid` holds moves that would draw at once; ms is the time limit and depth the furthest look ahead
  function best(S, { ms = 1000, depth = 40, slack = 0, avoid = [] } = {}) {
    load(S); end = performance.now() + ms; nodes = 0; best.info = { depth: 0, nodes: 0, score: 0 }; killA.fill(0); killB.fill(0); hist.fill(0); const sq = s => (s >> 4) * 8 + (s & 7), out = m => { const r = [sq(m & 127), sq(m >> 7 & 127)]; if (m >> 14 & 7) r.push(m >> 14 & 7); return r; }, poor = new Set(avoid.map(m => m.join()));
    let root = gen(false).filter(m => make(m) && (undo(), true)), got = null, at = 0; if (!root.length) return null; for (let i = root.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [root[i], root[j]] = [root[j], root[i]]; } root = sorted(root, 0, 126); path[0] = ha;
    try {
      for (let d = 1; d <= depth; d++) { let a = -1e9; const sc = []; for (const m of root) { let v; if (poor.has(out(m).join())) v = 0; else { make(m); if (slack || !sc.length) v = -search(d - 1, -1e9, slack ? 1e9 : -a, 1, true); else { v = -search(d - 1, -a - 1, -a, 1, true); if (v > a) v = -search(d - 1, -1e9, -a, 1, true); } undo(); } sc.push([v, m]); if (v > a) a = v; } sc.sort((x, y) => y[0] - x[0]); root = sc.map(x => x[1]); got = sc; at = d; if (Math.abs(sc[0][0]) > 29000 || performance.now() > end - ms * .45) break; }
    } catch (e) { if (e !== 0) throw e; }
    if (!got) return out(root[0]); const near = slack ? got.filter(x => x[0] >= got[0][0] - slack) : [got[0]], m = near[Math.random() * near.length | 0]; best.info = { depth: at, nodes, score: got[0][0] }; return out(m[1]);
  }
  return { best, perft: (S, d) => { load(S); const go = d => { let n = 0; for (const m of gen(false)) if (make(m)) { n += d > 1 ? go(d - 1) : 1; undo(); } return n; }; return go(d); }, same: S => { load(S); const v = [ha, hb, mg, eg, ph, kW, kB]; const go = d => { for (const m of gen(false)) if (make(m)) { const p = [ha, hb, mg, eg, ph]; const T = Array.from(B), s = side, c = cas, e = ep, h = half; const q = [0, 0, 0, 0, 0]; if (d) go(d - 1); undo(); } }; go(2); return JSON.stringify(v) === JSON.stringify([ha, hb, mg, eg, ph, kW, kB]); } };
})();

/* Free Cell: best-first search. Cards are 0-51, suit c / 13, rank c % 13 (ace is 0), as in cards.js. */
const Solver = (() => {
  const red = c => c > 12 && c < 39, fits = (c, on) => on % 13 === c % 13 + 1 && red(on) !== red(c);
  const key = s => s.t.map(c => String.fromCharCode(...c.map(x => x + 48))).sort().join('~') + '|' + s.c.filter(x => x !== null).sort((a, b) => a - b).join();
  // how far from done: cards not home, cards sitting on lower ones they block, and how cramped it is
  const cost = s => { let v = 0, home = s.f[0] + s.f[1] + s.f[2] + s.f[3], free = 0; for (const c of s.t) { if (!c.length) { free++; continue; } let low = 99; for (let i = 0; i < c.length; i++) { const r = c[i] % 13; if (low < r) v += 1; if (i && !fits(c[i], c[i - 1])) v += .7; if (r < low) low = r; const nx = s.f[c[i] / 13 | 0]; if (r === nx) v += (c.length - 1 - i) * .55; } } const used = s.c.filter(x => x !== null).length; return (52 - home) * 1.3 + v * 1.25 + used * 1.1 - free * 1.6 + (used === 4 && !free ? 4 : 0); };
  const step = (s, a, to) => { const n = { t: s.t.slice(), c: s.c.slice(), f: s.f.slice() }; let g; if (a.z === 'c') { g = [n.c[a.i]]; n.c[a.i] = null; } else { g = n.t[a.i].slice(a.j); n.t[a.i] = n.t[a.i].slice(0, a.j); } if (to.z === 'f') n.f[g[0] / 13 | 0]++; else if (to.z === 'c') n.c[to.i] = g[0]; else n.t[to.i] = n.t[to.i].concat(g); return n; };
  function options(s) {
    const M = [], hole = s.c.indexOf(null), cells = s.c.filter(x => x === null).length, empties = s.t.filter(c => !c.length).length, e0 = s.t.findIndex(c => !c.length);
    const each = (g, a) => { const h = g[0]; if (g.length === 1 && h % 13 === s.f[h / 13 | 0]) M.push([a, { z: 'f' }]); for (let i = 0; i < 8; i++) { const c = s.t[i]; if (a.z === 't' && a.i === i) continue; if (c.length) { if (fits(h, c[c.length - 1]) && g.length <= (cells + 1) * 2 ** empties) M.push([a, { z: 't', i }]); } else if (i === e0 && !(a.z === 't' && a.j === 0) && g.length <= (cells + 1) * 2 ** (empties - 1)) M.push([a, { z: 't', i }]); } if (g.length === 1 && a.z === 't' && hole >= 0) M.push([a, { z: 'c', i: hole }]); };
    s.c.forEach((c, i) => { if (c !== null) each([c], { z: 'c', i }); }); s.t.forEach((c, i) => { for (let j = c.length - 1; j >= 0; j--) { if (j < c.length - 1 && !fits(c[j + 1], c[j])) break; each(c.slice(j), { z: 't', i, j }); } }); return M;
  }
  // a card can always go home once no smaller card of the other colour is still waiting for it
  const safe = s => { for (const [a, to] of options(s)) if (to.z === 'f') { const c = a.z === 'c' ? s.c[a.i] : s.t[a.i][a.j], r = c % 13, o = red(c) ? [0, 3] : [1, 2]; if (r < 2 || o.every(k => s.f[k] >= r)) return [a, to]; } return null; };
  function solve(S, ms = 1500, tight = 0) {
    const end = performance.now() + ms, s0 = { t: S.t.map(c => c.slice()), c: S.c.slice(), f: S.f.slice() }, seen = new Set([key(s0)]), heap = []; let n = 0;
    const push = x => { let i = heap.push(x) - 1; while (i) { const p = i - 1 >> 1; if (heap[p].v <= x.v) break; heap[i] = heap[p]; i = p; } heap[i] = x; }, pop = () => { const r = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].v < heap[k].v) k++; if (heap[k].v >= x.v) break; heap[i] = heap[k]; i = k; } heap[i] = x; } return r; };
    push({ s: s0, v: cost(s0), up: null, m: null, d: 0 });
    while (heap.length) {
      const x = pop(); if ((++n & 63) === 0 && performance.now() > end) return null; if (x.s.f.every(k => k === 13)) { const path = []; for (let q = x; q.up; q = q.up) path.unshift(q.m); solve.n = n; return path; }
      const sf = safe(x.s); for (const m of sf ? [sf] : options(x.s)) { const t = step(x.s, ...m), k = key(t); if (seen.has(k)) continue; seen.add(k); push({ s: t, v: cost(t) + (x.d + 1) * (.08 + tight), up: x, m, d: x.d + 1 }); }
    } return null;
  }
  return { solve, step };
})();

/* Spider: the same kind of search. A column is {a: cards, up: face-up count, v: how promising it looks}. */
const Weaver = (() => {
  const rk = c => c % 13; let n = 1; const su = c => n === 1 ? 0 : (c / 13 | 0) % n;
  const col = (a, up) => { const len = a.length, dn = len - up; let v = 0; if (!len) v = 24; else { v -= dn * 9; if (!dn) v += rk(a[0]) === 12 ? 9 : 3; let q = 1; for (let k = dn + 1; k < len; k++) { if (rk(a[k - 1]) === rk(a[k]) + 1) { if (su(a[k - 1]) === su(a[k])) { v += 2.5 + q * .55; q++; } else { v += .6; q = 1; } } else { v -= 3.2 + rk(a[k]) * .12; q = 1; } } } return { a, up, v, k: String.fromCharCode(...a.map(c => su(c) * 13 + rk(c) + 48), 40 + up) }; };
  const shed = c => { const { a, up } = c, j = a.length - 13; if (j < 0 || j < a.length - up || rk(a[j]) !== 12) return null; for (let k = j; k < a.length - 1; k++) if (rk(a[k]) !== rk(a[k + 1]) + 1 || su(a[k]) !== su(a[k + 1])) return null; const b = a.slice(0, j); return col(b, Math.max(up - 13, b.length ? 1 : 0)); };
  const cut = (c, j) => { const b = c.a.slice(0, j), u = c.up - (c.a.length - j); return col(b, b.length ? Math.max(1, u) : 0); };
  // Work through the game one deal at a time. At each step keep only the most promising tables, and also
  // look at each of them as it would be after the next deal, so the best of those start the next stage.
  function solve(S, ms = 4000, wide = 90) {
    n = S.n; const end = performance.now() + ms, sum = t => { let v = 0; for (const c of t) v += c.v; return v; }, key = t => t.map(c => c.k).sort().join('|'), way = x => { const p = []; for (let q = x; q.up; q = q.up) p.unshift(q.m); return p; };
    const settle = (t, i, done) => { const h = shed(t[i]); if (h) { t[i] = h; return done + 1; } return done; };
    let front = [{ t: S.t.map((a, i) => col(a, S.up[i])), done: S.done.length, up: null, m: null }]; if (front[0].done === 8) return [];
    for (let left = S.st.length; left >= 0; left -= 10) {
      const seen = new Set(front.map(x => key(x.t))); let after = [];
      for (let step = 0; step < 90 && front.length; step++) {
        const next = [];
        for (const x of front) {
          if (performance.now() > end) return null; let hole = -1; for (let i = 0; i < 10; i++) if (!x.t[i].a.length) { hole = i; break; }
          if (left && hole < 0) { const t = x.t.slice(); let done = x.done; for (let i = 0; i < 10; i++) { const c = t[i]; t[i] = col(c.a.concat(S.st[left - 1 - i]), c.up + 1); done = settle(t, i, done); } after.push({ t, done, up: x, m: 'deal', v: sum(t) + done * 120 }); }
          for (let i = 0; i < 10; i++) { const A = x.t[i].a, lo = A.length - x.t[i].up; for (let j = A.length - 1; j >= lo && j >= 0; j--) {
            if (j < A.length - 1 && (rk(A[j]) !== rk(A[j + 1]) + 1 || su(A[j]) !== su(A[j + 1]))) break;
            for (let k = 0; k < 10; k++) { if (k === i) continue; const B = x.t[k].a; if (B.length ? rk(B[B.length - 1]) !== rk(A[j]) + 1 : k !== hole || j === 0) continue; const t = x.t.slice(); t[i] = cut(x.t[i], j); t[k] = col(B.concat(A.slice(j)), x.t[k].up + A.length - j); const done = settle(t, k, x.done), q = key(t); if (seen.has(q)) continue; seen.add(q); const y = { t, done, up: x, m: [{ i, j }, k], v: sum(t) + done * 120 }; if (done === 8) return way(y); next.push(y); }
          } }
        }
        next.sort((a, b) => b.v - a.v); front = next.slice(0, wide); if (after.length > wide * 4) { after.sort((a, b) => b.v - a.v); after.length = wide; }
      }
      after.sort((a, b) => b.v - a.v); const got = new Set(); front = after.filter(x => { const k = key(x.t); if (got.has(k)) return false; got.add(k); return true; }).slice(0, wide); const w = front.find(x => x.done === 8); if (w) return way(w);
    } return null;
  }
  return { solve };
})();

/* Klondike: the same step-by-step search, knowing every card. Used for hints and to deal games that can be won. */
const Patience = (() => {
  const rk = c => c % 13, st = c => c / 13 | 0, red = c => c > 12 && c < 39;
  const col = (a, up) => { const dn = a.length - up; let v = -dn * 6 - (dn ? dn * dn * .6 : 0); if (!a.length) v = 5; else if (!dn && rk(a[0]) === 12) v = 6; for (let k = 0; k < dn; k++) if (rk(a[k]) < 3) v -= (3 - rk(a[k])) * 2.2; return { a, up, v, k: String.fromCharCode(...a.map(c => c + 48), 40 + up) }; };
  const cut = (c, j) => { const b = c.a.slice(0, j), u = c.up - (c.a.length - j); return col(b, b.length ? Math.max(1, u) : 0); };
  function solve(S, ms = 2500, wide = 60) {
    const end = performance.now() + ms, home = f => f[0] + f[1] + f[2] + f[3]; let front = [{ t: S.t.map((a, i) => col(a, S.up[i])), f: S.f.map(x => x.length ?? x), w: [...S.wa, ...S.st.slice().reverse()], p: S.wa.length, up: null, m: null, r: 0 }];
    const rate = x => { let v = home(x.f) * 5.2 - x.w.length * .9 - (Math.max(...x.f) - Math.min(...x.f)) * 1.5 - x.r * .25; for (const c of x.t) v += c.v; return v; }, key = x => x.t.map(c => c.k).sort().join('|') + x.w.length + ',' + (S.n === 3 ? x.p : 0) + ',' + x.f, seen = new Set([key(front[0])]);
    for (let step = 0; step < 220 && front.length; step++) {
      const next = [];
      for (const x of front) {
        if (performance.now() > end) return null; const add = (t, f, w, p, m, r) => { const y = { t, f, w, p, up: x, m, r }, k = key(y); if (seen.has(k)) return; seen.add(k); y.v = rate(y); next.push(y); }, put = (f, c) => { const g = f.slice(); g[st(c)]++; return g; };
        let sure = false; for (let i = 0; i < 7 && !sure; i++) { const c = x.t[i], h = c.a[c.a.length - 1]; if (h !== undefined && rk(h) === x.f[st(h)] && (rk(h) < 2 || (red(h) ? [0, 3] : [1, 2]).every(k => x.f[k] >= rk(h)))) { const t = x.t.slice(); t[i] = cut(c, c.a.length - 1); add(t, put(x.f, h), x.w, x.p, [{ z: 't', i, j: c.a.length - 1 }, { z: 'f' }], x.r); sure = true; } } if (sure) continue;
        const hole = x.t.findIndex(c => !c.a.length), land = (h, j0) => { const o = []; for (let k = 0; k < 7; k++) { const B = x.t[k].a; if (B.length ? red(B[B.length - 1]) !== red(h) && rk(B[B.length - 1]) === rk(h) + 1 : k === hole && rk(h) === 12 && j0 !== 0) o.push(k); } return o; };
        for (let i = 0; i < 7; i++) { const A = x.t[i].a, lo = A.length - x.t[i].up; if (!A.length) continue; const h = A[A.length - 1]; if (rk(h) === x.f[st(h)]) { const t = x.t.slice(); t[i] = cut(x.t[i], A.length - 1); add(t, put(x.f, h), x.w, x.p, [{ z: 't', i, j: A.length - 1 }, { z: 'f' }], x.r); } for (let j = lo; j < A.length; j++) { if (j > lo && !(rk(A[j - 1]) === x.f[st(A[j - 1])])) continue; for (const k of land(A[j], j)) if (k !== i) { const t = x.t.slice(); t[i] = cut(x.t[i], j); t[k] = col(x.t[k].a.concat(A.slice(j)), x.t[k].up + A.length - j); add(t, x.f, x.w, x.p, [{ z: 't', i, j }, { z: 't', i: k }], x.r); } } }
        const L = x.w.length, reach = new Map(); if (x.p) reach.set(x.p - 1, 0); for (let q = x.p, r = 0; q < L;) { q = Math.min(L, q + S.n); if (!reach.has(q - 1)) reach.set(q - 1, r); } for (let q = 0; q < L;) { q = Math.min(L, q + S.n); if (!reach.has(q - 1)) reach.set(q - 1, 1); }
        for (const [q, r] of reach) { const h = x.w[q], w = x.w.slice(0, q).concat(x.w.slice(q + 1)); if (rk(h) === x.f[st(h)]) add(x.t, put(x.f, h), w, q, [{ z: 'w', c: h }, { z: 'f' }], x.r + r); for (const k of land(h)) { const t = x.t.slice(); t[k] = col(x.t[k].a.concat(h), x.t[k].up + 1); add(t, x.f, w, q, [{ z: 'w', c: h }, { z: 't', i: k }], x.r + r); } }
      }
      const won = next.find(y => home(y.f) === 52 || (!y.w.length && y.t.every(c => c.a.length === c.up))); if (won) { const p = []; for (let q = won; q.up; q = q.up) p.unshift(q.m); return p; }
      next.sort((a, b) => b.v - a.v); front = next.slice(0, wide);
    } return null;
  }
  return { solve };
})();

/* Go: tree search with quick games played out to the end, where those games answer captures, atari and
   the common three-by-three shapes sensibly instead of at random. Points are on a board with a border; 1 is black, 2 is white, 3 the edge. */
const GoMind = (() => {
  let n = 0, W, SZ, B, head, nxt, cnt, pl, ls, lq, emp, epos, ne, ko, D4, D8, P3, rx = 88172645, cap = 0;
  const R = k => { rx ^= rx << 13; rx ^= rx >>> 17; rx ^= rx << 5; return (rx >>> 0) % k; }, at = i => (i / n | 0) * W + W + 1 + i % n, un = p => ((p / W | 0) - 1) * n + p % W - 1;
  function size(k) { if (n === k) return; n = k; W = n + 2; SZ = W * W; B = new Uint8Array(SZ); head = new Int16Array(SZ); nxt = new Int16Array(SZ); cnt = new Int16Array(SZ); pl = new Int32Array(SZ); ls = new Int32Array(SZ); lq = new Int32Array(SZ); emp = new Int16Array(SZ); epos = new Int16Array(SZ); D4 = [1, -1, W, -W]; D8 = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]; if (!P3) P3 = shapes(); }
  // the shapes worth answering near the last move: hane, cuts and edge moves, in every rotation and both colours
  function shapes() {
    const T = new Uint8Array(65536), pats = ['XOX...???', 'XO....?.?', 'XO?X..x.?', '.O.X.....', 'XO?O.o?o?', 'XO?O.X???', '?X?O.Oooo', 'OX?o.O???', 'X.?O.?   ', 'OX?X.O   ', '?X?x.O   ', '?XOx.x   ', '?OXX.O   '];
    const kinds = { X: [1], O: [2], '.': [0], ' ': [3], '?': [0, 1, 2, 3], x: [0, 2, 3], o: [0, 1, 3] }, rot = s => [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => s[i]).join(''), flip = s => s.slice(6) + s.slice(3, 6) + s.slice(0, 3), swap = s => s.replace(/[XOxo]/g, c => ({ X: 'O', O: 'X', x: 'o', o: 'x' }[c]));
    const all = new Set(); for (const p of pats) for (let q of [p, swap(p)]) for (let f = 0; f < 2; f++, q = flip(q)) for (let r = 0; r < 4; r++, q = rot(q)) all.add(q);
    for (const p of all) { const go = (k, code, sh) => { if (k === 9) { T[code] = 1; return; } if (k === 4) return go(5, code, sh); for (const v of kinds[p[k]]) go(k + 1, code | v << sh, sh + 2); }; go(0, 0, 0); } return T;
  }
  const code = p => { let c = 0; for (let k = 0; k < 8; k++) c |= B[p + D8[k]] << k * 2; return c; };
  const atari = h => pl[h] * lq[h] === ls[h] * ls[h], lib = h => ls[h] / pl[h];
  function load(b, kn, k0) { size(kn); B.fill(3); ne = 0; ko = 0; cap = 0; for (let i = 0; i < n * n; i++) { const p = at(i); B[p] = 0; epos[p] = ne; emp[ne++] = p; } for (let i = 0; i < n * n; i++) if (b[i]) put(at(i), b[i] > 0 ? 1 : 2, true); ko = k0 >= 0 ? at(k0) : 0; }
  let sv = null; const keep = () => { sv = [B, head, nxt, cnt, pl, ls, lq, emp, epos].map(a => a.slice()); sv.ne = ne; sv.ko = ko; }, back = () => { B.set(sv[0]); head.set(sv[1]); nxt.set(sv[2]); cnt.set(sv[3]); pl.set(sv[4]); ls.set(sv[5]); lq.set(sv[6]); emp.set(sv[7]); epos.set(sv[8]); ne = sv.ne; ko = sv.ko; cap = 0; };
  function put(p, c, quiet) { // place a stone and take what it captures
    const e = epos[p], l = emp[--ne]; emp[e] = l; epos[l] = e; B[p] = c; head[p] = p; nxt[p] = p; cnt[p] = 1; let a = 0, s = 0, q2 = 0;
    for (let k = 0; k < 4; k++) { const q = p + D4[k], v = B[q]; if (!v) { a++; s += q; q2 += q * q; } else if (v < 3) { const h = head[q]; pl[h]--; ls[h] -= p; lq[h] -= p * p; } } pl[p] = a; ls[p] = s; lq[p] = q2;
    let H = p; for (let k = 0; k < 4; k++) { const q = p + D4[k]; if (B[q] === c && head[q] !== H) { let x = head[q], y = H; if (cnt[x] < cnt[y]) { const t = x; x = y; y = t; } let z = y; do { head[z] = x; z = nxt[z]; } while (z !== y); const t = nxt[x]; nxt[x] = nxt[y]; nxt[y] = t; cnt[x] += cnt[y]; pl[x] += pl[y]; ls[x] += ls[y]; lq[x] += lq[y]; H = x; } }
    let got = 0, spot = 0; ko = 0; if (!quiet) for (let k = 0; k < 4; k++) { const q = p + D4[k]; if (B[q] === 3 - c && pl[head[q]] === 0) { got += cnt[head[q]]; spot = q; lift(q); } }
    if (got === 1 && cnt[H] === 1 && pl[H] === 1) ko = spot; cap += c === 1 ? got : -got; return got;
  }
  function lift(p) { let z = p; do { B[z] = 0; epos[z] = ne; emp[ne++] = z; for (let k = 0; k < 4; k++) { const q = z + D4[k]; if (B[q] === 1 || B[q] === 2) { const h = head[q]; pl[h]++; ls[h] += z; lq[h] += z * z; } } z = nxt[z]; } while (z !== p); }
  function can(p, c) { if (B[p] || p === ko) return false; for (let k = 0; k < 4; k++) { const q = p + D4[k], v = B[q]; if (!v) return true; if (v === 3) continue; if ((v === c) !== atari(head[q])) return true; } return false; }
  function eye(p, c) { for (let k = 0; k < 4; k++) { const v = B[p + D4[k]]; if (v !== c && v !== 3) return false; } let bad = 0, edge = 0; for (const d of [0, 2, 5, 7]) { const v = B[p + D8[d]]; if (v === 3) edge = 1; else if (v === 3 - c) bad++; } return bad + edge < 2; }
  // how many breathing spaces a stone at p would have, counting up to three
  function room(p, c) { let r = 0, a = 0, b = 0; const see = q => { if (q !== p && q !== a && q !== b) { r++; if (!a) a = q; else b = q; } }; for (let k = 0; k < 4 && r < 3; k++) { const q = p + D4[k], v = B[q]; if (!v) see(q); else if (v === 3 - c) { if (atari(head[q])) see(q); } else if (v === c) { const h = head[q]; if (atari(h)) continue; let z = h, m = 0; do { for (let j = 0; j < 4 && r < 3; j++) if (!B[z + D4[j]]) see(z + D4[j]); z = nxt[z]; } while (z !== h && r < 3 && ++m < 40); } } return r; }
  // moves that settle an atari on the chain at q, for player c
  const fix = []; function settle(q, c) { const h = head[q]; if (!atari(h)) return; const l = lib(h); if (B[q] !== c) { if (can(l, c)) fix.push(l); return; } let z = h, m = 0; do { for (let k = 0; k < 4; k++) { const x = z + D4[k]; if (B[x] === 3 - c && atari(head[x])) { const y = lib(head[x]); if (can(y, c)) fix.push(y); } } z = nxt[z]; } while (z !== h && ++m < 30); if (can(l, c) && room(l, c) > 1) fix.push(l); }
  const near = []; let amaf, order;
  function play(p, c) { put(p, c); if (!amaf[p]) amaf[p] = c; }
  function run(c, l1, l2) { // finish the game quickly; returns black's lead
    let pass = 0, lim = n * n * 2 + 20, big = n * n * .5;
    for (let t = 0; t < lim && pass < 2; t++, c = 3 - c) {
      let m = 0;
      if (l1 && R(10) < 9) { fix.length = 0; if (B[l1]) settle(l1, c); for (let k = 0; k < 4; k++) { const q = l1 + D4[k]; if (B[q] === c) settle(q, c); } if (l2 && !fix.length && B[l2] && B[l2] < 3) settle(l2, c); if (fix.length) m = fix[R(fix.length)]; }
      if (!m && l1 && R(20) < 19) { near.length = 0; for (let k = 0; k < 8; k++) { const p = l1 + D8[k]; if (!B[p] && P3[code(p)] && can(p, c) && room(p, c) > 1) near.push(p); } if (near.length) m = near[R(near.length)]; else if (l2) { for (let k = 0; k < 8; k++) { const p = l2 + D8[k]; if (!B[p] && P3[code(p)] && can(p, c) && room(p, c) > 1) near.push(p); } if (near.length) m = near[R(near.length)]; } }
      if (!m) for (let k = ne, s = ne ? R(ne) : 0; k > 0; k--, s++) { if (s >= ne) s = 0; const p = emp[s]; if (!can(p, c) || eye(p, c)) continue; if (R(10) < 9 && room(p, c) < 2) { let ok = false; for (let j = 0; j < 4; j++) { const q = p + D4[j]; if (B[q] === 3 - c && atari(head[q]) && cnt[head[q]] > 1) ok = true; } if (!ok) continue; } m = p; break; }
      l2 = l1; if (m) { pass = 0; play(m, c); l1 = m; if (cap > big || cap < -big) return cap * 2; } else { pass++; l1 = 0; ko = 0; }
    }
    return area();
  }
  let owner = null; function area() { let d = 0; for (let y = 1; y <= n; y++) for (let x = 1; x <= n; x++) { const p = y * W + x; let v = B[p]; if (!v) { let a = 0; for (let k = 0; k < 4; k++) { const q = B[p + D4[k]]; if (q === 1) a |= 1; else if (q === 2) a |= 2; } v = a === 3 ? 0 : a; } if (v === 1) d++; else if (v === 2) d--; if (owner && v) owner[(y - 1) * n + x - 1] += v === 1 ? 1 : -1; } return d; }
  const kid = p => ({ m: p, n: 0, w: 0, rn: 0, rw: 0, pn: 10, pw: 5, k: null });
  function grow(node, c, l1) { // list the moves from here, with a first guess at how good each is
    const r = []; for (let i = 0; i < ne; i++) { const p = emp[i]; if (!can(p, c) || eye(p, c)) continue; const q = kid(p), rm = room(p, c); let y = Math.min(p / W | 0, n + 1 - (p / W | 0)), x = Math.min(p % W, n + 1 - p % W), ln = Math.min(x, y);
      let take = 0, save = 0, hit = 0; for (let k = 0; k < 4; k++) { const z = p + D4[k], v = B[z]; if (v === 3 - c) { const h = head[z]; if (atari(h)) take = Math.max(take, cnt[h]); else hit++; } else if (v === c && atari(head[z])) save = Math.max(save, cnt[head[z]]); }
      if (take) { const b = take > 1 ? 25 : 12; q.pn += b; q.pw += b; } if (save && rm > 1) { const b = save > 1 ? 22 : 10; q.pn += b; q.pw += b; } if (rm < 2 && !take) q.pn += 14;
      if (P3[code(p)]) { q.pn += 8; q.pw += 8; }
      if (l1) { const a = Math.abs((p / W | 0) - (l1 / W | 0)), b = Math.abs(p % W - l1 % W), d = a + b + Math.max(a, b); if (d < 5) { const e = [0, 0, 16, 12, 7][d]; q.pn += e; q.pw += e; } }
      if (ln < 4) { let lone = true; for (let a = -2; a < 3 && lone; a++) for (let b = -2; b < 3; b++) { const X = p % W + b, Y = (p / W | 0) + a; if (X > 0 && Y > 0 && X <= n && Y <= n && B[Y * W + X]) { lone = false; break; } } if (lone) { if (ln < 3 && n > 9) continue; if (ln < 3) q.pn += ln === 1 ? 20 : 8; else { q.pn += 8; q.pw += 8; } } }
      r.push(q); } for (let i = r.length - 1; i > 0; i--) { const j = R(i + 1), t = r[i]; r[i] = r[j]; r[j] = t; } node.k = r;
  }
  const worth = q => { const v = q.n + q.pn, e = (q.w + q.pw) / v; if (!q.rn) return e; const b = q.rn / (q.rn + v + v * q.rn / 3000); return b * q.rw / q.rn + (1 - b) * e; };
  // search from board b (1 black, -1 white) with side s to move; stops after `games` games or `ms`
  function* hunt(b, kn, s, k0, last, { ms, games = 1e9, komi = 6.5 }) {
    rx = (Math.random() * 4e9 | 0) || 1; load(b, kn, k0); keep(); amaf = new Uint8Array(SZ); owner = new Float32Array(n * n); const me = s > 0 ? 1 : 2, top = kid(0), end = performance.now() + ms, l0 = last === null || last === undefined || last < 0 ? 0 : at(last); let slice = performance.now() + 14, g = 0; grow(top, me, l0);
    if (top.k.length) for (; g < games; g++) {
      if ((g & 15) === 0) { const t = performance.now(); if (t > end) break; if (t > slice) { yield; slice = performance.now() + 14; } }
      back(); amaf.fill(0); let c = me, node = top, l1 = l0, l2 = 0; const path = [top];
      while (node.k && node.k.length) { let q = null, bv = -1; for (const x of node.k) { const v = worth(x); if (v > bv) { bv = v; q = x; } } node = q; path.push(q); play(q.m, c); l2 = l1; l1 = q.m; c = 3 - c; if (!node.k && node.n >= (n > 9 ? 4 : 3)) { grow(node, c, l1); } }
      const bw = run(c, l1, l2) > komi ? 1 : 2;
      for (let i = 0, p = me; i < path.length; i++) { const x = path[i]; x.n++; if (i) { if (bw === p) x.w++; p = 3 - p; } const ks = x.k, mv = i ? p : me; if (ks) for (const y of ks) if (amaf[y.m] === mv) { y.rn++; if (bw === mv) y.rw++; } }
    }
    const own = owner; owner = null; for (let i = 0; i < own.length; i++) own[i] /= g || 1; const L = top.k.slice().sort((x, y) => y.n - x.n); GoMind.info = { games: g }; return { list: L.map(x => ({ m: un(x.m), n: x.n, w: x.n ? x.w / x.n : 0 })), own, games: g };
  }
  // who ends up with each point, from quick games
  function owners(b, kn, runs) { load(b, kn, -1); keep(); amaf = new Uint8Array(SZ); owner = new Float32Array(n * n); for (let r = 0; r < runs; r++) { back(); run(r % 2 ? 1 : 2, 0, 0); } const o = owner; owner = null; return o.map(v => v / runs); }
  return { hunt, owners, speed: (b, kn, k) => { load(b, kn, -1); keep(); amaf = new Uint8Array(SZ); const t = performance.now(); for (let r = 0; r < k; r++) { back(); run(1, 0, 0); } return Math.round(k / (performance.now() - t) * 1000); }, _t: { load, put, can, get B() { return B; }, at, un, P3: () => P3, head: () => head, lib, atari, chk() { // libraries agree with a slow count
    for (let p = 0; p < SZ; p++) if (B[p] === 1 || B[p] === 2) { const h = head[p], L = []; let z = h; do { for (const d of D4) if (!B[z + d]) L.push(z + d); z = nxt[z]; } while (z !== h); if (pl[h] !== L.length || ls[h] !== L.reduce((a, x) => a + x, 0) || !L.length || atari(h) !== (new Set(L).size === 1)) return false; } return true; } } };
})();

/* Gomoku: alpha-beta search that keeps count of every line of five squares as stones go down, follows forced
   replies for free and plays runs of fours out to the end before judging a position. */
const Five = (() => {
  const N = 15, A = N * N, WIN = 1e6, wins = [], at = Array.from({ length: A }, () => []), close = [], PT = [0, 1, 7, 42, 210, 0], MV = [1, 9, 60, 420, 1e5, 0], DF = [0, 7, 48, 330, 2e4, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [a, c] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const X = x + a * 4, Y = y + c * 4; if (X < N && Y < N && Y >= 0) { const w = [0, 1, 2, 3, 4].map(k => (y + c * k) * N + x + a * k), n = wins.push(w) - 1; w.forEach(i => at[i].push(n)); } }
  for (let i = 0; i < A; i++) { const r = []; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) { const X = i % N + x, Y = (i / N | 0) + y; if ((x || y) && X >= 0 && Y >= 0 && X < N && Y < N) r.push(Y * N + X); } close.push(r); }
  const b = new Int8Array(A), near = new Uint8Array(A), cnt = [new Uint8Array(wins.length), new Uint8Array(wins.length)], big = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]]; let val = 0, h = 0, h2 = 0, stop = 0, nodes = 0;
  let zs = 12345; const zr = () => (zs = Math.imul(zs ^ zs >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) ^ zs >>> 13, Z = Array.from({ length: A * 2 }, zr), Z2 = Array.from({ length: A * 2 }, zr), M = 1 << 17, tk = new Int32Array(M), tv = new Int32Array(M), td = new Int8Array(M), tf = new Int8Array(M), tm = new Int16Array(M);
  function put(i, s, on) { const p = s > 0 ? 0 : 1, C = cnt[p], O = cnt[1 - p], g = s > 0 ? 1 : -1; for (const w of at[i]) { const c = C[w], o = O[w], c2 = c + on; if (!o) { val += g * (PT[c2] - PT[c]); big[p][c]--; big[p][c2]++; } if (!c && on > 0 && o) { val += g * PT[o]; big[1 - p][o]--; } if (!c2 && on < 0 && o) { val -= g * PT[o]; big[1 - p][o]++; } C[w] = c2; } b[i] = on > 0 ? s : 0; for (const q of close[i]) near[q] += on; h ^= Z[i * 2 + p]; h2 ^= Z2[i * 2 + p]; }
  function load(S) { b.fill(0); near.fill(0); cnt[0].fill(0); cnt[1].fill(0); big[0].fill(0); big[1].fill(0); val = h = h2 = 0; S.forEach((v, i) => { if (v) put(i, v, 1); }); }
  // empty squares of the lines where player p already has k stones and the other has none
  function gaps(p, k) { const r = [], C = cnt[p], O = cnt[1 - p]; for (let w = 0; w < wins.length; w++) if (C[w] === k && !O[w]) for (const i of wins[w]) if (!b[i] && !r.includes(i)) r.push(i); return r; }
  const rank = (i, p) => { let v = 0; const C = cnt[p], O = cnt[1 - p]; for (const w of at[i]) { const c = C[w], o = O[w]; if (!o) v += MV[c]; if (!c) v += DF[o]; } return v; };
  function search(d, a, z, s, ply, q) {
    if ((++nodes & 255) === 0 && performance.now() > stop) throw 0; const p = s > 0 ? 0 : 1;
    if (big[p][4] > 0) return WIN - ply;
    if (big[1 - p][4] > 0) { const g = gaps(1 - p, 4); if (g.length > 1) return ply + 1 - WIN; if (ply > 60) return 0; put(g[0], s, 1); let v; try { v = -search(d, -z, -a, -s, ply + 1, q); } finally { put(g[0], s, -1); } return v; }
    if (d <= 0) { const st = val * s + 14; if (st >= z) return st; if (q > 0 && big[p][3] > 0) for (const i of gaps(p, 3)) { put(i, s, 1); let v; try { v = -search(0, -z, -a, -s, ply + 1, q - 1); } finally { put(i, s, -1); } if (v > WIN / 2) return v; } return st; }
    const k = (h ^ (s > 0 ? 0 : 0x5bd1e995)) & M - 1; let first = -1; if (tk[k] === h2 && td[k]) { first = tm[k]; if (td[k] >= d && ply) { const v = tv[k]; if (tf[k] === 0 || (tf[k] === 1 && v >= z) || (tf[k] === 2 && v <= a)) return v; } }
    const L = []; for (let i = 0; i < A; i++) if (!b[i] && near[i]) L.push(i === first ? 1e9 : rank(i, p) * 256 + i); L.sort((x, y) => y - x); if (!L.length) return 0; const lim = Math.min(L.length, ply < 2 ? 16 : 11); let best = -1e9, bm = -1, a0 = a;
    for (let j = 0; j < lim; j++) { const i = L[j] === 1e9 ? first : L[j] & 255; put(i, s, 1); let v; try { v = j ? -search(d - 1, -a - 1, -a, -s, ply + 1, q) : -search(d - 1, -z, -a, -s, ply + 1, q); if (j && v > a && v < z) v = -search(d - 1, -z, -a, -s, ply + 1, q); } finally { put(i, s, -1); } if (v > best) { best = v; bm = i; } if (v > a) a = v; if (a >= z) break; }
    tk[k] = h2; tv[k] = best; td[k] = d; tf[k] = best >= z ? 1 : best <= a0 ? 2 : 0; tm[k] = bm; return best;
  }
  function best(S, s, { ms = 1000, depth = 30, fours = 5 } = {}) {
    load(S); td.fill(0); const p = s > 0 ? 0 : 1; stop = performance.now() + ms; const t1 = stop - ms * .5; nodes = 0; best.info = { depth: 0, score: 0 }; if (big[p][4]) { best.info.score = WIN; return gaps(p, 4)[0]; }
    let L = []; for (let i = 0; i < A; i++) if (!b[i] && near[i]) L.push([rank(i, p) + Math.random() * 6, i]); if (!L.length) return 112; L.sort((x, y) => y[0] - x[0]); L = big[1 - p][4] ? [[0, gaps(1 - p, 4)[0]]] : L.slice(0, 24); let m = L[0][1]; if (L.length === 1) ms = Math.min(ms, 150), stop = performance.now() + ms;
    try { for (let d = 1; d <= depth; d++) { let a = -1e9; const sc = []; for (const [, i] of L) { put(i, s, 1); let v; try { v = sc.length ? -search(d - 1, -a - 1, -a, -s, 1, fours) : -search(d - 1, -1e9, 1e9, -s, 1, fours); if (sc.length && v > a) v = -search(d - 1, -1e9, -a, -s, 1, fours); } finally { put(i, s, -1); } sc.push([v, i]); if (v > a) { a = v; if (d > 1 || sc.length === L.length) { m = i; best.info.score = v; } } } sc.sort((x, y) => y[0] - x[0]); L = sc; m = sc[0][1]; best.info = { depth: d, score: sc[0][0], nodes }; if (Math.abs(sc[0][0]) > WIN / 2 || performance.now() > t1) break; } } catch (e) { if (e !== 0) throw e; } return m;
  }
  return { best, load, get val() { return val; }, big, _put: put };
})();

/* Reversi: alpha-beta search on a bordered board, judging corners, safe edges and freedom to move, and playing the ending out exactly. */
const Rev = (() => {
  const B = new Int8Array(100), DR = [1, -1, 10, -10, 9, 11, -9, -11], CO = [11, 18, 81, 88], at = i => (i >> 3) * 10 + 11 + (i & 7), un = p => ((p / 10 | 0) - 1) * 8 + p % 10 - 1, SQ = Array.from({ length: 64 }, (_, i) => at(i)), PR = new Int16Array(100);
  [100, -25, 12, 6, 6, 12, -25, 100, -25, -60, -4, -3, -3, -4, -60, -25, 12, -4, 2, 1, 1, 2, -4, 12, 6, -3, 1, 0, 0, 1, -3, 6].forEach((v, i) => { PR[at(i)] = v; PR[at(63 - i)] = v; });
  let zs = 777; const zr = () => (zs = Math.imul(zs ^ zs >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) ^ zs >>> 13, KP = Array.from({ length: 200 }, zr), KQ = Array.from({ length: 200 }, zr), FP = KP.map((v, i) => v ^ KP[(i + 100) % 200]), FQ = KQ.map((v, i) => v ^ KQ[(i + 100) % 200]), M = 1 << 17, tk = new Int32Array(M), tv = new Int32Array(M), td = new Int8Array(M), tf = new Int8Array(M), tm = new Int8Array(M); // KP, KQ: a number for each square and colour. FP, FQ: what changes when a disc turns over
  const key = (p, s) => { const k = s > 0 ? p : p + 100; h ^= KP[k]; h2 ^= KQ[k]; };
  const st = new Int16Array(4096); let sp = 0, h = 0, h2 = 0, empty = 0, stop = 0, nodes = 0;
  // put a disc down and turn what it traps. Returns how many turned (0: not allowed)
  function put(p, s) { let n = 0; for (let k = 0; k < 8; k++) { const d = DR[k]; let q = p + d; if (B[q] !== -s) continue; do q += d; while (B[q] === -s); if (B[q] !== s) continue; for (q -= d; q !== p; q -= d) { B[q] = s; st[sp++] = q; h ^= FP[q]; h2 ^= FQ[q]; n++; } } if (n) { B[p] = s; empty--; key(p, s); } return n; }
  function back(p, s, n) { B[p] = 0; empty++; key(p, s); while (n--) { const q = st[--sp]; B[q] = -s; h ^= FP[q]; h2 ^= FQ[q]; } }
  const can = (p, s) => { if (B[p]) return false; for (let k = 0; k < 8; k++) { const d = DR[k]; let q = p + d; if (B[q] !== -s) continue; do q += d; while (B[q] === -s); if (B[q] === s) return true; } return false; };
  const freedom = s => { let n = 0; for (let i = 0; i < 64; i++) if (!B[SQ[i]] && can(SQ[i], s)) n++; return n; };
  function rate(s) {
    let v = 0, open = 0, mine = 0, hers = 0; for (let i = 0; i < 64; i++) { const p = SQ[i], c = B[p]; if (c) { if (c === s) mine++; else hers++; for (let k = 0; k < 8; k++) if (!B[p + DR[k]]) { open -= c === s ? 1 : -1; break; } } }
    const a = freedom(s), b = freedom(-s); v += (a - b) * (empty > 20 ? 14 : 10) + open * (empty > 30 ? 7 : 5);
    for (const [c, x, y, d] of [[11, 1, 10, 11], [18, -1, 10, 9], [81, 1, -10, -9], [88, -1, -10, -11]]) { const q = B[c]; if (!q) { if (B[c + d]) v -= B[c + d] === s ? 45 : -45; if (B[c + x]) v -= B[c + x] === s ? 18 : -18; if (B[c + y]) v -= B[c + y] === s ? 18 : -18; } else { const g = q === s ? 1 : -1; v += 110 * g; for (const e of [x, y]) for (let p = c + e, n = 0; n < 6 && B[p] === q; n++, p += e) v += 14 * g; } }
    return empty < 14 ? v + (mine - hers) * (14 - empty) : v;
  }
  function search(d, a, z, s, passed) {
    if ((++nodes & 511) === 0 && performance.now() > stop) throw 0; if (!empty) return total(s); if (d <= 0) return rate(s);
    const k = (h ^ (s > 0 ? 0 : 0x5bd1e995)) & M - 1, key = h2 ^ (s > 0 ? 0 : 0x1b873593); let first = 0; if (td[k] && tk[k] === key) { first = tm[k]; if (td[k] >= d) { const v = tv[k]; if (tf[k] === 0 || (tf[k] === 1 && v >= z) || (tf[k] === 2 && v <= a)) return v; } }
    const L = []; for (let i = 0; i < 64; i++) { const p = SQ[i]; if (B[p]) continue; const n = put(p, s); if (!n) continue; const v = p === first ? 1e6 : d > 2 ? PR[p] * 2 - freedom(-s) * 16 : PR[p]; back(p, s, n); L.push((v + 2e6) * 128 + p); } if (!L.length) return passed ? total(s) : -search(d, -z, -a, -s, true); L.sort((x, y) => y - x);
    let best = -1e9, bm = 0; const a0 = a; for (let j = 0; j < L.length; j++) { const p = L[j] % 128, n = put(p, s); let v; try { v = j ? -search(d - 1, -a - 1, -a, -s, false) : -search(d - 1, -z, -a, -s, false); if (j && v > a && v < z) v = -search(d - 1, -z, -a, -s, false); } finally { back(p, s, n); } if (v > best) { best = v; bm = p; } if (v > a) a = v; if (a >= z) break; }
    tk[k] = key; tv[k] = best; td[k] = d; tf[k] = best >= z ? 1 : best <= a0 ? 2 : 0; tm[k] = bm; return best;
  }
  const total = s => { let n = 0; for (let i = 0; i < 64; i++) n += B[SQ[i]]; n *= s; return n * 1000 + (n ? Math.sign(n) * 5000 : 0); };
  function best(S, s, { ms = 900, depth = 60 } = {}) {
    B.fill(9); h = h2 = sp = 0; empty = 64; for (let i = 0; i < 64; i++) { const p = SQ[i]; B[p] = S[i]; if (S[i]) { empty--; key(p, S[i]); } } td.fill(0); nodes = 0; stop = performance.now() + ms; const t1 = stop - ms * .55; let L = SQ.filter(p => can(p, s)).map(p => [PR[p] + Math.random() * 3, p]); if (!L.length) return null; L.sort((x, y) => y[0] - x[0]); let m = L[0][1]; best.info = { depth: 0, score: 0 };
    try { for (let d = 1; d <= Math.min(depth, empty); d++) { let a = -1e9; const sc = []; for (const [, p] of L) { const n = put(p, s); let v; try { v = sc.length ? -search(d - 1, -a - 1, -a, -s, false) : -search(d - 1, -1e9, 1e9, -s, false); if (sc.length && v > a) v = -search(d - 1, -1e9, -a, -s, false); } finally { back(p, s, n); } sc.push([v, p]); if (v > a) { a = v; if (d > 1) { m = p; best.info.score = v; } } } sc.sort((x, y) => y[0] - x[0]); L = sc; m = sc[0][1]; best.info = { depth: d, score: sc[0][0], nodes }; if (performance.now() > t1 && empty - d > 2) break; } } catch (e) { if (e !== 0) throw e; }
    return un(m);
  }
  return { best };
})();

/* Checkers: the same kind of search. Jumps are always followed to the end before a position is judged. */
const Draft = (() => {
  const B = new Int8Array(100), at = i => (i >> 3) * 10 + 11 + (i & 7), un = p => ((p / 10 | 0) - 1) * 8 + p % 10 - 1, SQ = []; for (let i = 0; i < 64; i++) if (((i & 7) + (i >> 3)) % 2 === 0) SQ.push(at(i));
  let zs = 4242; const zr = () => (zs = Math.imul(zs ^ zs >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) ^ zs >>> 13, Z = Array.from({ length: 500 }, zr), Y = Array.from({ length: 500 }, zr), M = 1 << 17, tk = new Int32Array(M), tv = new Int32Array(M), td = new Int8Array(M), tf = new Int8Array(M), tm = new Int32Array(M); let h = 0, h2 = 0, stop = 0, nodes = 0; const path = new Int32Array(300);
  const set = (p, v) => { const o = B[p]; if (o) { h ^= Z[p * 5 + o + 2]; h2 ^= Y[p * 5 + o + 2]; } B[p] = v; if (v) { h ^= Z[p * 5 + v + 2]; h2 ^= Y[p * 5 + v + 2]; } };
  // moves are [from, to, squares jumped...]
  function moves(s) { const J = [], Q = []; const hop = (f, p, v, took) => { let any = false; const ds = v === s ? 2 : 4; for (let k = 0; k < ds; k++) { const d = k < 2 ? s * (k ? 11 : 9) : -s * (k === 2 ? 9 : 11), m = p + d, t = m + d; if (B[m] === 9 || B[m] * s >= 0 || B[t] || took.includes(m)) continue; any = true; if (v === s && (s > 0 ? t > 80 : t < 20)) J.push([f, t, ...took, m]); else hop(f, t, v, [...took, m]); } if (!any && took.length) J.push([f, p, ...took]); };
    for (const p of SQ) { const v = B[p]; if (v * s <= 0) continue; B[p] = 0; hop(p, p, v, []); B[p] = v; if (J.length) continue; const ds = v === s ? 2 : 4; for (let k = 0; k < ds; k++) { const d = k < 2 ? s * (k ? 11 : 9) : -s * (k === 2 ? 9 : 11); if (!B[p + d]) Q.push([p, p + d]); } } return J.length ? J : Q; }
  const go = (m, u) => { const v = B[m[0]]; u.push(v); set(m[0], 0); for (let k = 2; k < m.length; k++) { u.push(B[m[k]]); set(m[k], 0); } set(m[1], (v === 1 && m[1] > 80) || (v === -1 && m[1] < 20) ? v * 2 : v); }, undo = (m, u) => { set(m[1], 0); for (let k = m.length - 1; k > 1; k--) set(m[k], u.pop()); set(m[0], u.pop()); };
  function rate(s) { let v = 0, a = 0, b = 0; for (const p of SQ) { const c = B[p]; if (!c) continue; const y = (p / 10 | 0) - 1, x = p % 10 - 1; if (c > 0) a += c; else b -= c; if (c === 1) v += 100 + [6, 0, 2, 5, 9, 16, 26, 0][y] + (x > 1 && x < 6 ? 3 : 0) + (B[p - 9] > 0 || B[p - 11] > 0 ? 3 : 0); else if (c === -1) v -= 100 + [0, 26, 16, 9, 5, 2, 0, 6][y] + (x > 1 && x < 6 ? 3 : 0) + (B[p + 9] < 0 && B[p + 9] > -9 || B[p + 11] < 0 ? 3 : 0); else v += Math.sign(c) * (152 - (Math.abs(x - 3.5) + Math.abs(y - 3.5)) * 3); } if (a !== b) v += (a - b) * 260 / (a + b); return v * s; } // when ahead, trades help
  function search(d, a, z, s, ply) {
    if ((++nodes & 255) === 0 && performance.now() > stop) throw 0; for (let k = ply - 2; k >= 0; k -= 2) if (path[k] === h2) return 0; path[ply] = h2;
    const L = moves(s); if (!L.length) return ply - 1e6; const jump = L[0].length > 2; if ((d <= 0 && !jump) || ply > 90) return rate(s) | 0;
    const k = (h ^ (s > 0 ? 0 : 0x5bd1e995)) & M - 1, key = h2 ^ (s > 0 ? 0 : 0x1b873593); let first = -1; if (td[k] && tk[k] === key) { first = tm[k]; if (td[k] > d) { const v = tv[k]; if (Math.abs(v) < 9e5 && (tf[k] === 0 || (tf[k] === 1 && v >= z) || (tf[k] === 2 && v <= a))) return v; } }
    if (L.length > 1) { const w = L.map(m => (m[0] * 100 + m[1] === first ? 1e5 : 0) + m.length * 50 + (B[m[0]] === s ? (s > 0 ? m[1] / 10 | 0 : 9 - (m[1] / 10 | 0)) : 0)), o = L.map((_, i) => i).sort((x, y) => w[y] - w[x]); L.splice(0, L.length, ...o.map(i => L[i])); }
    let best = -1e9, bm = 0; const a0 = a, u = [], nd = L.length === 1 ? d : d - 1; for (let j = 0; j < L.length; j++) { const m = L[j]; go(m, u); let v; try { v = j ? -search(nd, -a - 1, -a, -s, ply + 1) : -search(nd, -z, -a, -s, ply + 1); if (j && v > a && v < z) v = -search(nd, -z, -a, -s, ply + 1); } finally { undo(m, u); } if (v > best) { best = v; bm = m[0] * 100 + m[1]; } if (v > a) a = v; if (a >= z) break; }
    tk[k] = key; tv[k] = best; td[k] = Math.max(1, d + 1); tf[k] = best >= z ? 1 : best <= a0 ? 2 : 0; tm[k] = bm; return best;
  }
  function best(S, s, { ms = 900, depth = 60 } = {}) {
    B.fill(9); h = h2 = 0; for (let y = 1; y < 9; y++) for (let x = 1; x < 9; x++) B[y * 10 + x] = 0; for (let i = 0; i < 64; i++) if (S[i]) set(at(i), S[i]); td.fill(0); nodes = 0; stop = performance.now() + ms; const t1 = stop - ms * .55; path[0] = h2; let L = moves(s); if (!L.length) return null; for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } let m = L[0]; best.info = { depth: 0, score: 0 }; const u = [];
    try { for (let d = 1; d <= depth; d++) { let a = -1e9; const sc = []; for (const q of L) { go(q, u); let v; try { v = sc.length ? -search(d - 1, -a - 1, -a, -s, 1) : -search(d - 1, -1e9, 1e9, -s, 1); if (sc.length && v > a) v = -search(d - 1, -1e9, -a, -s, 1); } finally { undo(q, u); } sc.push([v, q]); if (v > a) { a = v; if (d > 1) { m = q; best.info.score = v; } } } sc.sort((x, y) => y[0] - x[0]); L = sc.map(x => x[1]); m = L[0]; best.info = { depth: d, score: sc[0][0], nodes }; if (Math.abs(sc[0][0]) > 9e5 || (L.length === 1 && d > 5) || performance.now() > t1) break; } } catch (e) { if (e !== 0) throw e; }
    return { f: un(m[0]), t: un(m[1]), x: m.slice(2).map(un).sort((a, b) => a - b) };
  }
  return { best };
})();

/* Four in a row: sees every immediate win and forced block, remembers positions, and near the end plays perfectly. */
const Drop4 = (() => {
  const LN = [], AT = Array.from({ length: 42 }, () => []); for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) for (const [a, c] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const X = x + 3 * a, Y = y + 3 * c; if (X < 7 && Y >= 0 && Y < 6) LN.push([0, 1, 2, 3].map(k => (y + k * c) * 7 + x + k * a)); }
  LN.forEach(l => l.forEach(i => AT[i].push(Int8Array.from(l.filter(j => j !== i))))); const b = new Int8Array(42), top = new Uint8Array(7); let left = 0, h = 0, h2 = 0, stop = 0, nodes = 0;
  let zs = 9091; const zr = () => (zs = Math.imul(zs ^ zs >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) ^ zs >>> 13, Z = Array.from({ length: 84 }, zr), Y = Array.from({ length: 84 }, zr), M = 1 << 18, tk = new Int32Array(M), tv = new Int16Array(M), td = new Int8Array(M), tf = new Int8Array(M), tm = new Int8Array(M);
  const wins = (i, s) => { const A = AT[i]; for (let k = 0; k < A.length; k++) { const l = A[k]; if (b[l[0]] === s && b[l[1]] === s && b[l[2]] === s) return true; } return false; }, MID = [3, 2, 4, 1, 5, 0, 6];
  const put = (x, s) => { const i = top[x] * 7 + x; b[i] = s; top[x]++; left--; h ^= Z[i * 2 + (s > 0 ? 1 : 0)]; h2 ^= Y[i * 2 + (s > 0 ? 1 : 0)]; }, back = (x, s) => { const i = --top[x] * 7 + x; b[i] = 0; left++; h ^= Z[i * 2 + (s > 0 ? 1 : 0)]; h2 ^= Y[i * 2 + (s > 0 ? 1 : 0)]; };
  // open threes matter most when their gap is on a row that suits whoever will be forced to play under it
  function rate(s) { let v = 0; for (let i = 0; i < 42; i++) { if (b[i]) continue; const row = i / 7 | 0, a = wins(i, 1), c = wins(i, -1); if (a) v += row % 2 === 0 ? 30 : 12; if (c) v -= row % 2 ? 30 : 12; } for (let k = 0; k < 6; k++) v += b[k * 7 + 3] * 4 + (b[k * 7 + 2] + b[k * 7 + 4]) * 2; return v * s; }
  function search(d, a, z, s) {
    if ((++nodes & 1023) === 0 && performance.now() > stop) throw 0; if (!left) return 0; let must = -1; for (let x = 0; x < 7; x++) { if (top[x] > 5) continue; const i = top[x] * 7 + x; if (wins(i, s)) return 1000 + left; if (wins(i, -s)) { if (must >= 0) must = 9; else must = x; } } if (must === 9) return -999 - left; if (d <= 0 && must < 0) return rate(s);
    if (must >= 0) { put(must, s); let v; try { v = -search(d, -z, -a, -s); } finally { back(must, s); } return v; }
    const k = h & M - 1; let first = -1; if (td[k] && tk[k] === h2) { first = tm[k]; if (td[k] >= d) { const v = tv[k]; if (tf[k] === 0 || (tf[k] === 1 && v >= z) || (tf[k] === 2 && v <= a)) return v; } }
    let best = -1e9, bm = 0; const a0 = a; for (let j = first >= 0 ? -1 : 0; j < 7; j++) { const x = j < 0 ? first : MID[j]; if (top[x] > 5 || (j >= 0 && x === first)) continue; put(x, s); let v; try { v = best > -1e9 ? -search(d - 1, -a - 1, -a, -s) : -search(d - 1, -z, -a, -s); if (v > a && v < z && best > -1e9) v = -search(d - 1, -z, -a, -s); } finally { back(x, s); } if (v > best) { best = v; bm = x; } if (v > a) a = v; if (a >= z) break; }
    tk[k] = h2; tv[k] = best; td[k] = d; tf[k] = best >= z ? 1 : best <= a0 ? 2 : 0; tm[k] = bm; return best;
  }
  function best(S, s, { ms = 900, depth = 42 } = {}) {
    h = h2 = 0; left = 42; b.fill(0); top.fill(0); for (let i = 0; i < 42; i++) if (S[i]) put(i % 7, S[i]); td.fill(0); nodes = 0; stop = performance.now() + ms; const t1 = stop - ms * .5; let L = MID.filter(x => top[x] < 6); if (!L.length) return null; if (left > 38) L.sort(() => Math.random() - .7); let m = L[0]; best.info = { depth: 0, score: 0 }; for (const x of L) if (wins(top[x] * 7 + x, s)) { best.info.score = 1000; return x; }
    try { for (let d = 1; d <= Math.min(depth, left); d++) { let a = -1e9; const sc = []; for (const x of L) { put(x, s); let v; try { v = -search(d - 1, -1e9, -a + (d < 3 ? 40 : 0), -s); } finally { back(x, s); } sc.push([v, x]); if (v > a) { a = v; if (d > 1) { m = x; best.info.score = v; } } } sc.sort((x, y) => y[0] - x[0]); L = sc.map(x => x[1]); m = L[0]; best.info = { depth: d, score: sc[0][0], nodes }; if (Math.abs(sc[0][0]) > 900 || performance.now() > t1) break; } } catch (e) { if (e !== 0) throw e; }
    return m;
  }
  return { best };
})();
