# Akcja na Fuledzie – podsumowanie pracy (stan na 5.12.2026)

Dokument do rozpoczęcia nowej sesji. Dwie części projektu:

1. **Film w Blenderze**: odtworzenie nagrania z Fuledy (10:24) jako animacja. Szczegóły: `Desktop\retro_scena\Akcja_na_Fuledzie_projekt.md` (obowiązujący dokument ustaleń, nie zmieniać bez pytania).
2. **Gra w przeglądarce** (ten folder, `Desktop\retro_scena\fuleda`): scena z Blendera wyeksportowana do strony, do tego chodzenie, strzelanie, auto, okolica i mieszkanie. Strona leży w repozytorium `janeX96.github.io` w podfolderze `fuleda` (GitHub Pages, publiczna).

---

## 1. Jak pracujemy

### Blender (film)
- Claude steruje Blenderem na komputerze Janka przez wtyczkę **MCP for Blender** (port 9876, w Blenderze: N → MCP for Blender → Connect).
- Biblioteka pomocnicza `Desktop\retro_scena\retro_lib.py`. Na początku sesji: `exec(open(r"C:\Users\janek\Desktop\retro_scena\retro_lib.py", encoding="utf-8").read())`.
- Postacie: ciągłe siatki (Skin + Subdivision), ubrania jako osobna warstwa, głowy proceduralne, riggi z IK nóg i rąk, wagi liczone automatycznie. Otoczenie z prostych brył (bale, płytki, dachy, lukarna, teren ze stopniem, jezioro).
- Animacja całego nagrania (`animacja_dialog.py`), dźwięk w sekwencerze, render skryptem `renderuj.ps1`. Wersje: `vNN` (.blend w `Documents\retro_scena`, wideo w Pobranych).
- **Postacie z nagrania (Janek, Łukasz, Marek, Senior, Sztygar) to prawdziwe osoby** – w grze są nietykalne (pociski i auto przez nie przechodzą).

