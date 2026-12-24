// BenGames engine: one 3D stage shared by every game.
// A game describes what should be on the table as a list of items; the engine moves things there.
const BG = { games: [], clone: o => JSON.parse(JSON.stringify(o)) };
const game = g => BG.games.push(g);
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const $ = s => document.querySelector(s);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('bengames.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('bengames.' + k, JSON.stringify(v)); } catch { } }
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const Stage = (() => {
  let ren, scene, cam, sun, ground, root, el, ro, dirty = true, frameFn = null, last = 0, focusMark;
  const tweens = new Map(), objs = new Map(), bits = [];
  const view = { w: 10, h: 10, y: 0, tilt: 55, cx: 0, cz: 0 };
  let yaw = 0, tiltAdd = 0, top = false, flip = false, chase = null;
  const V = THREE.Vector3;

  function init(host) {
    el = host;
    ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!BG.shots });
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    ren.toneMapping = THREE.NoToneMapping;
    el.append(ren.domElement);
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(28, 1, .1, 400);
    scene.environment = studio();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a70, .35));
    sun = new THREE.DirectionalLight(0xfff1de, 1.75);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 5;
    scene.add(sun, sun.target);
    ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ opacity: .26, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; ground.receiveShadow = true;
    scene.add(ground);
    root = new THREE.Group(); scene.add(root);
    focusMark = new THREE.Mesh(new THREE.ConeGeometry(.2, .42, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    focusMark.rotation.x = Math.PI; focusMark.visible = false; scene.add(focusMark);
    ro = new ResizeObserver(resize); ro.observe(el); resize();
    requestAnimationFrame(loop);
  }
  // soft-box lighting for reflections
  function studio() {
    const s = new THREE.Scene(), b = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
    const room = new THREE.Mesh(new THREE.BoxGeometry(40, 30, 40), new THREE.MeshBasicMaterial({ color: 0x5d5754, side: THREE.BackSide })); s.add(room);
    b('#fff', 3.2, 0, 14, 0, 14, .2, 14); b('#ffe9cf', 2.1, -19, 4, 4, .2, 12, 10); b('#dcecff', 1.7, 19, 3, -6, .2, 10, 12); b('#fff', 1.6, 0, 5, 19, 20, 5, .2);
    const p = new THREE.PMREMGenerator(ren), t = p.fromScene(s, .035).texture; p.dispose(); return t;
  }
  function resize() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    ren.setSize(w, h); cam.aspect = w / h; fit();
    if (Stage.onresize) Stage.onresize(w / h);
  }
  function setView(v) { Object.assign(view, { w: 10, h: 10, y: 0, tilt: 55, cx: 0, cz: 0 }, v); fit(); }
  const target = new V();
  function fit() {
    if (!cam) return;
    dirty = true;
    if (chase) { cam.updateProjectionMatrix(); return; }
    const t = Math.max(12, Math.min(89.5, (top ? 89.5 : view.tilt) + tiltAdd)) * Math.PI / 180, a = yaw + (flip ? Math.PI : 0);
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
    sun.target.position.set(view.cx, 0, view.cz); sun.position.set(view.cx - r * .75, r * 2.1, view.cz + r * .55 - (flip ? r * 1.1 : 0));
    const c = sun.shadow.camera; c.left = -r * 1.25; c.right = r * 1.25; c.top = r * 1.25; c.bottom = -r * 1.25; c.near = .1; c.far = r * 6; c.updateProjectionMatrix();
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (frameFn) { frameFn(dt); dirty = true; }
    for (const [o, tw] of tweens) {
      dirty = true;
      const k = Math.max(0, Math.min(1, (now - tw.t0) / tw.ms)), e = ease(k);
      if (now < tw.t0) continue;
      for (let i = 0; i < 3; i++) {
        o.position.setComponent(i, tw.p0[i] + (tw.p[i] - tw.p0[i]) * e);
        o.rotation[['x', 'y', 'z'][i]] = tw.r0[i] + (tw.r[i] - tw.r0[i]) * e;
      }
      if (tw.arc) o.position.y += Math.sin(Math.PI * e) * tw.arc;
      o.scale.setScalar(Math.max(.0001, tw.s0 + (tw.s - tw.s0) * e));
      if (k >= 1) { tweens.delete(o); if (tw.done) tw.done(); }
    }
    if (bits.length) {
      dirty = true;
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.v.y -= 9 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w * dt; b.m.rotation.z += b.w * .7 * dt; b.life -= dt; if (b.life < 0) { root.remove(b.m); bits.splice(i, 1); } }
    }
    if (focusMark.visible) { dirty = true; focusMark.position.y = focusMark.userData.y + Math.sin(now / 160) * .08; focusMark.rotation.y = now / 500; }
    if (dirty && el.clientWidth) { dirty = false; ren.render(scene, cam); }
  }
  function go(o, p, r, s, { ms = 260, delay = 0, arc = 0, done } = {}) {
    if (calm || ms === 0) { o.position.set(...p); o.rotation.set(...r); o.scale.setScalar(s); tweens.delete(o); dirty = true; if (done) done(); return; }
    tweens.set(o, { t0: performance.now() + delay, ms, p0: o.position.toArray(), r0: [o.rotation.x, o.rotation.y, o.rotation.z], s0: o.scale.x, p, r, s, arc, done });
  }
  // items: {k, m, a, p, r, s, pick, label, drag, arc, ms, d, from}
  function sync(items, instant) {
    const seen = new Set();
    for (const it of items) {
      if (!it) continue;
      seen.add(it.k);
      const sig = it.m + JSON.stringify(it.a || 0), p = it.p || [0, 0, 0], r = it.r || [0, 0, 0], s = it.s ?? 1;
      let e = objs.get(it.k);
      if (!e || e.sig !== sig) {
        const o = Kit[it.m](...(it.a || []));
        if (e) { o.position.copy(e.o.position); o.rotation.copy(e.o.rotation); o.scale.copy(e.o.scale); tweens.delete(e.o); root.remove(e.o); }
        else { o.position.set(...(it.from || p)); o.rotation.set(...(it.fr || r)); o.scale.setScalar(instant || it.from || it.still ? s : .001); }
        e = { o, sig }; objs.set(it.k, e); o.userData.k = it.k; root.add(o);
      }
      e.it = it;
      const same = e.pose && e.pose.every((v, i) => Math.abs(v - [...p, ...r, s][i]) < 1e-5);
      e.pose = [...p, ...r, s];
      if (same && !tweens.has(e.o) && !e.loose) continue;
      if (same && tweens.has(e.o) && !instant) continue;
      e.loose = false;
      const dist = Math.hypot(e.o.position.x - p[0], e.o.position.z - p[2]);
      go(e.o, p, r, s, instant ? { ms: 0 } : { ms: it.ms || 260, delay: it.d || 0, arc: it.arc && dist > .1 ? it.arc : 0 });
    }
    for (const [k, e] of objs) if (!seen.has(k)) {
      objs.delete(k);
      if (instant) { tweens.delete(e.o); root.remove(e.o); }
      else go(e.o, e.o.position.toArray(), [e.o.rotation.x, e.o.rotation.y, e.o.rotation.z], .001, { ms: 180, delay: e.it.out || 0, done: () => root.remove(e.o) });
    }
    dirty = true;
  }
  function clear() {
    tweens.clear(); objs.clear(); bits.length = 0; root.clear(); frameFn = null; focusMark.visible = false; chase = null;
    yaw = 0; tiltAdd = 0; top = false; flip = false; cam.fov = 28; dirty = true;
  }
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function aim(x, y) { const b = ren.domElement.getBoundingClientRect(); nd.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); ray.setFromCamera(nd, cam); }
  function pickAt(x, y, skip) {
    aim(x, y);
    const list = []; for (const [k, e] of objs) if (e.it.pick !== undefined && !(skip && skip.includes(k))) list.push(e.o);
    const h = ray.intersectObjects(list, true)[0]; if (!h) return null;
    let o = h.object; while (o && !o.userData.k) o = o.parent;
    return o ? objs.get(o.userData.k).it : null;
  }
  function planeAt(x, y, h = 0) { aim(x, y); const p = new V(); return ray.ray.intersectPlane(new THREE.Plane(new V(0, 1, 0), -h), p) ? p : null; }
  function party() {
    if (calm) return; const cols = ['#ffd23f', '#ee4266', '#3bceac', '#fff', '#3a86ff'];
    for (let i = 0; i < 110; i++) { const m = new THREE.Mesh(Kit.geo.bit, Kit.mat(cols[i % 5], .6)); m.position.set(view.cx + (Math.random() - .5) * view.w, view.y + 1, view.cz + (Math.random() - .5) * view.h * .6); m.scale.setScalar(Math.max(view.w, view.h) / 11); root.add(m); bits.push({ m, v: new V((Math.random() - .5) * 5, 5 + Math.random() * 6, (Math.random() - .5) * 5), w: 4 + Math.random() * 8, life: 2.4 }); }
  }
  const screen = p => { const q = new V(...p).project(cam); return [q.x * cam.aspect, q.y]; };
  return {
    init, sync, clear, setView, place(h) { if (el !== h) { ro.unobserve(el); el = h; el.append(ren.domElement); ro.observe(el); } resize(); }, fit, pickAt, planeAt, party, screen, go, objs, view,
    get root() { return root; }, get cam() { return cam; }, get scene() { return scene; }, get ren() { return ren; }, get sun() { return sun; },
    set frame(f) { frameFn = f; }, dirty: () => { dirty = true; },
    set bg(c) { scene.background = new THREE.Color(c); scene.fog = null; dirty = true; },
    set chase(v) { chase = v; }, set flip(v) { flip = v; fit(); },
    get top() { return top; }, set top(v) { top = v; yaw = 0; tiltAdd = 0; fit(); },
    orbit(dx, dy) { if (top || chase) return; yaw = Math.max(-1.1, Math.min(1.1, yaw - dx * .005)); tiltAdd = Math.max(-35, Math.min(34, tiltAdd + dy * .18)); fit(); },
    mark(it) { focusMark.visible = !!it; if (it) { const e = objs.get(it.k), b = new THREE.Box3().setFromObject(e.o), s = Math.max(.6, view.w / 12); focusMark.scale.setScalar(s); focusMark.position.set((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2); focusMark.userData.y = b.max.y + .35 * s; } dirty = true; },
    settle() { for (const [o, t] of tweens) { o.position.set(...t.p); o.rotation.set(...t.r); o.scale.setScalar(t.s); if (t.done) t.done(); } tweens.clear(); dirty = true; }
  };
})();

