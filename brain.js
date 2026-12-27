// The computer player, in a thread of its own so the page never freezes while it thinks
importScripts('core.js', 'mind.js', 'bgnet.js', 'boards.js', 'cards.js', 'extras.js', 'kids.js');
BG.time = 1.7;
onmessage = e => { const { n, id, S, L } = e.data; let m = null, bad = false; try { m = BG.choose(id, S, L); } catch { bad = true; } postMessage({ n, m, bad }); };
postMessage({ ready: true });
