/* 58. Phoenix Group — Veliteľské rozhranie
   Klient len zobrazuje a posiela požiadavky. Každú akciu povolí alebo zamietne
   server (Edge Function overí veliteľskú rolu na Discorde). */
(function () {
  "use strict";
  var PG = window.PG, el = PG.el, $ = PG.$;
  var CLENOVIA = [], AKT = null, KARTA = null, UDALOSTI = [], AKT_UD = null;
  var nacitane = {};

  function ok(v, co) {
    if (!v || v.error) { if (!(v && v.vyprsalo)) PG.chyba(co + ": " + PG.chybaText(v)); return false; }
    if (v.discord && v.discord.ok === false) PG.toast("Uložené v DB, ale Discord sa nezmenil (" + (v.discord.detail || "?") + ").", true);
    return true;
  }
  // F9: prekreslenie bez straty fokusu (prvky nesú data-k)
  function sFokusom(box, kresli) {
    var a = document.activeElement, k = a && box && box.contains(a) ? a.getAttribute("data-k") : null;
    kresli();
    if (!k) return;
    var n = PG.$$("[data-k]", box).filter(function (x) { return x.getAttribute("data-k") === k; })[0];
    if (n) n.focus();
  }
  function meno(c) { var i = PG.HODNOSTI.indexOf(c.hodnost); return (i > -1 ? PG.HOD_SKR[i] + " " : "") + (c.nick || ""); }

  // =================== KARTY ČLENOV ===================
  function vykresliZoznam() {
    var q = ($("#ad-hladaj").value || "").trim().toLowerCase(), box = $("#ad-zoznam");
    var z = CLENOVIA.filter(function (c) { return !q || (meno(c) + " " + (c.prezyvka || "")).toLowerCase().indexOf(q) > -1; });
    if (!z.length) return PG.prazdne(box, q ? "Nikoho takého nenachádzam." : "Žiadni členovia.");
    sFokusom(box, function () { PG.vypln(box, z.map(function (c) {
      return el("button", {
        "class": "mitem", attrs: { type: "button", role: "listitem", "aria-current": String(c.id === AKT), "data-k": "c" + c.id },
        on: { click: function () { vyberClena(c.id); } }
      }, [
        el("img", { attrs: { src: PG.hodImg(c.hodnost), alt: "" } }),
        el("span", null, [el("b", null, PG.meno(meno(c), c.prezyvka)), el("small", { text: (c.hodnost || "—") + (c.status && c.status !== "Aktívny" ? " · " + c.status : "") + (c.je_velitel ? " · veliteľ" : "") })])
      ]);
    })); });
  }
  async function nacitajClenov() {
    PG.nacitavam($("#ad-zoznam"), "Načítavam členov");
    var v = await PG.volaj("nacitaj-clenov", {});
    if (!v || v.error) { if (!(v && v.vyprsalo)) PG.chybaBox($("#ad-zoznam"), "Členov sa nepodarilo načítať.", nacitajClenov); return; }
    CLENOVIA = (v.clenovia || []).slice().sort(function (a, b) { return PG.HODNOSTI.indexOf(b.hodnost) - PG.HODNOSTI.indexOf(a.hodnost) || String(a.nick).localeCompare(String(b.nick), "sk"); });
    if (!AKT || !CLENOVIA.some(function (c) { return c.id === AKT; })) AKT = CLENOVIA[0] ? CLENOVIA[0].id : null;
    vykresliZoznam();
    if (AKT) vyberClena(AKT);
  }
  function clen(id) { return CLENOVIA.filter(function (c) { return c.id === id; })[0] || null; }

  async function vyberClena(id) {
    AKT = id; KARTA = null; vykresliZoznam();
    var c = clen(id); if (!c) return;
    vykresliHlavu(c);
    var chyba = $("#ad-karta-chyba"); chyba.hidden = true;
    PG.nacitavam($("#ad-odznaky"));
    var v = await PG.volaj("nacitaj-clena-admin", { clenId: id });
    if (AKT !== id) return; // medzitým klikol na iného
    if (!v || v.error || !v.clen) { chyba.textContent = "Kartu sa nepodarilo načítať: " + PG.chybaText(v || {}); chyba.hidden = false; return; }
    KARTA = { id: id, hodnost: v.clen.hodnost || c.hodnost, status: v.clen.status || c.status || "Aktívny", xp: Number(v.clen.xp) || 0, vycviky: v.clen.vycviky || {} };
    c.hodnost = KARTA.hodnost; c.status = KARTA.status;
    c.neaktivny_do = v.clen.neaktivny_do || null; c.neaktivita_dovod = v.clen.neaktivita_dovod || "";
    vykresliHlavu(c); naplnFormy(); vykresliOdznaky();
  }
  function vykresliHlavu(c) {
    PG.vypln($("#ad-karta-hlava"), [
      el("div", { "class": "prof__av" }, PG.imgUrl(c.avatar_url) ? el("img", { attrs: { src: PG.imgUrl(c.avatar_url), alt: "", referrerpolicy: "no-referrer" } }) : String(c.nick || "?").charAt(0).toUpperCase()),
      el("div", null, [
        el("div", { "class": "eyebrow", text: "Karta člena" }),
        el("h2", null, PG.meno(c.nick, c.prezyvka)),
        el("div", { "class": "prof__sub" }, [
          el("img", { attrs: { src: PG.hodImg(c.hodnost), alt: "" } }),
          el("span", { text: c.hodnost || "—" }),
          c.vstup ? el("span", { "class": "muted", text: "· v jednotke od " + PG.datum(c.vstup, { month: "2-digit", year: "numeric" }) }) : null,
          c.je_velitel ? el("span", { "class": "pill pill--cmd", text: "Veliteľ" }) : null
        ]),
        PG.jeNeaktivny(c.neaktivny_do) ? el("div", { "class": "prof__sub prof__offline" }, [
          el("span", { "class": "pill pill--off pill--xs", text: "Neaktívny do " + PG.datum(c.neaktivny_do) }),
          c.neaktivita_dovod ? el("span", { text: "Dôvod: " + c.neaktivita_dovod }) : (c.neaktivita_dovod === "" ? el("span", { "class": "muted", text: "bez uvedeného dôvodu" }) : null)
        ]) : null,
        c.prezyvka ? el("div", { "class": "row", attrs: { "data-mt": "" } }, el("button", {
          "class": "btn btn--sm btn--danger", text: "Vymazať prezývku", attrs: { type: "button" },
          on: { click: function (e) { zmazPrezyvku(c, e.currentTarget); } }
        })) : null
      ])
    ]);
  }
  async function zmazPrezyvku(c, btn) {
    if (!(await PG.potvrd("Vymazať prezývku „" + c.prezyvka + "“ člena " + (c.nick || "") + "? Zapíše sa do záznamu aktivity.", { text: "Vymazať", nebezpecne: true }))) return;
    PG.zaneprazdni(btn, true);
    var v = await PG.volaj("sprava-profilu", { akcia: "zmazat_prezyvku", clenId: c.id });
    PG.zaneprazdni(btn, false);
    if (!ok(v, "Prezývku sa nepodarilo vymazať")) return;
    c.prezyvka = ""; vykresliZoznam(); if (AKT === c.id) vykresliHlavu(c);
    PG.toast("Prezývka vymazaná."); nacitane.log = false;
  }
  function naplnFormy() {
    var f = $("#ad-zakladne");
    f.hodnost.replaceChildren.apply(f.hodnost, PG.HODNOSTI.map(function (h) { var o = el("option", { text: h, attrs: { value: h } }); o.selected = h === KARTA.hodnost; return o; }));
    f.status.value = KARTA.status;
    var x = $("#ad-xp"); x.xp.value = KARTA.xp; x.dovod.value = "";
  }
  function initFormy() {
    $("#ad-zakladne").addEventListener("submit", async function (e) {
      e.preventDefault(); if (!KARTA || !AKT) return;
      var f = e.currentTarget, nh = f.hodnost.value, ns = f.status.value, id = AKT, k = KARTA;
      if (nh === KARTA.hodnost && ns === KARTA.status) return PG.toast("Žiadna zmena.");
      if (nh !== KARTA.hodnost) {
        var vyssia = PG.HODNOSTI.indexOf(nh) > PG.HODNOSTI.indexOf(KARTA.hodnost);
        if (!(await PG.potvrd((vyssia ? "Povýšiť" : "Zmeniť hodnosť") + " člena " + (clen(id) || {}).nick + " na „" + nh + "“? Zmena sa prepíše aj na Discord" + (vyssia ? " a ohlási v #povysenia." : "."), { text: vyssia ? "Povýšiť" : "Zmeniť" }))) return;
      }
      var b = $("button[type=submit]", f); PG.zaneprazdni(b, true, "Ukladám…");
      var chyby = 0;
      if (nh !== k.hodnost) { if (ok(await PG.volaj("uloz-clena-admin", { clenId: id, akcia: "hodnost", hodnost: nh }), "Hodnosť sa neuložila")) k.hodnost = nh; else chyby++; }
      if (ns !== k.status) { if (ok(await PG.volaj("uloz-clena-admin", { clenId: id, akcia: "status", status: ns }), "Status sa neuložil")) k.status = ns; else chyby++; }
      PG.zaneprazdni(b, false);
      var c = clen(id); if (c) { c.hodnost = k.hodnost; c.status = k.status; }
      vykresliZoznam(); if (c && AKT === id) { vykresliHlavu(c); naplnFormy(); }
      if (!chyby) PG.toast("Zmeny uložené.");
      nacitane.log = false;
    });
    $("#ad-xp").addEventListener("submit", async function (e) {
      e.preventDefault(); if (!KARTA || !AKT) return;
      var f = e.currentTarget, nove = parseInt(f.xp.value, 10), dovod = f.dovod.value.trim(), id = AKT, k = KARTA;
      if (!isFinite(nove)) return PG.chyba("Zadaj celé číslo.");
      if (nove === KARTA.xp) return PG.toast("XP je bez zmeny.");
      var b = $("button[type=submit]", f); PG.zaneprazdni(b, true, "Ukladám…");
      var v = await PG.volaj("uloz-clena-admin", { clenId: id, akcia: "xp", xp: nove, dovod: dovod });
      PG.zaneprazdni(b, false);
      if (!ok(v, "XP sa neuložilo")) { if (AKT === id) f.xp.value = k.xp; return; }
      k.xp = nove; if (AKT === id) f.dovod.value = "";
      PG.toast("XP uložené" + (dovod ? " (dôvod zapísaný do záznamu)." : "."));
      nacitane.log = false; nacitane.xp = false;
    });
  }
  var BEZI = {}; // "clenId:kod" → prebieha uloženie výcviku
  function vykresliOdznaky() {
    if (!KARTA) return;
    var box = $("#ad-odznaky");
    sFokusom(box, function () { PG.vypln(box, PG.VYCVIKY.map(function (vc) {
      var kod = vc[0], nazov = vc[1], ma = KARTA.vycviky[kod] ? PG.uroven(KARTA.vycviky[kod]) : null;
      var obr = ma || "zlato", bezi = !!BEZI[KARTA.id + ":" + kod];
      return el("div", { "class": "bcell" + (ma ? " has" : ""), attrs: { "aria-busy": bezi ? "true" : false } }, [
        el("button", {
          "class": "bcell__toggle", attrs: { type: "button", "data-k": "v" + kod, "aria-pressed": String(!!ma), "aria-label": (ma ? "Odobrať" : "Udeliť") + " výcvik " + nazov },
          on: { click: function () { prepniVycvik(kod, nazov); } }
        }, [obrazokOdznaku(kod, obr), el("span", { "class": "bcell__mark", text: ma ? "✓" : "+", attrs: { "aria-hidden": "true" } })]),
        el("span", { text: nazov }),
        el("div", { "class": "lvls", attrs: { role: "group", "aria-label": "Úroveň: " + nazov } }, PG.UROVNE.map(function (u) {
          return el("button", {
            text: u.charAt(0).toUpperCase() + u.slice(1), attrs: { type: "button", "data-k": "l" + kod + u, "aria-pressed": String(ma === u), disabled: !ma },
            on: { click: function () { if (ma !== u) ulozVycvik(kod, u, ma); } }
          });
        }))
      ]);
    })); });
  }
  // chýbajúca grafika odznaku → textová náhrada s kódom výcviku
  function obrazokOdznaku(kod, ur) {
    var img = el("img", { attrs: { src: "assets/odznaky/odznak-" + kod + "-" + ur + ".webp", alt: "", loading: "lazy" } });
    img.addEventListener("error", function () { img.replaceWith(el("span", { "class": "badge__ph bcell__ph", text: kod.toUpperCase() })); });
    return img;
  }
  async function prepniVycvik(kod, nazov) {
    if (!KARTA || BEZI[KARTA.id + ":" + kod]) return;
    var povodna = KARTA.vycviky[kod] || null;
    if (povodna && !(await PG.potvrd("Odobrať výcvik „" + nazov + "“?", { text: "Odobrať", nebezpecne: true }))) return;
    ulozVycvik(kod, povodna ? null : "bronz", povodna);
  }
  async function ulozVycvik(kod, nova, povodna) {
    var k = KARTA; if (!k) return;
    var kluc = k.id + ":" + kod;
    if (BEZI[kluc]) return; // predchádzajúci klik ešte beží
    BEZI[kluc] = true;
    if (nova) k.vycviky[kod] = nova; else delete k.vycviky[kod];
    vykresliOdznaky();
    var v = await PG.volaj("uloz-clena-admin", { clenId: k.id, akcia: "vycvik", vycvik: kod, uroven: nova });
    delete BEZI[kluc];
    var uspech = ok(v, "Výcvik sa neuložil");
    if (!uspech) { if (povodna) k.vycviky[kod] = povodna; else delete k.vycviky[kod]; }
    if (KARTA === k) vykresliOdznaky();
    if (!uspech) return;
    if (!(v.discord && v.discord.ok === false)) PG.toast("Výcvik uložený.");
    nacitane.log = false; nacitane.xp = false;
  }

  // =================== MISIE A DOCHÁDZKA ===================
  async function nacitajUdalosti() {
    PG.nacitavam($("#ad-udalosti"));
    var v = await PG.volaj("nacitaj-misie", { archiv: false });
    if (!v || v.error) { if (!(v && v.vyprsalo)) PG.chybaBox($("#ad-udalosti"), "Misie sa nepodarilo načítať.", nacitajUdalosti); return; }
    UDALOSTI = v.misie || [];
    if (!UDALOSTI.some(function (u) { return u.id === AKT_UD; })) AKT_UD = UDALOSTI[0] ? UDALOSTI[0].id : null;
    vykresliUdalosti();
  }
  function vykresliUdalosti() {
    var box = $("#ad-udalosti");
    if (!UDALOSTI.length) { PG.prazdne(box, "Žiadna vypísaná misia ani výcvik. Vytvor novú udalosť vyššie."); PG.vypln($("#ad-doch"), null); return; }
    sFokusom(box, function () { PG.vypln(box, UDALOSTI.map(function (u) {
      return el("button", { "class": "chip", attrs: { type: "button", "data-k": "u" + u.id, "aria-pressed": String(u.id === AKT_UD) }, on: { click: function () { AKT_UD = u.id; vykresliUdalosti(); } } },
        [el("small", { text: PG.typNazov(u.typ).toUpperCase() }), PG.denCas(u.datum) + " · " + (u.nazov || "")]);
    })); });
    if (AKT_UD) nacitajDochadzku(AKT_UD);
  }
  async function nacitajDochadzku(misiaId) {
    var box = $("#ad-doch"); PG.nacitavam(box, "Načítavam dochádzku");
    var v = await PG.volaj("nacitaj-dochadzku", { misiaId: misiaId });
    if (AKT_UD !== misiaId) return;
    if (!v || v.error) { if (!(v && v.vyprsalo)) PG.chybaBox(box, "Dochádzku sa nepodarilo načítať.", function () { nacitajDochadzku(misiaId); }); return; }
    var z = v.clenovia || [];
    var u = UDALOSTI.filter(function (x) { return x.id === misiaId; })[0] || {};
    var pr = z.filter(function (c) { return c.prihlaseny === "prihlaseny"; }).length;
    var edit = formUpravy(u, function () { nacitajUdalosti(); });
    var akcie = el("div", { "class": "row" }, [
      el("button", { "class": "btn btn--sm btn--ghost", text: "Upraviť", attrs: { type: "button", "aria-expanded": "false" }, on: { click: function (e) { edit.hidden = !edit.hidden; e.currentTarget.setAttribute("aria-expanded", String(!edit.hidden)); if (!edit.hidden) edit.nazov.focus(); } } }),
      el("button", { "class": "btn btn--sm btn--ghost", text: "Archivovať misiu", attrs: { type: "button" }, on: { click: function (e) { archivuj(misiaId, e.currentTarget); } } }),
      el("button", { "class": "btn btn--sm btn--danger", text: "Zmazať misiu", attrs: { type: "button" }, on: { click: function (e) { zmaz(misiaId, u.nazov, e.currentTarget, nacitajUdalosti); } } })
    ]);
    PG.vypln(box, [
      el("div", { "class": "row cz-between" }, [el("h3", { "class": "h-3", text: (u.nazov || "") }), akcie]),
      PG.infoMisie(u),
      edit,
      el("p", { "class": "small muted", text: "Prihlásených cez Discord/web: " + pr + " · zelená bodka = prihlásený, modrá = ospravedlnený. Druhý klik na stav ho zruší." }),
      z.length ? el("div", null, z.map(function (c) { return riadokDochadzky(misiaId, c); })) : el("div", { "class": "empty", text: "V databáze zatiaľ nie sú členovia." })
    ]);
  }
  function riadokDochadzky(misiaId, c) {
    var stav = c.dochadzka || null;
    var seg = el("div", { "class": "seg", attrs: { role: "group", "aria-label": "Dochádzka: " + c.nick } });
    var nastav = function (s) { PG.$$("button", seg).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-s") === s)); }); };
    // aria-disabled namiesto disabled: fokus ostane na kliknutom tlačidle
    var zamkni = function (ano) {
      if (ano) seg.setAttribute("aria-busy", "true"); else seg.removeAttribute("aria-busy");
      PG.$$("button", seg).forEach(function (b) { if (ano) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); });
    };
    [["dorazil", "Dorazil"], ["osprav", "Ospravedlnený"], ["nedorazil", "Nedorazil"]].forEach(function (s) {
      seg.appendChild(el("button", {
        text: s[1], attrs: { type: "button", "data-s": s[0], "aria-pressed": String(stav === s[0]) },
        on: {
          click: async function () {
            if (seg.getAttribute("aria-busy") === "true") return; // predchádzajúci klik ešte beží
            var povodny = stav, novy = stav === s[0] ? null : s[0];
            stav = novy; nastav(novy); zamkni(true);
            var v = await PG.volaj("uloz-dochadzku", { misiaId: misiaId, clenId: c.clen_id, stav: novy });
            zamkni(false);
            if (!ok(v, "Dochádzka sa neuložila")) { stav = povodny; nastav(povodny); return; }
            PG.toast(novy ? "Dochádzka uložená." : "Dochádzka zrušená.");
            nacitane.xp = false;
          }
        }
      }));
    });
    return el("div", { "class": "att" }, [
      el("div", { "class": "att__who" }, [
        el("span", { "class": "att__dot " + PG.kod(c.prihlaseny || ""), attrs: { title: c.prihlaseny === "prihlaseny" ? "Prihlásený" : c.prihlaseny === "ospravedlneny" ? "Ospravedlnený" : "Bez prihlásenia" } }),
        el("b", { text: c.nick || "" }), c.hodnost ? el("span", { "class": "small muted", text: c.hodnost }) : null
      ]),
      seg
    ]);
  }
  async function archivuj(misiaId, btn) {
    if (!(await PG.potvrd("Archivovať túto misiu? Presunie sa z kalendára do archívu.", { text: "Archivovať" }))) return;
    PG.zaneprazdni(btn, true);
    var v = await PG.volaj("sprava-misie", { misiaId: misiaId, akcia: "archivovat" });
    PG.zaneprazdni(btn, false);
    if (!ok(v, "Archivácia zlyhala")) return;
    PG.toast("Misia archivovaná."); AKT_UD = null; nacitajUdalosti(); nacitane.archiv = false;
  }
  async function zmaz(misiaId, nazov, btn, potom) {
    if (!(await PG.potvrd("Natrvalo zmazať misiu „" + (nazov || "") + "“ aj s dochádzkou a prihláseniami? Toto sa nedá vrátiť.", { text: "Zmazať natrvalo", nebezpecne: true }))) return;
    PG.zaneprazdni(btn, true);
    var v = await PG.volaj("sprava-misie", { misiaId: misiaId, akcia: "zmazat" });
    PG.zaneprazdni(btn, false);
    if (!ok(v, "Zmazanie zlyhalo")) return;
    PG.toast("Misia zmazaná."); potom();
  }
  function initNova() {
    var f = $("#ad-nova"), msg = $("#ad-nova-msg");
    PG.vypln($("#ad-nova-mp"), PG.polaMisie(null));
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var nazov = f.nazov.value.trim(), dt = f.datum.value;
      msg.className = "form-msg";
      if (!nazov || !dt) { msg.textContent = "Vyplň aspoň názov a dátum."; msg.className = "form-msg is-err"; return; }
      var t = PG.zVstupuBA(dt); if (!t) { msg.textContent = "Neplatný dátum."; msg.className = "form-msg is-err"; return; }
      var mp = PG.hodnotyMisie(f);
      if (mp.chyba) { msg.textContent = mp.chyba; msg.className = "form-msg is-err"; return; }
      var b = $("button[type=submit]", f); PG.zaneprazdni(b, true, "Posielam…"); msg.textContent = "Ukladám a posielam na Discord…";
      var v = await PG.volaj("posli-misiu-tlacidla", Object.assign({ nazov: nazov, typ: f.typ.value, datum: t.toISOString(), brief: f.brief.value.trim() }, mp));
      PG.zaneprazdni(b, false);
      if (!v || v.error) { msg.textContent = "Zlyhalo: " + PG.chybaText(v); msg.className = "form-msg is-err"; return; }
      msg.textContent = "✓ Vytvorené a odoslané na Discord."; msg.className = "form-msg is-ok";
      f.nazov.value = ""; f.brief.value = ""; f.datum.value = "";
      PG.vypln($("#ad-nova-mp"), PG.polaMisie(null));
      AKT_UD = v.misiaId || null; nacitajUdalosti(); nacitane.archiv = false;
    });
  }

  // formulár úpravy misie (nadchádzajúca aj archív) — zmena sa prepíše aj do oznámenia na Discorde
  function formUpravy(m, poUlozeni) {
    var edit = el("form", { "class": "form-grid ad-edit", hidden: true, attrs: { "data-mt": "" } });
    var lok = PG.vstupBA(m.datum);
    var pole = function (lbl, name, typ, hod, full) {
      var inp = typ === "textarea" ? el("textarea", { "class": "textarea", attrs: { name: name, maxlength: 2000 } }) : el("input", { "class": "input", attrs: { name: name, type: typ || "text", maxlength: 140 } });
      inp.value = hod || "";
      return el("label", { "class": "field" + (full ? " full" : "") }, [el("span", { text: lbl }), inp]);
    };
    var typ = el("select", { "class": "select", attrs: { name: "typ" } }, [["misia", "Misia"], ["vycvik", "Výcvik"], ["event", "Event"]].map(function (x) { return el("option", { text: x[1], attrs: { value: x[0] } }); }));
    typ.value = m.typ || "misia";
    var msg = el("span", { "class": "form-msg", attrs: { "aria-live": "polite" } });
    PG.vypln(edit, [
      pole("Názov", "nazov", "text", m.nazov), pole("Dátum a čas (SR/ČR)", "datum", "datetime-local", lok),
      el("label", { "class": "field" }, [el("span", { text: "Typ" }), typ])
    ].concat(PG.polaMisie(m), [
      pole("Briefing", "brief", "textarea", m.brief, true),
      el("div", { "class": "full row" }, [el("button", { "class": "btn btn--sm btn--accent", text: "Uložiť zmeny", attrs: { type: "submit" } }), msg])
    ]));
    edit.addEventListener("submit", async function (e) {
      e.preventDefault();
      msg.className = "form-msg"; msg.textContent = "";
      var nazov = edit.nazov.value.trim();
      if (!nazov) { msg.textContent = "Názov nesmie byť prázdny."; msg.className = "form-msg is-err"; return; }
      var mp = PG.hodnotyMisie(edit);
      if (mp.chyba) { msg.textContent = mp.chyba; msg.className = "form-msg is-err"; return; }
      var extra = Object.assign({ nazov: nazov, typ: edit.typ.value, brief: edit.brief.value.trim() }, mp);
      if (edit.datum.value) { var t = PG.zVstupuBA(edit.datum.value); if (t) extra.datum = t.toISOString(); }
      var b = $("button[type=submit]", edit); PG.zaneprazdni(b, true, "Ukladám…");
      var v = await PG.volaj("sprava-misie", Object.assign({ misiaId: m.id, akcia: "upravit" }, extra));
      PG.zaneprazdni(b, false);
      if (!ok(v, "Úprava zlyhala")) return;
      if (!(v.discord && v.discord.ok === false)) PG.toast(m.discord_msg_id ? "Misia upravená aj na Discorde." : "Misia upravená.");
      poUlozeni();
    });
    return edit;
  }

  // =================== ARCHÍV ===================
  async function nacitajArchiv() {
    var box = $("#ad-archiv"); PG.nacitavam(box, "Načítavam archív");
    var v = await PG.volaj("nacitaj-misie", { archiv: true });
    if (!v || v.error) { nacitane.archiv = false; if (!(v && v.vyprsalo)) PG.chybaBox(box, "Archív sa nepodarilo načítať.", nacitajArchiv); return; }
    var z = v.misie || [];
    if (!z.length) return PG.prazdne(box, "Archív je zatiaľ prázdny.");
    PG.vypln(box, z.map(kartaArchivu));
  }
  function kartaArchivu(m) {
    var sk = function (s) { return (m.ucastnici || []).filter(function (x) { return x.stav === s; }).map(function (x) { return x.nick; }); };
    var dor = sk("dorazil"), osp = sk("osprav"), ned = sk("nedorazil");
    var edit = formUpravy(m, nacitajArchiv);
    var karta = el("article", { "class": "ev ev--" + PG.kod(m.typ || "misia") }, [
      el("div", { "class": "ev__top" }, [el("span", { "class": "ev__date", text: PG.denCas(m.datum) }), el("span", { "class": "pill", text: PG.typNazov(m.typ) })]),
      el("h3", { text: m.nazov || "" }),
      m.brief ? el("p", { text: m.brief }) : null,
      m.modpack ? el("div", { "class": "ev__meta", text: "Modpack: " + m.modpack }) : null,
      (m.ucastnici && m.ucastnici.length) ? el("div", { "class": "who" }, [
        el("div", null, [el("b", { "class": "c-ok", text: "Dorazili (" + dor.length + "): " }), dor.join(", ") || "—"]),
        osp.length ? el("div", null, [el("b", { "class": "c-warn", text: "Ospravedlnení (" + osp.length + "): " }), osp.join(", ")]) : null,
        ned.length ? el("div", null, [el("b", { "class": "c-err", text: "Nedorazili (" + ned.length + "): " }), ned.join(", ")]) : null
      ]) : el("p", { "class": "small muted", text: "Dochádzka nezaznamenaná." }),
      el("div", { "class": "row" }, [
        el("button", { "class": "btn btn--sm btn--ghost", text: "Upraviť", attrs: { type: "button" }, on: { click: function () { edit.hidden = !edit.hidden; if (!edit.hidden) edit.nazov.focus(); } } }),
        el("button", {
          "class": "btn btn--sm btn--ghost", text: "Vrátiť do kalendára", attrs: { type: "button" }, on: {
            click: async function (e) {
              if (!(await PG.potvrd("Vrátiť misiu do kalendára?", { text: "Vrátiť" }))) return;
              var b = e.currentTarget; PG.zaneprazdni(b, true);
              var v = await PG.volaj("sprava-misie", { misiaId: m.id, akcia: "odarchivovat" }); PG.zaneprazdni(b, false);
              if (!ok(v, "Nepodarilo sa")) return;
              PG.toast("Misia vrátená do kalendára."); nacitajArchiv(); nacitane.misie = false;
            }
          }
        }),
        el("button", { "class": "btn btn--sm btn--danger", text: "Zmazať", attrs: { type: "button" }, on: { click: function (e) { zmaz(m.id, m.nazov, e.currentTarget, nacitajArchiv); } } })
      ]),
      edit
    ]);
    return karta;
  }

  // =================== ZÁZNAM AKTIVITY ===================
  async function nacitajLog() {
    var box = $("#ad-log"); PG.nacitavam(box);
    var v = await PG.volaj("nacitaj-log", {});
    if (!v || v.error) { nacitane.log = false; if (!(v && v.vyprsalo)) PG.chybaBox(box, "Záznam sa nepodarilo načítať.", nacitajLog); return; }
    var z = v.zaznamy || [];
    if (!z.length) return PG.prazdne(box, "Zatiaľ žiadne záznamy — sem sa píšu akcie vedenia.");
    PG.vypln(box, z.map(function (l) {
      var d = new Date(l.cas);
      return el("div", null, [
        el("span", { "class": "c", text: isNaN(d) ? "" : PG.datum(d, { day: "numeric", month: "numeric" }) + " " + PG.cas(d) }),
        el("span", { "class": "k", text: l.kto || "—" }),
        el("span", { text: l.akcia || "" })
      ]);
    }));
  }

  // =================== XP SYSTÉM ===================
  async function nacitajXp() {
    var f = $("#ad-xpset");
    PG.nacitavam($("#ad-prahy")); PG.nacitavam($("#ad-navrhy")); PG.nacitavam($("#ad-xpprehlad"));
    var v = await PG.volaj("sprava-xp", { akcia: "nacitaj" });
    if (!v || v.error) { nacitane.xp = false; if (!(v && v.vyprsalo)) PG.chybaBox($("#ad-prahy"), "XP nastavenia sa nepodarilo načítať.", nacitajXp); return; }
    f.sadzba_ucast.value = Number(v.sadzba_ucast) || 0;
    f.sadzba_vycvik.value = Number(v.sadzba_vycvik) || 0;
    PG.vypln($("#ad-prahy"), (v.hodnosti || PG.HODNOSTI).map(function (h, i) {
      var inp = el("input", { "class": "input", attrs: { type: "number", min: 0, step: 1, "data-idx": i, "aria-label": "Prah XP: " + h, disabled: i === 0 } });
      inp.value = parseInt((v.prahy || [])[i], 10) || 0;
      return el("div", { "class": "thr" }, [el("span", { text: (i + 1) + ". " + h }), inp]);
    }));
    var nav = v.navrhy || [];
    PG.vypln($("#ad-navrhy"), nav.length ? nav.map(function (n) {
      return el("div", { "class": "propose" }, [el("strong", { text: n.nick || "" }), " — " + (n.hodnost || "—") + " → ", el("strong", { text: n.navrh || "" }), el("span", { "class": "muted", text: " (XP " + n.xp + ")" }),
        el("div", { "class": "small muted", text: "Povýš v Kartách členov — zapíše sa aj na Discord." })]);
    }) : el("p", { "class": "small muted", text: "Žiadne návrhy — nikto zatiaľ nedosiahol prah vyššej hodnosti." }));
    PG.vypln($("#ad-xpprehlad"), (v.clenovia || []).map(function (c) {
      return el("div", { "class": "row cz-between" }, [
        el("span", null, [c.nick || "", el("span", { "class": "small muted", text: " (" + (c.hodnost || "—") + " · " + c.ucasti + " misií · " + c.vycviky + " výc." + (c.bonus ? " · bonus " + c.bonus : "") + ")" })]),
        el("strong", { "class": "num", text: c.xp + " XP" })
      ]);
    }));
  }
  function initXp() {
    $("#ad-xpset").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.currentTarget, prahy = [];
      PG.$$("#ad-prahy input").forEach(function (inp) { prahy[parseInt(inp.getAttribute("data-idx"), 10)] = Math.max(0, parseInt(inp.value, 10) || 0); });
      prahy[0] = 0;
      for (var i = 1; i < prahy.length; i++) if (prahy[i] < prahy[i - 1]) return PG.chyba("Prahy musia rásť: " + PG.HODNOSTI[i] + " má menší prah ako predchádzajúca hodnosť.");
      var b = $("button[type=submit]", f); PG.zaneprazdni(b, true, "Ukladám…");
      var v = await PG.volaj("sprava-xp", { akcia: "uloz", sadzba_ucast: Math.max(0, parseInt(f.sadzba_ucast.value, 10) || 0), sadzba_vycvik: Math.max(0, parseInt(f.sadzba_vycvik.value, 10) || 0), prahy: prahy });
      PG.zaneprazdni(b, false);
      if (!ok(v, "Nastavenia XP sa neuložili")) return;
      PG.toast("Nastavenia XP uložené."); nacitajXp();
    });
  }

  // =================== štart ===================
  async function start() {
    var u = await PG.overPristup("velitel");
    if (!u) return;
    $("#ad-hladaj").addEventListener("input", vykresliZoznam);
    $("#ad-log-obnov").addEventListener("click", nacitajLog);
    initFormy(); initNova(); initXp();
    nacitajClenov();
    PG.zalozky({ karty: 1, misie: 1, archiv: 1, log: 1, xp: 1 }, "karty", function (id) {
      if (id === "misie" && !nacitane.misie) { nacitane.misie = true; nacitajUdalosti(); }
      if (id === "archiv" && !nacitane.archiv) { nacitane.archiv = true; nacitajArchiv(); }
      if (id === "log" && !nacitane.log) { nacitane.log = true; nacitajLog(); }
      if (id === "xp" && !nacitane.xp) { nacitane.xp = true; nacitajXp(); }
    })(location.hash.slice(1) || "karty");
  }
  start();
})();
