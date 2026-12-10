# Akcja na Fuledzie: spacer po scenie

Statyczna strona: animacja całego nagrania (10:24), dźwięk słyszany od strony postaci, chodzenie po terenie.

## Zanim wrzucisz

Strona na GitHub Pages jest **publiczna** (także zwykle przy prywatnym repozytorium). Zawiera prawdziwe nagranie głosów
i postacie wzorowane na konkretnych osobach. Upewnij się, że te osoby się zgadzają, w szczególności starszy pan.

## Wgranie (przez stronę GitHuba)

1. Utwórz nowe repozytorium, np. `fuleda`.
2. „Add file” → „Upload files” i przeciągnij **zawartość** tego folderu: `index.html`, `app.js`, `fps.js`, `postacie.js`, `testowa.js`, `car.js`, `okolica.js`, `mieszkanie.js`, `dzialka.js`, `net.js`, `kreator.js`, `.nojekyll`, folder `data`.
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
Spacja: skok (ok. 1,1 m), można wskoczyć na niskie przeszkody do ok. 1 m (ich wysokości liczone z geometrii przy wczytaniu).
Nagranie sceny ma mały pasek na dole (pauza, przewijanie, głośność); spacja już go nie pauzuje.
Na telefonie (poziomo, pełny ekran), układ jak w strzelankach mobilnych: lewa część ekranu to pływający joystick (pojawia się pod palcem,
wychylenie do końca = bieg), prawa część to rozglądanie. Duży czerwony przycisk strzela, a przeciągnięty obraca kamerę; mały czerwony
po lewej to drugi spust. Do tego R, ⇅ (zmiana broni), ◎ (celowanie), ↑ (skok). Każdy palec jest śledzony osobno.
Zmiana broni wyłącza celowanie.
Odrzut jak w CS:GO: kamera podskakuje i sama wraca na miejsce, przy serii odrzut narasta, myszką można go kontrować.
Cele to wyłącznie fikcyjne postacie: Basia (biegająca, krzycząca kobieta) i losowi przechodnie (zawsze co najmniej jeden, docelowo 4, odradzają się).
Postacie z nagrania nie są celem: pociski przez nie przechodzą.
Obrażenia: głowa = urwana głowa i śmierć; ręka = odpada, postać dalej działa; noga = odpada, postać się czołga;
tors = śmierć po 2 trafieniach albo po 1, jeśli postać straciła już kończynę.
Bez rąk i nóg postać turla się najwyżej minutę, potem umiera. Trafiona oderwana część ciała odskakuje. Krzyk jest syntezowany w przeglądarce (stały głos),
kwestie Basi czyta systemowa synteza mowy (kobiecy polski głos, jeśli jest w systemie). `?cisza` w adresie wycisza wszystko.

## Poprawka postaci z nagrania

Wagi kości zapisane w bajtach sumowały się czasem do 254 lub 256 zamiast 255; przy kościach w układzie świata dawało to
przesunięcia o kilka cm i „kolce” na szyi. `app.js` wyrównuje sumy przy wczytaniu, a `export_web.py` zapisuje już poprawne wagi.

## Samochód (car.js)

Do jazdy służy czerwony Golf zaparkowany w scenie (przy Kangoo): jego trójkąty są przy wczytaniu wycinane z otoczenia i składane w auto.
**E** wsiada/wysiada (trzeba stać przy aucie), **Z** przełącza widok z kabiny / zza auta (kamera płynnie dogania auto i nie wchodzi w przeszkody).
W/S gaz i hamulec/wsteczny, A/D skręt, **Spacja** ręczny (tył traci przyczepność, auto wpada w poślizg), **H** klakson (dwutonowy).
Zderzenia mają dźwięk huku i blachy. Dookoła zabudowań biegnie szutrowa droga (zachód, tył, wschód), a krzaki przy drodze przed domem
są odsunięte o 1,4 m w stronę jeziora, żeby auto mieściło się między nimi a domem (zmiana tylko w przeglądarce, nie w Blenderze).
Dźwięk silnika zależy od obrotów i biegu, przy poślizgu piszczą opony. Na telefonie: przycisk 🚗 przy aucie, joystick = gaz i skręt,
↑ = ręczny, czerwony przycisk = klakson.
Potrącenia (tylko fikcyjne postacie): do 14 km/h przewraca (postać wstaje po ok. 3,5 s), 14–29 km/h zabija i zostawia plamę krwi,
od 29 km/h urywa kończyny: im szybciej, tym więcej (od ok. 50 km/h wszystkie i głowę). Postacie z nagrania nie są kolizją.
Licznik u góry pokazuje wszystkich zabitych i osobno Basię.
Skok zachowuje pęd: puszczenie W w powietrzu nie zatrzymuje postaci.

