# Akcja na Fuledzie: spacer po scenie

Statyczna strona: animacja całego nagrania (10:24), dźwięk słyszany od strony postaci, chodzenie po terenie.

## Zanim wrzucisz

Strona na GitHub Pages jest **publiczna** (także zwykle przy prywatnym repozytorium). Zawiera prawdziwe nagranie głosów
i postacie wzorowane na konkretnych osobach. Upewnij się, że te osoby się zgadzają, w szczególności starszy pan.

## Wgranie (przez stronę GitHuba)

1. Utwórz nowe repozytorium, np. `fuleda`.
2. „Add file” → „Upload files” i przeciągnij **zawartość** tego folderu: `index.html`, `app.js`, `fps.js`, `.nojekyll`, folder `data`.
3. Settings → Pages → Source: „Deploy from a branch”, branch `main`, folder `/ (root)` → Save.
4. Po kilku minutach strona będzie pod `https://TWOJA-NAZWA.github.io/fuleda/`.

## Podgląd na komputerze

Otwarcie `index.html` dwuklikiem nie działa (przeglądarka blokuje wczytywanie plików). Uruchom w tym folderze:

    python -m http.server 8000

i otwórz http://localhost:8000

## Aktualizacja po zmianach w Blenderze

W Blenderze uruchom `..\export_web.py`. Dźwięk (`data\audio.mp3`) powstaje tylko, gdy go nie ma; usuń go, jeśli zmieniło się nagranie.

## Różnice względem renderu

Oświetlenie, woda i niebo są przybliżone (przeglądarka, nie EEVEE). Animacja ma 8 kluczy na sekundę z płynnym przejściem.
Biblioteka three.js 0.170.0 wczytuje się z cdn.jsdelivr.net.

## Strzelanie (fps.js)

Bronie: 1 strzelba (6 naboi, ładowana po jednym), 2 pistolet (12 naboi, mały odrzut), 3 M4 (30 naboi, seria przy przytrzymaniu),
4 snajperka (5 naboi, zamek ręczny, luneta przy celowaniu). Przy celowaniu nie ma celownika, celuje się muszką.
Lewy przycisk myszy: strzał, prawy: celowanie z lekkim zoomem (włącz/wyłącz), R: przeładowanie, 1/2/3/4 lub kółko: zmiana broni.
Na telefonie przyciski „Strzał”, „R”, „Cel”, „Broń”.
Odrzut jak w CS:GO: kamera podskakuje i sama wraca na miejsce, przy serii odrzut narasta, myszką można go kontrować.
Cele to wyłącznie fikcyjne postacie: Basia (biegająca, krzycząca kobieta) i losowi przechodnie (zawsze co najmniej jeden, docelowo 4, odradzają się).
Postacie z nagrania nie są celem: pociski przez nie przechodzą.
Obrażenia: głowa = urwana głowa i śmierć; ręka = odpada, postać dalej działa; noga = odpada, postać się czołga;
tors = śmierć po 2 trafieniach albo po 1, jeśli postać straciła już kończynę. Krzyk jest syntezowany w przeglądarce (stały głos),
kwestie Basi czyta systemowa synteza mowy (kobiecy polski głos, jeśli jest w systemie). `?cisza` w adresie wycisza wszystko.
