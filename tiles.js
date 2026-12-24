/* Mahjong solitaire: take away matching pairs of free tiles until the stack is gone */
{
  const PX = .79, PZ = 1.02, H = .4, W = 160, D = 208, NAMES = [...[...'123456789'].map(n => n + ' of dots'), ...[...'123456789'].map(n => n + ' of bamboo'), ...[...'123456789'].map(n => 'character ' + n), 'east wind', 'south wind', 'west wind', 'north wind', 'red dragon', 'green dragon', 'white dragon', 'plum flower', 'sun'];
  // all 36 faces on one sheet
  const sheet = () => Kit.tex('mj', W * 6, D * 6, g => {
    const R = '#d3262e', B = '#1f5fae', E = '#1d8a4e', K = '#23303f', dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(x, y, r * .56, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r * .33, 0, 7); g.fill(); }, stick = (x, y, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x - 9, y - h / 2, 18, h, 8); g.fill(); g.fillStyle = '#fbf6ea'; g.fillRect(x - 10, y - 2.5, 20, 5); }, word = (s, x, y, z, c) => { g.fillStyle = c; g.font = z + 'px "Titan One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    const grid = { 1: [[1, 1]], 2: [[1, 0], [1, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]], 7: [[0, 0], [1, .35], [2, .7], [.4, 1.35], [1.6, 1.35], [.4, 2.1], [1.6, 2.1]], 8: [[.4, 0], [1.6, 0], [.4, .67], [1.6, .67], [.4, 1.33], [1.6, 1.33], [.4, 2], [1.6, 2]], 9: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] };
    for (let f = 0; f < 36; f++) {
      g.save(); g.translate(f % 6 * W, (f / 6 | 0) * D); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, W, D); const n = f % 9 + 1, X = a => 38 + a * 42, Y = b => 46 + b * 58;
      if (f < 9) { if (n === 1) { dot(80, 104, 54, R); g.fillStyle = B; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(80 + Math.cos(k * .785) * 43, 104 + Math.sin(k * .785) * 43, 5, 0, 7); g.fill(); } } else grid[n].forEach(([a, b], k) => dot(X(a), Y(b), n < 4 ? 28 : n < 7 ? 24 : 19, n === 2 ? [E, B][k] : n === 3 ? [B, R, E][k] : n === 5 && k === 2 ? R : n === 6 ? k < 2 ? E : R : n === 7 ? k < 3 ? E : R : n === 9 ? [E, R, B][k / 3 | 0] : B)); }
      else if (f < 18) { if (n === 1) { g.fillStyle = E; g.beginPath(); g.ellipse(76, 116, 34, 46, -.35, 0, 7); g.fill(); g.fillStyle = B; g.beginPath(); g.arc(98, 62, 21, 0, 7); g.fill(); g.fillStyle = '#f0a51e'; g.beginPath(); g.moveTo(116, 54); g.lineTo(140, 64); g.lineTo(116, 72); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(103, 58, 6, 0, 7); g.fill(); g.strokeStyle = R; g.lineWidth = 9; g.lineCap = 'round'; for (const a of [-1, 0, 1]) { g.beginPath(); g.moveTo(58, 150); g.lineTo(36 + a * 15, 186 - Math.abs(a) * 7); g.stroke(); } } else grid[n].forEach(([a, b], k) => stick(X(a), Y(b), n < 4 ? 62 : n === 8 ? 40 : 48, n === 5 && k === 2 ? R : n === 7 && k < 3 ? R : n === 9 && k % 3 === 1 ? R : n === 3 && k === 0 ? R : n > 5 && k % 2 && n !== 7 && n !== 9 ? B : E)); }
      else if (f < 27) { word(n, 80, 84, 112, K); g.fillStyle = R; g.beginPath(); g.moveTo(26, 152); g.lineTo(134, 152); g.lineTo(122, 184); g.lineTo(38, 184); g.fill(); g.fillStyle = '#fbf6ea'; for (const x of [58, 80, 102]) { g.beginPath(); g.arc(x, 168, 6, 0, 7); g.fill(); } }
      else if (f < 31) { word('ESWN'[f - 27], 80, 96, 118, B); g.fillStyle = B; g.save(); g.translate(80, 176); g.rotate([Math.PI / 2, Math.PI, -Math.PI / 2, 0][f - 27]); g.beginPath(); g.moveTo(0, -17); g.lineTo(14, 13); g.lineTo(0, 5); g.lineTo(-14, 13); g.fill(); g.restore(); }
      else if (f === 31) { g.strokeStyle = R; g.lineWidth = 17; g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeRect(34, 66, 92, 62); g.beginPath(); g.moveTo(80, 28); g.lineTo(80, 182); g.stroke(); }
      else if (f === 32) { g.fillStyle = E; for (const [a, s] of [[0, 1], [-.75, .82], [.75, .82]]) { g.save(); g.translate(80, 172); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-34, -70, 0, -142); g.quadraticCurveTo(34, -70, 0, 0); g.fill(); g.restore(); } }
      else if (f === 33) { g.strokeStyle = B; g.lineWidth = 13; g.beginPath(); g.roundRect(28, 32, 104, 144, 14); g.stroke(); g.lineWidth = 5; g.beginPath(); g.roundRect(46, 50, 68, 108, 8); g.stroke(); }
      else if (f === 34) { g.fillStyle = '#e0569a'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(80 + Math.cos(k * 1.2566 - 1.57) * 33, 104 + Math.sin(k * 1.2566 - 1.57) * 33, 26, 0, 7); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(80, 104, 17, 0, 7); g.fill(); }
      else { g.fillStyle = '#f0a51e'; for (let k = 0; k < 12; k++) { g.save(); g.translate(80, 104); g.rotate(k * Math.PI / 6); g.beginPath(); g.moveTo(-9, -40); g.lineTo(0, -68); g.lineTo(9, -40); g.fill(); g.restore(); } g.beginPath(); g.arc(80, 104, 36, 0, 7); g.fill(); }
      g.restore();
    }
  });
  const own = {}, TINT = ['#ffffff', '#ffd45e', '#b3aa9c', '#8fe6b4'];
  // one body with a green back and ivory front, and a face cut from the sheet
  Kit.mjtile = (f, st = 0) => {
    const T = THREE, body = own.g || (own.g = (() => { const g = Kit.slabG(PX - .03, PZ - .04, H, .09, .035).clone(), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5, p.getY(i) / H); return g; })()), side = Kit.tex('mjs', 4, 64, g => { g.fillStyle = '#f3ecdb'; g.fillRect(0, 0, 4, 64); g.fillStyle = '#1d7a55'; g.fillRect(0, 40, 4, 24); });
    const mb = own['b' + st] || (own['b' + st] = new T.MeshStandardMaterial({ map: side, color: TINT[st], roughness: .35, envMapIntensity: .7 })), mf = own['f' + st] || (own['f' + st] = new T.MeshStandardMaterial({ map: sheet(), color: TINT[st], roughness: .4, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2 }));
    const gf = own['p' + f] || (own['p' + f] = (() => { const g = new T.PlaneGeometry(PX - .13, PZ - .15), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (f % 6 + .03 + u.getX(i) * .94) / 6, 1 - ((f / 6 | 0) + .97 - u.getY(i) * .94) / 6); g.rotateX(-Math.PI / 2); return g; })());
    const top = new T.Mesh(gf, mf); top.position.y = H + .004; top.receiveShadow = true; return Kit.group(Kit.mesh(body, mb), top);
  };
  const old = Kit.keeps; Kit.keeps = x => old(x) || Object.values(own).includes(x); // these shapes are used again and again

  const box = (l, c, r, hole = () => false) => { const a = []; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) if (!hole(x, y)) a.push([x - (c - 1) / 2, y - (r - 1) / 2, l]); return a; };
  const LAY = { s: [...box(0, 6, 6), ...box(1, 4, 4), ...box(2, 2, 2)], m: [...box(0, 7, 9), ...box(1, 5, 5), ...box(2, 3, 2), ...box(3, 1, 2)], c: [...box(0, 7, 9, (x, y) => x > 1 && x < 5 && y > 1 && y < 7), ...box(1, 7, 9, (x, y) => x && x < 6 && y && y < 8), ...box(2, 7, 9, (x, y) => !((x < 1 || x > 5) && (y < 2 || y > 6))), ...box(3, 7, 9, (x, y) => !((x < 1 || x > 5) && (y < 1 || y > 7)))], l: [...box(0, 8, 10), ...box(1, 6, 8), ...box(2, 4, 3), ...box(3, 2, 2)] };
  const cache = {}, map = S => cache[S.z + S.o] || (cache[S.z + S.o] = (() => { // where each tile sits, what covers it and what is beside it
    const P = LAY[S.z].map(([x, y, l]) => S.o ? [x, y, l] : [y, x, l]), hit = (a, b) => Math.abs(a[0] - b[0]) < 1 && Math.abs(a[1] - b[1]) < 1; return { P, up: P.map(a => P.flatMap((b, j) => b[2] === a[2] + 1 && hit(a, b) ? [j] : [])), lf: P.map(a => P.flatMap((b, j) => b[2] === a[2] && b[0] === a[0] - 1 && Math.abs(a[1] - b[1]) < 1 ? [j] : [])), rt: P.map(a => P.flatMap((b, j) => b[2] === a[2] && b[0] === a[0] + 1 && Math.abs(a[1] - b[1]) < 1 ? [j] : [])), w: Math.max(...P.map(p => p[0])) * 2 + 1, h: Math.max(...P.map(p => p[1])) * 2 + 1, t: Math.max(...P.map(p => p[2])) + 1 };
  })());
  const free = (M, out, i) => !out[i] && M.up[i].every(j => out[j]) && (M.lf[i].every(j => out[j]) || M.rt[i].every(j => out[j]));
  const opens = (M, out) => { const r = []; for (let i = 0; i < M.P.length; i++) if (free(M, out, i)) r.push(i); return r; };
  const gone = S => { const o = new Uint8Array(S.f.length); S.r.forEach(i => { o[i] = 1; }); return o; };
  const pairs = (S, out) => { const by = {}, r = []; for (const i of opens(map(S), out)) (by[S.f[i]] = by[S.f[i]] || []).push(i); for (const a of Object.values(by)) for (let i = 0; i < a.length; i++) for (let j = 0; j < i; j++) r.push([a[j], a[i]]); return r; };
  // put faces on the tiles that are left by taking the stack apart in pairs, so there is always a way to clear it
  function dress(S, out0, faces) { const M = map(S), f = S.f.slice(); for (let k = 0; k < 400; k++) { const out = out0.slice(), order = []; for (;;) { const L = opens(M, out); if (L.length < 2) break; const w = L.map(i => rand() * (1 + M.P[i][2] * .6)), a = L[w.indexOf(Math.max(...w))]; w[L.indexOf(a)] = -1; const b = L[w.indexOf(Math.max(...w))]; out[a] = out[b] = 1; order.push([a, b]); } if (out.every(Boolean)) { shuffle(faces); order.forEach(([a, b], i) => { f[a] = f[b] = faces[i]; }); return { ...S, f }; } } return null; }
  // a way to clear everything from here, if one turns up quickly: play it out sensibly again and again, a bit differently each time
  function solve(S, ms) {
    const M = map(S), end = performance.now() + ms, start = gone(S), under = M.P.map((_, i) => M.P.flatMap((_, j) => M.up[j].includes(i) || M.lf[j].includes(i) || M.rt[j].includes(i) ? [j] : []));
    for (let k = 0; k === 0 || performance.now() < end; k++) {
      const out = start.slice(), path = [], left = {}; S.f.forEach((v, i) => { if (!out[i]) left[v] = (left[v] || 0) + 1; });
      for (;;) { const P = pairs(S, out); if (!P.length) break; const n = {}; for (const p of P) n[S.f[p[0]]] = (n[S.f[p[0]]] || 0) + 1; let b = null, bv = -1; for (const p of P) { const f = S.f[p[0]]; let v = left[f] === 2 || n[f] === 6 ? 50 : 0; for (const i of p) { v += M.P[i][2] * 2; for (const j of under[i]) if (!out[j]) v++; } v += Math.random() * (k ? 2 + k % 5 * 3 : .1); if (v > bv) { bv = v; b = p; } } out[b[0]] = out[b[1]] = 1; left[S.f[b[0]]] -= 2; path.push(b); }
      if (out.every(Boolean)) return path;
    } return null;
  }
  const left = S => S.f.length - S.r.length;
  game({
    id: 'tiles', name: 'Mahjong', color: '#23655a', group: 'solo', snd: 'stone', clock: 1, tilt: 66, tag: 'Clear the stack in pairs', blurb: 'Take matching tiles off the stack, two at a time. Every deal can be cleared.', tip: 'Tap two matching tiles. A tile is free if nothing is on top and its left or right side is open.',
    view: G => { const M = map(G.S); return { w: M.w * PX + .35, h: M.h * PZ + .3, y: M.t * H * .8 }; },
    opts: [{ k: 'z', label: 'Layout', choices: [['s', 'Small, 56'], ['m', 'Pyramid, 96'], ['c', 'Courtyard, 88'], ['l', 'Big, 144']], def: 'm' }], daily: { z: 'm' },
    rules: ['Find two tiles with the same picture and tap them both to take them away.', 'A tile is free when no other tile is on top of it and its left or right side is open. Darker tiles are blocked.', 'Every deal can be cleared, but some choices close off others. Undo goes back as far as you like.', 'No pairs left? Shuffle deals new pictures onto the tiles that remain, in a way that can still be cleared.'],
    init(o) { const S0 = { z: o.z, o: typeof innerWidth === 'undefined' || rand !== Math.random || innerWidth < innerHeight * .8 ? 1 : 0, f: Array(LAY[o.z].length).fill(0), r: [], sh: 0, hc: 0, m: 1 }, n = S0.f.length / 2, F = shuffle([...Array(36).keys()]), faces = Array.from({ length: n }, (_, i) => F[(i / 2 | 0) % 36]); return dress(S0, gone(S0), faces); },
    result: (S, G) => left(S) ? null : { title: 'All clear!', text: `${G.time()}${S.sh ? `, with ${S.sh} shuffle${S.sh > 1 ? 's' : ''}` : ''}.`, win: true }, brag: (S, G) => [`cleared in ${G.time()}` + (S.sh ? `, ${S.sh} shuffle${S.sh > 1 ? 's' : ''}` : '')],
    say(S, G) { const p = pairs(S, gone(S)).length; return p ? `${left(S)} tiles left, ${p} pair${p > 1 ? 's' : ''} open, ${G.time()}` : 'No pairs open. Shuffle or undo'; },
    btns(S, G) { return [['Hint', () => { const way = solve(S, 250), p = way ? way[0] : pairs(S, gone(S))[0]; if (!p) return G.flash('No pairs open. Shuffle or undo'); Sound.tap(); S.hc++; G.ui = { h: p }; G.draw(); if (!way) G.flash('Here’s a pair, though this deal may get stuck'); }], ['Shuffle', () => { const out = gone(S), f = []; S.f.forEach((v, i) => { if (!out[i]) f.push(v); }); f.sort((a, b) => a - b); const N = dress({ ...S, sh: S.sh + 1 }, out, f.filter((_, i) => i % 2 === 0)); if (!N) return G.flash('Too few tiles are free to shuffle. Undo a move first'); Sound.good(); G.commit(N); }]]; },
    tap(S, i, G) {
      const out = gone(S), a = G.ui.sel; if (!free(map(S), out, i)) { Sound.bad(); return G.flash('That tile is blocked'); } if (a === i) { G.ui = {}; Sound.tap(); return G.draw(); }
      if (a !== undefined && S.f[a] === S.f[i]) { Sound.good(); Sound.buzz(12); G.commit({ ...S, r: [...S.r, a, i] }); if (left(G.S) && !pairs(G.S, gone(G.S)).length) G.flash('No pairs left. Shuffle or undo'); return; }
      G.ui = { sel: i }; Sound.tap(); G.draw();
    },
    draw(S, G) { const M = map(S), out = gone(S), o = []; M.P.forEach(([x, z, l], i) => { if (out[i]) return; const ok = free(M, out, i), sel = G.ui.sel === i, h = (G.ui.h || []).includes(i); o.push({ k: 't' + i, m: 'mjtile', a: [S.f[i], sel ? 1 : h ? 3 : ok ? 0 : 2], p: [x * PX, l * H + (sel ? .22 : 0), z * PZ], pick: i, boom: '#8fe6b4', bits: 5, ms: 160, label: NAMES[S.f[i]] + (ok ? '' : ', blocked') }); }); return o; },
    _t: { LAY, map, free, opens, gone, pairs, solve, dress, left }
  });
}