## Okolica (okolica.js)

Mapa jest poszerzona na podstawie zdjęcia satelitarnego (ok. 0,14 m na piksel; południe zdjęcia = +x sceny, wschód = +y w głąb lądu).
Doszło ok. 20 domów i stodoła (dwuspadowe dachy, okna, część świeci), drogi szutrowe jak na zdjęciu, drzewa liściaste i świerki,
żywopłoty, pole i rozkopany plac, a na krańcach ściana lasu. Po całym obszarze (ok. 145 × 200 m) da się chodzić i jeździć Golfem;
siatka chodzenia jest budowana przy wczytaniu z terenu sceny i nowych obiektów (pliki w `data/` się nie zmieniły).
Ozdoby: kwiatki w donicach przy drzwiach, widły oparte o ściany, konewki, butelki i puszki po piwie (także przy tarasie sceny).
Dekoracje reagują na strzały, kij, maczetę i auto: butelki i doniczki rozbijają się na kawałki (z ziemią i kwiatkami),
puszki, konewki i widły odskakują i się przewracają; puszki można kopać, wchodząc w nie. Dźwięki: szkło, ceramika, blacha.
Piłki (6 sztuk) mają prostą fizykę: grawitacja, odbicia od ścian i ziemi, toczenie; kopie się je, wchodząc w nie, odlatują po strzale
i po uderzeniu autem. Postacie pojawiają się nadal w okolicy sceny głównej.

## Broń do walki wręcz i głosy

5 kij baseballowy, 6 maczeta; trzeba podejść na mniej niż ok. 1 m (zasięg liczony od kamery do trafionego miejsca, do 1,25 m).
Kij: w głowę ogłusza (postać leży ok. 5 s), w inne miejsce przewraca; leżącą postać zabija ok. 5 uderzeń, potem kij czasem odbija części ciała.
Maczeta: odcina trafioną część (głowa = śmierć), w tors trzeba 3 cięć, żeby postać padła, potem dobicie 1–3 cięciami (zwykle 2).
Dźwięki: świst zamachu, uderzenie drewna/cięcie, osobny dźwięk w ścianę. Postacie jęczą i chrząkają po obrażeniach (losowe warianty,
syntezowane, stała wysokość głosu dla danej postaci), przy śmierci w 60% przypadków słychać dźwięk konania. Strzał w głowę i odcięcie
głowy są bez jęku.

## Wnętrze Golfa, dziury po kulach

Widok z kabiny: deska w stylu Golfa II (osłona zegarów, prędkościomierz do 200 km/h i obrotomierz z czerwonym polem, wskazówki
pokazują prędkość i obroty), nawiewy, schowek, konsola z radiem, czteroramienna kierownica na kolumnie, lewarek w mieszku,
hamulec ręczny, fotele w szarą tkaninę z zagłówkami, tylna kanapa, boczki drzwi z podłokietnikiem, klamką i korbką, podsufitka,
osłony przeciwsłoneczne i lusterko.
Kule zostawiają dziury na ścianach, ziemi, drzewach i krzakach (strzelba dodatkowo drobny śrut dookoła); znikają po ok. minucie.
Niewidzialne przeszkody: odblokowane miejsca siatki, w których nic już nie stoi, domy i drzewa z okolicy odsunięte od dróg,
a zderzenia auta liczone względem gruntu pod autem (wcześniej na zboczach auto zacinało się bez powodu).

## Przyroda

Na całym terenie rośnie ok. 14 tys. kęp trawy (skupiskami), polne kwiatki, leżą kamienie (duże są przeszkodą i zatrzymują kule),
pnie z jaśniejszymi przekrojami i niskie krzaczki. Nic nie rośnie na drogach ani w domach. Elementy są instancjonowane, więc
nie obciążają wyświetlania (klatka nadal ok. 2,5 ms).

