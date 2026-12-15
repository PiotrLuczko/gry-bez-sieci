#!/usr/bin/env python3
"""Builds games/slowne/words.js from the hand-written word lists below (own work, base forms only)."""
import json, unicodedata, pathlib, re

FIVE_LETTER = """
adres akcja album alarm anioł apel arbuz aula autor bajka balon bania barek bazar bicie biuro blask bluza bomba brama brzeg budka  bufet burak burza butla cegła cebula chata chleb chmura chora chór cienie ciasto cisza cyrk cytryna   czoło dach dama data deska dobry drewno drzwi dumny dusza dworzec dymek dzban dzień dzięki
fajka farba fasola felga fikcja filar film firma flaga flet forma fotel fryzura fujarka gaśnica gawra gazeta gęsty gitara glina głowa  góral gospoda gracz granat grill grosz grzyb gwiazda gwizd
hałas herbata hotel huśtawka igła iskra jabłko jadło jaskra jazda jeden jeleń jesień jezdnia jezioro kabel kajak kakao kalka kamień kanał kapela karta kasza kasyno kawał kiosk klasa klatka klucz kłoda kobra kocioł kogut kolej komin koniec kopia kora korek kosmos kostka kotek kraj krata krowa krzak kubek kucyk kufel kukła kurtka kwiat
lalka lampa lasek latarnia lekcja  leszcz lewy liczba lista listek litera lodowy łabędź łajba łapa łazienka łąka łódka łokieć łoże łuk maczuga magia maluch mapa margaryna marka maska masło mecz meble melon metal metro mgła miara miasto miecz miejsce miska mleko młot mnich modem molo morze most motyl mucha mural muzyka mysz
nagroda nalot narta nauka nerka niebo nitka nocnik norka nowość nożyk nuta obraz obrus ocean ogień ogród okno okręt okulary olej oliwa opał opona orzech osioł osoba ostrze owoc ozdoba
palec pałac panda papier parasol park parkiet pasek pasta patyk pchła pelikan pędzel perła piasek piekło pieniądz piła pilot pinezka pióro piwnica plaża plama plakat plan plecak płot pług pocisk podłoga pokój polana pole pomoc ponton popiół portfel poduszka poczta pończocha prąd prawo pralka proch prosię prysznic przód pszenica pudło pustka puszka pyszny
rabat radio rakieta rama ramię ranek rzeka regał rekin rondel rosa rower rozum ruina ryba rynek ryż rzeka
sałata samolot sanki sarna seans sejf serce siano sieć sikorka skała skarb sklep skóra skrzynia słoma słoń słowo smok smutek  sobota sofa sokół sowa sport stajnia  stodoła stół strach strona strop struna strzała student sufit sukienka szafa szal szczur szkoła szlak szopa sztuka szyba
talerz tablica tama taniec targ taśma tęcza tłum tomat tłok tort tratwa trawa tron trumna truskawka tulipan tunel  tydzień tygrys tytuł
ucho ulica umowa uśmiech ul urlop usta uszy
walka wanna waga warga wata wąwóz wełna wiatr wiązka wiek wieś wiew wiosło wisior  wiśnia witryna woda wojna wrona wrota wstążka wulkan wyspa wzgórze
zamek zapach zasłona zbiór zebra zegar zeszyt ziarno ziemia zima zioło złoto zmrok znak zoo zupa zwierzę zwrot żaba żagiel żaluzja żarówka żołądź żubr żuk żyto
duży mały nowy stary młody biały żółty ładny cichy słaby silny wolny lekki zimny pusty pełny chory mądry głupi niski gruby chudy długi wąski
pisać kupić dawać mówić robić lubić pytać leżeć latać czuwać biegać
ślimak śpiący śliwka średni światło święto świerk świnia
kotka kaczka kurka gęsi wilki orzeł wróbel motyl pająk sokół sroka gołąb konik bydło rybka żabka
cukier chleb ciasto pączek kotlet naleśnik pierogi barszcz ogórek pomidor papryka kapusta ziemniak marchew sałatka kluski sernik makowiec
jajko masło mleko ser szynka kawa herbata sok woda ryż groch fasola
piłka bramka boisko rakieta narty łyżwy szachy kostka klocki puzzle latawiec
poniedziałek wtorek środa czwartek piątek sobota niedziela styczeń luty marzec kwiecień maj czerwiec lipiec sierpień wrzesień

bagaż balet bilet bitwa dzwon hasło kolor kolano krzyk lider łóżko piach pupil robak ruchy rzepa słoik szpak tabor tykwa umysł wafel wiara wieża wózek wrzos zając zakon zapas żmija garść grota harfa kadet kocur kołek kraby kupon chaos deser dukat dysk dziad gmina jodła kilof klaun kurek kwota lotos łyżka nurek rondo widok
""".split()