### Gra (przeglądarka)
- **Three.js 0.170** (z cdn.jsdelivr.net), czysty JavaScript w modułach ES, bez budowania i bez npm.
- Geometria, animacja, siatka chodzenia i dźwięk sceny pochodzą z **eksportu z Blendera** (`Desktop\retro_scena\export_web.py`, uruchamiany w Blenderze, zapisuje folder `data\`).
- Wszystko, co dodane w grze (okolica, auto, mieszkanie, bronie, postacie fikcyjne, przyroda), jest **budowane w kodzie przy wczytaniu strony** z prostych brył i tekstur rysowanych na canvasie. Pliki w `data\` nie zmieniają się przy tych poprawkach.
- Poprawki świata sceny robimy w przeglądarce, nie w `.blend`: przesuwanie obiektów sceny (krzaki, studnia, tablica, drzewo, plac zabaw, świerk), wycinanie Golfa z geometrii, usuwanie poręczy, wycinanie geometrii wewnątrz mieszkania.
- **Układ współrzędnych** jak w Blenderze: x wzdłuż domu (ściana z tarasem x ≈ 11,56; terasa na piętrze x 11,6–13,9), y od drogi w głąb lądu (ściana frontowa y 6,5, droga y 2,5–5, jezioro y < −18,5). W three.js: z = −y.
- **Siatka chodzenia 2D** (komórki 0,25 m, x −50..95, y −30..172): w każdej komórce jedna wysokość podłogi albo blokada. Z niej korzystają gracz, auto, postacie, piłki, granaty (podłoże). Budowana w `app.js` z siatki eksportu + teren sceny + nowe obiekty.
- **Testy**: lokalny serwer `python -m http.server 8765` w folderze `fuleda`, adres `http://localhost:8765/?cisza=1` (parametr `?cisza` wycisza wszystko – zawsze przy testach). Claude sprawdza w przeglądarce w aplikacji (zrzuty, skrypty testowe), dźwięku nie słyszy.
- Kopia plików strony: `Desktop\Akcja na Fuledzie - projekt\web\` (aktualizowana po każdej zmianie).

---

## 2. Pliki gry (`Desktop\retro_scena\fuleda`)

| Plik | Co robi |
|---|---|
| `index.html` | Strona: ekran startowy (na telefonie krótka instrukcja i duży przycisk), pasek nagrania, przyciski dotykowe, style. |
| `app.js` | Główny plik: wczytanie danych sceny, materiały, animacja postaci z nagrania, dźwięk przestrzenny, **poprawki świata** (krzaki, Golf, przesunięcia obiektów, poręcze), **budowa dużej siatki chodzenia**, okolica i mieszkanie, skok i chodzenie, sterowanie (klawiatura, mysz, joystick i przyciski na telefonie), interakcja E (drzwi/auto), kamera w aucie, pętla gry. |
| `fps.js` | Bronie i walka: 7 broni (strzelba, pistolet, M4, snajperka z lunetą, kij, maczeta, granat), odrzut jak w CS:GO, celowanie PPM, dziury po kulach, krew, odcinanie kończyn, postacie fikcyjne (Basia i przechodnie) z ruchem, trasą do mieszkania, głosami (krzyk, kwestie, ból, śmierć), potrącenia autem, HUD z licznikami. |
| `car.js` | Golf: fizyka jazdy z poślizgiem i ręcznym, wnętrze w stylu Golfa II (zegary z działającymi wskazówkami), widok z kabiny i zza auta (Z), dźwięki silnika, klaksonu, opon i zderzeń, potrącenia. |
| `okolica.js` | Okolica: drogi szutrowe, domy drewniane i otynkowane z płotami, komórki gospodarcze, dom-altana, dom szeregowy, ogródek z głazami, sad jabłonek, pusty trawnik, tył głównego budynku (drzwi, okna, altanki), drzewa i krzewy, przyroda (trawa, kwiatki, kamienie, pnie), ozdoby (donice, widły, konewki, butelki, puszki) i piłki z fizyką. |
| `dzialka.js` | Działka w pasie za samochodami schodząca nad jezioro: nowy teren (murek, skos, kamienne schodki), rzeczy ze zdjęć, słup z przewodami i jarzębina za tarasem. |
| `mieszkanie.js` | Mieszkania: schody prosto za lewymi drzwiami, otwarte poddasze ze skosami, przybudówka (lukarna) z trzema oknami, meble i detale, łazienka, sypialnie, mieszkanie na parterze, taras, drzwi otwierane E, światła, wycinanie i poprawianie geometrii sceny (`fixSceneShell`), wpisy do siatki chodzenia. |
| `net.js` | Gra ze znajomymi (2–6 graczy, WebRTC przez PeerJS, bez własnego serwera): host i link `?gra=KOD`, postacie graczy, strzały, życie i odrodzenie, NPC i piłki liczone u hosta. |
| `kreator.js` | Kreator postaci na ekranie startowym (podgląd manekina, wzory, budowa, skóra, włosy, ubrania); wybór zapisany w przeglądarce, wysyłany innym graczom. |
| `data\` | Eksport z Blendera: `scene.json`, `geometry.bin`, `anim.bin`, `walk.bin`, `audio.mp3`, `tex\`. |
| `README.md` | Opis techniczny i instrukcja wgrywania (dopisywany przy każdej zmianie). |
| `PODSUMOWANIE.md` | Ten dokument. |

Pliki Blendera i skrypty: `Desktop\retro_scena\` (`retro_scena.blend`, `retro_lib.py`, `animacja_dialog.py`, `export_web.py`, `renderuj.ps1`, `referencje\` ze zdjęciami, szkicami i nagraniem).

### Wgrywanie
Do repozytorium `janeX96.github.io`, podfolder `fuleda`: `index.html`, `app.js`, `fps.js`, `car.js`, `okolica.js`, `mieszkanie.js`, `dzialka.js`, `net.js`, `postacie.js`, `kreator.js`, `testowa.js`, `.nojekyll`, `README.md` i folder `data` (ten tylko po nowym eksporcie z Blendera). Strona jest publiczna – zawiera prawdziwe nagranie i postacie wzorowane na konkretnych osobach.

---

## 3. Sterowanie

**Komputer**: W A S D / strzałki – chodzenie, Shift – bieg, mysz – rozglądanie, Spacja – skok (na przeszkody do ok. 1 m), LPM – strzał (M4 seria), PPM – celowanie (zoom, w snajperce luneta), R – przeładowanie, 1–7 lub kółko – broń, **E** – drzwi / wsiadanie do auta.
W aucie: W/S gaz i hamulec, A/D skręt, Spacja ręczny i drift, H klakson, Z widok z kabiny / zza auta.

**Telefon (poziomo)**: lewa połowa ekranu – pływający joystick, prawa – rozglądanie, czerwony przycisk – strzał (przeciągany obraca kamerę), drugi spust po lewej, R, ⇅ broń, ◎ celowanie, ↑ skok, ✋ (prawy górny róg) drzwi i auto. W aucie: joystick – gaz i skręt, ↑ – ręczny, czerwony – klakson, ⇅ – widok.

---

## 4. Co zostało zrobione (w skrócie, w kolejności)

1. Strzelba z widoku pierwszej osoby, celownik, strzał i przeładowanie; system obrażeń (głowa, kończyny, tors, czołganie, krew, kikuty).
2. Basia (fikcyjna, biega i krzyczy, mówi kwestie syntezą mowy) i losowi przechodnie (zawsze co najmniej jeden).
3. Pistolet, M4, snajperka z lunetą; odrzut jak w CS:GO; celowanie PPM; potem kij, maczeta i granat (strefy obrażeń, ognisty wybuch).
4. Naprawa „kolców” na szyjach postaci sceny (suma wag kości 254/256 zamiast 255) – w `app.js` i `export_web.py`.
5. Gładkie modele przechodniów (dłonie, buty, zginane łokcie i kolana).
6. Sterowanie mobilne jak w PUBG Mobile, poziomy ekran, ekran startowy na telefonie (iPhone).
7. Skok z pędem, turlanie postaci bez kończyn, odrzut oderwanych części, mały pasek nagrania.
8. Golf ze sceny jako auto: wnętrze Golfa II, widok zza auta, dźwięki, potrącenia, licznik zabić Basi.
9. Okolica: najpierw ze zdjęcia satelitarnego, potem poprawiona według szkicu Janka (map2): drogi, komórki (drzwi od jeziora), dom-altana, dom szeregowy, ogródek z głazami, plac zabaw przy ogródku, sad, trawnik, płoty z furtką; domy drewniane i otynkowane, dużo zieleni.
10. Dekoracje reagujące na strzały, kij, maczetę i auto (szkło i doniczki pękają, puszki odskakują), piłki z fizyką, dziury po kulach (znikają po minucie), przyroda (trawa, kwiatki, kamienie, pnie, krzaki).
11. Mieszkanie na piętrze według szkicu i zdjęć Janka; drzwi otwierane E; postacie mogą wejść do mieszkania drzwiami i schodami.
12. Poprawki kolizji: niewidzialne przeszkody auta, postacie nie wchodzą w ściany ani nie pojawiają się w budynkach, granat odbija się od budynków.
13. Mieszkania (1.12.2026): usunięte białe pasy wnętrza wystające przy lukarnie; lewe drzwi ze sceny obracają się (na starcie uchylone), przedsionek ze sceny, drugie drzwi w jego lewej ścianie i od razu schody na poddasze (łazienka przesunięta w głąb); mieszkanie na parterze za prawymi drzwiami (przedpokój ze sceny, salon, kuchnia, sypialnia); wszystkie drzwi płynnie się otwierają, kolizja idzie za ich stanem. **Siatka chodzenia ma drugi poziom** (`grid2` w `app.js`): kto ma stopy wyżej niż 2,7 m, chodzi po poddaszu; `ground(x, z, stopy)`.

14. Przebudowa mieszkania (5.12.2026): schody zaczynają się od razu za lewymi drzwiami i idą prosto (bez skrętu w lewo), poddasze otwarte na całą szerokość domu (bez ścianek klatki), balustrada wokół otworu, szersze przejście przy łazience, węższy komin; dobudówka z sufitem tuż pod jej dachem i trzema pionowymi oknami; usunięte przebicia dachu i ścian sceny do środka; okno parteru przy tarasie z parapetem nad podłogą, na piętrze od tarasu jedno wyjście (przeszklone drzwi przy kanapie, bliżej jeziora), a dalej w tył kwadratowe okno; detale (boazeria, listwy, obrazy, zegar, rośliny, dywany, lampy, kaloryfery); przechodnie chodzą nową trasą. Druga runda według szkicu Janka: schody przy pełnej lewej ścianie bez barierek, aneks i kredens po prawej od schodów, komin pośrodku, łazienka aż pod skos (wszystko po lewej, grzejnik drabinkowy po prawej), taras dłuższy o 1,8 m i szerszy o 0,5 m. Postacie (punkt 2 prośby Janka) – osobny wątek.

15. Według nowych zdjęć (6.12.2026): mieszkanie na górze w kolorach i meblach ze zdjęć (brązowa złożona kanapa narożna, stół z marmurowym blatem, blat pod oknem lukarny, ściana od tarasu z plakatem i lampami, białe biurko, turkusowa łazienka, pościel i okno dachowe w sypialni), taras z deską kompozytową, nową balustradą, białymi fotelami i parasolem, białe drzwi PCV; za tarasem słup z przewodami i jarzębina; **nowa działka schodząca do jeziora** (`dzialka.js`) w pasie za samochodami: murek, skos, małe kamienne schodki na lewo od drzewa, krzewy za autem przesunięte, trawnik na dole i rzeczy ze zdjęć. Zdjęcia do budowy mapy przeniesione do folderu `zdjecia_mapy` w folderze projektu. Lukarna zwężona według zdjęcia z drogi (nie dochodzi do szczytu, okna razem ok. 2,3 m), telewizor i kanapa pod skosem obok niej; ostatnia komórka w ciągu (od strony tarasu) biała, z jasnobrązowymi i ciemnymi drzwiami.

16. Gra ze znajomymi (7.12.2026, `net.js`): multiplayer peer-to-peer przez PeerJS (darmowy serwer sygnalizacji), host dostaje link `?gra=KOD`, do 6 graczy; synchronizacja ruchu, wyglądu, strzałów i trafień, życie 100 i odrodzenie; NPC i fizyka piłek u hosta. Kopia sprzed zmian: `kopie\web_przed_multiplayer_2026-12-07`.

17. Kreator postaci na ekranie startowym (7.12.2026, `kreator.js`): działa już w trakcie wczytywania, postać zapisuje się w przeglądarce (`localStorage.fuledaPostac`), w grze sieciowej inni gracze widzą wybraną postać (zmiana w trakcie oczekiwania wysyłana wiadomością `opis`). Instrukcja sterowania skrócona do 3 linijek. Kopia sprzed zmian: `kopie\web_przed_kreator_2026-12-07`.

18. **Podmurówka i okolica domu (7.12.2026, prośby Janka):** cały bliźniak (z gankiem, balkonem sąsiadów, mieszkaniami i tarasem) stoi 0,5 m wyżej (`LIFT` w `mieszkanie.js`, blok 5b w `app.js`): pod nim podmurówka z jasnoszarych płytek, dawny ciemny pas płytek na szczycie zamieniony na tynk, przed wejściem i przed schodami sąsiadów po 3 nowe stopnie, z tyłu domu drzwi wyżej z podestami. Taras: podest z płytek 0,5 m pod całym tarasem ze stopniem od zewnątrz, taras tylko na 4 słupkach w rogach. Usunięte świerki sceny stojące na drogach, przy komórkach i na placu zabaw (z „dziwną konstrukcją”); przy placu zabaw stół z ławkami i ławka. Ciąg komórek kończy się w linii szczytu domu. Studnia z zaroślami, drzewo i tablica metr dalej od tarasu, droga obok też; przy studni bez donicy i mniej butelek. Droga za domem (wzdłuż komórek) i droga przez furtkę na działkę to udeptana trawa. Kopia sprzed zmian: `kopie\web_przed_podmurowka_2026-12-07`.

- **Poprawki 7.12.2026 wieczorem:** tablica ogłoszeń stoi na trawie 1,5 m od drogi (x 20,3–21,9, y 6,1–6,9), kartka TEST MODE i plakat WANTED szukają jej w nowym miejscu; drzewo za tablicą odsunięte (+4,7 m w x). Plac zabaw (ze stołem i ławkami), ogródek warzywny i działka z domem-altaną (płoty, furtka, droga przez furtkę, drzewa) przesunięte o 3 m w +x: przy komórkach jest przejście.

---

## 5. Znane ograniczenia i otwarte sprawy

- **Siatka chodzenia ma dwa poziomy** tylko w budynku z mieszkaniami (parter i poddasze); reszta wnętrza domu (połowa sąsiadów) jest zamknięta.
- Przy górnym końcu schodów (ostatni metr otworu) da się wejść z pokoju wprost na stopnie: siatka chodzenia musi tam przepuszczać wchodzących, a ma jedną wysokość na komórkę.
- W modelu sceny (Blender) połać nad lukarną, szczyt i okna przy tarasie są nadal po staremu; poprawki są robione w przeglądarce przy wczytaniu. Przy nowym eksporcie warto je przenieść do `.blend`.
- Przez okna mieszkania widać tylną stronę elewacji sceny zamiast podwórka.
- Szkice i zdjęcie satelitarne nie trzymają skali – położenia obiektów okolicy są przybliżone.
- Kilka pojedynczych słupków/drzew przy skrzyżowaniach może zaczepiać Golfa.
- Dźwięki (krzyk Basi, głosy bólu, silnik, klakson, zderzenia, szkło) są syntezowane; Claude ich nie słyszy – brzmienie oceniał Janek.
- Sterowanie mobilne sprawdzone tylko w emulacji telefonu.
- Film w Blenderze: brakuje części przypisań głosów (kto mówi kiedy), weryfikacji śmiechów, kadrów na Janka i Łukasza; pełny render robić tylko na prośbę (ok. 2,5 h). Whisper (faster-whisper large-v3) do pobrania dopiero na koniec, na prośbę Janka.

---

## 6. Cele na dalej (propozycje)

- **Gra**: fizyka dla kolejnych przedmiotów (Janek chciał ją rozszerzać), więcej wnętrz (np. mieszkania szeregowe z tyłu), wolnostojące altany w ogródkach (wymaga odsunięcia drogi za domem), widok przez okna mieszkania na zewnątrz, dalsze zbliżanie okolicy do rzeczywistości (kolejne zdjęcia/szkice), poprawki modeli domów według zdjęć.
- **Film**: dokończyć przypisanie głosów, ruch ust i gesty pod dialog, cięcia kamer, render całości z dźwiękiem; dalej punkty 9–10 dokumentu projektu (twarze, ubrania, otoczenie).

---

## 7. Wnioski do przyszłego silnika gry i edytora map

Zebrane przy pracy nad mieszkaniem (Janek planuje własny silnik i edytor map):

- **Bryła z Blendera to nie budynek z pomieszczeniami.** Eksport daje ściany jako jedną skorupę (często jeden duży prostokąt na całą ścianę albo strop od sąsiadów po szczyt). Wycinanie „po środku trójkąta” nie działa dla dużych trójkątów, a przesuwanie wspólnych wierzchołków psuje sąsiednie ściany. Edytor powinien od początku trzymać **ściany, stropy i dachy jako osobne obiekty z grubością i otworami** (drzwi, okna jako parametry), a dopiero potem budować z nich siatkę.
- **Przycinanie płaszczyzną/prostopadłościanem** (clip) trójkątów to podstawowe narzędzie, którego brakowało; tu zastępuje je `remap` (kopie trójkątów z przesuniętymi wierzchołkami). Silnik powinien mieć prawdziwe CSG albo przynajmniej cięcie siatki przez AABB.
- **Jedno źródło wymiarów.** Dach sceny, sufit mieszkania (`ceilAt`), belki, siatka chodzenia i blokady mebli liczą te same skosy osobno; każda niezgodność kończy się przebiciem (dach w środku lukarny, skos szczytu w pokoju). W edytorze: dach definiuje sufit, sufit definiuje miejsca „za nisko”, meble definiują kolizję — z jednej deklaracji.
- **Siatka chodzenia 2D z poziomami** (`grid` + `grid2`, wybór poziomu po wysokości stóp) wystarcza dla jednego piętra, ale schody wymagają sztuczek (kolumny otworu raz zamknięte, raz otwarte, bo schodzący patrzy 0,18 m przed siebie). Lepiej: **siatka nawigacyjna wielopoziomowa** (każda komórka ma listę podłóg) albo navmesh z połączeniami „schody/drabina”.
- **Drzwi jako obiekty z kolizją sterowaną stanem** sprawdziły się (komórki siatki przełączane przy otwarciu); w edytorze drzwi powinny wiedzieć, które komórki/krawędzie blokują.
- **Okna i drzwi muszą zgadzać się z obu stron ściany.** Najczęstszy błąd: wnętrze robione według zdjęć, elewacja według modelu (drzwi tarasowe w innym miejscu, okno od podłogi). Otwór powinien być jednym obiektem, z którego powstaje i wnęka elewacji, i ościeżnica wewnątrz.
- **Detale tanio:** płótna obrazów, dywany, deski i boazeria rysowane na canvasie; tralki jako `InstancedMesh`. Światła punktowe są drogie (każde podnosi koszt shaderów) — w silniku lepsze światła wypalane albo limit świateł na pomieszczenie.
- **Narzędzia diagnostyczne, które się opłaciły:** skrypt w Pythonie szukający trójkątów sceny przecinających objętość wnętrza (próbkowanie punktów w trójkącie), ustawianie kamery z konsoli (`__dbg.setView`), symulowane chodzenie (klawisze w `__dbg.keys`) z logiem pozycji i wysokości stóp, wymuszona trasa przechodnia. W edytorze: podgląd kolizji i poziomów siatki na nakładce, tryb „pokaż przebicia”.
- **Cache przeglądarki** trzyma stare moduły ES przy zwykłym `http.server`; do testów serwer z `Cache-Control: no-store` (albo parametr wersji w importach). Na GitHub Pages Janek może potrzebować twardego odświeżenia (Ctrl+F5).

---

## 8. Jak zacząć nową sesję

1. Wskaż ten plik i `Desktop\retro_scena\Akcja_na_Fuledzie_projekt.md`.
2. Gra: pliki są w `Desktop\retro_scena\fuleda`; Claude odpala lokalny serwer i testuje z `?cisza=1`. Po zmianach Janek wgrywa wymienione pliki do `janeX96.github.io/fuleda`.
3. Film: otwórz Blendera, wczytaj `retro_scena.blend`, połącz MCP i poproś o wczytanie `retro_lib.py`.
4. Pisz po polsku; przy szkicach i zdjęciach podaj, co pokazują (orientacja: jezioro po stronie drogi, dom w +y).

18. Postacie i scena po podniesieniu (7.12.2026, kopia sprzed zmian: `kopie\web_przed_postacie_sztygar_2026-12-07`): leżący to teraz **Sztygar** (nazwy techniczne w danych zostają `Sztygard`). Senior i Marek bez czapek, Janek z czarną kozią bródką i wąsami (nowa opcja zarostu „kozia”, też w kreatorze), bez okularów na czole; Łukasz ma większe, lekko przezroczyste okulary; Marek w żółtej bluzie z kapturem (zdjęty na karku), z czarnymi sznurkami i czarnymi spodniami. Usunięte wystające skarpety z oryginału, poprawione pośladki spodni (wszystkie postacie i NPC). Sztygar ma sandały i nowe opuszczone spodnie (zebrane na łydkach, połączone między kolanami). Scena w `app.js` (`SCENA`, `TRASY`): 5 s po początku podnoszenia (7:09,5) Sztygar stoi sam, o 7:11 („ja tam nie idę, tam nie chodzę”) wskazuje okno na dole, o 8:20 wchodzi po schodach powoli do prawych drzwi; Senior wchodzi pierwszy, reszta idzie za nimi. Basia nie otwiera drzwi. Okno parteru od drogi ciemniejsze i cieplejsze, okno w szczycie kwadratowe 1,1 × 1,1 m, pod nim krzewy z kwiatkami zamiast jasnego krzewu sceny.

19. Dźwięk i dym (9.12.2026, kopia sprzed zmian: `kopie\przed_dzwiek_dym_2026-12-09`): nagranie kończy się na **10:00** (`KONIEC` w `app.js`; dalej były tylko trzaski), suwak też kończy się na 10:00, ponowne „▶” po końcu gra od początku. Marek, Łukasz i Janek idą na górę od **9:30** (`NA_GORE_T = 570`), a nie po końcu nagrania. Źródło dźwięku nagrania jest teraz liczone z pozycji manekinów (średnia bioder), a od 9:30 tylko tych, którzy idą na górę, więc dźwięk idzie z nimi. Dym e-papierosa Janka liczony po ustawieniu postaci na trasie (wcześniej brał głowę z nagranej pozycji, czyli z drogi).

20. **Większe mieszkanie i budynek na gruncie (9.12.2026, prośby Janka; kopia sprzed zmian: `kopie\przed_powiekszenie_2026-12-09`):**
   - Cały budynek **dłuższy o 1,5 m w stronę tarasu** (`EXT`, `EXS`, `EXF`, `WX` w `mieszkanie.js`). Wszystko jest nadal budowane w dawnych współrzędnych, a na końcu przesuwane: szczyt, taras, podest i meble przy szczycie jadą o 1,5 m w +x, a ściany, podłogi, sufity, belki, listwy i dach przechodzące przez x 10,75 się rozciągają (meble ze środkiem za x 9,95 jadą całe). Siatka chodzenia przeliczana tak samo (komórki za linią przesunięte, kolumna przed linią powielona). Pas wokół domu (y 5,2–17,2) przesunięty w `app.js` (`warpX`, blok 5c), a trawnik między tarasem a studnią (x 15–18,2) ściśnięty, więc dalsza okolica stoi w miejscu; studnia odsunięta dalej (o 4 m od tarasu zamiast 2,5). Słup z przewodami, jarzębina i krzewy za tarasem w `dzialka.js` też o `EXT` dalej. Trasy postaci (`TRASY`) przechodzą przez `WX`.
   - Sypialnia dłuższa o 1,5 m, drugie łóżko z oknem dachowym przesunięte, stolik nocny przy nim, szafa pod skosem przy szczycie. Łazienka ma dawną szerokość (`BX` = 7,6; przez chwilę była szersza, Janek: „szerokość łazienki była ok”).
   - **Cały dom głębszy o 1 m w stronę tyłu** (tam, gdzie spada dach; `EYT`, `EYS`, `EYB` w `mieszkanie.js`). Za y 14,5 (tuż za ścianą sypialni) aż do tylnej ściany (16,6 → 17,6) wszystko rozciągnięte w y, dalej przesunięte o 1 m; połać dachu została płaska, tylko mniej stroma. Sypialnia jest dzięki temu większa w obie strony (głębsza o ok. 0,7 m i szersza o 0,4 m), taras i podest dłuższe o 1 m. Całe przeliczanie świata jest teraz jedną funkcją `WARP(x, y)` / `UNWARP` z `mieszkanie.js` (zastąpiła `WX` i `warpX`): siatka chodzenia, geometria sceny (blok 5c `app.js`), okolica, trasy postaci, słup i jarzębina w `dzialka.js`. Za domem pas trawy i ścieżki (y 17,9–21) jest ściśnięty, więc komórki i dalsza okolica stoją w miejscu. Kopia sprzed tej zmiany: `kopie\przed_poglebienie_2026-12-09`.
   - **Poprawki 10.12.2026:** sypialnia pod skosem była dalej za niska, więc tylna połać dachu jest mniej stroma: kalenica zostaje, okap z tyłu wyżej o 1,16 m (`ROOFL`, `liftExt` w `mieszkanie.js`, użyte w bloku 5c `app.js` dla dachu, bali i szczytów powyżej 2,9 m; okna z tyłu i taras nieruszone). W środku sufit za y 14 prostszy i wyżej (`liftInt`): 2 m nad podłogą aż do y ≈ 15,5, ścianka kolankowa ok. 1,35 m zamiast 0,45; drugie łóżko dosunięte do ścianki. Usunięte usterki wydłużenia: sosnowa skrzynia brązowej kanapy już się nie rozciąga (`userData.mebel`), ościeżnica drzwi sypialni nie odjeżdża za kanapę morską (`userData.stoi`). Kopia sprzed poprawek: `kopie\przed_poprawki_dachu_2026-12-10`.
   - **Mała kanapa w kolorze morskim** pod ścianą sypialni w rogu przy jej drzwiach, nad nią mniejszy obraz z lasem; duża biała lampa wisząca nad stołem (była nad kanapą); więcej miejsca między brązową kanapą a stołem.
   - Usunięty kawałek ściany z bali (0,5 m) w progu drzwi tarasowych.
   - **Budynek z powrotem na gruncie** (`LIFT = 0`): bez podmurówki pod domem i bez dodatkowych stopni przed wejściami; podest z płytek (0,5 m) został tylko pod tarasem (`PODEST` w bloku 5b `app.js`), taras na 4 słupkach.
   - **Sąsiedzi po lewej**: balkon ze schodami, krzesłami i podmurówką usunięty; ich wejście to wnęka w budynku jak nasza (kopia naszej wnęki przesunięta o 9 m w lewo, blok 1d w `app.js`: otwór w ścianie, schodki, sufit z lampą, zamknięte drzwi).
   - W szczycie drewnianego domu szeregowego widocznego z tarasu (`okolica.js`) kwadratowe okno, trochę na lewo od środka.
