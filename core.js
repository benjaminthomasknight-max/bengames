// Shared by the page and by the computer player's worker: the list of games, chance, and the search
const BG = { games: [], time: 1, clone: o => JSON.parse(JSON.stringify(o)) };
const game = g => BG.games.push(g);
let rand = Math.random;
const rnd = n => Math.floor(rand() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// run f with dice that always fall the same way for the same text, so everyone gets the same daily puzzle
const seeded = (text, f) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const keep = rand; rand = () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; try { return f(); } finally { rand = keep; } };
// what the computer plays in game `id` from position S at level L
BG.choose = (id, S, L) => { const g = BG.games.find(g => g.id === id); return L === 'rate' ? g.rate(S) : g.pick(S, L); };

// Computer player for any two-player game that offers moves, play, over and value
function think(g, S, ms, maxDepth = 9, full) {
  const end = performance.now() + ms, mv = g.fast || g.moves, me = S.t;
  let best = null, n = 0;
  const neg = (s, d, a, b, ply) => {
    if ((++n & 127) === 0 && performance.now() > end) throw 0;
    const o = g.overFast ? g.overFast(s) : g.over(s);
    if (o) return o.win < 0 ? 0 : (o.win === s.t ? 1 : -1) * (1e6 - ply);
    if (d <= 0 && !(g.noisy && d > -5)) return (s.t ? -1 : 1) * g.value(s);
    let ms2 = mv(s);
    let must = false; if (d <= 0) { const st = (s.t ? -1 : 1) * g.value(s), all = ms2.length; ms2 = ms2.filter(m => g.noisy(s, m)); if (!ms2.length) return st; must = ms2.length === all; if (!must) { if (st >= b) return st; a = Math.max(a, st); } } // standing still is only an option if some quiet move exists
    if (g.rank) ms2 = ms2.map(m => [g.rank(s, m), m]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
    let top = d <= 0 && !must ? a : -1e9;
    for (const m of ms2) { const q = g.play(s, m, true), v = q.t === s.t ? neg(q, d - 1, a, b, ply + 1) : -neg(q, d - 1, -b, -a, ply + 1); // some moves earn another turn
      if (v > top) top = v; if (v > a) a = v; if (a >= b) break; }
    // every move left the king hanging: that is stalemate, unless the king is already attacked
    if (d > 0 && g.checked && top === ply + 2 - 1e6 && !g.checked(s) && !g.moves(s).length) return 0;
    return top;
  };
  let list = shuffle(g.moves(S).slice()); think.score = null; if (list.length < 2 && !full) return list[0]; const drawn = new Set(list.filter(m => { const o = g.over(g.play(S, m)); return o && o.win < 0; }));
  try {
    for (let d = 1; d <= maxDepth; d++) {
      let a = -1e9; const sc = [];
      for (const m of list) { const q = g.play(S, m, true), v = drawn.has(m) ? 0 : q.t === S.t ? neg(q, d - 1, a, 1e9, 1) : -neg(q, d - 1, -1e9, -a, 1); sc.push([v, m]); if (v > a) a = v; }
      sc.sort((x, y) => y[0] - x[0]); list = sc.map(x => x[1]); best = list[0]; think.score = sc[0][0]; if (Math.abs(sc[0][0]) > 9e5) break;
    }
  } catch (e) { if (e !== 0) throw e; }
  return best || list[0];
}
