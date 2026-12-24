// Every model and texture, drawn in code
const Kit = (() => {
  const T = THREE, mats = {}, geos = {}, texs = {};
  const mat = (c, rough = .5, metal = 0, x) => { const k = c + rough + metal + JSON.stringify(x || 0); return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, envMapIntensity: .75, ...x })); };
  const geo = (k, f) => geos[k] || (geos[k] = f());
  const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
  const group = (...c) => { const g = new T.Group(); g.add(...c); return g; };
  const lathe = (k, pts) => geo(k, () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 40));
  const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  // slab: rounded box lying flat, top at y=h
  const slabG = (w, d, h, r = .08, b = .03) => geo('slab' + [w, d, h, r, b], () => { const g = new T.ExtrudeGeometry(rr(w - 2 * b, d - 2 * b, Math.max(.01, r - b)), { depth: Math.max(.001, h - 2 * b), bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g; });
  function tex(k, w, h, draw) { if (texs[k]) return texs[k]; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return texs[k] = t; }
  const FONT = '"Titan One","Arial Black",sans-serif';
  const textTex = (s, c = '#fff', bg = '') => tex('t' + s + c + bg, 256, 256, (g, w, h) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; let z = 190; g.font = z + 'px ' + FONT; const m = g.measureText(s).width; if (m > 225) { z *= 225 / m; g.font = z + 'px ' + FONT; } g.fillText(s, w / 2, h / 2 + z * .04); });
  const flat = (w, h, map, y = .012) => { const m = new T.Mesh(geo('pl' + w + ',' + h, () => new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2)), mats['f' + map.uuid] || (mats['f' + map.uuid] = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))); m.position.y = y; return m; };

  function suit(g, s, x, y, z) {
    g.save(); g.translate(x, y); g.scale(z / 100, z / 100); g.beginPath();
    if (s === 1) { g.moveTo(0, 48); g.bezierCurveTo(-70, 0, -52, -48, -24, -46); g.bezierCurveTo(-8, -45, 0, -32, 0, -24); g.bezierCurveTo(0, -32, 8, -45, 24, -46); g.bezierCurveTo(52, -48, 70, 0, 0, 48); }
    else if (s === 2) { g.moveTo(0, -52); g.quadraticCurveTo(14, -20, 38, 0); g.quadraticCurveTo(14, 20, 0, 52); g.quadraticCurveTo(-14, 20, -38, 0); g.quadraticCurveTo(-14, -20, 0, -52); }
    else {
      if (s === 0) { g.moveTo(0, -50); g.bezierCurveTo(70, 4, 50, 36, 24, 34); g.bezierCurveTo(10, 33, 4, 24, 0, 16); g.bezierCurveTo(-4, 24, -10, 33, -24, 34); g.bezierCurveTo(-50, 36, -70, 4, 0, -50); }
      else { for (const [a, b] of [[0, -24], [-24, 12], [24, 12]]) { g.moveTo(a + 22, b); g.arc(a, b, 22, 0, 7); } g.rect(-8, -14, 16, 30); }
      g.moveTo(0, 8); g.quadraticCurveTo(2, 40, 18, 50); g.lineTo(-18, 50); g.quadraticCurveTo(-2, 40, 0, 8);
    }
    g.fill(); g.restore();
  }
  const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const faceTex = (r, s) => tex('c' + r + '-' + s, 320, 448, (g, w, h) => {
    const col = s === 1 || s === 2 ? '#d5232c' : '#1b1a22'; g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h); g.fillStyle = col;
    const corner = () => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '78px ' + FONT; g.save(); g.translate(50, 56); if (r === 10) g.scale(.72, 1); g.fillText(RANK[r], 0, 0); g.restore(); suit(g, s, 50, 126, 56); };
    corner(); g.save(); g.translate(w, h); g.rotate(Math.PI); corner(); g.restore();
    if (r === 1) suit(g, s, w / 2, h / 2, 190);
    else if (r > 10) {
      g.fillStyle = r === 11 ? '#2a7fb8' : r === 12 ? '#c2417c' : '#e0a21b'; g.beginPath(); g.roundRect(92, 70, w - 184, h - 140, 14); g.fill();
      for (let i = 0; i < 2; i++) { g.save(); if (i) { g.translate(w, h); g.rotate(Math.PI); } g.beginPath(); g.rect(92, 70, w - 184, h / 2 - 70); g.clip(); // half figure, mirrored
        g.fillStyle = '#fffdf8'; g.beginPath(); g.moveTo(100, 230); g.lineTo(120, 186); g.lineTo(200, 186); g.lineTo(220, 230); g.fill(); g.fillStyle = col; g.fillRect(150, 186, 20, 44);
        g.fillStyle = '#f3c9a5'; g.beginPath(); g.ellipse(160, 154, 27, 33, 0, 0, 7); g.fill();
        g.fillStyle = r === 12 ? '#7a3b1e' : r === 13 ? '#eee' : '#3a2417'; if (r === 13) { g.beginPath(); g.ellipse(160, 176, 24, 20, 0, 0, Math.PI); g.fill(); } else { g.fillRect(130, 132, 9, r === 12 ? 52 : 34); g.fillRect(181, 132, 9, r === 12 ? 52 : 34); }
        g.fillStyle = '#1b1a22'; g.fillRect(148, 150, 6, 7); g.fillRect(166, 150, 6, 7); g.fillStyle = '#fff2b8'; g.beginPath();
        if (r === 11) { g.ellipse(160, 126, 34, 12, 0, 0, 7); } else { g.moveTo(128, 132); g.lineTo(124, 92); g.lineTo(144, 112); g.lineTo(160, 84); g.lineTo(176, 112); g.lineTo(196, 92); g.lineTo(192, 132); } g.fill(); g.restore(); }
    } else {
      const X = [w * .33, w / 2, w * .67], y = a => 78 + (h - 156) * a, P = { 2: [[1, 0], [1, 1]], 3: [[1, 0], [1, .5], [1, 1]], 4: [[0, 0], [2, 0], [0, 1], [2, 1]] }; P[5] = [...P[4], [1, .5]]; P[6] = [...P[4], [0, .5], [2, .5]]; P[7] = [...P[6], [1, .25]]; P[8] = [...P[7], [1, .75]]; const e = [[0, 0], [2, 0], [0, .333], [2, .333], [0, .667], [2, .667], [0, 1], [2, 1]]; P[9] = [...e, [1, .5]]; P[10] = [...e, [1, .167], [1, .833]];
      for (const [a, b] of P[r]) { g.save(); g.translate(X[a], y(b)); if (b > .5) g.rotate(Math.PI); suit(g, s, 0, 0, 62); g.restore(); }
    }
  });
  const backTex = () => tex('back', 320, 448, (g, w, h) => { g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f6f8b'; g.beginPath(); g.roundRect(16, 16, w - 32, h - 32, 18); g.fill(); g.save(); g.clip(); g.strokeStyle = '#7cc6d6'; g.lineWidth = 7; for (let i = -h; i < w + h; i += 40) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } g.restore(); g.fillStyle = '#1f6f8b'; g.beginPath(); g.arc(w / 2, h / 2, 62, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '84px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B', w / 2, h / 2 + 5); });
  const cardMat = (k, t) => mats['cm' + k] || (mats['cm' + k] = new T.MeshStandardMaterial({ map: t, roughness: .55, envMapIntensity: .5 }));
  const faceGeo = () => geo('face', () => { const g = new T.ShapeGeometry(rr(.985, 1.385, .08), 6), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / .985 + .5, p.getY(i) / 1.385 + .5); g.rotateX(-Math.PI / 2); return g; });

  const wood = (c1, c2) => tex('w' + c1, 512, 512, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.strokeStyle = c2; for (let i = 0; i < 90; i++) { g.globalAlpha = .08 + Math.random() * .2; g.lineWidth = 1 + Math.random() * 3; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + Math.random() * 14 - 7, w * .6, y + Math.random() * 14 - 7, w, y); g.stroke(); } });
  const woodMat = (c1, c2, rough = .55) => mats['wm' + c1] || (mats['wm' + c1] = new T.MeshStandardMaterial({ map: wood(c1, c2), roughness: rough, envMapIntensity: .6 }));
  const linesTex = (n, pad, dots, c = '#3b2410', bg = '#e0ac62', grain = '#b57f38') => tex('ln' + n + pad, 1024, 1024, (g, w) => { g.drawImage(wood(bg, grain).image, 0, 0, w, w); g.strokeStyle = g.fillStyle = c; g.lineWidth = 3; const u = w / (n - 1 + 2 * pad), o = pad * u; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(o, o + i * u); g.lineTo(w - o, o + i * u); g.moveTo(o + i * u, o); g.lineTo(o + i * u, w - o); g.stroke(); } for (const [x, y] of dots) { g.beginPath(); g.arc(o + x * u, o + y * u, u * .13, 0, 7); g.fill(); } });

  const dieTex = n => tex('die' + n, 128, 128, (g, w) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, w); g.fillStyle = '#c4262e'; const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] }; for (const [x, y] of P[n]) { g.beginPath(); g.arc(30 + x * 34, 30 + y * 34, 12, 0, 7); g.fill(); } });

  const CH = {
    p: [[0, 0], [.33, 0], [.34, .07], [.27, .13], [.22, .17], [.14, .25], [.11, .42], [.19, .47], [.19, .5], [.1, .52]],
    r: [[0, 0], [.36, 0], [.37, .08], [.3, .14], [.24, .2], [.2, .3], [.18, .58], [.27, .64], [.27, .86], [.19, .86], [.19, .78], [0, .78]],
    n: [[0, 0], [.36, 0], [.37, .08], [.3, .14], [.26, .2], [.22, .25], [0, .25]],
    b: [[0, 0], [.35, 0], [.36, .08], [.28, .14], [.21, .2], [.13, .34], [.1, .6], [.21, .65], [.21, .69], [.12, .71], [.18, .8], [.18, .88], [.1, 1], [.05, 1.04], [.06, 1.09], [0, 1.13]],
    q: [[0, 0], [.38, 0], [.39, .08], [.31, .15], [.23, .22], [.14, .4], [.11, .76], [.23, .81], [.23, .85], [.13, .88], [.2, 1.08], [.26, 1.16], [.2, 1.14], [.12, 1.17], [0, 1.2]],
    k: [[0, 0], [.39, 0], [.4, .08], [.32, .15], [.24, .22], [.15, .42], [.12, .82], [.25, .87], [.25, .92], [.14, .95], [.22, 1.2], [.17, 1.25], [0, 1.27]]
  };
  const knight = () => geo('kn', () => { const s = new T.Shape(); s.moveTo(-.2, .2); s.lineTo(.23, .2); s.bezierCurveTo(.26, .42, .2, .62, .02, .98); s.lineTo(-.05, 1.05); s.lineTo(-.08, .96); s.bezierCurveTo(-.17, .92, -.24, .82, -.34, .68); s.lineTo(-.3, .57); s.lineTo(-.2, .6); s.bezierCurveTo(-.12, .62, -.08, .62, -.03, .64); s.bezierCurveTo(-.05, .5, -.22, .42, -.2, .2); const g = new T.ExtrudeGeometry(s, { depth: .12, bevelThickness: .06, bevelSize: .04, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -.06); return g; });

  const K = {
    mat, mesh, group, tex, textTex, flat, slabG, geo: null,
    // boards and tiles
    slab: (w, d, h, c, r, rough = .5) => mesh(slabG(w, d, h, r, Math.min(.05, h * .3)), mat(c, rough)),
    woodslab: (w, d, h, c1, c2, r = .15) => { const m = mesh(geo('wb' + [w, d, h], () => new T.BoxGeometry(w, h, d)), woodMat(c1, c2)); m.position.y = -h / 2; return group(m); },
    tile: (w, h, c, rough = .45) => mesh(slabG(w, w, h, .05, .02), mat(c, rough)),
    square: (c1, c2) => { const m = mesh(geo('sq', () => new T.BoxGeometry(1, .16, 1)), woodMat(c1, c2, .35)); m.position.y = -.08; m.castShadow = false; return group(m); },
    grid: (n, dots, size) => { const pad = .8, w = size || n - 1 + 2 * pad; const side = woodMat('#c98f45', '#8f5c22'), t = mats['gt' + n] || (mats['gt' + n] = new T.MeshStandardMaterial({ map: linesTex(n, pad, dots), roughness: .5, envMapIntensity: .5 })); const m = mesh(geo('gb' + n, () => new T.BoxGeometry(w, .7, w)), [side, side, t, side, side, side]); m.position.y = -.35; return group(m); },
    pad: (w, d) => { const m = new T.Mesh(geo('pad' + w + ',' + d, () => new T.BoxGeometry(w, .02, d)), mats.pad || (mats.pad = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }))); return m; },
    ring: (r, c, t = .06) => { const m = mesh(geo('ring' + r + t, () => new T.TorusGeometry(r, t, 10, 40).rotateX(Math.PI / 2)), mat(c, .3, 0, { emissive: c, emissiveIntensity: .45 }), 0, t, 0); return m; },
    dot: (r, c) => mesh(geo('dot' + r, () => new T.CylinderGeometry(r, r, .05, 28)), mat(c, .4, 0, { emissive: c, emissiveIntensity: .35 }), 0, .03, 0, false),
    text: (s, w, c = '#fff') => group(flat(w, w, textTex(s, c))),
    sign: (s, w, h, c = '#fff', px = 120) => group(flat(w, h, tex('sg' + s + w + h + c + px, Math.round(256 * w / h), 256, (g, W, H) => { g.fillStyle = c; g.font = px + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(s).width; if (m > W * .96) g.font = px * W * .96 / m + 'px ' + FONT; g.fillText(s, W / 2, H / 2); }))),
    // pieces
    chess: (t, white) => { const c = white ? '#f6e7c8' : '#3b2a2a', m = mat(c, .28, 0), g = group(mesh(lathe('ch' + t, CH[t]), m)); if (t === 'p') g.add(mesh(geo('ps', () => new T.SphereGeometry(.16, 24, 18)), m, 0, .63, 0)); if (t === 'n') { const k = mesh(knight(), m); k.rotation.y = white ? -.75 : Math.PI - .75; g.add(k); } if (t === 'q') g.add(mesh(geo('qs', () => new T.SphereGeometry(.07, 16, 12)), m, 0, 1.24, 0)); if (t === 'k') g.add(mesh(geo('kv', () => new T.BoxGeometry(.07, .26, .07)), m, 0, 1.38, 0), mesh(geo('kh', () => new T.BoxGeometry(.2, .07, .07)), m, 0, 1.4, 0)); if (t === 'r') for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.add(mesh(geo('rk', () => new T.BoxGeometry(.11, .1, .09)), m, Math.cos(a) * .22, .9, Math.sin(a) * .22)); g.children.at(-1).rotation.y = -a + Math.PI / 2; } return g; },
    draught: (c, king, r = .4) => { const m = mat(c, .35), g = group(mesh(lathe('dr' + r, [[0, 0], [r, 0], [r * 1.04, .05], [r * 1.04, .15], [r, .2], [r * .8, .2], [r * .76, .16], [r * .55, .16], [r * .5, .2], [0, .2]]), m)); if (king) { const y = mat('#ffcf3f', .25, .6); g.add(mesh(geo('kc', () => new T.CylinderGeometry(.24, .19, .16, 24, 1)), y, 0, .28, 0)); for (let i = 0; i < 6; i++) g.add(mesh(geo('kcs', () => new T.ConeGeometry(.06, .16, 8)), y, Math.cos(i * Math.PI / 3) * .19, .42, Math.sin(i * Math.PI / 3) * .19)); } return g; },
    disc: () => group(mesh(geo('dh', () => new T.CylinderGeometry(.42, .42, .08, 36)), mat('#1d1d25', .3), 0, .04, 0), mesh(geo('dh'), mat('#fbf7ee', .3), 0, -.04, 0)),
    stone: (b, r = .46) => { const m = mesh(geo('st' + r, () => new T.SphereGeometry(r, 32, 20).scale(1, .42, 1)), mat(b ? '#1c1c22' : '#fbf8f1', b ? .38 : .22), 0, r * .42, 0); return group(m); },
    // cards: 0 spade 1 heart 2 diamond 3 club, rank 1-13. Face up when rotation z is 0
    card: (r, s) => { const g = group(mesh(geo('cb', () => { const x = new T.ExtrudeGeometry(rr(1, 1.4, .09), { depth: .016, bevelEnabled: false, curveSegments: 5 }); x.rotateX(-Math.PI / 2); return x; }), mat('#f4efe4', .7))), f = new T.Mesh(faceGeo(), r ? cardMat(r + '-' + s, faceTex(r, s)) : cardMat('b', backTex())), b = new T.Mesh(faceGeo(), cardMat('b', backTex())); f.position.y = .0175; f.receiveShadow = true; b.position.y = -.0015; b.rotation.z = Math.PI; g.add(f, b); return g; },
    slot: (c = '#ffffff', s) => { const g = group(flat(1, 1.4, tex('slot' + c + s, 320, 448, (x, w, h) => { x.strokeStyle = c; x.globalAlpha = .55; x.lineWidth = 10; x.beginPath(); x.roundRect(10, 10, w - 20, h - 20, 26); x.stroke(); x.globalAlpha = .4; x.fillStyle = c; if (s >= 0) suit(x, s, w / 2, h / 2, 150); }), .004)); g.add(K.pad(1, 1.4)); return g; },
    die: n => { const o = { 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1 }, a = n < 3 ? 3 : 1, b = [1, 2, 3, 4, 5, 6].find(x => x !== n && x !== o[n] && x !== a && x !== o[a]); const M = x => mats['dm' + x] || (mats['dm' + x] = new T.MeshStandardMaterial({ map: dieTex(x), roughness: .3, envMapIntensity: .6 })); return group(mesh(geo('dbox', () => new T.BoxGeometry(.7, .7, .7)), [a, o[a], n, o[n], b, o[b]].map(M), 0, .35, 0)); },
    // word tiles
    letter: (ch, c, tc = '#fff', w = .92) => { const g = group(mesh(slabG(w, w, .26, .12, .05), mat(c, .4))); if (ch) g.add(flat(w * .8, w * .8, textTex(ch, tc), .268)); return g; },
    // mine tiles
    cover: c => mesh(slabG(.94, .94, .34, .1, .06), mat(c, .4)),
    mine: hot => { const m = mat('#23232b', .3, .4), g = group(mesh(geo('mn', () => new T.SphereGeometry(.27, 24, 18)), hot ? mat('#e5383b', .3) : m, 0, .3, 0)); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) g.add(mesh(geo('ms', () => new T.SphereGeometry(.07, 10, 8)), m, x * .28, .3 + y * .28, z * .28)); return g; },
    flag: () => { const f = mesh(geo('fl', () => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(.4, .15); s.lineTo(0, .3); return new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }); }), mat('#f02d3a', .5), 0, .42, 0); return group(mesh(geo('fp', () => new T.CylinderGeometry(.025, .025, .75, 8)), mat('#fff', .4), 0, .36, 0), f); },
    gem: i => { const c = ['#e63946', '#1d8cf8', '#ffc53a', '#2fbf71', '#b05cf0', '#ff7b2e'][i], g = geo('gem' + i, () => [() => new T.OctahedronGeometry(.44, 0), () => new T.IcosahedronGeometry(.4, 1), () => new T.CylinderGeometry(.2, .42, .5, 4), () => new T.TetrahedronGeometry(.5, 0), () => new T.DodecahedronGeometry(.4, 0), () => new T.CylinderGeometry(.24, .42, .44, 6)][i]()), m = mats['gm' + i] || (mats['gm' + i] = new T.MeshPhysicalMaterial({ color: c, roughness: .08, metalness: .05, clearcoat: 1, flatShading: true, envMapIntensity: 1.5, emissive: c, emissiveIntensity: .12 })); const o = mesh(g, m, 0, .45, 0); if (i === 0) o.scale.y = .85; if (i === 2) o.rotation.y = Math.PI / 4; if (i === 3) o.rotation.set(.62, .78, 0); return group(o); },
    vial: h => { const g = mats.glass || (mats.glass = new T.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .2, roughness: .04, envMapIntensity: 2.2, side: T.DoubleSide, depthWrite: false })); const o = mesh(lathe('vial' + h, [[0, 0], [.3, .02], [.42, .14], [.44, .3], [.44, h], [.52, h + .04], [.52, h + .1], [.44, h + .1]]), g); o.renderOrder = 5; const p = K.pad(1.05, 1.05); p.scale.y = h * 50; p.position.y = h / 2; o.castShadow = false; return group(o, p); },
    liquid: (c, base) => mesh(base ? lathe('lqb', [[0, .05], [.26, .06], [.38, .17], [.4, .32], [.4, .74], [0, .74]]) : geo('lq', () => new T.CylinderGeometry(.4, .4, .7, 32).translate(0, .37, 0)), mat(c, .25, 0, { emissive: c, emissiveIntensity: .18 })),
    peg: c => mesh(lathe('peg', [[0, 0], [.07, 0], [.07, .3], [.12, .36], [.12, .5], [0, .54]]), mat(c, .3)),
    coin: c => mesh(geo('coin', () => new T.CylinderGeometry(.22, .22, .09, 28)), mat(c, .25, .5), 0, .05, 0),
    point: (c, up) => { const m = new T.Mesh(geo('pt', () => { const s = new T.Shape(); s.moveTo(-.44, 0); s.lineTo(.44, 0); s.lineTo(0, 4.4); return new T.ShapeGeometry(s).rotateX(-Math.PI / 2); }), mat(c, .7)); m.receiveShadow = true; if (up) m.rotation.y = Math.PI; m.position.y = .012; return group(m); }
  };
  K.geo = { bit: new T.BoxGeometry(.16, .16, .03) }; K.G = geo; K.wood = woodMat;
  return K;
})();
