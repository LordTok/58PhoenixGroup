/* 58. Phoenix Group — Domov (verejná stránka, bez prihlásenia) */
(function () {
  "use strict";
  var PG = window.PG;

  // --- promo video: len na väčších obrazovkách, bez úsporného režimu a bez "reduced motion" ---
  (function () {
    var v = PG.$("[data-promo]"); if (!v) return;
    var sporne = (navigator.connection && navigator.connection.saveData) || false;
    var pokoj = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var velke = window.matchMedia && window.matchMedia("(min-width: 900px)").matches;
    if (sporne || pokoj || !velke) return;
    v.hidden = false; v.preload = "auto";
    // WCAG 2.2.2: pohyb, ktorý sa spustí sám a trvá dlhšie ako 5 s, musí ísť zastaviť
    var tl = PG.$("[data-promo-pauza]");
    var stav = function () {
      if (!tl) return;
      tl.textContent = v.paused ? "Prehrať video" : "Pozastaviť video"; // mení sa popis, nie aria-pressed
    };
    if (tl) tl.addEventListener("click", function () { if (v.paused) { var q = v.play(); if (q && q.catch) q.catch(function () { }); } else v.pause(); });
    v.addEventListener("play", stav); v.addEventListener("pause", stav);
    var p = v.play();
    if (p && p.then) p.then(function () { if (tl) { tl.hidden = false; stav(); } }, function () { v.hidden = true; });
    else if (tl) { tl.hidden = false; stav(); }
  })();

  // --- najbližšia misia (verejná funkcia, bez prihlásenia) ---
  (function () {
    var dN = PG.$("[data-misia-datum]"), nN = PG.$("[data-misia-nazov]"), oN = PG.$("[data-misia-odpocet]");
    if (!dN) return;
    var ctrl = new AbortController(); setTimeout(function () { ctrl.abort(); }, 10000);
    fetch(PG.SUPA_URL + "/functions/v1/verejna-misia", {
      method: "POST", headers: { "Content-Type": "application/json", "apikey": PG.SUPA_ANON },
      body: "{}", signal: ctrl.signal, credentials: "omit", referrerPolicy: "no-referrer"
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      if (!v || !v.misia || !v.misia.datum) {
        dN.textContent = "Termín čoskoro"; nN.textContent = "Ďalšia misia ešte nie je vypísaná — sleduj Discord.";
        return;
      }
      var t = new Date(v.misia.datum); if (isNaN(t)) return;
      dN.textContent = PG.denCas(t, true);
      nN.textContent = String(v.misia.nazov || "");
      oN.setAttribute("data-odpocet", t.toISOString());
      oN.setAttribute("data-hotovo", "Kapitola sa práve píše");
    }).catch(function () { /* necháme predvolený text */ });
  })();

  // --- zamerania ---
  (function () {
    var det = PG.$("#spec-detail"); if (!det) return;
    var btns = PG.$$(".spec");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var uz = b.getAttribute("aria-pressed") === "true";
        btns.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        if (uz) { det.hidden = true; return; }
        b.setAttribute("aria-pressed", "true");
        PG.$("h3", det).textContent = b.getAttribute("data-kod") + " — " + b.getAttribute("data-nazov");
        PG.$("p", det).textContent = b.getAttribute("data-popis");
        det.hidden = false;
      });
    });
  })();

  // --- galéria + lightbox ---
  (function () {
    var dlg = PG.$(".lightbox"); if (!dlg || !dlg.showModal) return;
    var items = PG.$$(".gallery button"), img = PG.$("img", dlg), cnt = PG.$("[data-lb-count]", dlg), i = 0;
    function ukaz(n) {
      i = (n + items.length) % items.length;
      img.src = items[i].getAttribute("data-src"); img.alt = items[i].getAttribute("data-alt");
      cnt.textContent = (i + 1) + " / " + items.length;
    }
    items.forEach(function (b, n) { b.addEventListener("click", function () { ukaz(n); dlg.showModal(); }); });
    dlg.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-lb");
      if (a === "prev") ukaz(i - 1); else if (a === "next") ukaz(i + 1); else if (a === "close" || e.target === dlg) dlg.close();
    });
    dlg.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") ukaz(i + 1); if (e.key === "ArrowLeft") ukaz(i - 1); });
  })();

})();
