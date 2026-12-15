# Gry bez sieci

Polska wersja: [README.pl.md](README.pl.md)

"Games without the internet": 26 games in plain HTML, CSS and JavaScript, with no libraries and
nothing fetched from the network. I wrote them for an old Samsung Galaxy Tab A 7.0 (Android 5.1)
that works as an offline kiosk, so they are laid out for a 960×600 landscape touch screen, but they
run in any modern browser. The games are in Polish.

Apart from the playing cards, the graphics are drawn in code and the sounds are synthesized with
Web Audio: the games use no image or sound files.

![The games menu, Czeluść, Pinball, Szachy, Madżong, Klondike, Poker, Sokoban and Puzzle](docs/images/games.jpg)

## Playing

Open `games/index.html` in a browser. There is nothing to install and no server to run.

## The games

**Arcade**
- Wąż: snake.
- Klocki: falling blocks.
- Odbijanka: bricks and a ball.
- Posterunek and Pościg: shooting galleries, where you tap where you shoot. Pościg adds a car chase
  in pseudo-3D and two different endings.
- Pinball: its own physics, with bumpers, slingshots, stand-up targets and a bonus multiplier.
- Czeluść: a first-person shooter in WebGL, three levels.

**Logic**
- Puzzle: a jigsaw with pictures drawn in code, from 6 to 96 pieces.
- Memory, Kulki (Color Lines), Tetravex.
- Przelewanka: pour colored water until every tube holds one color.
- Madżong: mahjong solitaire; every deal can be solved.
- Sokoban: 91 own levels. Every level is solvable by construction and graded by a solver; the hard
  ones come from a backwards search for the position farthest from the solution.

**Board games against the computer**
- Szachy (chess) and Warcaby (draughts: Russian 8×8 or Polish 10×10 rules). Both engines are
  checked with perft and play at three levels.
- Statki: battleship.

**Cards**
- Poker: a Texas Hold'em tournament against three bots.
- Kierki (hearts), Oczko (blackjack), Wojna (war).
- Solitaires: Klondike, FreeCell and Pająk (spider).

**Words**
- Wisielec: hangman.
- Pięć liter: guess a five-letter word in six tries.

## Tools

The generators in `tools/`:
- `make_sokoban.mjs` and `merge_sokoban.mjs` build the easy Sokoban levels;
- `make_sokoban_hard.mjs` and `merge_hard.mjs` build the hard ones;
- `make_words.py` builds the word lists from hand-written lists;
- `fetch_cards.sh` downloads the card images.

## Tests

The engines that need no page are tested in Node 22 or newer, with nothing to install:

```
npm test
```

The tests check chess and draughts move generation against published perft counts, every
five-card poker hand against the textbook frequencies, the rules of Kierki, pinball physics over
whole simulated games, every stored Sokoban solution, the word lists and the jigsaw snapping.
GitHub Actions runs them on every push.

## License

MIT, see [LICENSE](LICENSE). The Dondorf card images come from the
[Solitairey](https://github.com/foss-card-games/Solitairey) project under the FreeBSD license
([games/licenses/solitairey-LICENSE.txt](games/licenses/solitairey-LICENSE.txt)).
