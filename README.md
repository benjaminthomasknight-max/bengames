# BenGames

Thirty-six games in 3D that run in the browser, on a computer or a phone.

**[Play it here](https://claude.ai/artifact/W3j2WVYHJy4CVsdhgX6MJ7)**

- **Versus:** Chess, Checkers, Four in a row, Reversi, Backgammon, Mancala, Go, Gomoku, Cribbage, Thirty-one, Three in a row, Dots and boxes, Snakes and ladders. Play the computer or someone beside you.
- **Cards and tiles:** Klondike, Spider, Free Cell, Mahjong.
- **Words and puzzles:** Chess puzzles, Sudoku, Five letters, Word cross, 2048, Gem match, Fluid mix, Minesweeper, Cups, Copy cat, Game of Life.
- **Action:** Tower, Sky hopper, Spider swing, Thrust, Hospital rush, Air hockey, Bowling, Balloon pop.

Twenty-six of them can be played by two people on one screen. The menu keeps these together under **Play together, here**, with the ones that suit small children first. They have big targets, need little or no reading, and are over in a few minutes.

The eight classic board games have four computer levels, and most games have hints. After a game of Chess, Checkers, Four in a row, Reversi, Mancala, Go or Gomoku you can look back through it move by move, see where it turned and play on from any point. There are six daily puzzles, the same for everyone.

## Run it yourself

There is no build step and nothing is loaded from the web. Serve the folder with any web server and open the address in a browser:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000.

Online play uses a live connection that claude.ai provides, so it only works in the claude.ai version, for people who are signed in and invited. Everything else works anywhere.

## Install it as an app

Served from its own https address, such as GitHub Pages, BenGames can be installed on a phone or a computer. On an Android phone it opens full screen with its own icon; on a computer it opens in a window of its own. Once it has finished loading the first time, it works without internet. In Chrome, press **Install the app** on the menu, or choose **Add to Home screen** in Chrome's own menu.

After changing any file, run `python3 update-sw.py` so that installed copies pick up the change.

## A version for small children

`kids.html` is the same app with only the twelve games that suit small children, two easy word games (Spell it and Picture hunt, in `letters.js`), an easy computer player, and no links to other pages. It installs as an app of its own, with its own icon and its own saves. `update-sw.py` writes it from `index.html`. To have both apps on one phone, install this one first.

## How the code is laid out

| File | What it does |
| --- | --- |
| `index.html` | The page, menu and styles |
| `app.js` | Menu, game screen, saving, undo, input, looking back, daily puzzles |
| `engine.js` | 3D stage, animation, sound |
| `kit.js`, `kit2.js` | 3D models: pieces, cards, dice, boards |
| `core.js` | Shared basics and the general computer player |
| `mind.js` | Computer players for Chess, Go, Gomoku, Checkers, Reversi and Four in a row, and the solitaire solvers |
| `bgnet.js` | The backgammon player: a small neural network that learned by playing itself |
| `brain.js` | Runs the computer players in a separate thread |
| `boards.js`, `cards.js`, `extras.js`, `puzzles.js`, `tactics.js`, `tiles.js`, `action.js` | The games |
| `kids.js`, `party.js` | Games for small children and for two people at one screen |
| `letters.js` | The two word games on `kids.html` |
| `chesspuzzles.js` | Chess puzzles, generated for BenGames and checked with Stockfish |
| `net.js` | Online play, including checks on what the other player sends |
| `words.js` | Word lists |
| `pwa.js`, `sw.js`, `manifest.webmanifest`, `icons/` | Installing it as an app, and playing without internet |

A turn-based game describes how its board should look with a list of items, and the stage works out what to animate.

## How strong is the computer?

Measured in short test matches on one desktop computer, at the Expert level. A phone thinks more slowly, so it will be weaker there.

| Game | Opponent | Result |
| --- | --- | --- |
| Go, 9 × 9 | GNU Go, level 10 | 10 wins, 0 losses |
| Chess | Stockfish limited to 2200 | 5 wins in 6 fast games |
| Backgammon | GNU Backgammon, 0-ply | 44% of 400 games |

## Credits

Inspired by [AlexGames](https://github.com/alexbarry/AlexGames) by Alex Barry. BenGames is a separate project, written from scratch, and uses none of its code.

The game finder, favourites and surprise button follow ideas in [ABCGames](https://claude.ai/artifact/S1seVCAsRr39XuXXr9zfck), Conor’s much bigger collection that grew from BenGames. No code from it is used here.

Made with Claude, an AI assistant.

- [three.js](https://threejs.org), MIT licence, included as `three.min.js`
- Word lists from SCOWL by Kevin Atkinson, under the notice at the top of `words.js`
- Fonts: Titan One and Nunito, under the SIL Open Font License in `fonts/OFL.txt`

## Licence

MIT, see `LICENSE`. The word lists, fonts and three.js keep their own notices.