def nfc(s):
    return unicodedata.normalize('NFC', s.lower())

five_letter = sorted({nfc(w) for w in FIVE_LETTER if len(nfc(w)) == 5 and re.fullmatch(r'[a-ząćęłńóśźż]+', nfc(w))})

HANG = {
 'Zwierzęta': "żyrafa słoń hipopotam krokodyl nosorożec kangur pingwin delfin rekin wieloryb bocian jaskółka wiewiórka jeż borsuk niedźwiedź jeleń sarna zając królik chomik papuga kanarek kaczka indyk kurczak owca świnia osioł pszczoła mrówka biedronka motyl ważka komar pająk ślimak jaszczurka żółw małpa goryl szympans tygrys pantera gepard zebra wielbłąd mors pelikan flaming struś sokół dzięcioł kukułka wróbel sikorka koala wydra bóbr łabędź szczupak karaluch szerszeń".split(),
 'Jedzenie': "jabłko gruszka śliwka wiśnia czereśnia truskawka malina borówka arbuz melon banan pomarańcza cytryna ananas winogrono morela brzoskwinia marchewka ziemniak pomidor ogórek cebula czosnek sałata kapusta papryka kalafior brokuły szpinak groszek fasola kukurydza rzodkiewka dynia bułka masło jajko mleko kiełbasa szynka pierogi zupa naleśniki makaron pizza ciasto czekolada lody sernik pączek herbata kawa ketchup kisiel budyń galaretka barszcz kotlet".split(),
 'Miasta i miejsca': "warszawa kraków wrocław poznań gdańsk szczecin lublin katowice białystok gdynia częstochowa radom toruń kielce rzeszów opole olsztyn zakopane sopot gniezno tatry mazury bałtyk karkonosze śnieżka bieszczady berlin paryż londyn rzym madryt praga wiedeń moskwa nowy-jork".replace('nowy-jork','').split(),
 'Dom i przedmioty': "krzesło łóżko szafa lampa zegar telewizor komputer telefon lodówka kuchenka okno drzwi dywan poduszka kołdra szczotka parasol plecak portfel okulary zegarek klucz nożyczki młotek łopata drabina walizka latarka odkurzacz pralka żelazko czajnik garnek patelnia widelec łyżka talerz kubek szklanka lustro firanka".split(),
 'Pojazdy': "rower samochód autobus pociąg samolot statek tramwaj motocykl helikopter łódź hulajnoga ciężarówka traktor rakieta metro balon karetka rolki".split(),
 'Zawody': "lekarz nauczyciel strażak policjant kucharz piekarz rolnik kierowca pilot marynarz górnik malarz fryzjer inżynier aktor piosenkarz listonosz dentysta weterynarz architekt kelner sprzedawca elektryk hydraulik stolarz krawiec bibliotekarz fotograf dziennikarz".split(),
 'Przyroda': "drzewo las góra rzeka jezioro morze ocean wyspa pustynia wulkan jaskinia łąka chmura deszcz śnieg burza tęcza słońce księżyc gwiazda planeta wiatr mróz kwiat róża tulipan stokrotka słonecznik dąb sosna brzoza świerk jabłoń wodospad plaża kamień piasek grzyb mech paproć".split(),
 'Sport i zabawa': "piłka bramka boisko rakieta siatkówka koszykówka pływanie narty łyżwy bieganie szachy warcaby puzzle klocki huśtawka zjeżdżalnia latawiec balon lalka piaskownica trampolina wrotki nurkowanie wspinaczka".split(),
}
hang = {}
for cat, ws in HANG.items():
    out = sorted({nfc(w) for w in ws if 5 <= len(nfc(w)) <= 14 and re.fullmatch(r'[a-ząćęłńóśźż]+', nfc(w))})
    hang[cat] = out

js = '// Generated by tools/make_words.py from hand-written lists. Pięć liter answers are 5 letters; hangman words are grouped by category.\n'
js += 'window.FIVE_LETTER_WORDS = ' + json.dumps(five_letter, ensure_ascii=False) + ';\n'
js += 'window.HANG_WORDS = ' + json.dumps(hang, ensure_ascii=False) + ';\n'
pathlib.Path(__file__).resolve().parent.parent.joinpath('games/slowne/words.js').write_text(js, encoding='utf-8')
print('five letters', len(five_letter), ' hangman', sum(len(v) for v in hang.values()))
print(' '.join(five_letter))
