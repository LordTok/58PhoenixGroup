/* =====================================================================
   58. Phoenix Group — SPOLOČNÉ JADRO
   Pravidlá bezpečnosti (platia pre celý web):
   1. Dáta z DB/Discordu NIKDY nejdú cez innerHTML — len cez PG.el()/textContent.
   2. Žiadne inline skripty ani onclick v HTML (CSP ich blokuje).
   3. Obrázky z dát len z Discord CDN (PG.imgUrl).
   4. Oprávnenia rozhoduje server (Edge Functions). Klient len zobrazuje.
   ===================================================================== */
(function () {
  "use strict";
  var PG = window.PG = window.PG || {};
  var doc = document;

  // --- ochrana proti vloženiu do cudzieho rámca (clickjacking) ---
  // GitHub Pages nevie poslať hlavičku frame-ancestors, preto stráž v JS.
  if (window.top !== window.self) {
    try { window.top.location = window.self.location.href; } catch (e) { /* cudzí rámec */ }
    doc.documentElement.style.display = "none";
    throw new Error("58PG: stránka nesmie bežať v rámci");
  }
  doc.documentElement.classList.add("js");

  // ================= DOM (bez innerHTML) =================
  // PG.el("div", { class: "x", text: "…", attrs: {…}, on: { click: fn } }, [deti])
  PG.el = function (tag, props, deti) {
    var n = doc.createElement(tag);
    props = props || {};
    if (props["class"]) n.className = props["class"];
    if (props.text !== undefined && props.text !== null) n.textContent = String(props.text);
    if (props.attrs) Object.keys(props.attrs).forEach(function (k) {
      var v = props.attrs[k];
      if (v === false || v === null || v === undefined) return;
      if (/^on/i.test(k)) throw new Error("58PG: inline handler zakázaný");
      if ((k === "href" || k === "src") && !PG.bezpecnaUrl(v)) return;
      n.setAttribute(k, v === true ? "" : String(v));
    });
    if (props.on) Object.keys(props.on).forEach(function (k) { n.addEventListener(k, props.on[k]); });
    if (props.hidden) n.hidden = true;
    pridaj(n, deti);
    return n;
  };
  function pridaj(n, deti) {
    if (deti === undefined || deti === null || deti === false) return;
    if (!Array.isArray(deti)) deti = [deti];
    deti.forEach(function (d) {
      if (d === null || d === undefined || d === false) return;
      if (Array.isArray(d)) return pridaj(n, d);
      n.appendChild(typeof d === "object" ? d : doc.createTextNode(String(d)));
    });
  }
  PG.vypln = function (cielN, deti) { if (!cielN) return; cielN.replaceChildren(); pridaj(cielN, deti); };
  PG.$ = function (sel, root) { return (root || doc).querySelector(sel); };
  PG.$$ = function (sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); };

  // povolené len relatívne cesty, https a mailto (blokuje javascript: a data:)
  PG.bezpecnaUrl = function (u) {
    u = String(u || "").trim();
    if (!u) return false;
    if (/^(https:|mailto:)/i.test(u)) return true;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return false; // iná schéma (javascript:, data:…)
    return true; // relatívna cesta / #kotva
  };
  // avatary len z Discord CDN
  PG.imgUrl = function (u) {
    u = String(u || "");
    return /^https:\/\/(cdn|media)\.discordapp\.(com|net)\/[A-Za-z0-9_\-./?=&%]+$/.test(u) ? u : "";
  };
  // bezpečný kód (napr. výcvik "cmd") pre cestu k obrázku
  PG.kod = function (s) { return String(s || "").toLowerCase().replace(/[^a-z0-9_-]/g, ""); };

  PG.avatar = function (url, nick, cls) {
    var u = PG.imgUrl(url);
    return PG.el("span", { "class": cls || "av", attrs: { "aria-hidden": "true" } },
      u ? PG.el("img", { attrs: { src: u, alt: "", loading: "lazy", referrerpolicy: "no-referrer" } })
        : String(nick || "?").charAt(0).toUpperCase());
  };

  // ================= formátovanie =================
  // Všetky časy sa zobrazujú a zadávajú v čase SR/ČR (rovnako ako na Discorde), nie podľa zóny prehliadača.
  var ZONA = "Europe/Bratislava";
  PG.ZONA = ZONA;
  function d(x) { var t = x instanceof Date ? x : new Date(x); return isNaN(t) ? null : t; }
  function sZonou(opt) { var o = {}; Object.keys(opt).forEach(function (k) { o[k] = opt[k]; }); o.timeZone = ZONA; return o; }
  PG.datum = function (x, opt) { var t = d(x); return t ? t.toLocaleDateString("sk-SK", sZonou(opt || { day: "numeric", month: "numeric", year: "numeric" })) : "—"; };
  PG.cas = function (x) { var t = d(x); return t ? t.toLocaleTimeString("sk-SK", sZonou({ hour: "2-digit", minute: "2-digit" })) : ""; };
  PG.denCas = function (x, dlhy) {
    var t = d(x); if (!t) return "";
    return t.toLocaleDateString("sk-SK", sZonou({ weekday: dlhy ? "long" : "short", day: "numeric", month: "numeric" })) + " · " + PG.cas(t);
  };
  // časti dátumu a času v SR/ČR: { y, m, d, h, mi }
  function castiBA(t) {
    var o = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(t).forEach(function (p) { o[p.type] = p.value; });
    return { y: o.year, m: o.month, d: o.day, h: o.hour === "24" ? "00" : o.hour, mi: o.minute };
  }
  // dnešný dátum v SR/ČR ako "YYYY-MM-DD" (pre <input type="date">)
  PG.dnesBA = function () { var c = castiBA(new Date()); return c.y + "-" + c.m + "-" + c.d; };
  // ISO čas → hodnota pre <input type="datetime-local"> v čase SR/ČR
  PG.vstupBA = function (x) { var t = d(x); if (!t) return ""; var c = castiBA(t); return c.y + "-" + c.m + "-" + c.d + "T" + c.h + ":" + c.mi; };
  // hodnota z <input type="datetime-local"> (čas SR/ČR) → Date; null pri neplatnom vstupe
  PG.zVstupuBA = function (s) {
    var m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    var ciel = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    var posun = function (ms) { var c = castiBA(new Date(ms)); return Date.UTC(+c.y, +c.m - 1, +c.d, +c.h, +c.mi) - ms; };
    var t = ciel - posun(ciel);
    t = ciel - posun(t); // druhý krok kvôli prechodu letného času
    return isNaN(t) ? null : new Date(t);
  };
  PG.odpocet = function (cielMs) {
    var r = cielMs - Date.now();
    if (r <= 0) return null;
    var dni = Math.floor(r / 864e5), h = Math.floor(r % 864e5 / 36e5), m = Math.floor(r % 36e5 / 6e4), s = Math.floor(r % 6e4 / 1e3);
    var p = function (n) { return String(n).padStart(2, "0"); };
    return (dni > 0 ? dni + "d " : "") + p(h) + ":" + p(m) + ":" + p(s);
  };
  // jeden časovač pre všetky odpočty na stránke: <span data-odpocet="ISO">
  setInterval(function () {
    PG.$$("[data-odpocet]").forEach(function (n) {
      var t = d(n.getAttribute("data-odpocet")); if (!t) return;
      var o = PG.odpocet(t.getTime());
      var hotovo = n.getAttribute("data-hotovo") || "prebieha";
      n.textContent = o ? "o " + o : hotovo;
    });
  }, 1000);

  // ================= katalógy (zhodné so serverom) =================
  PG.HODNOSTI = ["Vojak 1. stupňa", "Vojak 2. stupňa", "Slobodník", "Desiatnik", "Čatár", "Rotný", "Rotmajster", "Nadrotmajster", "Štábny nadrotmajster", "Podpráporčík", "Práporčík", "Nadpráporčík", "Poručík", "Nadporučík", "Kapitán", "Major", "Podplukovník", "Plukovník"];
  PG.HOD_IMG = ["01-vojak-1-stupna", "02-vojak-2-stupna", "03-slobodnik", "04-desiatnik", "05-catar", "06-rotny", "07-rotmajster", "08-nadrotmajster", "09-stabny-nadrotmajster", "10-podpraporcik", "11-praporcik", "12-nadpraporcik", "13-porucik", "14-nadporucik", "15-kapitan", "16-major", "17-podplukovnik", "18-plukovnik"];
  PG.HOD_SKR = ["voj.", "voj.", "slob.", "des.", "čat.", "rtn.", "rtm.", "nrtm.", "šnrtm.", "ppráp.", "práp.", "npráp.", "por.", "npor.", "kpt.", "mjr.", "pplk.", "plk."];
  PG.KATEGORIE = [[0, 2, "Mužstvo"], [3, 8, "Poddôstojníci"], [9, 11, "Práporčíci"], [12, 17, "Dôstojníci"]];
  PG.hodImg = function (h) { var i = PG.HODNOSTI.indexOf(h); return "assets/hodnosti/" + PG.HOD_IMG[i < 0 ? 0 : i] + ".png"; };
  PG.VYCVIKY = [["zav", "Základný výcvik"], ["cmd", "Command training"], ["rto", "RTO training"], ["med", "Medical training"], ["sn", "Sharpshooter / Sniper"], ["eng", "Sapper / Engineer"], ["mo", "Mechanized operator"], ["uav", "UAV operator"], ["p", "Pilot training"], ["tm", "Tactical movement"], ["cqc", "CQC training"], ["at", "Anti-tank course"], ["aa", "Anti-air course"], ["mg", "Machine gunner course"], ["gl", "Grenade launcher course"]];
  PG.vycNazov = function (kod) { kod = PG.kod(kod); for (var i = 0; i < PG.VYCVIKY.length; i++) if (PG.VYCVIKY[i][0] === kod) return PG.VYCVIKY[i][1]; return kod.toUpperCase(); };
  PG.UROVNE = ["bronz", "striebro", "zlato"];
  PG.uroven = function (u) { u = PG.kod(u); return PG.UROVNE.indexOf(u) > -1 ? u : "bronz"; };
  PG.typNazov = function (t) { return t === "vycvik" ? "Výcvik" : (t === "event" ? "Event" : "Misia"); };

  // pozadia profilovej dlaždice — MUSIA sa zhodovať so zoznamom v Edge Function sprava-profilu
  PG.POZADIA = [["noc", "Nočná operácia"], ["prieskum", "Prieskum za úsvitu"], ["pandur", "Obrnenec"], ["strecha", "Strecha"], ["cqb", "CQB vstup"], ["uav", "Dron"], ["schody", "Schodisko"], ["clny", "Člny"], ["sniper", "Strelec"], ["tim-vlk", "Tím Vlk"], ["tim-duch", "Tím Duch"], ["tim-hotel", "Tím Hotel"]];
  PG.pozadieUrl = function (k) {
    k = PG.kod(k);
    for (var i = 0; i < PG.POZADIA.length; i++) if (PG.POZADIA[i][0] === k) return "assets/img/gal-" + k + ".webp";
    return "";
  };
  // výber pozadia (radio dlaždice) — kluc "" = bez pozadia
  PG.vyberPozadia = function (akt, cls) {
    akt = PG.kod(akt) || "";
    var volba = function (kluc, nazov, obr) {
      var r = PG.el("input", { attrs: { type: "radio", name: "pozadie", value: kluc } }); r.checked = kluc === akt;
      return PG.el("label", { attrs: { title: nazov } }, [r, obr ? PG.el("img", { attrs: { src: obr, alt: "", loading: "lazy" } }) : PG.el("span", { "class": "bgpick__none", text: "Bez pozadia" }), obr ? PG.el("span", { text: nazov }) : null]);
    };
    return PG.el("div", { "class": "bgpick" + (cls ? " " + cls : "") }, [volba("", "Bez pozadia", "")].concat(PG.POZADIA.map(function (x) { return volba(x[0], x[1], PG.pozadieUrl(x[0])); })));
  };

  // ---------- MISIE: modpacky, sloty, pozadie ----------
  // MUSIA sa zhodovať s Edge Functions posli-misiu-tlacidla a sprava-misie
  var WS = "https://steamcommunity.com/sharedfiles/filedetails/?id=";
  PG.MODPACKY = { engine: ["Engine", WS + "2228993580"], moderna: ["Moderna", WS + "2228993880"], coldwar: ["Cold War", WS + "2469330290"], ww2: ["WW II", WS + "2228994186"] };
  PG.ERY = [["moderna", "Moderna"], ["coldwar", "Cold War"], ["ww2", "WW II"], ["iny", "Iný (vlastný odkaz)"], ["", "Žiadna éra (len Engine)"]];
  // https odkaz, inak ""
  PG.httpsUrl = function (u) {
    u = String(u || "").trim();
    if (!u || u.length > 500 || /[\s<>"]/.test(u)) return "";
    try { var x = new URL(u); return x.protocol === "https:" ? x.toString() : ""; } catch (e) { return ""; }
  };
  // polia formulára misie (do .form-grid); m = existujúca misia alebo null
  PG.polaMisie = function (m) {
    m = m || {};
    var nova = !m.id;
    var engine = PG.el("input", { attrs: { type: "checkbox", name: "mp_engine" } });
    engine.checked = nova ? true : m.modpack_engine !== false;
    var era = PG.el("select", { "class": "select", attrs: { name: "mp_era" } }, PG.ERY.map(function (x) { return PG.el("option", { text: x[1], attrs: { value: x[0] } }); }));
    era.value = nova ? "moderna" : (m.modpack_era || "");
    var url = PG.el("input", { "class": "input", attrs: { name: "mp_url", type: "url", maxlength: 500, placeholder: "https://steamcommunity.com/sharedfiles/…", autocomplete: "off" } });
    url.value = m.modpack_url || "";
    var urlPole = PG.el("label", { "class": "field full" }, [PG.el("span", { text: "Odkaz na iný modpack" }), url]);
    var prepni = function () { urlPole.hidden = era.value !== "iny"; url.required = era.value === "iny"; };
    era.addEventListener("change", prepni); prepni();
    var sloty = PG.el("input", { "class": "input", attrs: { name: "sloty_url", type: "url", maxlength: 500, placeholder: "prázdne = bez obmedzenia", autocomplete: "off" } });
    sloty.value = m.sloty_url || "";
    return [
      PG.el("label", { "class": "field" }, [PG.el("span", { text: "Modpack éry" }), era]),
      PG.el("div", { "class": "field" }, [PG.el("span", { "class": "label", text: "Základ" }), PG.el("label", { "class": "check" }, [engine, " Engine (technický základ)"])]),
      urlPole,
      PG.el("label", { "class": "field full" }, [PG.el("span", { text: "Odkaz na sloty / listovanie hráčov" }), sloty]),
      PG.el("fieldset", { "class": "field full ad-fs" }, [PG.el("legend", { "class": "label", text: "Pozadie dlaždice misie" }), PG.vyberPozadia(nova ? "" : m.pozadie, "bgpick--sm")])
    ];
  };
  // hodnoty z formulára → { ...polia } alebo { chyba }
  PG.hodnotyMisie = function (f) {
    var era = f.querySelector("[name=mp_era]").value;
    var engine = f.querySelector("[name=mp_engine]").checked;
    if (!engine && !era) return { chyba: "Vyber aspoň jeden modpack." };
    var url = null;
    if (era === "iny") {
      url = PG.httpsUrl(f.querySelector("[name=mp_url]").value);
      if (!url) return { chyba: "Pri „Iný“ zadaj platný odkaz začínajúci https://" };
    }
    var sRaw = f.querySelector("[name=sloty_url]").value.trim();
    var sloty = sRaw ? PG.httpsUrl(sRaw) : "";
    if (sRaw && !sloty) return { chyba: "Odkaz na sloty musí byť platný a začínať https://" };
    var poz = f.querySelector("input[name=pozadie]:checked");
    return { modpack_engine: engine, modpack_era: era || null, modpack_url: url, sloty_url: sloty || null, pozadie: (poz && poz.value) || null };
  };
  // riadok „Modpack: … · Sloty: …“ s odkazmi (nové okno, bez referera)
  PG.infoMisie = function (m, cls) {
    var odkaz = function (text, href) {
      href = PG.httpsUrl(href);
      return href ? PG.el("a", { text: text + " ↗", attrs: { href: href, target: "_blank", rel: "noopener noreferrer" } }) : PG.el("span", { text: text });
    };
    var mp = [];
    if (m.modpack_engine !== false) mp.push(odkaz("Engine", PG.MODPACKY.engine[1]));
    if (m.modpack_era === "iny" && m.modpack_url) mp.push(odkaz("Iný modpack", m.modpack_url));
    else if (m.modpack_era && PG.MODPACKY[m.modpack_era]) mp.push(odkaz(PG.MODPACKY[m.modpack_era][0], PG.MODPACKY[m.modpack_era][1]));
    var deti = [];
    if (mp.length) {
      deti.push(PG.el("span", { "class": "minfo__k", text: "Modpack" }));
      mp.forEach(function (x, i) { if (i) deti.push(" + "); deti.push(x); });
    }
    deti.push(PG.el("span", { "class": "minfo__k", text: "Sloty" }));
    deti.push(m.sloty_url && PG.httpsUrl(m.sloty_url) ? odkaz("Slotovanie", m.sloty_url) : PG.el("span", { "class": "muted", text: "Bez obmedzenia" }));
    return PG.el("div", { "class": "minfo" + (cls ? " " + cls : "") }, deti);
  };
  // nick + prezývka za ním (text, nikdy HTML)
  PG.meno = function (nick, prezyvka, cls) {
    var p = String(prezyvka || "").trim();
    return PG.el("span", { "class": cls || "meno" }, [String(nick || ""), p ? PG.el("span", { "class": "prez", text: "„" + p + "“" }) : null]);
  };
  PG.jeNeaktivny = function (doDatum) { var t = doDatum ? new Date(doDatum) : null; return !!(t && !isNaN(t) && t.getTime() > Date.now()); };

  // ================= toast =================
  var toastT;
  PG.toast = function (text, chyba) {
    var n = PG.$("#pg-toast");
    if (!n) { n = PG.el("div", { "class": "toast", attrs: { id: "pg-toast", role: "status", "aria-live": "polite" } }); doc.body.appendChild(n); }
    n.textContent = (chyba ? "✕ " : "✓ ") + (text || (chyba ? "Nepodarilo sa." : "Uložené."));
    n.className = "toast is-on" + (chyba ? " is-err" : "");
    n.setAttribute("role", chyba ? "alert" : "status");
    clearTimeout(toastT); toastT = setTimeout(function () { n.className = "toast"; }, chyba ? 6500 : 2400);
  };
  PG.chyba = function (text) { try { console.error("[58PG] " + text); } catch (e) { } PG.toast(text, true); };
  PG.chybaText = function (v) {
    if (!v) return "Server neodpovedal.";
    if (typeof v === "string") return v;
    return String(v.error || v.message || "Neznáma chyba.");
  };

  // potvrdenie cez <dialog> (žiadne natívne confirm — blokuje stránku)
  PG.potvrd = function (text, ok) {
    return new Promise(function (res) {
      var dl = PG.el("dialog", { "class": "dlg", attrs: { "aria-label": "Potvrdenie" } });
      var hotovo = function (v) { dl.close(); dl.remove(); res(v); };
      PG.vypln(dl, [
        PG.el("p", { text: text }),
        PG.el("div", { "class": "row" }, [
          PG.el("button", { "class": "btn btn--sm " + (ok && ok.nebezpecne ? "btn--danger" : "btn--accent"), text: (ok && ok.text) || "Potvrdiť", on: { click: function () { hotovo(true); } } }),
          PG.el("button", { "class": "btn btn--sm btn--ghost", text: "Zrušiť", on: { click: function () { hotovo(false); } } })
        ])
      ]);
      dl.addEventListener("cancel", function (e) { e.preventDefault(); hotovo(false); });
      doc.body.appendChild(dl); dl.showModal();
    });
  };

  // ================= lokálny účet (len na zobrazenie lišty) =================
  // Neobsahuje žiadne oprávnenia — server si rolu overuje pri každom volaní.
  var UCET_KEY = "pg_ucet";
  PG.ucet = function () { try { return JSON.parse(localStorage.getItem(UCET_KEY) || "null"); } catch (e) { return null; } };
  PG.doplnUcet = function (polia) {
    var u = PG.ucet(); if (!u) return;
    Object.keys(polia).forEach(function (k) { u[k] = polia[k]; });
    PG.ulozUcet(u); PG.obnovNav();
  };
  PG.ulozUcet = function (u) { try { if (u) localStorage.setItem(UCET_KEY, JSON.stringify(u)); else localStorage.removeItem(UCET_KEY); } catch (e) { } };

  // ================= navigácia =================
  function nav() {
    var n = PG.$(".nav"); if (!n) return;
    var burger = PG.$(".nav__burger", n);
    if (burger) burger.addEventListener("click", function () {
      var o = n.hasAttribute("data-open");
      if (o) n.removeAttribute("data-open"); else n.setAttribute("data-open", "");
      burger.setAttribute("aria-expanded", String(!o));
    });
    var slot = PG.$("[data-acc]", n);
    if (!slot) return;
    var u = PG.ucet();
    if (!u) return; // necháme statický odkaz „Prihlásiť sa"
    var jeVel = u.rola === "velitel";
    var neak = PG.jeNeaktivny(u.neaktivny_do);
    var menuId = "pg-acc-menu";
    var tl = PG.el("button", { "class": "acc__btn", attrs: { type: "button", "aria-haspopup": "true", "aria-expanded": "false", "aria-controls": menuId } }, [
      PG.avatar(u.avatar, u.nick, "acc__av"),
      PG.meno(u.nick || "Člen", u.prezyvka, "acc__nick"),
      neak ? PG.el("span", { "class": "acc__off", text: "Neaktívny", attrs: { title: "Nahlásená neaktivita do " + PG.datum(u.neaktivny_do) } }) : null,
      PG.el("span", { "class": "acc__chev", text: "▾", attrs: { "aria-hidden": "true" } })
    ]);
    var polozky = [
      ["Nástenka", "clenska-zona.html#nastenka"], ["Členovia", "clenska-zona.html#clenovia"],
      ["Kalendár", "clenska-zona.html#kalendar"], ["Archív", "clenska-zona.html#archiv"], ["Môj profil", "clenska-zona.html#profil"]
    ];
    var menu = PG.el("div", { "class": "acc__menu", hidden: true, attrs: { id: menuId } }, [
      PG.el("div", { "class": "acc__label", text: "Členská zóna" }),
      neak ? PG.el("a", { "class": "acc__item acc__item--off", text: "Neaktívny do " + PG.datum(u.neaktivny_do), attrs: { href: "clenska-zona.html#profil" } }) : null,
      polozky.map(function (p) { return PG.el("a", { "class": "acc__item", text: p[0], attrs: { href: p[1] } }); }),
      jeVel ? PG.el("a", { "class": "acc__item acc__item--admin", text: "⚙ Veliteľské rozhranie", attrs: { href: "admin.html" } }) : null,
      PG.el("a", { "class": "acc__item acc__item--out", text: "Odhlásiť sa", attrs: { href: "clenska-zona.html#odhlasit" } })
    ]);
    var box = PG.el("div", { "class": "acc" }, [tl, menu]);
    var zavri = function () { menu.hidden = true; box.removeAttribute("data-open"); tl.setAttribute("aria-expanded", "false"); };
    tl.addEventListener("click", function (e) {
      e.stopPropagation();
      var o = menu.hidden; menu.hidden = !o;
      if (o) box.setAttribute("data-open", ""); else box.removeAttribute("data-open");
      tl.setAttribute("aria-expanded", String(o));
    });
    doc.addEventListener("click", function (e) { if (!box.contains(e.target)) zavri(); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") zavri(); });
    slot.replaceWith(box);
  }
  PG.obnovNav = function () {
    var box = PG.$(".nav .acc");
    if (box) box.replaceWith(PG.el("a", { "class": "nav__login", text: "Prihlásiť sa", attrs: { href: "clenska-zona.html", "data-acc": "" } }));
    nav();
  };

  // ================= reveal animácie =================
  function reveal() {
    var els = PG.$$(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (z) {
      z.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("is-in"); io.unobserve(x.target); } });
    }, { threshold: 0.08 });
    els.forEach(function (e) { io.observe(e); });
  }

  // zvýraznenie aktívnej sekcie v podlište (verejné stránky s kotvami)
  function scrollspy() {
    var links = PG.$$(".subnav__a[href^='#']"); if (!links.length || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (z) {
      z.forEach(function (x) {
        if (!x.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("href") === "#" + x.target.id); });
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
    links.forEach(function (a) { var s = doc.getElementById(a.getAttribute("href").slice(1)); if (s) io.observe(s); });
  }

  function start() {
    nav();
    reveal();
    scrollspy();
    PG.$$("[data-ver]").forEach(function (n) { n.textContent = "v" + PG.VERZIA; });
    PG.$$("[data-discord]").forEach(function (a) { a.setAttribute("href", PG.DISCORD); });
    PG.$$("[data-rok]").forEach(function (n) { n.textContent = String(new Date().getFullYear()); });
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})();