## Granat (7)

Rzut w kierunku celownika po łuku (ok. 15 m/s, grawitacja), więc na dalsze cele trzeba celować wyżej. Granat odbija się od ziemi
i ścian, toczy się i wybucha po 2,5 s: ognista kula, iskry, dym, błysk światła, osmalona ziemia (znika po minucie), huk i wstrząs kamery.
Obrażenia (tylko fikcyjne postacie): do 3 m śmierć i urwane 3–5 części ciała, 3–6 m urwane 1–2 kończyny i przewrócenie,
6–10 m przewrócenie i obrażenie jak strzał w tułów (postać potem wstaje; jeśli była już ranna, ginie). Fala odrzuca ciała,
oderwane części, dekoracje (butelki i doniczki pękają) i piłki.

## Okolica według szkicu (map2) i mieszkanie na piętrze (mieszkanie.js)

Najbliższe otoczenie jest ustawione według szkicu Janka: druga droga za domem (od północy, obok placu zabaw), droga łukiem
w stronę domu szeregowego i dalej, droga przez furtkę na posesję z domem-altaną. Ciąg komórek gospodarczych (murowane boksy,
drzwi co kilka metrów, małe okienka, dach z papy) za domem i drugi przy domu szeregowym. Dom szeregowy drewniano-murowany
z ogródkiem za płotem z siatki, dom w kształcie altany (sześciokąt, okna dookoła) za płotem z furtką, ogródek warzywny
z głazami, sad jabłonek w rzędach i pusty trawnik za nim. Domy dalszej okolicy są drewniane albo otynkowane, z płotem
od strony drogi i zielenią dookoła (bez blokowych osiedli).

Mieszkanie: lewe drzwi we wnęce wejściowej, przedsionek ok. 1,5 m, drugie drzwi, jasne drewniane schody na piętro.
Poddasze z białymi ścianami i sufitem, skosy (od drogi nad aneksem kuchennym, z tyłu w łazience i sypialni), ciemne belki,
przybudówka z potrójnym oknem PCV na drogę i wyższym sufitem, panele z jasnego drewna. Meble według szkicu: aneks z blatem,
niska lodówka, kredens przeszklony, drewniany słupek, stół z 4 krzesłami, filar komina od podłogi do sufitu, kanapa narożna,
półki pod skosem, telewizor, stolik, kanapa morska, wąska szafa, szafki na podeście, łazienka (prysznic z zasłonką, umywalka
z lustrem, sedes), sypialnia (dwa łóżka, stolik na kółkach, szafa z półkami). Przez drzwi przeszklone wychodzi się na taras.
Pod skosami kamera obniża się jak przy schylaniu. Geometria sceny leżąca wewnątrz mieszkania jest przy wczytaniu wycinana.

## Drzwi, wejście, otoczenie tarasu

**E** (na telefonie ✋ w prawym górnym rogu) otwiera i zamyka drzwi w zasięgu ok. 1,7 m, a przy aucie wsiada/wysiada.
Drzwi: wejściowe z wnęki do przedsionka, do przedsionka (schody), łazienka i sypialnia (przesuwne), taras (przeszklone).
Zamknięte blokują przejście; przechodnie i Basia sami otwierają drzwi na swojej drodze.
Schodki i ganek przed wejściem są bez poręczy i dostępne. Wnętrze mieszkania pasuje do prawdziwej lukarny (okna w tym samym miejscu).
Przed tarasem jest więcej miejsca: studnia odsunięta o 1,5 m, tablica i drzewo o 2 m; plac zabaw stoi przy ogródku warzywnym,
a droga biegnie przed nim od strony jeziora. Komórki mają drzwi i okienka od strony jeziora. Tył głównego budynku
(mieszkania szeregowe) ma drzwi, okna i drewniane altanki nad wejściami z ławkami.

## Przebudowa mieszkania (5.12.2026)

