# 58. Phoenix Group — klanový web (v1.0)

Web klanu 58. Phoenix Group (Arma 3 MILSIM komunita). Motto: **Rise Up To Fire**.

## Štruktúra
| Súbor | Čo to je |
|---|---|
| `index.html`, `kronika.html`, `podpora.html`, `sukromie.html` | Verejná časť (statické HTML — texty sa upravujú priamo tu) |
| `clenska-zona.html` | Členská zóna (po prihlásení cez Discord) |
| `admin.html` | Veliteľské rozhranie |
| `assets/css/pg.css` | Celý dizajn (farby, písma, komponenty) |
| `assets/js/config.js` | Verzia webu, adresa Supabase, Discord pozvánka |
| `assets/js/pg-core.js` | Spoločné jadro (navigácia, bezpečné vykresľovanie, toasty) |
| `assets/js/pg-api.js` | Prihlásenie a volania Edge Functions |
| `assets/js/domov.js`, `kronika.js`, `clenska.js`, `admin.js` | Logika jednotlivých stránok |
| `assets/vendor/` | Knižnice uložené lokálne (supabase-js, d3, topojson, atlas sveta) |

## Bezpečnostné pravidlá (neporušovať)
1. Dáta z databázy alebo Discordu sa **nikdy** nevkladajú cez `innerHTML` — len cez `PG.el()` / `textContent`.
2. Žiadne `<script>` bez `src`, žiadne `onclick=` ani `style=` v HTML. CSP (meta tag v každej stránke) ich zablokuje.
3. Do `config.js` patrí len verejný (anon) kľúč. Service role kľúč a token bota sú len v Supabase secrets.
4. Oprávnenia rozhoduje server (Edge Functions overujú Discord rolu). Klient len zobrazuje.
5. Nové externé zdroje (fonty, CDN) nepridávať — všetko je lokálne.

## Nasadenie
GitHub Pages z vetvy `main`. Pri zmene JS/CSS zvýš `?v=` v HTML (alebo `PG.VERZIA` v config.js), aby prehliadače nebrali starú verziu z cache.
