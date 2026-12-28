// Two word games for children who are just starting to read. Only kids.html loads this file.
// Pictures are the device's own emoji, and the device's own voice says the words, so nothing is fetched from the web.
const PICS = {
  3: 'cat🐱 dog🐶 pig🐷 cow🐮 hat🎩 bus🚌 sun🌞 bee🐝 bed🛏️ key🔑 egg🥚 car🚗 bat🦇 fox🦊 ant🐜 owl🦉 box📦 ear👂',
  4: 'fish🐟 frog🐸 duck🦆 bear🐻 lion🦁 tree🌳 star⭐ moon🌙 cake🎂 bird🐦 boat⛵ book📖 shoe👟 door🚪 milk🥛 leaf🍁 corn🌽 drum🥁 crab🦀 goat🐐 bell🔔',
  5: 'apple🍎 train🚂 truck🚚 snake🐍 mouse🐭 horse🐴 sheep🐑 whale🐳 pizza🍕 house🏠 robot🤖 heart❤️ tiger🐯 zebra🦓 lemon🍋 bread🍞'
};
const PIC = {}, WORDS_OF = {}; for (const n in PICS) WORDS_OF[n] = PICS[n].split(' ').map(x => { const w = x.match(/^[a-z]+/)[0]; PIC[w] = x.slice(w.length); return w; });
// the device's own voice. It follows the Sound setting, and the games work without it too
const Say = {
  can: typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined',
  it(t, more) { if (!this.can || !Sound.on) return; try { if (!more) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-CA'; u.rate = .85; speechSynthesis.speak(u); } catch { } },
  letter(c, more) { this.it(c === 'a' ? 'ay' : c, more); }, // a lone "a" can come out as "uh"
  hush() { if (this.can) try { speechSynthesis.cancel(); } catch { } }
};
Kit.picture = (e, w, c) => {
  const map = Kit.tex('pic' + e, 256, 256, (g, W) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '190px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; const m = g.measureText(e), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent; g.fillStyle = '#000'; g.fillText(e, W / 2, W / 2 + (Number.isFinite(up) ? (up - dn) / 2 : 12)); });
  const top = new THREE.Mesh(Kit.G('pic' + w, () => new THREE.PlaneGeometry(w * .84, w * .84).rotateX(-Math.PI / 2)), Kit['picm' + e] = Kit['picm' + e] || new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })); top.position.y = .275;
  return Kit.group(Kit.slab(w, w, .26, c, w * .14), top);
};
{
  const CHEER = ['Yes!', 'Great!', 'Well done!', 'Super!', 'You got it!'], cheer = () => CHEER[rnd(CHEER.length)], ROUND = 5;
  const CASE = { k: 'cap', label: 'Letters', choices: [['yes', 'Capitals'], ['no', 'Small letters']] }, show = (c, G) => G.opt.cap === 'no' ? c : c.toUpperCase();
  const wide = G => !G.portrait, list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  // a wrong tap: a soft sound and a wobble, and nothing is lost
  const oops = (G, i) => { Sound.tap(); const n = G.ui = { bad: i, tilt: 1 }; G.draw(); for (const [t, ms] of [[-1, 130], [1, 260], [0, 390]]) G.later(() => { if (G.ui === n) { n.tilt = t; G.draw(); } }, ms); };

  /* Spell it. S.q holds the words of this round, S.i the word now, S.t its letter tiles, S.on the tiles used so far, S.no the wrong taps at this letter */
  const lay = (q, i, first) => { const w = q[i], need = first ? [w[0]] : [...w], t = need.slice(), pool = [...'abcdefghiklmnoprstuw'].filter(c => !w.includes(c)); while (t.length < need.length + (first ? 3 : 2)) t.push(pool.splice(rnd(pool.length), 1)[0]); shuffle(t); return { q, i, first, t, on: [], no: 0 }; };
  const want = S => S.q[S.i][S.on.length], full = S => S.on.length === (S.first ? 1 : S.q[S.i].length);
  game({
    id: 'spell', name: 'Spell it', color: '#2b7a78', group: 'solo', noUndo: 1, tilt: 62, tag: 'See it, hear it, spell it', blurb: 'Look at the picture and tap the letters.', tip: 'Tap the picture to hear the word. Then tap its letters in order.',
    view: G => wide(G) ? { w: 13, h: 6.4, y: .4 } : { w: 6.5, h: 9.7, y: .4 },
    opts: [{ k: 'n', label: 'Words', choices: [['first', 'First letter only'], ['3', 'Three letters'], ['4', 'Four letters'], ['5', 'Five letters']], def: '3' }, CASE],
    rules: ['Look at the picture. Tap it to hear the word.', 'Tap the letters in order to spell the word.', 'A wrong letter just wobbles. After two, the right one lights up.', 'Five words make a round. New game has longer words, or only the first letter.'],
    init: o => { const first = o.n === 'first', n = WORDS_OF[o.n] ? o.n : '3', q = shuffle((first ? [...WORDS_OF[3], ...WORDS_OF[4]] : WORDS_OF[n]).slice()).slice(0, ROUND); return lay(q, 0, first); },
    enter(G) { G.me = 0; G.keep.said = null; },
    result: S => S.i === S.q.length - 1 && S.end ? { title: 'You did it!', text: `You spelled ${list(S.q)}.`, win: true } : null,
    say: S => full(S) ? S.q[S.i].toUpperCase() : `Word ${S.i + 1} of ${S.q.length}`,
    btns(S) { return Say.can && Sound.on ? [['Hear it', () => Say.it(S.q[S.i])]] : []; },
    auto(G) {
      const S = G.S, w = S.q[S.i]; if (G.keep.said !== S.i + w) { G.keep.said = S.i + w; G.later(() => Say.it(w), 450); }
      if (!full(S)) return; G.busy = true; G.later(() => { Sound.good(); G.flash(cheer()); Say.it(w); }, 420); G.later(() => { G.busy = false; G.commit(S.i < S.q.length - 1 ? lay(S.q, S.i + 1, S.first) : { ...S, end: 1 }); }, 2300);
    },
    tap(S, p, G) {
      if (p === 'pic') return Say.it(S.q[S.i]); if (G.busy || full(S) || S.on.includes(p)) return;
      if (S.t[p] === want(S)) { Sound.place(); Say.letter(S.t[p]); return G.commit({ ...S, on: [...S.on, p], no: 0 }); }
      Say.letter(S.t[p]); S.no++; G.save(); oops(G, p);
    },
    keydown(e, G) { const c = e.key.toLowerCase(), S = G.S; if (!/^[a-z]$/.test(c)) return false; const i = S.t.findIndex((x, i) => x === c && !S.on.includes(i)); if (i >= 0) this.tap(S, i, G); return i >= 0; },
    draw(S, G) {
      const w = S.q[S.i], n = w.length, W = wide(G), id = S.i + '.', o = [], sw = Math.min(1.25, 6 / n), cx = W ? 3 : 0, sx = j => cx + (j - (n - 1) / 2) * sw, sz = W ? -1.7 : 1.05, half = S.t.length > 4 ? Math.ceil(S.t.length / 2) : S.t.length, step = 1.5;
      o.push({ k: 'pic' + id, m: 'picture', a: [PIC[w], 4, '#ffffff'], p: W ? [-3.9, 0, 0] : [0, 0, -2.75], pick: 'pic', label: 'picture, tap to hear the word', s: 1, from: W ? [-12, 0, 0] : [0, 0, -10], ms: 420, still: 1 });
      [...w].forEach((c, j) => { const given = S.first && j; o.push({ k: 'h' + id + j, m: 'letter', a: [given ? show(c, G) : '', given ? '#d9efec' : j === S.on.length ? '#ffe28a' : '#1d5755', '#1c2b33'], p: [sx(j), -.12, sz], s: sw * .98, still: 1 }); });
      S.t.forEach((c, i) => { const at = S.on.indexOf(i), row = i < half ? 0 : 1, m = row ? S.t.length - half : half, q = i - row * half, lit = S.no > 1 && at < 0 && c === want(S), x = cx + (q - (m - 1) / 2) * step, z = (W ? .55 : 2.75) + row * 1.5; o.push({ k: 't' + id + i, m: 'letter', a: [show(c, G), at >= 0 ? '#2f9e5b' : lit ? '#ffc53a' : '#fffaf0', at >= 0 ? '#fff' : '#1c2b33', 1.36], p: at < 0 ? [x, lit ? .15 : 0, z] : [sx(at), .1, sz], s: at < 0 ? 1 : sw * .7, r: [0, G.ui.bad === i ? (G.ui.tilt || 0) * .22 : 0, 0], arc: .9, ms: G.ui.bad === i ? 120 : 340, pick: at < 0 ? i : undefined, label: at < 0 ? 'letter ' + c : undefined }); }); return o;
    }, _t: { lay, want, full }
  });

  /* Picture hunt. S.q holds the answers, S.p the pictures now, S.x the ones tried */
  const deal = (q, i, how, n) => { const w = q[i], all = Object.keys(PIC), seen = new Set(how === 'read' ? [w] : [w[0]]), p = [w]; for (const c of shuffle(all.slice())) { if (p.length === n) break; const k = how === 'read' ? c : c[0]; if (seen.has(k) || c === w || (how === 'read' && c.length !== w.length) || (w === 'bird' && (c === 'duck' || c === 'owl'))) continue; seen.add(k); p.push(c); } return { q, i, how, n, p: shuffle(p), x: [], ok: 0 }; };
  const ask = S => S.how === 'read' ? 'Find the word' : `Which one starts with ${S.q[S.i][0].toUpperCase()}?`, speak = S => S.how === 'read' ? Say.it('Which picture is this word?') : Say.it(`Which one starts with ${S.q[S.i][0] === 'a' ? 'ay' : S.q[S.i][0]}?`);
  game({
    id: 'hunt', name: 'Picture hunt', color: '#8a4b9c', group: 'solo', noUndo: 1, tilt: 62, tag: 'Match letters and pictures', blurb: 'Find the picture that starts with the letter, or read the word.', tip: 'Look at the letter. Tap the picture that starts with it.',
    view: G => wide(G) ? { w: 13, h: 6.4, y: .4 } : { w: 6.5, h: 9.7, y: .4 },
    opts: [{ k: 'how', label: 'Find', choices: [['start', 'What starts with a letter'], ['read', 'The word you read']] }, { k: 'n', label: 'Pictures', choices: [['2', 'Two'], ['4', 'Four']], def: '4' }, CASE],
    rules: ['Look at the letter, or read the word.', 'Tap the picture that goes with it. Each picture says its name.', 'A wrong picture just steps aside. Try another.', 'Five in a round. New game changes from letters to whole words.'],
    init: o => { const how = o.how === 'read' ? 'read' : 'start', all = how === 'read' ? [...WORDS_OF[3], ...WORDS_OF[4]] : Object.keys(PIC), q = [], seen = new Set(); for (const w of shuffle(all.slice())) { const k = how === 'read' ? w : w[0]; if (!seen.has(k)) { seen.add(k); q.push(w); } if (q.length === ROUND) break; } return deal(q, 0, how, +o.n === 2 ? 2 : 4); },
    enter(G) { G.me = 0; G.keep.said = null; },
    result: S => S.end ? { title: 'You found them all!', text: S.how === 'read' ? `You read ${list(S.q)}.` : `You found ${list(S.q)}.`, win: true } : null,
    say: S => S.ok ? S.q[S.i].toUpperCase() : ask(S),
    btns(S) { return Say.can && Sound.on ? [[S.how === 'read' ? 'Help me read' : 'Hear it', () => S.how === 'read' ? Say.it(S.q[S.i]) : speak(S)]] : []; },
    auto(G) {
      const S = G.S, tag = S.i + S.q[S.i]; if (G.keep.said !== tag) { G.keep.said = tag; if (S.how !== 'read' || !S.i) G.later(() => speak(S), 450); }
      if (!S.ok) return; G.busy = true; G.later(() => { Sound.good(); G.flash(cheer()); }, 250); G.later(() => { G.busy = false; G.commit(S.i < S.q.length - 1 ? deal(S.q, S.i + 1, S.how, S.n) : { ...S, end: 1 }); }, 2000);
    },
    tap(S, p, G) {
      if (p === 'ask') return S.how === 'read' ? null : speak(S); if (G.busy || S.ok || S.x.includes(p)) return; const w = S.p[p]; Say.it(w);
      if (w === S.q[S.i]) { Sound.place(); return G.commit({ ...S, ok: 1 }); } Sound.tap(); G.commit({ ...S, x: [...S.x, p] });
    },
    keydown(e, G) { const i = '1234'.indexOf(e.key); if (i < 0 || i >= G.S.p.length) return false; this.tap(G.S, i, G); return true; },
    draw(S, G) {
      const w = S.q[S.i], W = wide(G), id = S.i + '.', o = [], cx = W ? 2.9 : 0, cz = W ? 0 : 1.75, z = S.n === 2 ? 3.1 : 2.95, read = S.how === 'read', T = read ? [...w] : [w[0]], sw = read ? 1.3 : 2.4;
      T.forEach((c, j) => o.push({ k: 'a' + id + j, m: 'letter', a: [show(c, G), '#ffd23f', '#3a1746'], p: [(W ? -3.7 : 0) + (j - (T.length - 1) / 2) * sw, 0, W ? 0 : -3.35], s: sw * (read ? .98 : 1), from: [W ? -12 : 0, 0, W ? 0 : -10], ms: 420, d: j * 70, still: 1, pick: 'ask', label: 'letter ' + c }));
      S.p.forEach((x, i) => { const gone = S.x.includes(i), win = S.ok && x === w, rows = S.n === 2 && !W ? 1 : S.n / 2, col = i % 2, row = i / 2 | 0; o.push({ k: 'p' + id + i, m: 'picture', a: [PIC[x], 2.8, win ? '#8fe0a5' : '#ffffff'], p: [cx + (col - .5) * z, win ? .35 : 0, cz + (S.n === 2 ? 0 : (row - .5) * z)], s: gone ? .55 : win ? 1.06 : 1, ms: 260, d: 0, pick: gone ? undefined : i, label: `picture ${i + 1}: ${x}` }); }); return o;
    }, _t: { deal }
  });
}