Lewe drzwi: schody zaczynają się od razu za drzwiami i prowadzą prosto w głąb domu (dawny przedsionek ze sceny,
szer. 1,2 m, 12 stopni z noskami, poręcz na ścianie). Na górze otwór w stropie z balustradą (tralki), poddasze otwarte
na całą szerokość domu: zniknęły ścianki dawnej klatki schodowej, aneks kuchenny stoi w lewym przednim rogu, przy ścianie
sąsiadów kredens, szafa, szafka na buty z lustrem, przy łazience komoda; przejście przy drzwiach łazienki ma ok. 1 m,
komin jest węższy. Na parterze sypialnia zajęła dawną klatkę schodową (szafa, komoda, lampa, dywan).
Dobudówka (lukarna): sufit tuż pod jej dachem, trzy pionowe okna jak w modelu (wąskie po bokach, kwadratowe pośrodku).
Poprawki geometrii sceny przy wczytaniu (`fixSceneShell` w `mieszkanie.js`): czerwona połać podzielona tak, żeby nie
przechodziła przez lukarnę, pozioma płyta ścian na 3,8 m przycięta do strony sąsiadów, wewnętrzne lico szczytu przesunięte
za ścianę mieszkania, deska boczna lukarny nad skosem. Szczyt od tarasu: drugi otwór na piętrze jest oknem (dół zamurowany),
okno kuchni na parterze ma parapet 0,55 m nad podłogą (wcześniej zaczynało się od podłogi i wyglądało jak drzwi).
Detale: boazeria na ściankach kolankowych, listwy przypodłogowe, obrazy, zegar, rośliny, dywany, obrus z wazonem, lampy,
kaloryfery, ręcznik w łazience. Przechodnie idą do mieszkania nową trasą (`APT_ROUTE` w `fps.js`).

### Piętro według szkicu Janka (5.12.2026, druga runda)

Schody idą przy samej lewej ścianie (patrząc od dołu): na poddaszu stoi pełna ściana wzdłuż schodów aż do skosu,
pas domu za nią (od strony sąsiadów) nie należy do mieszkania. Na górze nie ma barierek; od pokoju otwór osłania kredens
przeszklony. Po prawej od schodów aneks kuchenny w kształcie L (bliżej frontu), stół pod oknami przybudówki, komin pośrodku
pokoju, kanapa narożna przy tarasie. Tylna ściana pokoju ma dwoje drzwi przesuwnych: do łazienki (obok wyjścia ze schodów)
i do sypialni. Łazienka sięga aż pod skos: po lewej prysznic, umywalka z lustrem, sedes; po prawej wieszaczki z ręcznikami
i biały grzejnik drabinkowy. Taras jest o 1,8 m dłuższy wzdłuż szczytu i 0,5 m szerszy (rozciągnięty przy wczytaniu sceny,
`TER` w `mieszkanie.js`); budynek ma tę samą wielkość. Usunięta świecąca szyba sceny, która zasłaniała otwarte drzwi tarasowe.
Kopia mieszkania z gry do Blendera: `Desktop\Akcja na Fuledzie - projektlender_gra\mieszkanie_gra.blend`.

## Nowe postacie NPC (postacie.js, 5.12.2026)
Przechodnie i Basia są budowane przez `postacie.js`: ten sam system co kreator `postacie/kreator_postaci.html`
(manekin ze sztywnymi częściami i zawiasami jak w lalkach, ubrania jako osobne warstwy, kurtka z fizyką przodów,
głowa i twarz generowane automatycznie). Każdy przechodzień dostaje losowy opis (`losowyOpis()`), Basia ma stały (`BASIA`).
Opis to zwykły JSON, taki sam jak „Kopiuj opis” w kreatorze. Trafienia liczą niewidoczne kapsuły na kościach,
odcięta ręka lub noga leci razem ze swoim rękawem lub nogawką. Postacie z nagrania (scena główna) są bez zmian.

## Postacie z nagrania jako manekiny i TEST MODE (5.12.2026)
- Postacie z nagrania (Sztygard, Senior, Janek, Marek, Łukasz) są teraz manekinami z `postacie.js`. Ruch jest ten sam:
  obroty kości z `data/anim.bin` idą wprost na kości manekina. Stary wygląd z Blendera: dopisz `?stare` do adresu.
  Nie ma na razie ruchu ust ani okularów (manekin ich nie ma).
