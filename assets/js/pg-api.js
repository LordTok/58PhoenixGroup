/* =====================================================================
   58. Phoenix Group — PRIHLÁSENIE A VOLANIA SERVERA
   Používa sa len v členskej zóne a admine (potrebuje assets/vendor/supabase.js).
   Každé volanie ide na Edge Function s tokenom relácie; server overí
   člena aj rolu cez Discord. Klient nič neoveruje „naozaj".
   ===================================================================== */
(function () {
  "use strict";
  var PG = window.PG;
  var TIMEOUT_MS = 15000;
  var klient = null;

  PG.klient = function () {
    if (!klient && window.supabase) {
      klient = window.supabase.createClient(PG.SUPA_URL, PG.SUPA_ANON, {
        auth: { storageKey: "pg58_auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    }
    return klient;
  };

  async function relacia() {
    var k = PG.klient(); if (!k) return null;
    try { return (await k.auth.getSession()).data.session || null; } catch (e) { return null; }
  }

  // ---------- volanie Edge Function ----------
  PG.volaj = async function (nazov, telo) {
    if (!/^[a-z0-9-]+$/.test(nazov)) return { error: "Neplatná funkcia" };
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    try {
      var s = await relacia();
      if (!s) { vyprsalo(); return { error: "Nie si prihlásený", vyprsalo: true }; }
      var r = await fetch(PG.SUPA_URL + "/functions/v1/" + nazov, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + s.access_token, "apikey": PG.SUPA_ANON },
        body: JSON.stringify(telo || {}),
        signal: ctrl.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer"
      });
      if (r.status === 401) { vyprsalo(); return { error: "Prihlásenie vypršalo", vyprsalo: true }; }
      var v = null;
      try { v = await r.json(); } catch (e) { v = null; }
      if (!v || typeof v !== "object") return { error: "Server vrátil neplatnú odpoveď (" + r.status + ")" };
      if (!r.ok && !v.error) v.error = "Chyba servera (" + r.status + ")";
      return v;
    } catch (e) {
      if (e && e.name === "AbortError") return { error: "Server neodpovedá (limit " + TIMEOUT_MS / 1000 + " s)." };
      return { error: "Spojenie zlyhalo." };
    } finally { clearTimeout(t); }
  };

  // ---------- brána (overlay) ----------
  var gate = null, gateTxt = null, gateAkcie = null, gateTitle = null;
  function brana(stav, text) {
    if (!gate) {
      gateTitle = PG.el("h1", { attrs: { id: "pg-gate-t" } });
      gateTxt = PG.el("p", { attrs: { "aria-live": "polite" } });
      gateAkcie = PG.el("div");
      gate = PG.el("div", { "class": "gate", attrs: { role: "dialog", "aria-modal": "true", "aria-labelledby": "pg-gate-t" } },
        PG.el("div", { "class": "gate__box" }, [
          PG.el("img", { attrs: { src: "assets/img/phoenix58.png", alt: "" } }),
          gateTitle, gateTxt, gateAkcie,
          PG.el("p", { "class": "gate__note", text: "Prihlásenie beží cez Discord. Od Discordu žiadame len meno a avatar — e-mail nie." })
        ]));
      document.body.appendChild(gate);
    }
    gate.hidden = false;
    var app = PG.$("#app"); if (app) app.hidden = true;
    var b = function (t, cls, fn, href) {
      return href ? PG.el("a", { "class": "btn " + cls, text: t, attrs: { href: href } })
        : PG.el("button", { "class": "btn " + cls, text: t, attrs: { type: "button" }, on: { click: fn } });
    };
    var T = {
      overujem: ["Overujem", "Overujem členstvo na Discorde…", []],
      login: ["Členská zóna", text || "Prístup majú len členovia 58. Phoenix Group. Prihlás sa svojím Discord účtom.", [b("Prihlásiť cez Discord", "discord-btn", PG.prihlas)]],
      "nie-clen": ["Prístup zamietnutý", "Tvoj Discord účet nemá na našom serveri rolu člena. Ak sa chceš pridať, ozvi sa v náborovom kanáli.", [b("Pridaj sa na Discord", "", null, PG.DISCORD), b("Odhlásiť", "btn--ghost", PG.odhlas)]],
      "nie-velitel": ["Len pre vedenie", "Veliteľské rozhranie je prístupné len veliteľom a adminom.", [b("Späť do členskej zóny", "", null, "clenska-zona.html")]],
      chyba: ["Overenie zlyhalo", text || "Nepodarilo sa spojiť so serverom. Skús to o chvíľu znova.", [b("Skúsiť znova", "", function () { location.reload(); })]],
      vyprsalo: ["Prihlásenie vypršalo", "Z bezpečnostných dôvodov sa prihlás znova.", [b("Prihlásiť cez Discord", "discord-btn", PG.prihlas)]]
    }[stav] || ["", text || "", []];
    gateTitle.textContent = T[0]; gateTxt.textContent = T[1];
    PG.vypln(gateAkcie, T[2].length ? PG.el("div", { "class": "row gate__row" }, T[2]) : null);
    var f = PG.$("button, a", gateAkcie); if (f) f.focus();
  }
  PG.brana = brana;

  var uzVyprsalo = false;
  function vyprsalo() {
    if (uzVyprsalo) return; uzVyprsalo = true;
    PG.ulozUcet(null);
    brana("vyprsalo");
  }

  // Návrat z Discordu je vždy na clenska-zona.html — práve tá adresa je povolená v Supabase (Redirect URLs).
  PG.prihlas = function () {
    var k = PG.klient(); if (!k) return brana("chyba");
    k.auth.signInWithOAuth({
      provider: "discord",
      options: { scopes: "identify", redirectTo: new URL("clenska-zona.html", location.href).href.split("#")[0].split("?")[0], queryParams: { scope: "identify" } }
    });
  };
  PG.odhlas = async function () {
    try { var k = PG.klient(); if (k) await k.auth.signOut(); } catch (e) { }
    PG.ulozUcet(null);
    try { localStorage.removeItem("pg58_auth"); localStorage.removeItem("pg_rola"); sessionStorage.clear(); } catch (e) { }
    location.href = "index.html";
  };

  // Overí reláciu + členstvo na serveri. potreba: "clen" | "velitel"
  // Vráti { nick, avatar, rola } alebo null (a ukáže bránu).
  // sDatami (1.2.2): server pošle hneď aj nástenku a profil — LEN ak overenie prejde.
  // Dáta sa držia iba v pamäti stránky (PG.startData), nikdy v úložisku prehliadača.
  var START = null;
  PG.startData = function () { var d = START; START = null; return d; };
  PG.overPristup = async function (potreba, sDatami) {
    brana("overujem");
    var s = await relacia();
    if (!s) { PG.ulozUcet(null); PG.obnovNav(); brana("login"); return null; }
    var ident = (s.user.identities || []).filter(function (x) { return x.provider === "discord"; })[0];
    var discordId = ident ? ident.id : (s.user.user_metadata || {}).provider_id;
    if (!discordId) { brana("login"); return null; }
    // identitu si server berie z prihlasovacieho tokenu, nie z tela požiadavky (1.2.1)
    var v = await PG.volaj("over-clenstvo", sDatami ? { s_datami: true } : {});
    if (!v || v.error) { if (!(v && v.vyprsalo)) brana("chyba"); return null; }
    if (!v.je_clen) { PG.ulozUcet(null); brana("nie-clen"); return null; }
    var stary = PG.ucet() || {};
    var ucet = { nick: String(v.nick || ""), avatar: PG.imgUrl(v.avatar_url), rola: v.je_velitel ? "velitel" : "clen",
      prezyvka: stary.prezyvka || "", neaktivny_do: stary.neaktivny_do || null }; // prezývku a neaktivitu doplní členská zóna
    PG.ulozUcet(ucet);
    START = sDatami ? { prehlad: v.prehlad || null, profil: v.profil || null } : null;
    PG.obnovNav();
    if (potreba === "velitel" && ucet.rola !== "velitel") { brana("nie-velitel"); return null; }
    if (gate) gate.hidden = true;
    var app = PG.$("#app"); if (app) app.hidden = false;
    // po návrate z Discordu vyčisti tokeny z adresy
    if (/access_token|refresh_token|code=/.test(location.hash + location.search)) history.replaceState(null, "", location.pathname);
    return ucet;
  };

  // ---------- spoločné stavy obsahu ----------
  PG.nacitavam = function (n, text) { PG.vypln(n, PG.el("div", { "class": "loading", text: text || "Načítavam" })); };
  PG.prazdne = function (n, text) { PG.vypln(n, PG.el("div", { "class": "empty", text: text })); };
  PG.chybaBox = function (n, text, znova) {
    PG.vypln(n, PG.el("div", { "class": "err-box" }, [
      text + " ",
      znova ? PG.el("button", { "class": "linkbtn", text: "Skúsiť znova", attrs: { type: "button" }, on: { click: znova } }) : null
    ]));
  };
  // tlačidlo počas ukladania
  PG.zaneprazdni = function (btn, ano, text) {
    if (!btn) return;
    if (ano) { btn.dataset.povodny = btn.textContent; btn.disabled = true; btn.setAttribute("aria-busy", "true"); if (text) btn.textContent = text; }
    else { btn.disabled = false; btn.removeAttribute("aria-busy"); if (btn.dataset.povodny) btn.textContent = btn.dataset.povodny; }
  };

  // ---------- záložky (tabs) s hash v adrese ----------
  PG.zalozky = function (mapa, predvolena, naZmenu) {
    var tlacidla = PG.$$("[data-tab]");
    function prepni(id, focus) {
      if (!mapa[id]) id = predvolena;
      tlacidla.forEach(function (b) {
        var on = b.getAttribute("data-tab") === id;
        b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      Object.keys(mapa).forEach(function (k) { var p = PG.$("#panel-" + k); if (p) p.hidden = k !== id; });
      if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
      if (naZmenu) naZmenu(id);
    }
    tlacidla.forEach(function (b, i) {
      b.addEventListener("click", function () { prepni(b.getAttribute("data-tab")); });
      b.addEventListener("keydown", function (e) {
        var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
        if (j === null) return;
        e.preventDefault(); var c = tlacidla[(j + tlacidla.length) % tlacidla.length];
        prepni(c.getAttribute("data-tab"), true);
      });
    });
    window.addEventListener("hashchange", function () { prepni(location.hash.slice(1)); });
    return prepni;
  };
})();