// Small synthesized sounds
const Sound = (() => {
  let ac, on = store.get('sound') !== false;
  function tone(f, t = .08, type = 'sine', v = .12, at = 0) {
    if (!on) return; try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * .7, s + t);
      g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.001, s + t); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + t);
    } catch { }
  }
  return {
    get on() { return on; }, toggle() { on = !on; store.set('sound', on); return on; },
    tap() { tone(520, .05, 'triangle'); }, place() { tone(210, .09, 'triangle', .22); tone(900, .03, 'square', .02); },
    good() { tone(660, .1); tone(880, .14, 'sine', .12, .07); }, bad() { tone(170, .18, 'sawtooth', .06); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .14, i * .1)); }, lose() { [392, 330, 262].forEach((f, i) => tone(f, .25, 'triangle', .12, i * .13)); }
  };
})();

// Computer player for any two-player game that offers moves, play, over and value
function think(g, S, ms, maxDepth = 9) {
  const end = performance.now() + ms, mv = g.fast || g.moves, me = S.t;
  let best = null, n = 0;
  const neg = (s, d, a, b, ply) => {
    if ((++n & 127) === 0 && performance.now() > end) throw 0;
    const o = g.overFast ? g.overFast(s) : g.over(s);
    if (o) return o.win < 0 ? 0 : (o.win === s.t ? 1 : -1) * (1e6 - ply);
    if (d <= 0 && !(g.noisy && d > -5)) return (s.t ? -1 : 1) * g.value(s);
    let ms2 = mv(s);
    if (d <= 0) { const st = (s.t ? -1 : 1) * g.value(s); if (st >= b) return st; a = Math.max(a, st); ms2 = ms2.filter(m => g.noisy(s, m)); if (!ms2.length) return st; }
    if (g.rank) ms2 = ms2.map(m => [g.rank(s, m), m]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
    let top = d <= 0 ? a : -1e9;
    for (const m of ms2) { const v = -neg(g.play(s, m, true), d - 1, -b, -a, ply + 1); if (v > top) top = v; if (v > a) a = v; if (a >= b) break; }
    // every move left the king hanging: that is stalemate, unless the king is already attacked
    if (d > 0 && g.checked && top === ply + 2 - 1e6 && !g.checked(s) && !g.moves(s).length) return 0;
    return top;
  };
  let list = shuffle(g.moves(S).slice()); if (list.length < 2) return list[0]; const drawn = new Set(list.filter(m => { const o = g.over(g.play(S, m)); return o && o.win < 0; }));
  try {
    for (let d = 1; d <= maxDepth; d++) {
      let a = -1e9; const sc = [];
      for (const m of list) { const v = drawn.has(m) ? 0 : -neg(g.play(S, m, true), d - 1, -1e9, -a, 1); sc.push([v, m]); if (v > a) a = v; }
      sc.sort((x, y) => y[0] - x[0]); list = sc.map(x => x[1]); best = list[0]; if (Math.abs(sc[0][0]) > 9e5) break;
    }
  } catch (e) { if (e !== 0) throw e; }
  return best || list[0];
}