- TEST MODE: na tablicy ogłoszeń wisi kartka „TEST MODE” z czerwonym przyciskiem (E albo ✋ z bliska).
  Przenosi na mapę testową (`testowa.js`): park ze ścieżkami, fontanną, ławkami, koszami, latarniami, drzewami
  i boiskiem z bramkami; około 20 losowych NPC (bez Basi), piłki, pachołki, skrzynki i beczki do kopania i strzelania.
  Słupek „Powrót na Fuledę” przy miejscu startu odsyła z powrotem pod tablicę.

## Mieszkanie, taras i działka według zdjęć (6.12.2026)

Zdjęcia, z których budowana jest mapa, są w folderze projektu `zdjecia_mapy\` (`2026-12-06_wnetrze_otoczenie_dzialka\` i `wczesniejsze\`).

- **Mieszkanie na górze** (`mieszkanie.js`): jaśniejsze panele; w lukarnie szeroki blat z drewna z półkami i pudełkami, białe klamki PCV, półka z dzbankami, grzejnik, czajnik i frytkownica; złote zasłony zebrane przy oknach; stół z marmurowym blatem na sosnowych kozłach, dwa krzesła z rzeźbionym oparciem i jedno niebieskie; **brązowa narożna kanapa, złożona** (siedziska, oparcia, guziki, wałek); telewizor na szafce na kółkach w rogu; na ścianie od tarasu plakat z rybami, półka z radiem i dekoderem, ciemny słup i ukośna belka, zielony zegar, kinkiet i duża biała lampa; z tyłu białe biurko z laptopem i niebieskie krzesła; łazienka w turkusowych płytkach z okrągłą lampą; w sypialni pościel w czerwone wzory, żółty koc, pufa w paski i okno dachowe.
- **Taras**: deska kompozytowa (brązowa, ryflowana), balustrada jak na zdjęciach (sosnowe słupki i trzy poziome deski, stara balustrada sceny usunięta przy wczytaniu), cztery białe fotele, biały składany stolik, parasol na wysięgniku z krzyżową podstawą, szare krzesło składane, białe drzwi PCV. Za tarasem betonowy słup z przewodami, jarzębina, berberys i mały świerk.
- **Działka** (`dzialka.js`, wołana w `app.js` przed okolicą): w pasie za samochodami, między drogą a jeziorem, x 15,6–23,6 (poprawka Janka 6.12.2026; wcześniej była przed domem, x 1,2–10, tam wraca stary teren). Za autami placyk do przejścia, murek z kamienia polnego na istniejącym uskoku (y −4,6, spadek 0,75 m), małe schodki z kamiennych płyt (12 stopni, szer. 0,8 m, x 19,55–20,35) na lewo od drzewa, patrząc od drogi na jezioro, kamienie po bokach, bez poręczy. Krzewy za białym autem przesunięte o 2,4 m w lewo (+x), żeby było przejście do schodków. Trawiasty skos, na dole trawnik z betonowym krawężnikiem, stół piknikowy z zielonym parasolem, biały stolik z czterema krzesłami i złożonym fioletowym parasolem w wiadrze, palety przy żywopłocie, czerwone łódki, białe kajaki, opony, gałęzie, kosiarka, głazy i zielona łódka na wodzie. Teren działki to nowa gęsta siatka trawy (co 0,1 m); stara trawa, drzewa i krzaki w tym miejscu są przesuwane o różnicę wysokości, siatka chodzenia dostaje nowe wysokości (pod murek wejdzie się tylko schodkami).
- **Lukarna** (potwierdził Janek 6.12.2026): nie dochodzi do szczytu. W `fixSceneShell` dach, deski, listwy i bok lukarny sceny (były na x 12) idą na x 10,34, połać dachu między lukarną a szczytem jest dobudowana z dachu sceny, okna sceny przesunięte o 0,84 m w lewo (razem ok. 2,3 m). W środku: `DORMER = [7,64; 10,30]`, za lukarną skos z krokwiami, telewizor i kanapa pod nim.
- **Komórki** (`okolica.js`, `whiteEnd`): ostatnia komórka w ciągu, od strony tarasu, jest biała z jasnobrązowymi i ciemnymi drzwiami i okienkiem, jak na zdjęciach z tarasu.
- **Poprawki po zrzutach Janka (6.12.2026, wieczór):** krótszy bok kanapy skrócony (przejście przy kominie), bez kwiatka na podłodze; blat pod oknem lukarny na wysokości stołu (F + 0,78) i głębszy (0,75 m, `SD`); stół prostokątny 0,8 × 1,4 m krótszym bokiem do okna, bez dodatkowego obrusu (był podwójny blat); aneks w kształcie L: blat wzdłuż frontu dochodzi do skosu, drugie ramię wypełnia pas przy lewej ścianie do otworu schodów, zlew w miejscu dawnego słupka (słupek usunięty); cienka drewniana ścianka od podłogi do sufitu na krawędzi otworu schodów, od aneksu do kredensu.
- **Wnęka i drzwi chowane (6.12.2026):** łazienka wystaje do pokoju; na prawo od jej drzwi wnęka głęboka na 1 m i szeroka na 1,5 m (do drzwi sypialni, `BD`), w niej jasna dwudrzwiowa szafa szeroka na 1 m; ściana sypialni cofnięta o 1 m (y 14,3; `BB`). Ściany z drzwiami mają dwa lica (`PT` = 0,1 m), skrzydła przesuwne chowają się między nimi i oba otwierają się w lewo. Łóżko, stolik i szafki w sypialni przesunięte w głąb.

## Gra ze znajomymi (net.js, 7.12.2026)

Multiplayer dla 2–6 graczy bez własnego serwera: przeglądarki łączą się wprost (WebRTC) przez bibliotekę PeerJS
(wczytywana z cdn.jsdelivr.net dopiero po kliknięciu, więc gra jednoosobowa działa jak dotąd). Darmowy serwer PeerJS
(0.peerjs.com) pomaga tylko zestawić połączenie; gdy sieć blokuje połączenie bezpośrednie, PeerJS próbuje swojego serwera TURN.

- **Host**: na ekranie startowym wpisz imię, kliknij „Graj ze znajomymi”, skopiuj link (`…/fuleda/?gra=KOD`) i wyślij znajomym,
  potem „Wejdź do gry”. Gra trwa, dopóki host ma otwartą kartę; gdy host wyjdzie, goście grają dalej sami.
- **Goście**: otwierają link, wpisują imię i klikają „Dołącz do gry”.
- Inni gracze to manekiny z `postacie.js` (losowy wygląd) z imieniem nad głową i bronią; w aucie widać ich Golfa
  (każdy gracz ma własnego Golfa).
- Strzały innych graczy słychać z ich miejsca, widać smugę, kurz i dziury. Gracze mają 100 punktów życia
  (głowa zabija, tułów i kończyny zależnie od broni; granat do 10 m, w aucie połowa obrażeń); po śmierci odrodzenie po 4 s.
  Trafienie liczy strzelający (gra wśród znajomych). U góry po lewej: kod gry, lista graczy i komunikaty („X zabija: Y”).
- Postacie NPC (Basia, przechodnie) i fizykę piłek oraz przedmiotów mapy testowej liczy host; goście widzą ich kopie,
  a ich trafienia, potrącenia i granaty host rozlicza i przypisuje zabójstwa właściwemu graczowi. Butelki, doniczki i puszki
  pękają/odskakują u wszystkich po trafieniu.
- Ograniczenia: auto nie potrąca innych graczy; nagranie sceny gra u każdego osobno; przy bardzo restrykcyjnych sieciach
  (niektóre sieci firmowe/komórkowe) połączenie może się nie udać.

## Kreator postaci (kreator.js, 7.12.2026)

Na ekranie startowym: podgląd manekina z `postacie.js` (obracany myszą/palcem), wzory, losowanie, wzrost, tusza, barki, biodra, kończyny, skóra, włosy, zarost, ubrania z kolorami. Opis zapisuje się w `localStorage.fuledaPostac` i trafia do `createNet({ opis })`; zmiana przed wejściem do gry idzie do innych graczy wiadomością `opis`. Po wejściu do gry podgląd zwalnia swój kontekst WebGL.

## 7.12.2026: postacie z nagrania i scena po podniesieniu Sztygara
- `postacie.js`: zarost `'kozia'` (szpic + wąsy) i `zarostKolor`; koszulka: `rekawy: 'dlugie'`, `kaptur: true`, `sznurki: kolor`; pośladki w spodniach (`q.pos` w `ruraGeo`, wszystkie postacie i NPC).
- `app.js`: AKTOR (czapki zdjęte, Janek bródka, Marek bluza), bez skarpet i starych spodni Sztygara z oryginału, sandały i nowe opuszczone spodnie Sztygara, okulary Łukasza ×1,3 i przezroczyste, Janek bez okularów. Scena po podniesieniu: `SCENA` (czasy) i `TRASY` (trasy postaci do prawych drzwi), liczona z czasu nagrania, więc działa przewijanie. Basia nie otwiera drzwi.
- Okno parteru od drogi (`M_curtain`, `WindowGlow`) ciemniejsze i cieplejsze; okno w szczycie (`mieszkanie.js`) 1,1 × 1,1 m; pod nim krzewy z kwiatkami (`okolica.js`), jasny krzew sceny usunięty.

- **Podmurówka i okolica domu (7.12.2026, prośby Janka):** cały bliźniak (z gankiem, balkonem sąsiadów, mieszkaniami i tarasem) stoi 0,5 m wyżej (`LIFT` w `mieszkanie.js`, blok 5b w `app.js`): pod nim podmurówka z jasnoszarych płytek, dawny ciemny pas płytek na szczycie zamieniony na tynk, przed wejściem i przed schodami sąsiadów po 3 nowe stopnie, z tyłu domu drzwi wyżej z podestami. Taras: podest z płytek 0,5 m pod całym tarasem ze stopniem od zewnątrz, taras tylko na 4 słupkach w rogach. Usunięte świerki sceny stojące na drogach, przy komórkach i na placu zabaw (z „dziwną konstrukcją”); przy placu zabaw stół z ławkami i ławka. Ciąg komórek kończy się w linii szczytu domu. Studnia z zaroślami, drzewo i tablica metr dalej od tarasu, droga obok też; przy studni bez donicy i mniej butelek. Droga za domem (wzdłuż komórek) i droga przez furtkę na działkę to udeptana trawa. Kopia sprzed zmian: `kopie\web_przed_podmurowka_2026-12-07`.

- **Poprawki 7.12.2026 wieczorem:** tablica ogłoszeń stoi na trawie 1,5 m od drogi (x 20,3–21,9, y 6,1–6,9), kartka TEST MODE i plakat WANTED szukają jej w nowym miejscu; drzewo za tablicą odsunięte (+4,7 m w x). Plac zabaw (ze stołem i ławkami), ogródek warzywny i działka z domem-altaną (płoty, furtka, droga przez furtkę, drzewa) przesunięte o 3 m w +x: przy komórkach jest przejście.
- Dalej (7.12.2026 wieczór): pośladki mniejsze; kości rigu z nagrania idą za manekinem w scenie (pasek Seniora i spodnie Sztygara nie lewitują). Wszyscy wchodzą do mieszkania na dole, Senior otwiera drzwi do salonu. Po końcu nagrania (`KONIEC`, własny zegar sceny) Marek i Łukasz idą na górę i siadają na kanapie, Janek wychodzi na taras i pali czarnego e-papierosa (chmurka co ok. 7 s). Białe fotele i stolik z tarasu usunięte (parasol został).

## Zmiany 9.12.2026 (mieszkanie dłuższe, budynek na gruncie)
Pliki: `app.js`, `mieszkanie.js`, `okolica.js`, `dzialka.js`. Budynek dłuższy o 1,5 m w stronę tarasu i głębszy o 1 m w stronę tyłu (większa sypialnia; `WARP`/`UNWARP` w `mieszkanie.js`; 10.12: tylna połać dachu mniej stroma, `liftExt`/`liftInt`), `LIFT = 0` (podest z płytek tylko pod tarasem), wejście sąsiadów we wnęce zamiast balkonu, morska kanapa przy sypialni, lampa nad stołem, okno w szczycie domu szeregowego. Szczegóły: `PODSUMOWANIE.md`, punkt 20.
