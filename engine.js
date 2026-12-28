// BenGames engine: one 3D stage shared by every game.
// A game describes what should be on the table as a list of items; the engine moves things there.
const $ = s => document.querySelector(s);
const SMALL = 'kids' in document.documentElement.dataset; // kids.html, which keeps its own saves
const store = {
  at: SMALL ? 'kidgames.' : 'bengames.',
  get(k) { try { return JSON.parse(localStorage.getItem(this.at + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(this.at + k, JSON.stringify(v)); } catch { } }
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const Stage = (() => {
  let ren, scene, cam, sun, ground, root, el, ro, dirty = true, frameFn = null, last = 0, focusMark;
  const tweens = new Map(), objs = new Map(), bits = [], flies = []; let pool, pm, pq, pe, pv, ps, pc;
  const view = { w: 10, h: 10, y: 0, tilt: 55, cx: 0, cz: 0 };
  let yaw = 0, tiltAdd = 0, top = false, flip = false, chase = null, zoom = 1, panX = .5, panY = .5, V, target, ray, nd;
  let ratio = 1, streak = 0, markT = 0, shade = true, beat = false, mess = false, held = false, table, crowd, turn = false;
  const packs = new Map(), ZERO = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  function init(host) {
    el = host; V = THREE.Vector3; target = new V(); ray = new THREE.Raycaster(); ray.layers.enableAll(); nd = new THREE.Vector2(); ratio = Math.min(devicePixelRatio || 1, 2);
    ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!BG.shots });
    ren.setPixelRatio(ratio);
    ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.shadowMap.autoUpdate = false; // shadows are drawn again only when something has moved
    ren.toneMapping = THREE.NoToneMapping;
    el.append(ren.domElement);
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(28, 1, .1, 400);
    scene.environment = studio();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a70, .2));
    sun = new THREE.DirectionalLight(0xffeed6, 1.8);
    sun.castShadow = true; const sm = matchMedia('(pointer:coarse)').matches ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05; sun.shadow.radius = sm / 450;
    scene.add(sun, sun.target);
    ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ opacity: .26, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; ground.receiveShadow = true;
    scene.add(ground);
    root = new THREE.Group(); crowd = new THREE.Group(); scene.add(root, crowd); table = Kit.table(); scene.add(table);
    pool = new THREE.InstancedMesh(Kit.geo.bit, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 320); pool.count = 0; pool.frustumCulled = false; pm = new THREE.Matrix4(); pq = new THREE.Quaternion(); pe = new THREE.Euler(); pv = new V(); ps = new V(); pc = new THREE.Color(); pool.setColorAt(0, pc); scene.add(pool);
    focusMark = new THREE.Mesh(new THREE.ConeGeometry(.2, .42, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    focusMark.rotation.x = Math.PI; focusMark.visible = false; scene.add(focusMark);
    ro = new ResizeObserver(resize); ro.observe(el); resize();
    // phones can throw away the 3D picture while the page is in the background; draw it all again when they give it back
    ren.domElement.addEventListener('webglcontextlost', e => e.preventDefault()); ren.domElement.addEventListener('webglcontextrestored', () => { scene.environment = studio(); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } dirty = shade = true; });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) dirty = shade = true; });
    requestAnimationFrame(loop);
  }
  // soft-box lighting for reflections
  function studio() {
    const s = new THREE.Scene(), b = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
    const room = new THREE.Mesh(new THREE.BoxGeometry(40, 30, 40), new THREE.MeshBasicMaterial({ color: 0x5d5754, side: THREE.BackSide })); s.add(room);
    b('#fff', 3.2, 0, 14, 0, 14, .2, 14); b('#ffe9cf', 2.1, -19, 4, 4, .2, 12, 10); b('#dcecff', 1.7, 19, 3, -6, .2, 10, 12); b('#fff', 1.6, 0, 5, 19, 20, 5, .2);
    const p = new THREE.PMREMGenerator(ren), t = p.fromScene(s, .035).texture; p.dispose(); return t;
  }
  let sw = 0, sh = 0;
  function resize() {
    const w = sw = el.clientWidth || 1, h = sh = el.clientHeight || 1;
    ren.setSize(w, h); cam.aspect = w / h; fit();
    if (Stage.onresize) Stage.onresize(w / h);
  }
  function setView(v) { Object.assign(view, { w: 10, h: 10, y: 0, tilt: 55, cx: 0, cz: 0 }, v); turn = !!v.turn; shade = true; fit(); }
  function fit() {
    if (!cam) return;
    dirty = true; if (cam.view) cam.clearViewOffset();
    if (chase) { cam.updateProjectionMatrix(); return; }
    const t = Math.max(12, Math.min(89.5, (top ? 89.5 : view.tilt) + tiltAdd)) * Math.PI / 180, a = yaw + (turn ? Math.PI / 2 : flip ? Math.PI : 0);
    const dir = new V(Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t));
    const right = new V(Math.cos(a), 0, -Math.sin(a)), up = new V().crossVectors(dir, right);
    let d = 30; target.set(view.cx, view.y / 2, view.cz);
    const pts = []; for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) pts.push(new V(view.cx + x * view.w / 2, y * view.y, view.cz + z * view.h / 2));
    for (let i = 0; i < 14; i++) {
      cam.position.copy(target).addScaledVector(dir, d); cam.up.set(0, 1, 0);
      if (t > 1.5) cam.up.set(-Math.sin(a), 0, -Math.cos(a));
      cam.lookAt(target); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const hh = Math.tan(cam.fov * Math.PI / 360) * d;
      target.addScaledVector(right, (x0 + x1) / 2 * hh * cam.aspect).addScaledVector(up, (y0 + y1) / 2 * hh);
      d *= Math.max(x1 - x0, y1 - y0) / 1.92;
    }
    const r = Math.max(view.w, view.h) * .62 + 1.5;
    sun.target.position.set(view.cx, 0, view.cz); const [sx, sz] = turn ? [.5, 1.02] : flip ? [-1.02, -.5] : [-1.02, .5]; sun.position.set(view.cx + r * sx, r * 1.95, view.cz + r * sz);
    const c = sun.shadow.camera; c.left = -r * 1.25; c.right = r * 1.25; c.top = r * 1.25; c.bottom = -r * 1.25; c.near = .1; c.far = r * 6; c.updateProjectionMatrix();
    crop();
  }
  // zooming shows a smaller part of the same picture, so taps still land where they should
  function crop() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1, m = .5 / zoom; dirty = true; if (Stage.onzoom) Stage.onzoom(zoom);
    if (zoom <= 1.001) { zoom = 1; panX = panY = .5; if (cam.view) cam.clearViewOffset(); return; }
    panX = Math.max(m, Math.min(1 - m, panX)); panY = Math.max(m, Math.min(1 - m, panY)); cam.setViewOffset(w, h, (panX - m) * w, (panY - m) * h, w / zoom, h / zoom);
  }
  // Aim for 60 pictures a second. Every 45 drawn frames, if they came slower than that, draw a little less finely and see whether
  // it helped. If it didn't, the screen itself is the limit (a phone saving its battery runs at 30), so put it back and stop.
  let was = 0, sum = 0, cnt = 0, base = 0, tries = 0, undo = [], done = false, seen = [];
  const quality = q => { if (q.ratio !== ratio) { ratio = q.ratio; ren.setPixelRatio(ratio); ren.setSize(sw, sh); } if (q.map !== sun.shadow.mapSize.x) { sun.shadow.mapSize.set(q.map, q.map); sun.shadow.radius = q.map / 450; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } dirty = shade = true; };
  function tune(ms) {
    if (++streak < 4 || ms > 120 || ms <= 0) return; seen.push(ms); if (seen.length > 40) seen.shift(); if (done || BG.shots || performance.now() < calmDown) return;
    sum += ms; if (++cnt < 45) return; const avg = sum / cnt; sum = cnt = 0;
    if (base && avg > base * .94) { if (++tries > 1) { quality(undo[0]); done = true; return; } } else if (base) { tries = 0; undo = []; }
    if (avg < 18.4) { base = 0; undo = []; tries = 0; return; }
    base = avg; undo.push({ ratio, map: sun.shadow.mapSize.x }); const map = sun.shadow.mapSize.x; if (map > 1024) quality({ ratio, map: 1024 }); else if (ratio > 1) quality({ ratio: Math.max(1, ratio - .3), map }); else if (map > 512) quality({ ratio, map: 512 }); else done = true;
  }
  let calmDown = 0; // the first moments of a game are spent loading it, so they don't count
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (frameFn && frameFn(dt) !== false) { dirty = true; if (beat = !beat) shade = true; } // in the action games shadows keep up at half speed, which nobody can see
    for (const [o, tw] of tweens) {
      dirty = shade = true;
      const k = Math.max(0, Math.min(1, (now - tw.t0) / tw.ms)), e = tw.fall ? k < .8 ? (k / .8) ** 2 : 1 - .06 * Math.sin((k - .8) * 5 * Math.PI) : ease(k);
      if (now < tw.t0) continue;
      for (let i = 0; i < 3; i++) {
        o.position.setComponent(i, tw.p0[i] + (tw.p[i] - tw.p0[i]) * e);
        o.rotation[['x', 'y', 'z'][i]] = tw.r0[i] + (tw.r[i] - tw.r0[i]) * e;
      }
      if (tw.arc) o.position.y += Math.sin(Math.PI * e) * tw.arc + (k > .84 ? Math.sin((k - .84) / .16 * Math.PI) * .07 * Math.min(1, tw.arc) : 0);
      if (tw.roll) { // a die: thrown, two bounces, spinning about its middle until it lies flat
        const t = 1 - (1 - k) ** 2.2, h = tw.roll * tw.s, c = Math.cos(k * Math.PI * 2.5); for (const i of [0, 2]) o.position.setComponent(i, tw.p0[i] + (tw.p[i] - tw.p0[i]) * t); o.rotation.set(...tw.r.map((v, i) => v + (tw.r0[i] - v) * (1 - t)));
        pv.set(0, h, 0).applyEuler(o.rotation); o.position.y = tw.p[1] + h + Math.abs(c) * (1 - k) ** 1.5 * (tw.p0[1] - tw.p[1]) + (1 - k) * .22; o.position.sub(pv); const n = k > .6 ? 2 : k > .2 ? 1 : 0; if (n > tw.hits) { tw.hits = n; Sound.knock(n > 1 ? .5 : 1); }
      }
      o.scale.setScalar(Math.max(.0001, tw.s0 + (tw.s - tw.s0) * e));
      if (k >= 1) { tweens.delete(o); if (tw.done) tw.done(); }
    }
    if (bits.length) {
      dirty = true;
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], k = b.drag ? Math.exp(-b.drag * dt) : 1; b.v.y = b.v.y * k - b.g * dt; b.v.x *= k; b.v.z *= k; b.p.addScaledVector(b.v, dt); if (b.drag) b.p.x += Math.sin(b.a) * dt * b.s; b.a += b.w * dt; b.life -= dt; if (b.life < 0) bits.splice(i, 1); }
      bits.forEach((b, i) => { const s = b.s * Math.min(1, b.life * 4); pm.compose(b.p, pq.setFromEuler(pe.set(b.a, b.a * .3, b.a * .7)), ps.set(s, s, s)); pool.setMatrixAt(i, pm); pool.setColorAt(i, pc.set(b.c)); }); pool.count = bits.length; pool.instanceMatrix.needsUpdate = pool.instanceColor.needsUpdate = true;
    }
    // a solved solitaire: the cards leap off their piles and bounce away
    if (flies.length) {
      dirty = shade = true; const edge = view.w * .75 + 2;
      for (let i = flies.length - 1; i >= 0; i--) { const f = flies[i]; if ((f.t -= dt) > 0) continue; if (!f.on) { f.on = f.e.loose = true; out(f.o); } f.v.y -= 15 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.y += f.w * dt; if (f.o.position.y < .05 && f.v.y < 0) { f.o.position.y = .05; f.v.y *= -.78; } if (Math.abs(f.o.position.x - view.cx) > edge) { f.o.visible = false; flies.splice(i, 1); } }
    }
    if (focusMark.visible && now < markT) { dirty = true; // bobs for a moment, then rests so a still table costs nothing
      focusMark.position.y = focusMark.userData.y + Math.sin(now / 160) * .08; focusMark.rotation.y = now / 500; }
    if (mess && !tweens.size && !held) pack();
    if (dirty && el.clientWidth) {
      if (el.clientWidth !== sw || el.clientHeight !== sh) resize(); // the page can change shape between two size reports
      dirty = false; if (shade) { ren.shadowMap.needsUpdate = true; shade = false; } ren.render(scene, cam);
      tune(now - was);
    } else streak = 0;
    was = now;
  }
  function out(o) { // about to move: draw it by itself again
    const at = o.userData.at; if (at) { for (const [im, i] of at) { im.instanceMatrix.array.set(ZERO, i * 16); im.instanceMatrix.needsUpdate = true; } o.userData.at = null; } o.traverse(m => m.layers.set(0)); mess = shade = true;
  }
  // Pieces at rest that share a shape and a material are drawn in one go, so a full board takes a handful of steps instead of hundreds
  function pack() {
    mess = false; const lots = new Map();
    for (const { o, loose } of objs.values()) {
      if (loose) continue; o.updateMatrixWorld(true); const up = Math.cos(o.rotation.z) > 0; o.userData.at = null;
      o.traverseVisible(m => {
        m.layers.set(0); if (!m.isMesh) return; const side = m.userData.side; if (side && side > 0 !== up) { m.layers.set(1); return; } // the face of a card lying face down
        if (Array.isArray(m.material) || m.userData.solo) return; const k = m.geometry.id + ',' + m.material.id + ',' + (m.castShadow ? 1 : 0) + m.renderOrder; let l = lots.get(k); if (!l) lots.set(k, l = []); l.push(m, o);
      });
    }
    for (const [k, q] of packs) if (!lots.has(k) || lots.get(k).length < 6) { crowd.remove(q); q.dispose(); packs.delete(k); }
    for (const [k, l] of lots) {
      const n = l.length / 2; if (n < 3) continue; let q = packs.get(k); const m = l[0];
      if (!q || q.instanceMatrix.count < n) { if (q) { crowd.remove(q); q.dispose(); } q = new THREE.InstancedMesh(m.geometry, m.material, Math.ceil(n * 1.3)); q.castShadow = m.castShadow; q.receiveShadow = m.receiveShadow; q.renderOrder = m.renderOrder; q.frustumCulled = false; packs.set(k, q); crowd.add(q); }
      q.count = n; for (let i = 0; i < n; i++) { const m = l[i * 2], o = l[i * 2 + 1]; q.instanceMatrix.array.set(m.matrixWorld.elements, i * 16); m.layers.set(1); (o.userData.at = o.userData.at || []).push([q, i]); } q.instanceMatrix.needsUpdate = true;
    }
    dirty = true;
  }
  const unpack = () => { for (const q of packs.values()) { crowd.remove(q); q.dispose(); } packs.clear(); };
  function go(o, p, r, s, { ms = 260, delay = 0, arc = 0, fall, roll, done } = {}) {
    out(o);
    if (calm || ms === 0) { o.position.set(...p); o.rotation.set(...r); o.scale.setScalar(s); tweens.delete(o); dirty = shade = true; if (done) done(); return; }
    tweens.set(o, { t0: performance.now() + delay, ms, p0: o.position.toArray(), r0: [o.rotation.x, o.rotation.y, o.rotation.z], s0: o.scale.x, p, r, s, arc, fall, roll, hits: 0, done });
  }
  // items: {k, m, a, p, r, s, pick, label, drag, arc, ms, d, from}
  function sync(items, instant) {
    const seen = new Set(); let fresh = false; flies.length = 0;
    for (const it of items) {
      if (!it) continue;
      seen.add(it.k);
      const sig = it.m + JSON.stringify(it.a || 0), p = it.p || [0, 0, 0], r = it.r || [0, 0, 0], s = it.s ?? 1;
      let e = objs.get(it.k);
      if (!e || e.sig !== sig) {
        const o = Kit[it.m](...(it.a || []));
        if (e) { o.position.copy(e.o.position); o.rotation.copy(e.o.rotation); o.scale.copy(e.o.scale); tweens.delete(e.o); out(e.o); root.remove(e.o); }
        else { o.position.set(...(it.from || p)); o.rotation.set(...(it.fr || r)); o.scale.setScalar(instant || it.from || it.still ? s : .001); }
        fresh = true; e = { o, sig }; objs.set(it.k, e); o.userData.k = it.k; root.add(o);
      }
      e.it = it;
      const same = e.pose && e.pose.every((v, i) => Math.abs(v - [...p, ...r, s][i]) < 1e-5);
      e.pose = [...p, ...r, s];
      if (same && !tweens.has(e.o) && !e.loose) continue;
      if (same && tweens.has(e.o) && !instant) continue;
      if (e.loose) { e.loose = false; e.o.visible = true; }
      const dist = Math.hypot(e.o.position.x - p[0], e.o.position.z - p[2]);
      go(e.o, p, r, s, instant ? { ms: 0 } : { ms: it.ms || 260, delay: it.d || 0, arc: it.arc && dist > .1 ? it.arc : 0, fall: it.fall, roll: it.roll });
    }
    for (const [k, e] of objs) if (!seen.has(k)) {
      objs.delete(k); if (e.it.boom && !instant) spray(e.o.position, e.it.boom, e.it.bits);
      if (instant) { tweens.delete(e.o); out(e.o); root.remove(e.o); }
      else if (e.it.lift) { const q = e.o.position, s = q.x < 0 ? -1 : 1; go(e.o, [q.x + s * 1.1, q.y + 2.3, q.z], [.4, e.o.rotation.y + s * 1.6, -s * .7], .001, { ms: 460, delay: 130, done: () => root.remove(e.o) }); } // a captured piece is picked up
      else go(e.o, e.o.position.toArray(), [e.o.rotation.x, e.o.rotation.y, e.o.rotation.z], .001, { ms: 180, delay: e.it.out || 0, done: () => root.remove(e.o) });
    }
    if (fresh) mess = true; dirty = true;
  }
  function clear() {
    calmDown = performance.now() + 1500; sum = cnt = streak = 0; seen.length = 0;
    unpack(); held = false; shade = true;
    root.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite) { if (o.geometry && !o.isSprite && !Kit.keeps(o.geometry)) o.geometry.dispose(); for (const m of [o.material].flat()) if (m && !Kit.keeps(m)) m.dispose(); if (o.isInstancedMesh) o.dispose(); } }); // free what a finished action game built
    tweens.clear(); objs.clear(); bits.length = flies.length = pool.count = 0; root.clear(); frameFn = null; focusMark.visible = false; chase = null;
    yaw = 0; tiltAdd = 0; top = false; flip = false; zoom = 1; cam.fov = 28; if (cam.view) cam.clearViewOffset(); dirty = true;
  }
  function aim(x, y) { const b = ren.domElement.getBoundingClientRect(); nd.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); ray.setFromCamera(nd, cam); }
  function pickAt(x, y, skip, near) {
    aim(x, y); root.updateMatrixWorld();
    const list = []; for (const [k, e] of objs) if (e.it.pick !== undefined && !(skip && skip.includes(k))) list.push(e.o);
    const h = ray.intersectObjects(list, true)[0]; if (!h) return near ? null : pickAt(x + 3, y + 3, skip, true) || pickAt(x - 3, y - 3, skip, true); // a tap in the crack between two squares still counts
    let o = h.object; while (o && !o.userData.k) o = o.parent;
    return o ? objs.get(o.userData.k).it : null;
  }
  function planeAt(x, y, h = 0) { aim(x, y); const p = new V(); return ray.ray.intersectPlane(new THREE.Plane(new V(0, 1, 0), -h), p) ? p : null; }
  function party() {
    if (calm) return; const cols = ['#ffd23f', '#ee4266', '#3bceac', '#fff', '#3a86ff'];
    const q = Math.max(view.w, view.h) / 11, right = new V(1, 0, 0).applyQuaternion(cam.quaternion), up = new V(0, 1, 0).applyQuaternion(cam.quaternion); // two poppers, one each side, whichever way the table is seen
    for (let i = 0; i < 170; i++) { const s = i % 2 ? 1 : -1, f = (7 + Math.random() * 9) * q, w = Math.min(view.w, view.h) * .55, p = new V(view.cx, view.y + 1.5 * q, view.cz).addScaledVector(right, s * w).addScaledVector(up, -view.h * .28), v = right.clone().multiplyScalar(-s * (.25 + Math.random() * .75) * f * .8).addScaledVector(up, (.8 + Math.random() * .7) * f).add(new V(0, Math.random() * 3 * q, 0)); bits.push({ p, v, c: cols[i % 5], g: 7 * q, drag: 1.7, a: Math.random() * 6, w: 4 + Math.random() * 8, s: q * (1.1 + Math.random() * .8), life: 2.2 + Math.random() * 1.1 }); }
  }
  // a few sparks where something was matched or taken
  function spray(p, c, n = 7) {
    if (calm || bits.length > 260) return; const q = Math.max(view.w, view.h) / 26;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (1.5 + Math.random() * 2.5) * q * 2; bits.push({ p: new V(p.x, p.y + .3 * q, p.z), c: i % 4 ? c : '#ffffff', g: 9, a, s: q * (.8 + Math.random() * .7), v: new V(Math.cos(a) * v, (3 + Math.random() * 3) * q * 1.4, Math.sin(a) * v), w: 6 + Math.random() * 8, life: .45 + Math.random() * .3 }); }
    if (bits.length > 320) bits.splice(0, bits.length - 320);
  }
  // take the cards off the piles from the top, one after another
  function cascade() {
    if (calm) return; const L = [...objs.values()].filter(e => e.it.m === 'card').sort((a, b) => b.o.position.y - a.o.position.y).slice(0, 52); if (!L.length) return party();
    L.forEach((e, i) => { const s = Math.random() < .5 ? -1 : 1; flies.push({ e, o: e.o, t: i * .065, v: new V(s * (1.6 + Math.random() * 3.2) * view.w / 8, 1 + Math.random() * 4, 1.5 + Math.random() * 3.5), w: s * Math.random() * 2 }); });
  }
  // a pool of light on the table: lighter in the middle, the plain colour at the edges
  function backdrop(c, sky) {
    const k = document.createElement('canvas'); k.width = k.height = 256; const g = k.getContext('2d'), q = sky ? g.createLinearGradient(0, 0, 0, 256) : g.createRadialGradient(128, 118, 0, 128, 118, 128); const lit = new THREE.Color(c).lerp(new THREE.Color('#fff'), .1);
    if (sky) { q.addColorStop(0, c); q.addColorStop(1, sky); } else { q.addColorStop(0, '#' + lit.getHexString()); q.addColorStop(1, c); } g.fillStyle = q; g.fillRect(0, 0, 256, 256);
    if (scene.background && scene.background.dispose) scene.background.dispose(); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; ground.visible = true; table.visible = false; dirty = true;
  }
  const screen = p => { const q = new V(...p).project(cam); return [q.x * cam.aspect, q.y]; };
  return {
    get speed() { return streak && seen.length > 8 ? Math.round(1000 / (seen.reduce((a, b) => a + b, 0) / seen.length)) : 0; }, get ratio() { return ratio; }, _tune: (ms, n) => { while (n--) { streak = 9; tune(ms(ratio, sun.shadow.mapSize.x)); } return [ratio, sun.shadow.mapSize.x, done]; },
    init, sync, clear, setView, place(h) { if (el !== h) { ro.unobserve(el); el = h; el.append(ren.domElement); ro.observe(el); } resize(); }, fit, pickAt, planeAt, party, cascade, spray, screen, go, objs, view,
    get root() { return root; }, get cam() { return cam; }, get scene() { return scene; }, get ren() { return ren; }, get sun() { return sun; },
    set frame(f) { frameFn = f; }, dirty: () => { dirty = shade = true; }, out, pack, set held(v) { held = v; }, get table() { return table; }, get packs() { return packs.size; },
    set bg(c) { backdrop(c); },
    // stand the game on a table: kind is wood or felt, y the height of its top, rest what lies on it (centre and half size)
    set(o) { Kit.table.set(table, o, view); ground.visible = false; table.visible = true; if (scene.background && scene.background.dispose) scene.background.dispose(); scene.background = new THREE.Color(o.c); shade = dirty = true; }, sky: backdrop,
    set chase(v) { chase = v; }, set flip(v) { flip = v; shade = true; fit(); },
    get top() { return top; }, set top(v) { top = v; yaw = 0; tiltAdd = 0; zoom = 1; fit(); },
    get zoom() { return zoom; }, whole() { zoom = 1; crop(); },
    zoomAt(f, x, y) { if (chase) return; const b = ren.domElement.getBoundingClientRect(), nx = (x - b.left) / b.width - .5, ny = (y - b.top) / b.height - .5, u = panX + nx / zoom, v = panY + ny / zoom; zoom = Math.max(1, Math.min(4, zoom * f)); panX = u - nx / zoom; panY = v - ny / zoom; crop(); },
    pan(dx, dy) { panX -= dx / (el.clientWidth || 1) / zoom; panY -= dy / (el.clientHeight || 1) / zoom; crop(); },
    // how many pixels apart two spots on the table look
    gap(a, b) { const p = new V(...a).project(cam), q = new V(...b).project(cam); return Math.hypot((p.x - q.x) * el.clientWidth, (p.y - q.y) * el.clientHeight) / 2; },
    orbit(dx, dy) { if (top || chase) return; yaw = Math.max(-1.1, Math.min(1.1, yaw - dx * .005)); tiltAdd = Math.max(-35, Math.min(34, tiltAdd + dy * .18)); fit(); },
    mark(it) { focusMark.visible = !!it; if (it) { const e = objs.get(it.k), b = new THREE.Box3().setFromObject(e.o), s = Math.max(.6, view.w / 12); focusMark.scale.setScalar(s); focusMark.position.set((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2); focusMark.position.y = focusMark.userData.y = b.max.y + .35 * s; if (!calm) markT = performance.now() + 1500; } dirty = true; },
    settle() { for (const [o, t] of tweens) { o.position.set(...t.p); o.rotation.set(...t.r); o.scale.setScalar(t.s); if (t.done) t.done(); } tweens.clear(); dirty = shade = true; }
  };
})();

