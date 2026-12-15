# Gry bez sieci

English version: [README.md](README.md)

26 gier w czystym HTML, CSS i JavaScripcie, bez bibliotek i bez pobierania czegokolwiek z sieci.
Napisałem je na stary tablet Samsung Galaxy Tab A 7.0 (Android 5.1), który służy jako kiosk offline,
więc są ułożone pod dotykowy ekran 960×600 w poziomie, ale działają w każdej nowoczesnej przeglądarce.

Poza kartami do gry cała grafika jest rysowana w kodzie, a dźwięki są syntezowane przez Web Audio:
gry nie korzystają z plików z obrazkami ani dźwiękami.

![Menu gier, Czeluść, Pinball, Szachy, Madżong, Klondike, Poker, Sokoban i Puzzle](docs/images/games.jpg)

## Jak grać

Otwórz `games/index.html` w przeglądarce. Niczego nie trzeba instalować ani uruchamiać serwera.

## Gry

**Zręcznościowe**
- Wąż.
- Klocki: spadające klocki.
- Odbijanka: cegiełki i piłka.
- Posterunek i Pościg: strzelnice, w których dotykasz miejsca, w które strzelasz. Pościg ma do tego
  pościg samochodowy w pseudo-3D i dwa różne zakończenia.
- Pinball: z własną fizyką, bumperami, odbijaczami, tarczami i mnożnikiem premii.
- Czeluść: strzelanka FPP w WebGL, trzy poziomy.

**Logiczne**
- Puzzle: układanka z obrazkami rysowanymi w kodzie, od 6 do 96 elementów.
- Memory, Kulki, Tetravex.
- Przelewanka: przelewaj kolorową wodę, aż w każdej probówce zostanie jeden kolor.
- Madżong: pasjans mahjong; każde rozdanie da się ułożyć.
- Sokoban: 91 własnych poziomów. Każdy jest rozwiązywalny z założenia i oceniony przez solver;
  trudne pochodzą z przeszukiwania wstecz, które szuka pozycji najdalszej od rozwiązania.

**Planszowe: gra z komputerem**
- Szachy i Warcaby (zasady rosyjskie 8×8 albo polskie 10×10). Oba silniki są sprawdzone testem
  perft i grają na trzech poziomach.
- Statki.

**Karty**
- Poker: turniej Texas Hold'em z trzema botami.
- Kierki, Oczko, Wojna.
- Pasjanse: Klondike, FreeCell i Pająk.

**Słowne**
- Wisielec.
- Pięć liter: odgadnij pięcioliterowe słowo w sześciu próbach.

## Narzędzia

Generatory w `tools/`:
- `make_sokoban.mjs` i `merge_sokoban.mjs` budują łatwe poziomy Sokobana;
- `make_sokoban_hard.mjs` i `merge_hard.mjs` budują trudne;
- `make_words.py` buduje listy słów z list pisanych ręcznie;
- `fetch_cards.sh` pobiera obrazki kart.

## Testy

Silniki, które nie potrzebują strony, mają testy w Node 22 lub nowszym, bez instalowania
czegokolwiek:

```
npm test
```

Testy porównują ruchy szachów i warcabów z opublikowanymi wynikami perft, wszystkie pięciokartowe
układy pokera z ich znanymi liczebnościami, sprawdzają zasady Kierek, fizykę pinballa w całych
symulowanych grach, każde zapisane rozwiązanie Sokobana, listy słów i dopasowywanie puzzli.
GitHub Actions uruchamia je przy każdym pushu.

## Licencja

MIT, zob. [LICENSE](LICENSE). Obrazki kart (talia Dondorf) pochodzą z projektu
[Solitairey](https://github.com/foss-card-games/Solitairey) i są na licencji FreeBSD
([games/licenses/solitairey-LICENSE.txt](games/licenses/solitairey-LICENSE.txt)).
