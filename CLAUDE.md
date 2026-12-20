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
| `js/app.js` | UI, časovač, ukládání nejlepších výsledků do `localStorage` |
| `sw.js` | offline cache — **při změně souborů zvýšit `VERSION`** |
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
- Délka kola volitelná 10 / 15 / 20 příkladů.
- Časová dotace = počet příkladů × 7 s, odpočítává se. Chyba strhne 3 s.
  Vypršení času = kolo nedokončeno, 0 hvězd.
- Hvězdy po vyřešení všech příkladů podle průměrného času na příklad
  (včetně penalizací): ≤ 3 s → 3, ≤ 5 s → 2, jinak 1.
- Při odchodu z aplikace (`visibilitychange`) se čas zastaví.
- Všechna čísla jsou parametry v `js/config.js`, budou se dolaďovat.

## Levely

1. Sčítání a odčítání do 10 (operandy i výsledek 0–10)
2. Sčítání a odčítání do 20 (operandy i výsledek 0–20)

Další se budou přidávat postupně. Inspirace z předlohy (levely 3–6):
odčítání se záporným výsledkem (5 − 19), ± se zápornými čísly v závorce
(−1 − (−8)), násobení se zápornými (−1 × (−10)), tři operandy (6 − 8 + 2).

## Konvence a pasti

- Barvy: uživatel má poruchu barvocitu — stavy vždy i textem/tvarem
  (✓/✗, pruhovaný časový pruh), sousední barvy lišit světlostí.
- Mínus se zobrazuje jako `−` (U+2212), na vstupu se ťuká `-`.
