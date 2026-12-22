/* 58. Phoenix Group — Členská zóna
   Všetky dáta prichádzajú z Edge Functions až po overení člena na serveri.
   Vykresľovanie výhradne cez PG.el (žiadne innerHTML). */
(function () {
  "use strict";
  var PG = window.PG, el = PG.el, $ = PG.$;
  var UCET = null, PREHLAD = null, CLENOVIA = null;
  var nacitane = {};

  // ---------- spoločné kúsky ----------
  function stavPill(stav) {
    if (stav === "prihlaseny") return el("span", { "class": "pill pill--ok", text: "Prihlásený" });
    if (stav === "ospravedlneny") return el("span", { "class": "pill pill--warn", text: "Ospravedlnený" });
    return null;
  }
  function dochBox(d, detail) {
    d = d || { percento: 0, misie: [] };
    var misie = (d.misie || []).slice(0, 12).reverse(); // najstaršia vľavo
    var bar = [];
    for (var i = 0; i < 12; i++) {
      var m = misie[i - (12 - misie.length)] || null;
      var stav = m ? PG.kod(m.stav) : "";
      var nazvy = { dorazil: "dorazil", osprav: "ospravedlnený", nedorazil: "nedorazil" };
      bar.push(el("span", { "class": stav ? "s-" + stav : "", attrs: { title: m ? (String(m.nazov || "") + " — " + (nazvy[stav] || "bez záznamu")) : "" } }));
    }
    var pocet = function (s) { return (d.misie || []).filter(function (x) { return x.stav === s; }).length; };
    return [
      el("div", { "class": "row" }, [el("span", { "class": "big-num num", text: (Number(d.percento) || 0) + " %" }), el("span", { "class": "muted small", text: "za posledných " + (d.misie || []).length + " misií" })]),
      el("div", { "class": "bar12", attrs: { role: "img", "aria-label": "Dochádzka: zelená dorazil, modrá ospravedlnený, hnedá nedorazil" } }, bar),
      detail ? el("div", { "class": "trio" }, [
        el("div", null, [el("b", { "class": "num", text: pocet("dorazil") }), el("span", { text: "účastí" })]),
        el("div", null, [el("b", { "class": "num", text: pocet("osprav") }), el("span", { text: "ospravedlnení" })]),
        el("div", null, [el("b", { "class": "num", text: pocet("nedorazil") }), el("span", { text: "absencií" })])
      ]) : (d.posledna_absencia ? el("p", { "class": "small muted", attrs: { "data-mt": "" }, text: "Posledná absencia " + PG.datum(d.posledna_absencia, { day: "numeric", month: "numeric" }) }) : null)
    ];
  }

  // ---------- prihlasovanie na misie ----------
  async function prihlas(misiaId, akcia, btn) {
    PG.zaneprazdni(btn, true);
    var v = await PG.volaj("prihlas-na-misiu", { misiaId: misiaId, akcia: akcia });
    PG.zaneprazdni(btn, false);
    if (!v || v.error) { if (!(v && v.vyprsalo)) PG.chyba("Prihlásenie na misiu zlyhalo: " + PG.chybaText(v)); return false; }
    PG.toast(akcia === "odhlasit" ? "Voľba zrušená." : akcia === "ospravedlnit" ? "Ospravedlnenie zapísané." : "Si prihlásený na misiu.");
    return true;
  }
  function tlacidlaPrihlasenia(m, poZmene) {
    var jePr = m.moj_stav === "prihlaseny", jeOs = m.moj_stav === "ospravedlneny";
    var b1 = el("button", { "class": "btn btn--sm" + (jePr ? " is-on" : " btn--ghost"), text: jePr ? "✓ Zúčastním sa" : "Zúčastním sa", attrs: { type: "button", "aria-pressed": String(jePr) } });
    var b2 = el("button", { "class": "btn btn--sm" + (jeOs ? " is-on-warn" : " btn--ghost"), text: jeOs ? "✓ Ospravedlnený" : "Ospravedlním sa", attrs: { type: "button", "aria-pressed": String(jeOs) } });
    b1.addEventListener("click", async function () { if (await prihlas(m.id, jePr ? "odhlasit" : "prihlasit", b1)) poZmene(); });
    b2.addEventListener("click", async function () { if (await prihlas(m.id, jeOs ? "odhlasit" : "ospravedlnit", b2)) poZmene(); });
    return el("div", { "class": "row" }, [b1, b2]);
  }

  // ---------- NÁSTENKA ----------
  function vykresliMisiu() {
    var box = $("#cz-misia"), nb = PREHLAD && PREHLAD.najblizsia;
    if (!nb) {
      PG.vypln(box, el("div", { "class": "mission__in" }, [
        el("div", { "class": "mission__when", text: "Najbližšia misia" }),
        el("h2", { text: "Žiadna misia nie je vypísaná" }),
        el("p", { "class": "empty-mission", text: "Nová pribudne z veliteľského rozhrania alebo cez /event na Discorde." })
      ]));
      return;
    }
    var t = new Date(nb.datum);
    var meta = [];
    if (nb.pocet_prihlasenych !== undefined && nb.pocet_prihlasenych !== null) meta.push("Prihlásených: " + nb.pocet_prihlasenych);
    var bg = PG.pozadieUrl(nb.pozadie) || "assets/img/gal-strecha.webp";
    PG.vypln(box, [
      el("img", { "class": "mission__bg" + (nb.pozadie ? " mission__bg--vlastne" : ""), attrs: { src: bg, alt: "" } }),
      el("div", { "class": "mission__in" }, [
        el("div", { "class": "mission__meta" }, [
          el("span", { "class": "mission__when", text: PG.typNazov(nb.typ) + " · " + PG.denCas(t, true) }),
          el("span", { "class": "countdown num", attrs: { "data-odpocet": isNaN(t) ? "" : t.toISOString() }, text: PG.odpocet(t.getTime()) ? "o " + PG.odpocet(t.getTime()) : "prebieha" })
        ]),
        el("h2", { text: nb.nazov || "" }),
        nb.brief ? el("p", { text: nb.brief }) : null,
        PG.infoMisie(nb),
        meta.length ? el("p", { "class": "small muted", text: meta.join(" · ") }) : null,
        tlacidlaPrihlasenia(nb, function () { nacitajPrehlad(); if (nacitane.kalendar) nacitajKalendar(); })
      ])
    ]);
  }
  function vykresliOznamy() {
    var box = $("#cz-oznamy"), zoz = (PREHLAD && PREHLAD.oznamy) || [];
    var jeVel = UCET && UCET.rola === "velitel";
    $("#cz-oznam-novy").hidden = !jeVel;
    if (!zoz.length) return PG.prazdne(box, "Zatiaľ žiadne oznamy.");
    PG.vypln(box, zoz.map(function (o) {
      return el("div", { "class": "news" }, [
        el("div", null, [
          el("div", { "class": "news__t", text: o.titulok || "" }),
          o.text ? el("div", { "class": "news__x", text: o.text }) : null,
          el("div", { "class": "news__d", text: PG.datum(o.created_at) })
        ]),
        jeVel ? el("button", {
          "class": "icon-btn", text: "✕", attrs: { type: "button", "aria-label": "Zmazať oznam " + (o.titulok || "") },
          on: {
            click: async function (e) {
              var b = e.currentTarget;
              if (!(await PG.potvrd("Zmazať oznam „" + (o.titulok || "") + "“?", { text: "Zmazať", nebezpecne: true }))) return;
              PG.zaneprazdni(b, true);
              var v = await PG.volaj("sprava-oznamov", { akcia: "zmazat", id: o.id });
              PG.zaneprazdni(b, false);
              if (!v || v.error) return PG.chyba("Oznam sa nepodarilo zmazať: " + PG.chybaText(v));
              PG.toast("Oznam zmazaný."); nacitajPrehlad();
            }
          }
        }) : null
      ]);
    }));
  }
  function initOznamForm() {
    var f = $("#cz-oznam-form"), nov = $("#cz-oznam-novy");
    nov.addEventListener("click", function () { f.hidden = !f.hidden; if (!f.hidden) f.titulok.focus(); });
    $("[data-zrus]", f).addEventListener("click", function () { f.hidden = true; f.reset(); });
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var tit = f.titulok.value.trim(), txt = f.text.value.trim();
      if (!tit) return PG.chyba("Napíš nadpis oznamu.");
      var b = $("button[type=submit]", f); PG.zaneprazdni(b, true, "Ukladám…");
      var v = await PG.volaj("sprava-oznamov", { akcia: "pridat", titulok: tit, text: txt });
      PG.zaneprazdni(b, false);
      if (!v || v.error) return PG.chyba("Oznam sa neuložil: " + PG.chybaText(v));
      PG.toast("Oznam pridaný."); f.reset(); f.hidden = true; nacitajPrehlad();
    });
  }
  function vykresliPrihlasenia(box) {
    var z = (PREHLAD && PREHLAD.moje_prihlasenia) || [];
    if (!z.length) return PG.vypln(box, el("p", { "class": "muted small" }, ["Zatiaľ nie si prihlásený na žiadnu misiu — pozri ", el("a", { text: "Kalendár", attrs: { href: "#kalendar" } }), "."]));
    PG.vypln(box, z.map(function (p) {
      return el("div", { "class": "row" }, [
        el("span", { "class": "ev__date num", text: PG.denCas(p.datum) }),
        el("span", { "class": "small", text: p.nazov || "" }),
        stavPill(p.stav)
      ]);
    }));
  }
  function vykresliNeakBanner() {
    var b = $("#cz-neak-banner"), n = PREHLAD && PREHLAD.neaktivita;
    if (!n) { b.hidden = true; return; }
    PG.vypln(b, [
      el("strong", { text: "Máš nahlásenú neaktivitu do " + PG.datum(n["do"]) }),
      n.dovod ? el("span", { text: "(" + n.dovod + ")" }) : null,
      el("span", { "class": "small", text: "Z misií si v tom čase automaticky ospravedlnený." }),
      el("a", { "class": "linkbtn", text: "Upraviť v profile", attrs: { href: "#profil" } })
    ]);
    b.hidden = false;
  }

  // ---------- PROFIL ----------
  var PROFIL = null;
  function vykresliProfilHlavu() {
    var p = PROFIL || {}, v = PREHLAD || {};
    var hod = p.hodnost || v.hodnost || "";
    var vstup = p.vstup ? new Date(p.vstup) : null;
    var neak = v.neaktivita && PG.jeNeaktivny(v.neaktivita["do"]) ? v.neaktivita : null;
    var bg = PG.pozadieUrl(p.profil_pozadie);
    var box = $("#cz-prof");
    box.classList.toggle("prof--off", !!neak);
    var upravit = el("button", { "class": "btn btn--sm btn--ghost prof__edit", text: "Upraviť profil", attrs: { type: "button" }, on: { click: otvorUpravuProfilu } });
    PG.vypln(box, [
      bg ? el("img", { "class": "prof__bg", attrs: { src: bg, alt: "" } }) : null,
      bg ? el("span", { "class": "prof__shade" }) : null,
      neak ? el("div", { "class": "prof__ribbon", text: "Neaktívny", attrs: { "aria-hidden": "true" } }) : null,
      el("div", { "class": "prof__av" }, PG.imgUrl(p.avatar_url) ? el("img", { attrs: { src: PG.imgUrl(p.avatar_url), alt: "", referrerpolicy: "no-referrer" } }) : String(p.nick || (UCET && UCET.nick) || "?").charAt(0).toUpperCase()),
      el("div", null, [
        el("div", { "class": "eyebrow", text: "Môj profil" }),
        el("h2", null, PG.meno(p.nick || (UCET && UCET.nick) || "", p.prezyvka)),
        el("div", { "class": "prof__sub" }, [
          hod ? el("img", { attrs: { src: PG.hodImg(hod), alt: "" } }) : null,
          el("span", { text: hod || "bez hodnosti" }),
          vstup && !isNaN(vstup) ? el("span", { "class": "muted", text: "· v jednotke od " + String(vstup.getMonth() + 1).padStart(2, "0") + "/" + vstup.getFullYear() }) : null,
          UCET && UCET.rola === "velitel" ? el("span", { "class": "pill pill--cmd", text: "Veliteľ" }) : null
        ]),
        neak ? el("div", { "class": "prof__sub prof__offline", text: "Nahlásená neaktivita do " + PG.datum(neak["do"]) + " — z misií si automaticky ospravedlnený." }) : null
      ]),
      el("div", { "class": "prof__stats" }, [
        el("div", null, [el("b", { "class": "num", text: v.pocet_misii !== undefined ? v.pocet_misii : "—" }), el("span", { text: "misií" })]),
        el("div", null, [el("b", { "class": "num", text: v.dochadzka12 ? v.dochadzka12.percento + " %" : "—" }), el("span", { text: "dochádzka" })]),
        el("div", null, [el("b", { "class": "num", text: (v.vycviky || []).length }), el("span", { text: "zameraní" })])
      ]),
      upravit
    ]);
  }

  // ---------- úprava vlastného profilu (prezývka + pozadie) ----------
  var PREZ_MAX = 24;
  function otvorUpravuProfilu() {
    var p = PROFIL || {};
    var inp = el("input", { "class": "input", attrs: { name: "prezyvka", maxlength: PREZ_MAX, autocomplete: "off", placeholder: "napr. Sokol" } });
    inp.value = p.prezyvka || "";
    var msg = el("p", { "class": "form-msg", attrs: { "aria-live": "polite" } });
    var ulozit = el("button", { "class": "btn btn--sm btn--accent", text: "Uložiť", attrs: { type: "submit" } });
    var dl = el("dialog", { "class": "dlg dlg--wide", attrs: { "aria-labelledby": "pg-prof-t" } });
    var f = el("form", { "class": "stack" }, [
      el("h2", { text: "Upraviť profil", attrs: { id: "pg-prof-t" } }),
      el("label", { "class": "field" }, [el("span", { text: "Prezývka (zobrazí sa za tvojím menom)" }), inp]),
      el("p", { "class": "small muted", text: "Max. " + PREZ_MAX + " znakov — písmená, čísla, medzera a . - _ ' . Nevhodnú prezývku môže veliteľ vymazať." }),
      el("fieldset", { "class": "field ad-fs" }, [el("legend", { "class": "label", text: "Pozadie dlaždice" }),
        PG.vyberPozadia(p.profil_pozadie)]),
      msg,
      el("div", { "class": "row" }, [ulozit, el("button", { "class": "btn btn--sm btn--ghost", text: "Zrušiť", attrs: { type: "button" }, on: { click: function () { dl.close(); } } })])
    ]);
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      var prez = inp.value.replace(/\s+/g, " ").trim();
      if (prez.length > PREZ_MAX) { msg.textContent = "Prezývka je dlhšia ako " + PREZ_MAX + " znakov."; msg.className = "form-msg is-err"; return; }
      if (prez && !/^[\p{L}\p{N} .\-_']+$/u.test(prez)) { msg.textContent = "Prezývka obsahuje nepovolený znak."; msg.className = "form-msg is-err"; return; }
      var c = f.querySelector("input[name=pozadie]:checked");
      var poz = c ? c.value : "";
      PG.zaneprazdni(ulozit, true, "Ukladám…");
      var v = await PG.volaj("sprava-profilu", { akcia: "uloz", prezyvka: prez, pozadie: poz || null });
      PG.zaneprazdni(ulozit, false);
      if (!v || v.error) { msg.textContent = "Neuložilo sa: " + PG.chybaText(v); msg.className = "form-msg is-err"; return; }
      PROFIL = Object.assign({}, PROFIL || {}, { prezyvka: v.prezyvka || "", profil_pozadie: v.pozadie || null });
      PG.doplnUcet({ prezyvka: PROFIL.prezyvka });
      vykresliProfilHlavu();
      if (CLENOVIA) { CLENOVIA.forEach(function (m) { if (m.id === PROFIL.id) m.prezyvka = PROFIL.prezyvka; }); }
      nacitane.clenovia = false;
      dl.close(); PG.toast("Profil uložený.");
    });
    dl.appendChild(f);
    dl.addEventListener("close", function () { dl.remove(); });
    document.body.appendChild(dl); dl.showModal(); inp.focus();
  }

  function vykresliXp() {
    var x = PREHLAD && PREHLAD.xp, box = $("#cz-xp");
    if (!x) return PG.prazdne(box, "XP zatiaľ nie je k dispozícii.");
    var deti = [el("div", { "class": "row cz-between" }, [
      el("span", { "class": "big-num num", text: (Number(x.celkom) || 0) + " XP" }),
      el("span", { "class": "small muted", text: x.dalsi ? "do hodnosti " + x.dalsi.hodnost + " chýba " + x.dalsi.chyba + " XP" : "najvyššia hodnosť" })
    ])];
    if (x.dalsi) {
      var zaklad = Number((x.prahy || [])[x.akt_idx]) || 0, rozsah = Math.max(1, Number(x.dalsi.prah) - zaklad);
      var pct = Math.max(0, Math.min(100, Math.round(((Number(x.celkom) - zaklad) / rozsah) * 100)));
      var i = el("i"); i.style.width = pct + "%";
      deti.push(el("div", { "class": "xpbar", attrs: { role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": pct, "aria-label": "Postup k ďalšej hodnosti" } }, i));
    }
    deti.push(el("p", { "class": "small muted", attrs: { "data-mt": "" }, text: "Účasť na misii +" + x.sadzba_ucast + " XP · splnený výcvik +" + x.sadzba_vycvik + " XP" + (x.bonus ? " · bonus " + x.bonus + " XP" : "") + ". Po dosiahnutí prahu ťa systém navrhne veliteľovi na povýšenie." }));
    PG.vypln(box, deti);
  }
  function vykresliOdznaky() {
    var vyc = (PREHLAD && PREHLAD.vycviky) || [], box = $("#cz-odznaky");
    if (!vyc.length) return PG.prazdne(box, "Zatiaľ žiadne kvalifikácie — absolvuj výcvik.");
    PG.vypln(box, el("div", { "class": "badges" }, vyc.map(function (x) {
      var kod = PG.kod(x.kod), ur = PG.uroven(x.uroven), nazov = PG.vycNazov(kod);
      var img = el("img", { attrs: { src: "assets/odznaky/odznak-" + kod + "-" + ur + ".png", alt: "", loading: "lazy" } });
      var ph = el("span", { "class": "badge__ph", text: kod.toUpperCase(), hidden: true });
      img.addEventListener("error", function () { img.hidden = true; ph.hidden = false; });
      return el("div", { "class": "badge" }, [img, ph, el("b", { text: nazov }), el("small", { text: ur })]);
    })));
  }
  function vykresliZaznam() {
    var z = (PREHLAD && PREHLAD.sluzobny_zaznam) || [], box = $("#cz-zaznam");
    if (!z.length) return PG.prazdne(box, "Zatiaľ žiadne odohrané misie.");
    PG.vypln(box, z.map(function (x) {
      return el("div", { "class": "row" }, [el("span", { "class": "ev__date num", text: PG.datum(x.datum, { month: "2-digit", year: "numeric" }) }), el("span", { text: "Účasť — " + (x.nazov || "") })]);
    }));
  }
  function vykresliPovysenia() {
    var v = PREHLAD || {}, box = $("#cz-ranks");
    var akt = Math.max(0, PG.HODNOSTI.indexOf((PROFIL && PROFIL.hodnost) || v.hodnost || ""));
    var datumy = {}; (v.povysenia || []).forEach(function (p) { datumy[p.hodnost] = p.datum; });
    var deti = [];
    PG.KATEGORIE.forEach(function (k) {
      deti.push(el("div", { "class": "ranks__cat", text: k[2] }));
      for (var r = k[0]; r <= k[1]; r++) {
        var dos = r <= akt;
        deti.push(el("div", { "class": "rank" + (dos ? "" : " rank--off") + (r === akt ? " rank--now" : "") }, [
          el("img", { attrs: { src: "assets/hodnosti/" + PG.HOD_IMG[r] + ".png", alt: "", loading: "lazy" } }),
          el("span", { "class": "rank__n", text: PG.HODNOSTI[r] }),
          el("span", { "class": "rank__d", text: dos ? (datumy[PG.HODNOSTI[r]] ? PG.datum(datumy[PG.HODNOSTI[r]]) : "dosiahnuté") : "" })
        ]));
      }
    });
    PG.vypln(box, deti);
  }
  function vykresliNeaktivitu() {
    var n = PREHLAD && PREHLAD.neaktivita, box = $("#cz-neak");
    if (n) {
      var zrus = el("button", { "class": "btn btn--sm btn--danger", text: "Zrušiť neaktivitu", attrs: { type: "button" } });
      zrus.addEventListener("click", async function () {
        if (!(await PG.potvrd("Zrušiť nahlásenú neaktivitu?", { text: "Zrušiť neaktivitu" }))) return;
        PG.zaneprazdni(zrus, true);
        var v = await PG.volaj("nastav-neaktivitu", { akcia: "zrusit" });
        PG.zaneprazdni(zrus, false);
        if (!v || v.error) return PG.chyba("Neaktivitu sa nepodarilo zrušiť: " + PG.chybaText(v));
        PG.toast("Neaktivita zrušená."); nacitajPrehlad(); CLENOVIA = null; nacitane.clenovia = false;
      });
      return PG.vypln(box, [
        el("p", null, ["Neaktívny do ", el("strong", { text: PG.datum(n["do"]) })]),
        n.dovod ? el("p", { "class": "small muted", text: "Dôvod: " + n.dovod }) : null,
        el("div", { "class": "row", attrs: { "data-mt": "" } }, zrus)
      ]);
    }
    var dnes = new Date(); dnes.setMinutes(dnes.getMinutes() - dnes.getTimezoneOffset());
    var f = el("form", { "class": "stack" }, [
      el("p", { "class": "small muted", text: "Ideš na dovolenku alebo nemáš čas? Nahlás neaktivitu — z misií v tom čase budeš automaticky ospravedlnený a zapíše sa aj do Discord #log." }),
      el("label", { "class": "field" }, [el("span", { text: "Neaktívny do" }), el("input", {
        "class": "input", attrs: { type: "date", name: "do", required: true, min: dnes.toISOString().slice(0, 10) },
        on: { click: function (e) { try { if (e.currentTarget.showPicker) e.currentTarget.showPicker(); } catch (x) { /* staršie prehliadače: ikonka */ } } }
      })]),
      el("label", { "class": "field" }, [el("span", { text: "Dôvod (nepovinné)" }), el("input", { "class": "input", attrs: { name: "dovod", maxlength: 200 } })]),
      el("div", { "class": "row" }, el("button", { "class": "btn btn--sm btn--accent", text: "Nahlásiť neaktivitu", attrs: { type: "submit" } }))
    ]);
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!f["do"].value) return PG.chyba("Vyber dátum, do kedy budeš neaktívny.");
      var b = $("button[type=submit]", f); PG.zaneprazdni(b, true, "Ukladám…");
      var v = await PG.volaj("nastav-neaktivitu", { akcia: "nastavit", "do": f["do"].value, dovod: f.dovod.value.trim() });
      PG.zaneprazdni(b, false);
      if (!v || v.error) return PG.chyba("Neaktivitu sa nepodarilo nahlásiť: " + PG.chybaText(v));
      PG.toast("Neaktivita nahlásená."); nacitajPrehlad(); nacitane.clenovia = false; nacitane.kalendar = false;
    });
    PG.vypln(box, f);
  }

  // ---------- načítanie prehľadu (nástenka + profil) ----------
  async function nacitajPrehlad() {
    var v = await PG.volaj("nacitaj-moj-prehlad", {});
    if (!v || v.error) {
      if (v && v.vyprsalo) return;
      PG.chybaBox($("#cz-misia"), "Nástenku sa nepodarilo načítať (" + PG.chybaText(v) + ").", nacitajPrehlad);
      return;
    }
    vykresliPrehlad(v);
  }
  function vykresliPrehlad(v) {
    PREHLAD = v;
    PG.doplnUcet({ neaktivny_do: v.neaktivita && PG.jeNeaktivny(v.neaktivita["do"]) ? v.neaktivita["do"] : null });
    vykresliNeakBanner(); vykresliMisiu(); vykresliOznamy();
    PG.vypln($("#cz-doch"), dochBox(v.dochadzka12, false));
    PG.vypln($("#cz-doch2"), dochBox(v.dochadzka12, true));
    vykresliPrihlasenia($("#cz-prihlasenia"));
    vykresliProfilHlavu(); vykresliXp(); vykresliOdznaky(); vykresliZaznam(); vykresliPovysenia(); vykresliNeaktivitu();
  }
  async function nacitajProfil() {
    var v = await PG.volaj("nacitaj-profil", {});
    if (v && !v.error && v.profil) vykresliProfil(v.profil);
  }
  function vykresliProfil(p) { PROFIL = p; PG.doplnUcet({ prezyvka: String(PROFIL.prezyvka || "") }); vykresliProfilHlavu(); vykresliPovysenia(); }

  // ---------- ČLENOVIA ----------
  function riadokClena(m) {
    var neak = m.neaktivny_do && new Date(m.neaktivny_do).getTime() > Date.now();
    return el("div", { "class": "roster__row", attrs: { role: "row" } }, [
      PG.avatar(m.avatar_url, m.nick),
      el("div", { "class": "roster__who", attrs: { role: "cell" } }, [
        el("div", { "class": "roster__nick" }, PG.meno(m.nick, m.prezyvka)),
        el("div", { "class": "roster__rank", text: m.hodnost || "—" }),
        neak ? el("span", { "class": "pill pill--off pill--xs", text: "Neaktívny do " + PG.datum(m.neaktivny_do, { day: "numeric", month: "numeric" }) }) : null
      ]),
      el("div", { "class": "roster__flags", attrs: { role: "cell" } }, [
        m.je_velitel ? el("span", { "class": "pill pill--cmd", text: "Veliteľ" }) : el("span", { "class": "small muted", text: "člen" })
      ]),
      el("div", { "class": "roster__spec", attrs: { role: "cell" }, text: (m.vycviky || []).length ? (m.vycviky || []).map(function (k) { return PG.kod(k).toUpperCase(); }).join(" · ") : "—" }),
      el("div", { "class": "roster__date num", attrs: { role: "cell", title: "Vstup" }, text: PG.datum(m.vstup) }),
      el("div", { "class": "roster__date num", attrs: { role: "cell", title: "Naposledy hral" }, text: m.naposledy_hral ? PG.datum(m.naposledy_hral) : "—" })
    ]);
  }
  function vykresliRoster() {
    var box = $("#cz-roster"), q = ($("#cz-hladaj").value || "").trim().toLowerCase();
    var z = (CLENOVIA || []).filter(function (m) { return !q || (String(m.nick || "") + " " + String(m.prezyvka || "")).toLowerCase().indexOf(q) > -1 || String(m.hodnost || "").toLowerCase().indexOf(q) > -1; });
    var hlava = el("div", { "class": "roster__head", attrs: { role: "row" } }, ["", "Člen", "Rola", "Zamerania", "Vstup", "Naposledy hral"].map(function (t) { return el("span", { text: t, attrs: { role: "columnheader" } }); }));
    if (!z.length) return PG.vypln(box, [hlava, el("div", { "class": "empty", text: q ? "Nikoho takého nenachádzam." : "Zatiaľ žiadni členovia v databáze." })]);
    box.setAttribute("role", "table"); box.setAttribute("aria-label", "Členovia jednotky");
    PG.vypln(box, [hlava, z.map(riadokClena)]);
  }
  async function nacitajClenov() {
    PG.nacitavam($("#cz-roster"), "Načítavam členov");
    var v = await PG.volaj("nacitaj-clenov", {});
    if (!v || v.error) { nacitane.clenovia = false; if (!(v && v.vyprsalo)) PG.chybaBox($("#cz-roster"), "Členov sa nepodarilo načítať.", nacitajClenov); return; }
    CLENOVIA = (v.clenovia || []).slice().sort(function (a, b) { return (b.je_velitel ? 1 : 0) - (a.je_velitel ? 1 : 0) || PG.HODNOSTI.indexOf(b.hodnost) - PG.HODNOSTI.indexOf(a.hodnost); });
    vykresliRoster();
  }

  // ---------- KALENDÁR / ARCHÍV ----------
  function kartaUdalosti(m, archiv) {
    var meta = [];
    if (archiv && m.modpack) meta.push("Modpack: " + m.modpack);
    if (m.pocet_prihlasenych !== undefined && m.pocet_prihlasenych !== null) meta.push((archiv ? "Prihlásených bolo: " : "Prihlásených: ") + m.pocet_prihlasenych);
    var ucastnici = null;
    if (archiv && m.ucastnici && m.ucastnici.length) {
      var sk = function (s) { return m.ucastnici.filter(function (x) { return x.stav === s; }).map(function (x) { return x.nick; }); };
      var dor = sk("dorazil"), osp = sk("osprav");
      ucastnici = el("div", { "class": "who" }, [
        el("div", null, [el("b", { "class": "c-ok", text: "Dorazili (" + dor.length + "): " }), dor.join(", ") || "—"]),
        osp.length ? el("div", null, [el("b", { "class": "c-warn", text: "Ospravedlnení (" + osp.length + "): " }), osp.join(", ")]) : null
      ]);
    }
    var bg = PG.pozadieUrl(m.pozadie);
    return el("article", { "class": "ev ev--" + PG.kod(m.typ || "misia") + (bg ? " ev--bg" : "") }, [
      bg ? el("img", { "class": "ev__bg", attrs: { src: bg, alt: "", loading: "lazy" } }) : null,
      el("div", { "class": "ev__top" }, [el("span", { "class": "ev__date", text: PG.denCas(m.datum) }), el("span", { "class": "pill", text: PG.typNazov(m.typ) }), archiv ? null : stavPill(m.moj_stav)]),
      el("h3", { text: m.nazov || "" }),
      m.brief ? el("p", { text: m.brief }) : null,
      archiv ? null : PG.infoMisie(m),
      meta.length ? el("div", { "class": "ev__meta", text: meta.join(" · ") }) : null,
      ucastnici,
      archiv ? null : tlacidlaPrihlasenia(m, function () { nacitajKalendar(); nacitajPrehlad(); })
    ]);
  }
  async function nacitajUdalosti(archiv) {
    var box = $(archiv ? "#cz-archiv" : "#cz-kalendar");
    if (!box.children.length) PG.nacitavam(box);
    var v = await PG.volaj("nacitaj-kalendar", { archiv: !!archiv });
    if (!v || v.error) {
      nacitane[archiv ? "archiv" : "kalendar"] = false;
      if (!(v && v.vyprsalo)) PG.chybaBox(box, (archiv ? "Archív" : "Kalendár") + " sa nepodarilo načítať.", function () { nacitajUdalosti(archiv); });
      return;
    }
    var z = v.misie || [];
    if (!z.length) return PG.prazdne(box, archiv ? "Archív je zatiaľ prázdny." : "Žiadne naplánované misie. Nová pribudne z veliteľského rozhrania alebo cez /event na Discorde.");
    PG.vypln(box, z.map(function (m) { return kartaUdalosti(m, archiv); }));
  }
  function nacitajKalendar() { return nacitajUdalosti(false); }

  // ---------- štart ----------
  async function start() {
    if (location.hash === "#odhlasit") return PG.odhlas();
    UCET = await PG.overPristup("clen", true);
    if (!UCET) return;
    initOznamForm();
    $("#cz-hladaj").addEventListener("input", vykresliRoster);
    // nástenka a profil prišli spolu s overením (1.2.2); ak nie, načítaj ich po starom
    var st = PG.startData() || {};
    if (st.prehlad) vykresliPrehlad(st.prehlad); else { PG.nacitavam($("#cz-misia")); PG.nacitavam($("#cz-oznamy")); nacitajPrehlad(); }
    if (st.profil) vykresliProfil(st.profil); else { PG.nacitavam($("#cz-prof")); nacitajProfil(); }
    // prednačítaj členov a kalendár na pozadí — až PO overení členstva, prepnutie záložky je potom okamžité
    nacitane.clenovia = true; nacitajClenov();
    nacitane.kalendar = true; nacitajKalendar();
    PG.zalozky({ nastenka: 1, clenovia: 1, kalendar: 1, archiv: 1, profil: 1 }, "nastenka", function (id) {
      if (id === "clenovia" && !nacitane.clenovia) { nacitane.clenovia = true; nacitajClenov(); }
      if (id === "kalendar" && !nacitane.kalendar) { nacitane.kalendar = true; nacitajKalendar(); }
      if (id === "archiv" && !nacitane.archiv) { nacitane.archiv = true; nacitajUdalosti(true); }
    })(location.hash.slice(1) || "nastenka");
  }
  start();
})();
