/* 58. Phoenix Group — Kronika: interaktívna mapa aliancií
   d3 + atlas sveta (~1 MB) sa sťahujú až pri doskrolovaní k mape. */
(function () {
  "use strict";
  var PG = window.PG, el = PG.el;
  var host = PG.$("[data-mapa]"); if (!host) return;

  var SKUPINY = {
    nato: { label: "NATO", farba: "#3f7cc0", postoj: "Člen / súčasť bloku NATO", pozn: "Štát je na mape vedený v modrom geopolitickom bloku." },
    csat: { label: "CSAT", farba: "#c0392b", postoj: "Člen / súčasť bloku CSAT", pozn: "Štát je na mape vedený ako súčasť bloku CSAT." },
    ally: { label: "Spojenci CSATu", farba: "#e08a1e", postoj: "Spojenec CSATu", pozn: "Samostatná mocnosť na strane CSATu bez plného členstva v bloku." },
    neutral: { label: "Neutrálni / neznámy postoj", farba: "#6f747c", postoj: "Neutrálny alebo neurčený postoj", pozn: "Na mape nie je jednoznačne zaradený k NATO ani CSAT." }
  };
  // ISO 3166 číselné kódy štátov
  var NATO = new Set(["840", "124", "304", "352", "826", "372", "620", "724", "250", "056", "528", "442", "276", "208", "578", "752", "246", "616", "233", "428", "440", "203", "703", "348", "642", "100", "300", "191", "705", "380", "008", "807", "499", "392", "036", "554", "710", "040", "804"]);
  var ALLY = new Set(["643"]);
  var CSAT = new Set(["156", "356", "398", "860", "417", "762", "364", "792", "887", "012", "434", "818", "032", "076", "152", "604", "218", "024", "180", "178", "104", "418", "116", "704", "360", "608", "598", "050", "764", "524", "496", "408", "410", "858", "466"]);
  var POZN = {
    "840": "Vedúca mocnosť NATO — no dlhová kríza ju núti sťahovať sily z Európy.",
    "643": "Rozsiahla eurázijská mocnosť vedená ako hlavný spojenec CSATu.",
    "156": "Jedna z hlavných mocností bloku CSAT.",
    "703": "Slovensko — spolu s Českom vyslalo 58. Phoenix Group ako spoločné expedičné sily.",
    "203": "Česko — spolu so Slovenskom vyslalo 58. Phoenix Group ako spoločné expedičné sily."
  };
  var id3 = function (d) { return String(d.id == null ? "" : d.id).padStart(3, "0"); };
  var skupina = function (d) { var i = id3(d); return NATO.has(i) ? SKUPINY.nato : ALLY.has(i) ? SKUPINY.ally : CSAT.has(i) ? SKUPINY.csat : SKUPINY.neutral; };
  var nazov = function (d) { return (d.properties && d.properties.name) || ("Štát " + id3(d)); };

  // ---------- kostra (DOM bez innerHTML) ----------
  var sw = function (farba) { var s = el("span", { "class": "swatch" }); s.style.background = farba; return s; };
  var loading = el("div", { "class": "map__loading", text: "Mapa sa načíta, keď k nej doskroluješ…" });
  var svgNS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 1200 640"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Interaktívna geopolitická mapa sveta");
  var tip = el("div", { "class": "map__tip", hidden: true });
  var wrap = el("div", { "class": "map__wrap" }, [loading, svg, tip]);
  var iFarba = el("span", { "class": "swatch swatch--lg" }), iNazov = el("h3"), iBlok = el("p", { "class": "small muted" });
  var iPostoj = el("dd"), iPozn = el("dd");
  var prazdne = el("p", { "class": "small muted map__empty", text: "Klikni na ľubovoľný štát na mape." });
  var info = el("div", { hidden: true }, [
    el("div", { "class": "map__ihead" }, [iFarba, el("div", null, [iNazov, iBlok])]),
    el("dl", { "class": "map__dl" }, [el("div", null, [el("dt", { text: "Postoj" }), iPostoj]), el("div", null, [el("dt", { text: "Poznámka" }), iPozn])]),
    el("button", { "class": "btn btn--sm btn--ghost", text: "Zrušiť výber", attrs: { type: "button" }, on: { click: function () { zrus(); } } })
  ]);
  PG.vypln(host, el("div", { "class": "map" }, [
    el("section", { "class": "map__panel" }, [
      el("div", { "class": "map__bar" }, [
        el("strong", { text: "Prejdi myšou alebo klikni na štát" }),
        el("div", { "class": "map__legend" }, Object.keys(SKUPINY).map(function (k) { return el("span", null, [sw(SKUPINY[k].farba), SKUPINY[k].label]); }))
      ]),
      wrap
    ]),
    el("aside", { "class": "map__side", attrs: { "aria-live": "polite" } }, [el("div", { "class": "eyebrow", text: "Informácie o štáte" }), prazdne, info])
  ]));

  var vybrany = null;
  function vyber(node, d) {
    if (vybrany) vybrany.classList.remove("is-sel");
    vybrany = node; node.classList.add("is-sel");
    var g = skupina(d);
    iFarba.style.background = g.farba; iNazov.textContent = nazov(d); iBlok.textContent = g.label;
    iPostoj.textContent = g.postoj; iPozn.textContent = POZN[id3(d)] || g.pozn;
    prazdne.hidden = true; info.hidden = false;
  }
  function zrus() { if (vybrany) vybrany.classList.remove("is-sel"); vybrany = null; info.hidden = true; prazdne.hidden = false; }
  host.addEventListener("keydown", function (e) { if (e.key === "Escape") zrus(); });

  function skript(src, glob) {
    return window[glob] ? Promise.resolve(window[glob]) : new Promise(function (ok, zle) {
      var s = document.createElement("script"); s.src = src;
      s.onload = function () { window[glob] ? ok(window[glob]) : zle(new Error(glob)); }; s.onerror = zle;
      document.head.appendChild(s);
    });
  }
  function spusti() {
    loading.textContent = "Načítavam mapu…";
    Promise.all([
      skript("assets/vendor/d3.min.js", "d3"),
      skript("assets/vendor/topojson-client.min.js", "topojson"),
      fetch("assets/vendor/countries-50m.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    ]).then(function (x) {
      var d3 = x[0], topo = x[1], world = x[2];
      loading.remove();
      var krajiny = topo.feature(world, world.objects.countries).features.filter(function (f) { return id3(f) !== "010"; }); // bez Antarktídy
      var proj = d3.geoNaturalEarth1().fitExtent([[10, 10], [1190, 630]], { type: "FeatureCollection", features: krajiny });
      var path = d3.geoPath(proj);
      d3.select(svg).append("g").selectAll("path").data(krajiny).join("path")
        .attr("class", "country").attr("d", path)
        .attr("fill", function (d) { return skupina(d).farba; })
        .attr("tabindex", 0).attr("role", "button")
        .attr("aria-label", function (d) { return nazov(d) + ", " + skupina(d).label; })
        .on("pointerenter", function (ev, d) {
          PG.vypln(tip, [el("strong", { text: nazov(d) }), el("br"), skupina(d).label]); tip.hidden = false;
        })
        .on("pointermove", function (ev) {
          var r = wrap.getBoundingClientRect();
          tip.style.left = Math.min(r.width - 190, Math.max(8, ev.clientX - r.left + 14)) + "px";
          tip.style.top = Math.min(r.height - 64, Math.max(8, ev.clientY - r.top + 14)) + "px";
        })
        .on("pointerleave", function () { tip.hidden = true; })
        .on("click", function (ev, d) { vyber(this, d); })
        .on("keydown", function (ev, d) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); vyber(this, d); } });
    }).catch(function () { loading.textContent = "Mapu sa nepodarilo načítať."; });
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (z) { if (z.some(function (x) { return x.isIntersecting; })) { io.disconnect(); spusti(); } }, { rootMargin: "600px 0px" });
    io.observe(host);
  } else spusti();
})();
