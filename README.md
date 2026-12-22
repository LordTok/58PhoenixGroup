# 58. Phoenix Group — klanový web

Web klanu 58. Phoenix Group (Arma 3 MILSIM komunita). Motto: **Rise Up To Fire**.
Beží ako statická stránka na GitHub Pages.

## Štruktúra
| Súbor | Čo to je |
|---|---|
| `index.html`, `kronika.html`, `podpora.html`, `sukromie.html` | Verejná časť |
| `clenska-zona.html` | Členská zóna (po prihlásení cez Discord) |
| `admin.html` | Veliteľské rozhranie |
| `404.html` | Stránka pre neexistujúce adresy |
| `assets/css/pg.css` | Celý dizajn (farby, písma, komponenty) |
| `assets/js/config.js` | Verzia webu a verejné adresy (generovaný súbor) |
| `assets/js/pg-core.js` | Spoločné jadro (navigácia, bezpečné vykresľovanie, formát dátumov) |
| `assets/js/pg-api.js` | Prihlásenie a volania servera |
| `assets/js/domov.js`, `kronika.js`, `clenska.js`, `admin.js` | Logika jednotlivých stránok |
| `assets/vendor/` | Knižnice uložené lokálne (pozri `VERZIE.txt`) |

## Ako sa web upravuje
HTML stránky aj `assets/js/config.js` vyrába generátor správcu webu. Ručná úprava týchto
súborov sa pri ďalšom vydaní prepíše — zmenu treba urobiť v generátore.
Súbory v `assets/` (CSS, JS okrem `config.js`, obrázky) sa upravujú priamo.

## Bezpečnostné pravidlá (neporušovať)
1. Dáta zo servera alebo z Discordu sa **nikdy** nevkladajú cez `innerHTML` — len cez `PG.el()` / `textContent`.
2. Žiadne `<script>` bez `src`, žiadne `onclick=` ani `style=` v HTML. CSP (meta tag v každej stránke) ich zablokuje.
3. Do `config.js` patrí len verejný (publishable) kľúč. Tajné kľúče sem nikdy nepatria.
4. O oprávneniach rozhoduje server. Klient len zobrazuje.
5. Žiadne externé zdroje (fonty, CDN, analytika) — všetko je lokálne.

## Vydanie novej verzie
Verzie sa číslujú podľa SemVer (`HLAVNÁ.VEDĽAJŠIA.OPRAVA`). Číslo verzie sa vypisuje v pätičke
a zároveň je v parametri `?v=` pri CSS a JS v každej stránke — vďaka nemu si prehliadače po vydaní
stiahnu nové súbory namiesto starých z cache.
