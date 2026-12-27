// Models for the games made for two people and for small children: four animals, the snakes and ladders board, fences
{
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // one coloured part: shape, colour, where it sits, its proportions and its turn
  const part = (g, c, p, s = [1, 1, 1], r = [0, 0, 0]) => { const m = Kit.mesh(g, Kit.mat(c), ...p); m.scale.set(...s); m.rotation.set(...r); return m; };
  const ball = r => Kit.G('kb' + r, () => new THREE.SphereGeometry(r, 20, 14)), cone = (r, h) => Kit.G('kc' + r + h, () => new THREE.ConeGeometry(r, h, 14)), tube = (r, h) => Kit.G('kt' + r + h, () => new THREE.CylinderGeometry(r, r, h, 14));
  // join the parts once, then share the shape
  const once = (k, f) => { let skin; const g = Kit.G('kids' + k, () => { const m = Kit.bake(f(), .5); skin = m.material; return m.geometry; }); return Kit.mesh(g, skin || (Kit.skin2 = Kit.skin2 || Kit.bake(new THREE.Group().add(Kit.mesh(new THREE.BoxGeometry(.1, .1, .1), Kit.mat('#ffffff'))), .5).material)); };
  const eyes = (x, y, z, r = .055) => [-1, 1].flatMap(s => [part(ball(.1), '#ffffff', [s * x, y, z], [r * 10, r * 10, r * 7]), part(ball(.1), '#1b1a22', [s * x, y, z + r * .55], [r * 5.6, r * 5.6, r * 3.4])]);
  const LOOK = [
    () => [ // duck
      part(ball(.3), '#ffcf33', [0, .27, -.03], [1, .82, 1.15]), part(ball(.3), '#ffd84d', [0, .66, .06], [.78, .76, .76]), part(cone(.12, .24), '#ff8a1f', [0, .61, .33], [1.25, 1, .55], [Math.PI / 2, 0, 0]), part(cone(.12, .24), '#f5bd1c', [0, .42, -.38], [1, 1, .6], [-1.1, 0, 0]),
      ...[-1, 1].map(s => part(ball(.3), '#f5bd1c', [s * .28, .3, -.04], [.28, .5, .72])), ...[-1, 1].map(s => part(ball(.1), '#ff8a1f', [s * .13, .04, .2], [.95, .4, 1.5])), part(ball(.1), '#f5bd1c', [0, .9, .02], [.45, .8, .45]), ...eyes(.115, .73, .25)],
    () => [ // frog
      part(ball(.3), '#3fae4e', [0, .24, -.04], [1.15, .78, 1.05]), part(ball(.3), '#c9ec8f', [0, .22, .1], [.85, .62, .75]), part(ball(.3), '#4cc05c', [0, .55, .06], [1.05, .66, .86]), ...[-1, 1].map(s => part(ball(.1), '#4cc05c', [s * .16, .75, .1], [1.15, 1.15, 1.1])), ...eyes(.16, .77, .17, .075),
      part(Kit.G('grin', () => new THREE.TorusGeometry(.16, .017, 6, 18, Math.PI)), '#1f5c2b', [0, .55, .285], [1, .5, 1], [.1, 0, Math.PI]), ...[-1, 1].flatMap(s => [part(ball(.3), '#3fae4e', [s * .32, .17, -.06], [.42, .5, .72]), part(ball(.1), '#8fdc6a', [s * .3, .035, .25], [1.25, .35, 1.3])])],
    () => [ // pig
      part(ball(.3), '#f58fae', [0, .29, -.05], [1.05, .92, 1.15]), part(ball(.3), '#ffa6c1', [0, .62, .08], [.92, .85, .82]), part(tube(.115, .12), '#ee6f96', [0, .58, .33], [1.15, 1, .9], [Math.PI / 2, 0, 0]), ...[-1, 1].map(s => part(ball(.1), '#9c3357', [s * .05, .58, .395], [.27, .38, .15])),
      ...[-1, 1].map(s => part(cone(.12, .24), '#ee6f96', [s * .19, .87, .04], [.85, .85, .5], [.3, 0, -s * .35])), ...[-1, 1].flatMap(s => [-1, 1].map(t => part(tube(.115, .12), '#e0678c', [s * .17, .06, t * .17 - .05], [.75, 1, .75]))), part(Kit.G('curl', () => new THREE.TorusGeometry(.06, .02, 6, 14, 5)), '#ee6f96', [0, .36, -.41]), ...eyes(.13, .7, .29)],
    () => [ // elephant
      part(ball(.3), '#5b9fe0', [0, .33, -.08], [1.1, .95, 1.2]), part(ball(.3), '#6fb1ee', [0, .66, .08], [.92, .88, .82]), ...[-1, 1].flatMap(s => [part(ball(.3), '#4a8bcb', [s * .36, .7, -.02], [.8, .95, .22], [0, s * .35, 0]), part(ball(.3), '#f3b6cf', [s * .365, .7, .03], [.55, .68, .17], [0, s * .35, 0])]),
      ...[0, 1, 2, 3, 4, 5].map(i => part(ball(.1), i % 2 ? '#6fb1ee' : '#62a6e6', [0, .58 - i * .078, .31 + Math.sin(i * .62) * .1], [1 - i * .075, .8, 1 - i * .075])), ...[-1, 1].flatMap(s => [-1, 1].map(t => part(tube(.115, .12), '#4a8bcb', [s * .19, .07, t * .19 - .06], [.95, 1.2, .95]))), ...eyes(.14, .74, .29)]
  ];
  Kit.animal = i => Kit.group(once('an' + i, () => new THREE.Group().add(...LOOK[i]())), Kit.blob(.5, .3));
  Kit.fence = c => Kit.group(once('fence' + c, () => { const g = new THREE.Group(), b = (w, h, d, x, y) => part(Kit.G('fb' + w + h + d, () => new THREE.BoxGeometry(w, h, d)), c, [x, y, 0]); g.add(b(.82, .075, .06, 0, .15), b(.82, .075, .06, 0, .3)); for (const x of [-.33, -.11, .11, .33]) g.add(b(.09, .4, .09, x, .21), part(cone(.075, .1), c, [x, .45, 0], [.85, .9, .85], [0, Math.PI / 4, 0])); return g; }));
  Kit.post = () => Kit.group(once('post', () => new THREE.Group().add(part(tube(.1, .5), '#8a5a34', [0, .25, 0]), part(ball(.1), '#ffe2a8', [0, .53, 0], [1.2, 1.1, 1.2]))));
  // Snakes and ladders: the numbered squares are one picture, and everything standing on them is one shape
  const TILE = ['#ffd166', '#8fd694', '#7cc4ef', '#f7a3c0', '#ffb07a', '#c3a6ee'], SKIN = [['#e2462c', '#ffd23f'], ['#7b3fb5', '#ffb3e0'], ['#17866b', '#b9f28c'], ['#d2691e', '#fff0b8'], ['#2461c4', '#9fe0ff'], ['#b3245c', '#ffc2d4'], ['#3d6b1f', '#e5e25a']];
  Kit.trail = k => {
    const B = TRAIL[k], big = k === 'l', px = big ? 128 : 200, map = Kit.tex('trail' + k, B.w * px, B.h * px, (g, w, h) => {
      for (let n = 1; n <= B.w * B.h; n++) { const [x, z] = B.at(n), X = (x + B.w / 2 - .5) * px, Y = (z + B.h / 2 - .5) * px; g.fillStyle = n === B.w * B.h ? '#fff3c4' : TILE[(n - 1) % 6]; g.fillRect(X, Y, px, px); g.strokeStyle = '#ffffffb0'; g.lineWidth = px * .04; g.strokeRect(X, Y, px, px); g.fillStyle = '#3a2417'; g.textAlign = 'left'; g.textBaseline = 'top'; g.font = `${px * (big ? .3 : .32)}px "Titan One","Arial Black",sans-serif`; g.fillText(n, X + px * .08, Y + px * .09); }
      const [x, z] = B.at(B.w * B.h), X = (x + B.w / 2) * px, Y = (z + B.h / 2 + .1) * px; g.fillStyle = '#f0a500'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = px * (i % 2 ? .13 : .3); g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } g.fill();
    });
    const stuff = once('trail' + k, () => {
      const g = new THREE.Group(), s = big ? .8 : 1;
      for (const [a, b] of B.up) { const [x, z] = B.at(a), [X, Z] = B.at(b), l = Math.hypot(X - x, Z - z) - .1, t = Math.atan2(X - x, Z - z), L = new THREE.Group(); for (const e of [-1, 1]) L.add(part(Kit.G('rail' + l, () => new THREE.BoxGeometry(.07, .09, l)), '#a8672c', [e * .19 * s, .1, 0])); for (let i = 0, n = Math.round(l / .34); i < n; i++) L.add(part(Kit.G('rung', () => new THREE.BoxGeometry(.42, .06, .07)), '#e0a55c', [0, .13, (i + .5) / n * l - l / 2], [s, 1, 1])); L.position.set((x + X) / 2 + .12, 0, (z + Z) / 2 + .1); L.rotation.y = t; g.add(L); }
      B.down.forEach(([a, b], i) => {
        const [x, z] = B.at(a), [X, Z] = B.at(b), [c, d] = SKIN[i % 7], A = V(x + .2, .13, z + .16), E = V(X + .2, .08, Z + .12), D = E.clone().sub(A), l = D.length(), side = V(-D.z, 0, D.x).normalize(), n = Math.max(4, Math.round(l * 1.6)), pts = []; for (let q = 0; q <= n; q++) pts.push(A.clone().addScaledVector(D, q / n).addScaledVector(side, Math.sin(q * 1.57) * .17 * (q && q < n ? 1 : 0)));
        const cv = new THREE.CatmullRomCurve3(pts), body = Kit.mesh(new THREE.TubeGeometry(cv, n * 9, .085 * s, 9), Kit.mat(c)); g.add(body); for (let q = 1; q < n * 2; q++) { const p = cv.getPointAt(q / n / 2); g.add(part(ball(.1), d, [p.x, p.y + .035, p.z], [.62 * s, .75 * s, .62 * s])); }
        const end = cv.getPointAt(1); g.add(part(ball(.1), c, [end.x, end.y, end.z], [.7 * s, .7 * s, .7 * s])); const h = new THREE.Group(); h.add(part(ball(.1), c, [0, 0, 0], [1.6 * s, 1.15 * s, 2 * s]), part(tube(.115, .12), '#ff5a7a', [0, -.02, .24 * s], [.18, 1.2, .18], [Math.PI / 2, 0, 0]), ...[-1, 1].flatMap(e => [part(ball(.1), '#ffffff', [e * .08 * s, .09 * s, .06], [.55 * s, .55 * s, .55 * s]), part(ball(.1), '#1b1a22', [e * .085 * s, .12 * s, .09], [.3 * s, .3 * s, .3 * s])])); const T = cv.getTangentAt(0); h.position.copy(A); h.rotation.y = Math.atan2(-T.x, -T.z); g.add(h);
      }); return g;
    });
    const top = new THREE.Mesh(Kit.G('trailtop' + k, () => new THREE.PlaneGeometry(B.w, B.h).rotateX(-Math.PI / 2)), Kit['trailm' + k] = Kit['trailm' + k] || new THREE.MeshLambertMaterial({ map })); top.material.color.setRGB(1.75, 1.85, 2); top.receiveShadow = true; top.position.y = .004;
    const g = Kit.group(Kit.woodslab(B.w + .5, B.h + .5, .35, '#b9713a', '#7d4520'), top, stuff); return g;
  };
}
