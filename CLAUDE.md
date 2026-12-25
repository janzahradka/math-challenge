# Math Challenge

Instalovatelná webová aplikace (PWA) na procvičování rychlého počítání,
hlavně pro telefon a tablet. Předlohou je herní část staré Android hry
Math Challenge; menu a nabídky mimo hru se nepřebírají. Cíl je spíš
výukový než soutěžní: všechny levely odemčené, u každého vzorový příklad.

Komunikace s uživatelem česky. Obecné postupy: `C:\Projects\playbook`.

## Kde co je

| soubor | obsah |
|---|---|
| `js/config.js` | **všechny laditelné hodnoty** (`GAME`) a definice levelů (`LEVELS`) |
| `js/generator.js` | skládání příkladů podle definice levelu |
| `js/game.js` | herní logika bez DOM (kolo, vyhodnocení stisků, čas, hvězdy) |
| `js/app.js` | UI, časovač, panel historie, ukládání do `localStorage` |
| `js/history.js` | historie kol (`store.history[levelId][10|'drill']`, max 100), nejlepší výsledek se z ní **počítá** — smazání záznamu ho přepočítá; staré `store.best` se převede na záznam „dřívější nejlepší“ |
| `js/transfer.js` | přenos výsledků souborem: export, kontrola a sloučení importu (bez DOM); UI je v `app.js` |
| `sw.js` | offline cache — **při změně souborů zvýšit `VERSION`**; síť napřed s `cache: 'no-cache'` (Pages posílá `max-age=600`, bez toho se nová verze projevila až po 10 min) |
| `tools/make_icons.py` | generuje ikony do `icons/` |
| `tests/` | `npm test` (Node, bez závislostí) |
| `screenshots/` | předloha (screenshoty + video), **jen lokálně, v `.gitignore`** — Pages jsou veřejné |

Bez build kroku: čisté ES moduly. Repo je veřejné (kvůli Pages na free tarifu),
nasazení = GitHub Pages z větve `main`: https://janzahradka.github.io/math-challenge/
Lokální náhled: `python -m http.server 8765` v kořeni repa.

## Pravidla hry (rozhodnutí z 2026-12-20)

- Odpověď bez tlačítka OK: každý stisk se porovná s prefixem správného
  výsledku. Shoda celku → další příklad; stisk mimo prefix → chyba,
  vstup se smaže, příklad zůstává. Tohle je jádro předlohy, neměnit.
- Kolo má 10 příkladů (výběr 10/15/20 zrušen 2026-12-21; `roundLengths`
  s jedinou hodnotou výběr v menu skryje).
- Časová dotace = počet příkladů × 7 s, odpočítává se. Chyba strhne 3 s.
  Vypršení času = kolo nedokončeno, 0 hvězd.
- Hvězdy po vyřešení všech příkladů podle průměrného času na příklad
  (včetně penalizací): ≤ 3 s → 3, ≤ 5 s → 2, jinak 1.
- Při odchodu z aplikace (`visibilitychange`) se čas zastaví.
- Mrtvé pásmo po chybě (`wrongDeadbandSeconds`, 0,6 s): další stisky se
  ignorují, dokud mezi nimi nebude pauza delší než mez; klávesnice je
  mezitím ztlumená. Rychle dopsaný zbytek špatného čísla („-11“ místo
  „11“) = jedna chyba. Vyžádal uživatel 2026-12-20, v předloze to vadilo.
- Tlačítko „Nevím“ (pod klávesnicí): ukáže správnou odpověď na
  `revealSeconds` (10 s, „Dál“ zkrátí), příklad se pak počítá jako hotový.
  Časomíra **běží dál** — cenou je čas nad odpovědí (rozhodl uživatel),
  penalizace navíc `skipPenaltySeconds` = 0. „Dál“ strhne zbývající
  sekundy jako penalizaci, takže „Nevím“ stojí **vždy celých 10 s**
  (2026-12-22: bez toho šlo kolo proklikat na 3 hvězdy). Vyprší-li čas během
  zobrazení, kolo končí. U převodu stop se ukáže přesná hodnota (`reveal`).
- Všechna čísla jsou parametry v `js/config.js`, budou se dolaďovat.

## Levely (pojmenované podle obsahu, v tomhle pořadí)

