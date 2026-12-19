/* Bible Arena – interfaccia e collegamento tra i telefoni (PeerJS, host = amministratore) */
(function () {
  "use strict";
  var E = window.Engine, BANK = window.BANK;
  var AV = [["Noè", "🕊️"], ["Davide", "🪨"], ["Daniele", "🦁"], ["Ester", "👑"], ["Giona", "🐋"], ["Mosè", "🌊"], ["Sansone", "💪"], ["Rut", "🌾"], ["Abraamo", "⭐"], ["Giuseppe", "🧥"], ["Debora", "🌴"], ["Gedeone", "🎺"], ["Elia", "🔥"], ["Neemia", "🧱"], ["Salomone", "🏛️"], ["Pietro", "🎣"], ["Paolo", "✉️"], ["Lidia", "🧵"], ["Giosuè", "🛡️"], ["Giobbe", "🏜️"]];
  var CAT = [["Personaggi", "👤"], ["Luoghi", "🗺️"], ["Eventi", "⏳"], ["Libri biblici", "📖"], ["Profezie", "🔮"], ["Vita di Gesù", "🌅"]];
  var DIFF = ["Principiante", "Intermedio", "Esperto"];
  var TC = ["var(--c0)", "var(--c1)", "var(--c2)", "var(--c3)"];
  var ICE = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }, { urls: "stun:global.stun.twilio.com:3478" }] };
  var PFX = "bible-arena-";

  var $ = function (i) { return document.getElementById(i); };
  var S = { role: "", pid: "", me: null, key: "", eng: null, peer: null, conn: null, conns: {}, sent: {}, G: null, IM: {}, code: "", view: 0, puOn: false, myAns: null, ord: [], myVote: null, v: null, fb: null, t0: 0, sent: false, sel: null, vseq: 0, bk: -1, sig: 0, to: null, tick: null, barKey: "", fKey: "", wKey: "", timers: [], wake: null };

  /* ---------- memoria locale ---------- */
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function loadProfile() {
    var p = null; try { p = JSON.parse(ls("ba_profile") || "null"); } catch (e) { }
    S.me = p || { name: "", av: 1, img: null };
    S.key = ls("ba_key");
    if (!S.key) { S.key = "k" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); ls("ba_key", S.key); }
  }
  function seenGet() { try { return JSON.parse(ls("ba_seen") || "[]"); } catch (e) { return []; } }
  function seenSet(a) { ls("ba_seen", JSON.stringify(a)); }

  /* ---------- utilità interfaccia ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function show(id) { document.querySelectorAll("section").forEach(function (s) { s.classList.toggle("on", s.id === id); }); window.scrollTo(0, 0); }
  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("on"); }, 3200); }
  function imgOf(p) { return typeof p.img === "string" ? p.img : (p.img ? S.IM[p.id] : null); }
  function av(p, c) {
    var im = imgOf(p);
    return '<span class="av ' + (c || "") + '">' + (im ? '<img alt="" src="' + im + '">' : AV[p.av | 0][1]) + "</span>";
  }
  function dn(p) { var im = imgOf(p); return im ? esc(p.name) : esc(AV[p.av | 0][0]) + " (" + esc(p.name) + ")"; }
  function meP() { var G = S.G; if (!G) return null; for (var i = 0; i < G.players.length; i++) if (G.players[i].id === S.pid) return G.players[i]; return null; }
  function isHost() { return S.role === "host"; }
  function startBar(id, ms) { var b = $(id); b.style.animation = "none"; void b.offsetWidth; b.style.animation = "t " + Math.max(300, ms) + "ms linear forwards"; }
  function clearTimers() { S.timers.forEach(clearTimeout); S.timers = []; }
  function playerOf(G, id) { for (var i = 0; i < G.players.length; i++) if (G.players[i].id === id) return G.players[i]; return { id: id, name: "?", av: 0, img: 0 }; }
  function bonusHtml(G, all) {
    var L = G.bonus.filter(function (b) { return all || b.s === G.si; }), by = {}, order = [];
    L.forEach(function (b) { if (!by[b.p]) { by[b.p] = {}; order.push(b.p); } var o = by[b.p][b.k] || (by[b.p][b.k] = { n: 0, v: 0 }); o.n++; o.v += b.v; });
    if (!order.length) return '<p class="mut">Nessun bonus ' + (all ? "in questa partita" : "in questa sessione") + ".</p>";
    var tot = {};
    order.forEach(function (id) { tot[id] = 0; Object.keys(by[id]).forEach(function (k) { tot[id] += by[id][k].v; }); });
    order.sort(function (a, b) { return tot[b] - tot[a]; });
    return order.map(function (id) {
      var chips = Object.keys(by[id]).map(function (k) { var o = by[id][k], B = E.BONUS[k]; return '<span class="pill">' + B.e + " " + B.n + (o.n > 1 ? " ×" + o.n : "") + " +" + o.v + "</span>"; }).join(" ");
      var p = playerOf(G, id);
      return '<div class="bn"><div class="pl">' + av(p, "s") + '<span class="nm">' + dn(p) + '</span><span class="sc">+' + tot[id] + '</span></div><div class="chips">' + chips + "</div></div>";
    }).join("");
  }
  function pName(G, id) { for (var i = 0; i < G.players.length; i++) if (G.players[i].id === id) return dn(G.players[i]); return ""; }

  /* ---------- profilo ---------- */
  function paintProfile() {
    var p = S.me;
    $("pf-me").innerHTML = p.img ? '<img alt="" src="' + p.img + '">' : AV[p.av][1];
    var nm = $("pf-name").value.trim() || "…";
    $("pf-pv").textContent = p.img ? nm : AV[p.av][0] + " (" + nm + ")";
    $("pf-grid").innerHTML = AV.map(function (a, i) { return '<button class="ao' + (!p.img && i === p.av ? " on" : "") + '" data-a="av" data-v="' + i + '"><b>' + a[1] + "</b>" + a[0] + "</button>"; }).join("");
  }
  function readImg(f, cb) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement("canvas"), s = Math.min(im.width, im.height), z = 96;
        c.width = c.height = z; c.getContext("2d").drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, z, z);
        cb(c.toDataURL("image/jpeg", 0.72));
      };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  }
  function paintHome() {
    $("hm-av").innerHTML = av({ id: "x", av: S.me.av, img: S.me.img }, "");
    $("hm-name").innerHTML = dn({ id: "x", av: S.me.av, img: S.me.img, name: S.me.name });
  }

  /* ---------- rete: host ---------- */
  function genCode() { var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "", i; for (i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  function lite(G) {
    var L = {}, k; for (k in G) L[k] = G[k];
    L.players = G.players.map(function (p) { var c = {}, q; for (q in p) c[q] = p[q]; c.img = p.img ? 1 : 0; return c; });
    return L;
  }
  function imgMap(G) { var m = {}; G.players.forEach(function (p) { if (p.img) m[p.id] = p.img; }); return m; }
  function broadcast(G, rv) {
    var L = lite(G), pid, c;
    for (pid in S.conns) {
      c = S.conns[pid];
      if (!c.open) continue;
      try {
        if (S.sent[pid] !== rv) { c.send({ t: "imgs", m: imgMap(G) }); S.sent[pid] = rv; }
        c.send({ t: "s", s: L });
      } catch (e) { }
    }
  }
  function hostPm(pid, m) {
    if (pid === "host") { if (m.t === "v") onView(m.v); else onFb(m); }
    else { var c = S.conns[pid]; if (c && c.open) { try { c.send(m); } catch (e) { } } }
  }
  function hostEmit(G, rv) { render(G); broadcast(G, rv); }
  function hostStart(tries) {
    var code = genCode(), peer;
    S.role = "host"; S.pid = "host";
    try { peer = new window.Peer(PFX + code, { config: ICE }); } catch (e) { toast("Rete non disponibile."); return; }
    S.peer = peer;
    peer.on("open", function () {
      S.code = code;
      S.eng = E.create({ bank: BANK, code: code, emit: hostEmit, seenGet: seenGet, seenSet: seenSet, extra: window.EXTRA, pm: hostPm });
      S.eng.addPlayer("host", { name: S.me.name, av: S.me.av, img: S.me.img, host: true });
      S.eng.emit(); keepAwake();
    });
    peer.on("error", function (err) {
      if (err.type === "unavailable-id" && tries < 6) { try { peer.destroy(); } catch (e) { } hostStart(tries + 1); }
      else { toast("Errore di rete (" + err.type + "). Controlla la connessione."); }
    });
    peer.on("disconnected", function () { try { peer.reconnect(); } catch (e) { } });
    peer.on("connection", function (conn) {
      conn.on("data", function (m) {
        if (!m || !S.eng) return;
        if (m.t === "join") {
          var ok = S.eng.addPlayer(m.key, m.p || {});
          if (!ok) { conn.send({ t: "err", m: "La partita è già iniziata." }); return; }
          if (S.conns[m.key] && S.conns[m.key] !== conn) { try { S.conns[m.key].close(); } catch (e) { } }
          S.conns[m.key] = conn; conn._pid = m.key; delete S.sent[m.key];
          conn.send({ t: "hi", pid: m.key, code: S.code });
          S.eng.emit(); S.eng.resend(m.key);
        } else if (conn._pid) S.eng.onMsg(conn._pid, m);
      });
      function gone() { var id = conn._pid; if (id && S.conns[id] === conn) { delete S.conns[id]; S.eng.setConn(id, false); } }
      conn.on("close", gone); conn.on("error", gone);
    });
  }

  /* ---------- rete: giocatore ---------- */
  function joinGame(code) {
    S.role = "client"; S.pid = S.key; S.code = code;
    var peer, to, joined = false;
    function fail(m) { clearTimeout(to); try { peer.destroy(); } catch (e) { } S.peer = null; S.role = ""; toast(m); show("s-home"); }
    try { peer = new window.Peer({ config: ICE }); } catch (e) { toast("Rete non disponibile."); return; }
    S.peer = peer;
    toast("Collegamento in corso…");
    peer.on("error", function (err) { if (!joined) fail(err.type === "peer-unavailable" ? "Codice non trovato." : "Errore di rete (" + err.type + ")."); else lost("Errore di rete."); });
    peer.on("open", function () {
      var conn = peer.connect(PFX + code, { reliable: true, serialization: "json" });
      S.conn = conn;
      to = setTimeout(function () { fail("Impossibile raggiungere la stanza. Siete sulla stessa rete o online?"); }, 15000);
      conn.on("open", function () { clearTimeout(to); joined = true; conn.send({ t: "join", key: S.key, p: { name: S.me.name, av: S.me.av, img: S.me.img } }); keepAwake(); });
      conn.on("data", function (m) {
        if (!m) return;
        if (m.t === "imgs") { for (var k in m.m) S.IM[k] = m.m[k]; }
        else if (m.t === "s") render(m.s);
        else if (m.t === "v") onView(m.v);
        else if (m.t === "fb") onFb(m);
        else if (m.t === "err") { toast(m.m); S.exitClean = true; fail(m.m); }
      });
      conn.on("close", function () { if (joined) lost("L’amministratore non è più raggiungibile."); });
      conn.on("error", function () { if (joined) lost("Errore di connessione."); });
    });
  }
  function lost(m) { $("lost-m").textContent = m; $("lost").classList.add("on"); }
  function send(m) { if (isHost()) S.eng.onMsg("host", m); else if (S.conn && S.conn.open) S.conn.send(m); }
  function keepAwake() {
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { S.wake = w; }).catch(function () { }); } catch (e) { }
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && S.role) keepAwake(); });

  /* ---------- schermate di gioco ---------- */
  function render(G) {
    S.G = G;
    if (!isHost()) { /* le immagini arrivano a parte */ }
    $("lost").classList.remove("on");
    var ph = G.phase;
    if (ph === "lobby") rLobby(G);
    else if (ph === "sess") rSess(G);
    else if (ph === "vote" || ph === "voteres") rVote(G);
    else if (ph === "q") rQ(G);
    else if (ph === "part") rPart(G);
    else if (ph === "final") rFinal(G);
    else if (ph === "win") rWin(G);
    var vw = document.querySelectorAll(".vw");
    vw.forEach(function (d) { d.style.display = G.cfg.teams ? "flex" : "none"; Array.prototype.forEach.call(d.children, function (x, k) { x.classList.toggle("on", k === S.view); }); });
  }

  function listHtml(G, tap) {
    var teams = G.cfg.teams, h = "", k;
    var act = G.players.filter(function (p) { return !p.spec; });
    if (!teams) {
      h = G.players.map(function (p) { return '<div class="pl' + (p.conn ? "" : " dim") + '">' + av(p) + '<span class="nm">' + dn(p) + "</span>" + (p.host ? '<span class="pill">Admin' + (p.spec ? " · conduce" : "") + "</span>" : "") + "</div>"; }).join("");
    } else {
      for (k = 0; k < G.cfg.nt; k++) {
        h += '<div class="th" style="color:' + TC[k] + '">Squadra ' + esc(G.tn[k]) + "</div>" + act.filter(function (p) { return p.team === k; }).map(function (p) {
          return '<div class="pl' + (tap ? " tap" : "") + (p.conn ? "" : " dim") + '"' + (tap ? ' data-a="team" data-v="' + esc(p.id) + '"' : "") + ">" + av(p) + '<span class="nm">' + dn(p) + "</span>" + (tap ? '<span class="tm" style="background:' + TC[k] + '">cambia</span>' : "") + "</div>";
        }).join("");
      }
      var sp = G.players.filter(function (p) { return p.spec; });
      if (sp.length) h += sp.map(function (p) { return '<div class="pl">' + av(p) + '<span class="nm">' + dn(p) + '</span><span class="pill">Conduce</span></div>'; }).join("");
    }
    return h;
  }

  function rLobby(G) {
    show("s-lobby"); S.fKey = ""; S.wKey = ""; S.barKey = ""; S.v = null; S.fb = null; clearTimers();
    var c = G.cfg, h = isHost(), html = "";
    $("lb-code").textContent = G.code;
    if (h) {
      html += '<div class="pan"><div class="sw"><span>Partecipo anch’io</span><button class="tg' + (c.adminPlays ? " on" : "") + '" data-a="adm" aria-label="Partecipo anch’io"></button></div></div>';
      html += '<p class="lab">Modalità</p><div class="row"><button class="seg' + (!c.teams ? " on" : "") + '" data-a="mode" data-v="0">Singoli</button><button class="seg' + (c.teams ? " on" : "") + '" data-a="mode" data-v="1">A squadre</button></div>';
      if (c.teams) {
        html += '<div class="pan" style="margin-top:8px"><p class="lab">Numero di squadre</p><div class="row">' + [2, 3, 4].map(function (n) { return '<button class="seg' + (c.nt === n ? " on" : "") + '" data-a="nt" data-v="' + n + '">' + n + "</button>"; }).join("") + "</div>";
        html += '<p class="lab" style="margin-top:10px">Composizione</p><div class="row"><button class="seg' + (c.assign === "r" ? " on" : "") + '" data-a="asg" data-v="r">Casuale</button><button class="seg' + (c.assign === "m" ? " on" : "") + '" data-a="asg" data-v="m">Scelgo io</button></div>';
        if (c.assign === "r") html += '<button class="btn ghost" style="margin-top:10px;padding:9px" data-a="mix">🔀 Rimescola</button>';
        else html += '<p class="lab" style="margin-top:8px">Tocca un giocatore per cambiargli squadra.</p>';
        html += "</div>";
      }
      html += '<p class="lab">Difficoltà</p><div class="row">' + DIFF.map(function (d, i) { return '<button class="seg' + (c.diff === i ? " on" : "") + '" data-a="diff" data-v="' + i + '">' + d + "</button>"; }).join("") + "</div>";
      html += '<p class="lab">Giochi (ogni gioco è una sessione)</p><div class="games">';
      Object.keys(E.GAMES).forEach(function (k) { var g = E.GAMES[k]; html += '<button class="g' + (c.games.indexOf(k) >= 0 ? " on" : "") + '" data-a="game" data-v="' + k + '"><b>' + g.e + "</b><span>" + g.n + "<small>" + g.d + "</small></span></button>"; });
      [["🗺️", "Dove si trova?"]].forEach(function (g) { html += '<div class="g soon"><b>' + g[0] + "</b><span>" + g[1] + "<small>In arrivo</small></span></div>"; });
      html += "</div>";
    } else {
      html += '<div class="pan"><p>Modalità: <b>' + (c.teams ? "a squadre (" + c.nt + ")" : "singoli") + "</b></p><p>Difficoltà: <b>" + DIFF[c.diff] + "</b></p><p>Giochi: <b>" + c.games.map(function (k) { return E.GAMES[k].n; }).join(", ") + "</b></p></div>";
    }
    $("lb-ctl").innerHTML = html;
    $("lb-pl").innerHTML = '<p class="lab">Giocatori (' + G.players.length + ")</p>" + listHtml(G, h && c.teams && c.assign === "m");
    $("lb-tot").innerHTML = G.keep ? '<p class="lab" style="margin-top:10px">Partita n° ' + G.round + " · punti cumulati della serata</p><div class=\"pan\">" + rowsHtml(G, false) + "</div>" : "";
    $("lb-foot").innerHTML = h ? '<button class="btn" data-a="start">Inizia la partita</button>' : '<p class="mut">In attesa che l’amministratore inizi…</p>';
  }

  function rSess(G) {
    show("s-sess");
    var g = E.GAMES[G.game];
    $("se-n").textContent = "Sessione " + (G.si + 1) + " di " + G.ns;
    $("se-e").textContent = g.e; $("se-g").textContent = g.n; $("se-d").textContent = g.d;
    S.puOn = false; S.myVote = null; S.myAns = null; S.v = null; S.fb = null; S.sent = false; clearTimeout(S.to); clearInterval(S.tick);
  }

  function rVote(G) {
    show("s-vote");
    var vote = G.phase === "vote", p = meP(), key = "v" + G.si + G.phase;
    if (vote && S.barKey !== "v" + G.si) { S.barKey = "v" + G.si; startBar("vo-bar", G.rem); }
    $("vo-bar").parentNode.style.visibility = vote ? "visible" : "hidden";
    var canVote = vote && p && !p.spec && S.myVote === null;
    if (vote) {
      $("vo-h").textContent = p && p.spec ? "Gli altri scelgono la categoria" : (S.myVote === null ? "Scegli la tua categoria" : "Voto inviato");
      $("vo-s").textContent = "Vince la categoria scelta dalla maggioranza";
      $("vo-t").style.display = "grid"; $("vo-r").style.display = "none";
      $("vo-t").innerHTML = CAT.map(function (c, i) { if (G.cats.indexOf(i) < 0) return ""; return '<button class="ct' + (S.myVote === i ? " on" : "") + '"' + (canVote ? ' data-a="vote" data-v="' + i + '"' : " disabled") + "><b>" + c[1] + "</b>" + c[0] + "</button>"; }).join("");
      $("vo-pu").innerHTML = p && !p.spec ? '<button class="btn ghost pu' + (S.puOn ? " on" : "") + '"' + (p.pu && S.myVote === null ? ' data-a="pu"' : " disabled") + ">" + (p.pu ? "⚡ Power-up: la mia categoria ha la priorità" : "⚡ Power-up già usato") + "</button>" : "";
      var n = G.players.filter(function (x) { return !x.spec && x.conn; }).length;
      $("vo-n").textContent = G.voted.length + " / " + n + " hanno votato";
    } else {
      var tot = G.counts.reduce(function (a, b) { return a + b; }, 0) || 1, w = G.cat;
      $("vo-t").style.display = "none"; $("vo-pu").innerHTML = ""; $("vo-r").style.display = "block"; $("vo-n").textContent = "";
      $("vo-h").textContent = CAT[w][1] + " " + CAT[w][0];
      $("vo-s").textContent = G.catBy === "power" ? "⚡ Priorità di " + pName(G, G.puBy) : G.catBy === "majority" ? "Scelta dalla maggioranza" : G.catBy === "tie" ? "Parità: estratta a sorte" : "Nessun voto: estratta a sorte";
      $("vo-r").innerHTML = CAT.map(function (c, k) { if (G.cats.indexOf(k) < 0) return ""; return '<div class="vb' + (k === w ? " w" : "") + '"><span>' + c[1] + " " + c[0] + '</span><i style="--w:' + (G.counts[k] / tot * 100) + '%"></i><b>' + G.counts[k] + "</b></div>"; }).join("");
    }
  }

  function progHtml(G) {
    return G.players.filter(function (x) { return !x.spec; }).map(function (x) {
      return '<div class="pl' + (x.conn ? "" : " dim") + '">' + av(x) + '<span class="nm">' + dn(x) + '</span><span class="pill">' + (x.done ? "✅ finito" : x.k + "/" + G.nq) + "</span></div>";
    }).join("");
  }
  function el() { return Math.max(0, performance.now() - S.t0); }
  function tsig(v) { var e = el(); return v.k === "who" ? Math.min(3, Math.floor(e / 6000)) : v.k === "elim" ? (e >= 8500 ? 2 : e >= 4500 ? 1 : 0) : 0; }
  function onView(v) {
    clearTimeout(S.to); clearInterval(S.tick);
    S.v = v; S.fb = null; S.sent = false; S.sel = null; S.ord = []; S.t0 = performance.now(); S.vseq++;
    if (v.dur) {
      S.to = setTimeout(function () { if (S.v === v && !S.sent) { S.sent = true; send({ t: "ans", q: v.i, i: -1, ms: v.dur }); if (S.G && S.G.phase === "q") rQ(S.G); } }, v.dur + 300);
      S.tick = setInterval(function () { if (S.v === v && !S.sent && S.G && S.G.phase === "q" && tsig(v) !== S.sig) rQ(S.G); }, 400);
    }
    if (S.G && S.G.phase === "q") rQ(S.G);
  }
  function onFb(m) {
    clearTimeout(S.to); clearInterval(S.tick);
    S.fb = m; S.sent = true;
    if (S.G && S.G.phase === "q") rQ(S.G);
  }
  function rOrder(v, fb, spec) {
    var a = $("gm-a"), h = "";
    a.className = "ans";
    if (fb) {
      a.innerHTML = fb.c.map(function (ix, k) { return '<div class="a ok" style="padding:10px 14px"><b>' + (k + 1) + ".</b> " + esc(v.opts[ix]) + "</div>"; }).join("");
      return;
    }
    h = v.opts.map(function (o, i) {
      var pos = S.ord.indexOf(i);
      return '<button class="a' + (pos >= 0 ? " me" : "") + '"' + (!spec && !S.sent && pos < 0 ? ' data-a="ord" data-v="' + i + '"' : " disabled") + ">" + (pos >= 0 ? "<b>" + (pos + 1) + ".</b> " : "") + esc(o) + "</button>";
    }).join("");
    if (!spec && !S.sent) h += '<div class="row"><button class="btn ghost" data-a="ordundo"' + (S.ord.length ? "" : " disabled") + '>↩ Annulla</button><button class="btn" data-a="ordok"' + (S.ord.length === v.opts.length ? "" : " disabled") + ">Conferma</button></div>";
    a.innerHTML = h;
  }
  function rQ(G) {
    show("s-game");
    var p = meP(), v = S.v, spec = !p || p.spec, bar = $("gm-bar").parentNode, pr = $("gm-p"), a = $("gm-a");
    $("gm-r").textContent = p && !p.spec ? "⭐ " + p.score : DIFF[G.cfg.diff];
    $("gm-l").textContent = E.GAMES[G.game].n + " · " + CAT[G.cat][0] + (v && v.i !== undefined ? " · " + (v.i + 1) + "/" + v.n : "");
    if (!v || v.spec || v.done) {
      bar.style.visibility = "hidden"; pr.style.display = "none"; a.className = "ans";
      $("gm-q").textContent = spec ? "Stai conducendo la partita" : (v && v.done ? "Hai finito la sessione!" : "La prima domanda sta per arrivare…");
      a.innerHTML = '<div class="pan">' + progHtml(G) + "</div>";
      $("gm-f").innerHTML = '<p class="mut">' + (spec || (v && v.done) ? "Quando tutti hanno finito comparirà la classifica parziale." : "") + "</p>";
      return;
    }
    var fb = S.fb, nh = 0, ncl = 1;
    if (!fb) { var e = el(); if (v.k === "who") ncl = 1 + Math.min(3, Math.floor(e / 6000)); if (v.k === "elim") nh = e >= 8500 ? 2 : e >= 4500 ? 1 : 0; S.sig = tsig(v); }
    else ncl = 4;
    if (S.bk !== S.vseq) { S.bk = S.vseq; startBar("gm-bar", v.dur); }
    bar.style.visibility = fb ? "hidden" : "visible";
    $("gm-q").textContent = v.text;
    if (v.k === "tf") { pr.style.display = "block"; pr.style.fontSize = ""; pr.textContent = "Risposta proposta: " + v.prop; }
    else if (v.k === "who") { pr.style.display = "block"; pr.style.fontSize = "18px"; pr.innerHTML = v.clues.slice(0, ncl).map(function (c, i) { return '<div style="text-align:left;margin:4px 0"><b>' + (i + 1) + ".</b> " + esc(c) + "</div>"; }).join(""); }
    else pr.style.display = "none";
    if (v.k === "order") rOrder(v, fb, spec);
    else {
      a.className = "ans" + (v.k === "tf" ? " two" : "");
      a.innerHTML = v.opts.map(function (o, i) {
        var c = "a", hid = v.hide && v.hide.slice(0, nh).indexOf(i) >= 0;
        if (fb) { if (i === fb.c) c += " ok"; else if (fb.pick === i) c += " bad"; else c += " no"; }
        else if (hid) c += " gone";
        else if (S.sel === i) c += " me";
        else if (S.sent) c += " no";
        var can = !fb && !S.sent && !hid && !spec;
        return '<button class="' + c + '"' + (can ? ' data-a="ans" data-v="' + i + '"' : " disabled") + ">" + (S.sel === i && !fb ? "✔ " : "") + esc(o) + "</button>";
      }).join("");
    }
    var f = "";
    if (fb) {
      f += '<div class="gain ' + (fb.g ? "p" : "z") + '">' + (fb.g ? "+" + fb.g : (fb.pick === null ? "Tempo scaduto" : "Nessun punto")) + "</div>";
      if (v.k === "order") f += '<p class="mut">Posizioni giuste: ' + fb.pos + "/" + v.opts.length + "</p>";
      f += '<p class="mut">' + esc(fb.r) + "</p>";
    } else if (S.sent) f += '<p class="mut">Risposta inviata…</p>';
    $("gm-f").innerHTML = f;
  }

  function rowsHtml(G, an) {
    var R = E.ranks(G), items, dl = G.keep && G.phase !== "lobby";
    function dd(v) { return dl && v ? '<small class="mut"> +' + v + "</small>" : ""; }
    if (G.cfg.teams && S.view === 1) {
      items = R.players.map(function (p) { return { a: av(p, "s"), n: dn(p), s: p.score, d: p.score - (p.base || 0), t: '<span class="tm" style="background:' + TC[p.team] + '">' + esc(G.tn[p.team]) + "</span>" }; });
    } else if (G.cfg.teams) {
      items = R.teams.map(function (t) { return { a: '<span class="mem">' + t.members.map(function (p) { return av(p, "s"); }).join("") + "</span>", n: "Squadra " + esc(t.name), s: t.score, d: t.members.reduce(function (x, p) { return x + p.score - (p.base || 0); }, 0), t: "" }; });
    } else items = R.players.map(function (p) { return { a: av(p, "s"), n: dn(p), s: p.score, d: p.score - (p.base || 0), t: "" }; });
    return items.map(function (r, i) { return '<div class="rk' + (an ? " hid" : "") + '"><span class="n">' + (i + 1) + "</span>" + r.a + '<span class="nm">' + r.n + "</span>" + r.t + '<span class="sc">' + r.s + dd(r.d) + "</span></div>"; }).join("");
  }

  function rPart(G) {
    show("s-part");
    var last = G.si >= G.ns - 1;
    $("pt-h").textContent = "Classifica parziale · sessione " + (G.si + 1) + "/" + G.ns;
    $("pt-r").innerHTML = rowsHtml(G, false);
    $("pt-b").innerHTML = bonusHtml(G, false);
    var ng = last ? null : E.GAMES[G.cfg.games[G.si + 1]];
    $("pt-f").innerHTML = isHost()
      ? '<p class="mut" style="margin-bottom:8px">Aspetta che tutti abbiano finito e commentate la classifica, poi dai il via.</p><button class="btn" data-a="next">' + (last ? "Classifica finale ▶" : "Via alla sessione successiva ▶") + "</button>"
      : '<p class="mut">In attesa del via dell’amministratore' + (ng ? " · prossimo gioco: " + ng.n : "") + "…</p>";
  }

  function rFinal(G) {
    show("s-final");
    if (S.fKey === "f" + G.code) return;
    S.fKey = "f" + G.code; clearTimers();
    $("fn-r").innerHTML = rowsHtml(G, true);
    var nrow = G.cfg.teams ? E.ranks(G).teams.length : E.ranks(G).players.length;
    $("fn-b").style.display = "none"; $("fn-b").innerHTML = '<p class="lab">Bonus ottenuti</p>' + bonusHtml(G, true);
    S.timers.push(setTimeout(function () { $("fn-b").style.display = "block"; }, 600 + nrow * 900));
    var el = [].slice.call($("fn-r").children);
    el.forEach(function (x, k) { S.timers.push(setTimeout(function () { x.classList.remove("hid"); x.classList.add("rv"); }, 600 + (el.length - 1 - k) * 900)); });
  }

  function rWin(G) {
    show("s-win");
    var R = E.ranks(G), w = G.cfg.teams ? R.teams[0] : R.players[0];
    if (!w) return;
    $("wn-a").innerHTML = (G.cfg.teams ? w.members : [w]).map(function (p) { return av(p, "xl"); }).join("");
    $("wn-n").textContent = G.cfg.teams ? "Squadra " + w.name : (imgOf(w) ? w.name : AV[w.av][0] + " (" + w.name + ")");
    $("wn-s").textContent = w.score + " punti" + (G.keep ? " (totale della serata)" : "");
    $("wn-r").innerHTML = rowsHtml(G, false);
    $("wn-b").innerHTML = bonusHtml(G, true);
    $("wn-f").innerHTML = (isHost() ? '<p class="mut">Nuova partita:</p><button class="btn" data-a="rematch" data-v="1">Cumula i punti della serata</button><button class="btn ghost" data-a="rematch" data-v="0">Ricomincia da zero</button><p class="mut" style="font-size:15px">Nella schermata successiva puoi anche cambiare le squadre.</p>' : '<p class="mut">L’amministratore può avviare una nuova partita, con i punti cumulati o da zero.</p>') + '<button class="btn ghost" data-a="exit">Esci</button>';
    if (S.wKey !== "w" + G.code + G.si) {
      S.wKey = "w" + G.code + G.si;
      var c = "", k, col = ["#e6b450", "#2dc5b4", "#e8643c", "#9b7cf0"];
      for (k = 0; k < 28; k++) c += '<i style="left:' + Math.random() * 100 + "%;background:" + col[k % 4] + ";animation-delay:" + Math.random() * 2 + "s;animation-duration:" + (2.5 + Math.random() * 2) + 's"></i>';
      $("cf").innerHTML = c;
    }
  }

  /* ---------- azioni ---------- */
  function act(a, v) {
    var e = S.eng, G = S.G, p;
    switch (a) {
      case "profile": show("s-profile"); $("pf-name").value = S.me.name; paintProfile(); break;
      case "av": S.me.av = +v; S.me.img = null; paintProfile(); break;
      case "profileOk":
        S.me.name = $("pf-name").value.trim();
        if (!S.me.name) { toast("Scrivi il tuo nome."); return; }
        ls("ba_profile", JSON.stringify(S.me)); paintHome(); show("s-home"); break;
      case "create": hostStart(0); break;
      case "join":
        var code = $("hm-code").value.trim().toUpperCase();
        if (code.length !== 4) { toast("Il codice ha 4 caratteri."); return; }
        joinGame(code); break;
      case "share":
        var t = "Entra in Bible Arena! Codice stanza: " + S.code + " — " + location.href.split("#")[0];
        if (navigator.share) navigator.share({ title: "Bible Arena", text: t }).catch(function () { });
        else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast("Invito copiato"); });
        break;
      case "adm": e.setCfg({ adminPlays: !G.cfg.adminPlays }); break;
      case "mode": e.setCfg({ teams: v === "1" }); break;
      case "nt": e.setCfg({ nt: +v }); break;
      case "asg": e.setCfg({ assign: v }); break;
      case "mix": e.mix(); break;
      case "team": e.cycTeam(v); break;
      case "diff": e.setCfg({ diff: +v }); break;
      case "game":
        var g = G.cfg.games.slice(), i = g.indexOf(v);
        if (i >= 0) g.splice(i, 1); else g.push(v);
        e.setCfg({ games: g }); break;
      case "start": var r = e.start(); if (r) toast(r); break;
      case "pu": S.puOn = !S.puOn; rVote(G); break;
      case "vote": p = meP(); S.myVote = +v; send({ t: "vote", c: +v, pu: S.puOn && p && p.pu }); rVote(G); break;
      case "ans": if (S.sent || !S.v) break; S.sel = +v; S.sent = true; send({ t: "ans", q: S.v.i, i: +v, ms: Math.round(el()) }); rQ(G); break;
      case "ord": if (S.ord.indexOf(+v) < 0 && !S.sent) S.ord.push(+v); rQ(G); break;
      case "ordundo": if (!S.sent) S.ord.pop(); rQ(G); break;
      case "ordok": if (!S.sent && S.v && S.ord.length === S.v.opts.length) { S.sent = true; send({ t: "ans", q: S.v.i, o: S.ord, ms: Math.round(el()) }); rQ(G); } break;
      case "view": S.view = +v; render(G); break;
      case "next": e.next(); break;
      case "rematch": e.rematch(v === "1"); break;
      case "retry": $("lost").classList.remove("on"); if (S.role === "client") joinGame(S.code); break;
      case "exit": location.reload(); break;
    }
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-a]") : null;
    if (b && !b.disabled) act(b.getAttribute("data-a"), b.getAttribute("data-v"));
  });

  /* ---------- avvio ---------- */
  function init() {
    loadProfile();
    $("pf-name").value = S.me.name;
    $("pf-name").addEventListener("input", paintProfile);
    $("pf-gal").addEventListener("change", function (e) { var f = e.target.files[0]; if (f) readImg(f, function (d) { S.me.img = d; paintProfile(); }); });
    $("pf-cam").addEventListener("change", function (e) { var f = e.target.files[0]; if (f) readImg(f, function (d) { S.me.img = d; paintProfile(); }); });
    paintProfile(); paintHome();
    var go = function () { if ($("s-splash").classList.contains("on")) { if (S.me.name) { show("s-home"); } else { show("s-profile"); } } };
    $("s-splash").addEventListener("click", go);
    setTimeout(go, 3600);
    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) navigator.serviceWorker.register("sw.js").catch(function () { });
  }
  window.BA = { render: render, S: S, act: act, init: init, pm: hostPm };
  if (!window.__BA_TEST) init();
})();