// Small synthesized sounds, with a tap of vibration on phones that have it
const Sound = (() => {
  let ac, hiss, on = store.get('sound') !== false, shake = store.get('shake') !== false;
  const wake = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); return ac.state === 'running' ? null : Promise.resolve(ac.resume && ac.resume()).catch(() => { }); };
  // phones only let a page make sound from inside a touch, so get ready then; a sound that would come late is dropped
  for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (on && !(ac && ac.state === 'running')) try { wake(); } catch { } }, { capture: true, passive: true });
  const play = f => { if (!on) return; try { const w = wake(), t = performance.now(); if (!w) f(); else w.then(() => { if (ac.state === 'running' && performance.now() - t < 250) try { f(); } catch { } }); } catch { } };
  function tone(f, t = .08, type = 'sine', v = .12, at = 0) {
    play(() => {
      const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * .7, s + t);
      g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + t); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + t);
    });
  }
  function puff(f, t, v, q = 1.2) { // a short breath of noise: a card sliding, a stone landing
    play(() => {
      if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate / 4, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime; n.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + t); n.connect(b).connect(g).connect(ac.destination); n.start(s, Math.random() * .1); n.stop(s + t);
    });
  }
  const buzz = p => { if (shake && navigator.vibrate) try { navigator.vibrate(p); } catch { } };
  return {
    kind: '', note: (f, t = .3, v = .16) => { tone(f, t, 'triangle', v); tone(f * 2, t * .7, 'sine', v * .3); }, get on() { return on; }, toggle() { on = !on; store.set('sound', on); return on; }, get shake() { return shake; }, set shake(v) { shake = v; store.set('shake', v); buzz(20); }, buzz,
    tap() { tone(520, .05, 'triangle', .09); },
    place() { buzz(8); const k = this.kind; if (k === 'card') puff(2600, .09, .5, .8); else if (k === 'stone') { puff(3200, .03, .5, 2); tone(1250, .045, 'sine', .14); } else if (k === 'wood') { puff(900, .05, .7, 1.5); tone(190, .09, 'triangle', .24); } else { tone(210, .09, 'triangle', .22); tone(900, .03, 'square', .02); } },
    knock(v = 1) { puff(1500, .035, .55 * v, 1.8); tone(300, .05, 'triangle', .1 * v); },
    chain(n, big) { const f = 440 * 2 ** (Math.min(n, 9) * 2 / 12); tone(f, .11, 'triangle', .13); tone(f * 1.5, .16, 'sine', .11, .06); if (big) { puff(500, .28, .5, .7); tone(110, .3, 'sawtooth', .07); } },
    good() { tone(660, .1); tone(880, .14, 'sine', .12, .07); }, bad() { buzz(30); tone(170, .18, 'sawtooth', .06); },
    win() { buzz([20, 50, 20, 50, 40]); [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .14, i * .1)); }, lose() { [392, 330, 262].forEach((f, i) => tone(f, .25, 'triangle', .12, i * .13)); }
  };
})();