1. Sčítání a odčítání do 10 (operandy i výsledek 0–10)
2. Sčítání a odčítání do 20
3. Dvouciferná čísla (27 + 54, výsledek nezáporný)
4. Násobilka a dělení — dělení vždy beze zbytku (uživatel to potvrdil)
5. Dvě operace (3 × 12 + 15, 48 ÷ 8 − 23), výsledek může být záporný
6. Mocniny a odmocniny do 1000 (2² až 31²)
7. Čas letu ve třech obtížnostech (2026-12-25), klávesa „.“ je tu „:“,
   minuty vždy dvoumístně:
   - **lehký** (`flight-time-easy`): čas po 5 min + 5–60 min po 5, jen sčítání
     (1:20 + 15 min), přechod přes hodinu jen občas;
   - **střední** (`flight-time-medium`): libovolný čas ± 5–55 min (2:37 − 18 min);
   - **těžký** (`flight-time`, původní level): ± 5–119 min, většinou
     přechod přes celou hodinu (1:13 + 76 min = 2:29).
8. Protiběžná dráha: ±18, vždy dvoumístně (22 → 04), 18 ↔ 36 (00 neexistuje)
   — navíc **Drill** (`drill: {unique: 4, repeats: 6}`): 24 otázek ze 4 drah,
   každá 6× (2026-12-20 zvýšeno ze 3), jako promíchané bloky bez opakování hned po sobě
   (A B C D | B D C A | C A D B). Cíl: namemorovat dvojice. Nejlepší
   výsledek drillu se ukládá pod klíčem `drill`. Zapnutý i u násobilky,
   mocnin a stop/metrů; jde přidat ke kterémukoli levelu.
9. Stopy a metry ve třech levelech (2026-12-25): **Metry na stopy**
   (`meters-to-feet`), **Stopy na metry** (`feet-to-meters`) a mistrovský
   **Stopy a metry: mistr** (`feet-meters`, původní level, oba směry
   promíchané). Typ `feetMeters`, směr určuje `directions`. Všechny mají drill.
   Dvojice po 500 ft (500 ft = 150 m … 10 000 ft = 3000 m), uznává se
   přesně hodnota podle poměru 1000 ft ≈ 300 m (tolerance 0; rozhodl
   uživatel 2026-12-21). Poměr 0,3 se od skutečnosti liší všude o 1,6 %.
   Přehled: `docs/stopy-a-metry.md` (generuje `tools/feet_meters_table.mjs`).

Příklad může mít víc přijatelných odpovědí (`answers`); stisk je správně,
dokud je vstup začátkem některé z nich. Žádná odpověď nesmí být začátkem
jiné, jinak se příklad uzavře předčasně (hlídá test).
`id` levelu je klíč uložených výsledků i přenosových souborů — neměnit
(level 1 a 2 mají historicky `level-1`, `level-2`; při dělení levelu zůstává
původní `id` u původního obsahu, nové levely dostanou nové `id`).

## Přenos výsledků (rozhodl uživatel 2026-12-25)

- Ručně souborem, bez účtu a serveru: patička menu → „Přenést výsledky“.
  Telefon nabídne systémové sdílení, počítač soubor stáhne.
- Import slučuje: stejná kola (čas + výsledek) se nezdvojí, limit 100 platí,
  ale **nejlepší kolo se nikdy nevyhodí** (platí i při běžném hraní).
  Smazané kolo se z načteného souboru vrátí. Hráči se nerozlišují.
- Soubor má příponu `.txt` (uvnitř JSON): `.json` Web Share neposílá.
- Obsah souboru je cizí vstup, vše musí projít `cleanEntry`.

## Konvence a pasti

- Nabídka instalace (`#install-tip`, konec `app.js`): Android/Chrome přes
  `beforeinstallprompt`, iPhone/iPad jen návod Sdílet → Přidat na plochu.
  Křížek ji schová na 14 dní, v nainstalované aplikaci se neukazuje.

- Barvy: uživatel má poruchu barvocitu — stavy vždy i textem/tvarem
  (✓/✗, pruhovaný časový pruh), sousední barvy lišit světlostí.
- Mínus se zobrazuje jako `−` (U+2212), na vstupu se ťuká `-`.
