# BenGames

Twenty games in 3D that run in the browser, on a computer or a phone.

**[Play it here](https://claude.ai/artifact/W3j2WVYHJy4CVsdhgX6MJ7)**

- **Two players:** Chess, Checkers, Reversi, Gomoku, Go, Backgammon. Play the computer or a friend on the same device.
- **Cards:** Klondike, Free Cell, Cribbage, Thirty-one.
- **Words and puzzles:** Five letters, Word cross, Gem match, Fluid mix, Minesweeper, Game of Life.
- **Action:** Sky hopper, Spider swing, Thrust, Hospital rush.

## Run it yourself

There is no build step. Serve the folder with any web server and open the address in a browser:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. It needs an internet connection the first time, because three.js and the fonts are loaded from the web.

Online play uses a live connection that claude.ai provides, so it only works in the claude.ai version, for people who are signed in and invited. Everything else works anywhere.

## How the code is laid out

| File | What it does |
| --- | --- |
| `index.html` | The page, menu and styles |
| `app.js` | Menu, game screen, saving, undo, input |
| `engine.js` | 3D stage, animation, sound, and the general computer player |
| `kit.js` | 3D models: pieces, cards, dice, boards |
| `boards.js`, `cards.js`, `puzzles.js`, `action.js` | The games |
| `net.js` | Online play, including checks on what the other player sends |
| `words.js` | Word lists |

A turn-based game describes how its board should look with a list of items, and the stage works out what to animate.

## Credits

Inspired by [AlexGames](https://github.com/alexbarry/AlexGames) by Alex Barry. BenGames is a separate project, written from scratch, and uses none of its code.

Made with Claude, an AI assistant.

- [three.js](https://threejs.org), MIT licence
- Word lists from SCOWL by Kevin Atkinson, under the notice at the top of `words.js`
- Fonts: Titan One and Nunito, from Google Fonts

## Licence

MIT, see `LICENSE`. The word lists in `words.js` keep their own notice.
