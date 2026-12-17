/* Bible Arena – motore di gioco. Gira sul telefono dell'amministratore (host). */
(function (root) {
  "use strict";
  var CATN = ["Personaggi", "Luoghi", "Eventi", "Libri biblici", "Profezie", "Vita di Gesù"];
  var POOL = ["Leviti", "Sacerdoti", "Re", "Giudici", "Condottieri", "Profeti"];
  var GAMES = {
    quiz: { n: "Quiz lampo", e: "⚡", d: "Rispondi in fretta: più sei veloce, più punti prendi." },
    tf: { n: "Vero o falso", e: "✅", d: "Decidi se la risposta proposta è giusta." },
    elim: { n: "Elimina e indovina", e: "🎯", d: "Le risposte sbagliate spariscono: rispondi presto per più punti." }
  };
  var NQ = 5;

  function shuf(a, rnd) {
    var b = a.slice(), i, j, t;
    for (i = b.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = b[i]; b[i] = b[j]; b[j] = t; }
    return b;
  }

  function create(env) {
    var rnd = env.rnd || Math.random, now = env.now || Date.now;
    var setT = env.setT || setTimeout, clrT = env.clrT || clearTimeout;
    var bank = env.bank;
    var G = {
      phase: "lobby", code: env.code || "", players: [],
      cfg: { teams: false, nt: 2, assign: "r", diff: 0, games: ["quiz", "tf", "elim"], adminPlays: true },
      tn: POOL.slice(0, 4), si: 0, ns: 0, game: "", cat: -1, catBy: "", puBy: "",
      counts: [0, 0, 0, 0, 0, 0], voted: [], q: null, answered: [], res: null, rem: 0, wait: 0
    };
    var timers = [], qs = [], qi = 0, dl = 0, votes = {}, puq = [], ans = {}, rv = 0;

    function after(fn, ms) { timers.push(setT(fn, ms)); }
    function clearAll() { timers.forEach(function (t) { clrT(t); }); timers = []; }
    function setDL(ms) { dl = now() + ms; }
    function emit() { G.rem = (G.phase === "vote" || G.phase === "q") ? Math.max(0, dl - now()) : 0; env.emit(G, rv); }
    function P(id) { for (var i = 0; i < G.players.length; i++) if (G.players[i].id === id) return G.players[i]; return null; }
    function active() { return G.players.filter(function (p) { return !p.spec; }); }
    function live() { return active().filter(function (p) { return p.conn; }); }

    function addPlayer(id, prof) {
      var p = P(id);
      if (!p && G.phase !== "lobby") return false;
      if (!p) {
        p = { id: id, name: "", av: 0, img: null, team: 0, score: 0, pu: true, conn: true, host: false, spec: false };
        G.players.push(p);
      }
      p.name = String(prof.name || "Giocatore").slice(0, 14);
      p.av = prof.av | 0; p.img = prof.img || null; p.conn = true;
      if (prof.host) { p.host = true; p.spec = !G.cfg.adminPlays; }
      rv++;
      if (G.phase === "lobby" && G.cfg.teams && G.cfg.assign === "r") assign(false);
      return true;
    }
    function setConn(id, c) {
      var p = P(id); if (!p) return;
      if (!c && G.phase === "lobby" && !p.host) {
        G.players = G.players.filter(function (x) { return x.id !== id; }); rv++;
        if (G.cfg.teams && G.cfg.assign === "r") assign(false);
      } else p.conn = c;
      emit();
      if (!c) { if (G.phase === "vote") chkVote(); if (G.phase === "q") chkAns(); }
    }
    function assign(renames) {
      var a = shuf(active(), rnd);
      if (renames) G.tn = shuf(POOL, rnd).slice(0, 4);
      a.forEach(function (p, i) { p.team = i % G.cfg.nt; });
    }
    function setCfg(patch) {
      if (G.phase !== "lobby") return;
      var c = G.cfg, k;
      for (k in patch) c[k] = patch[k];
      var h = P("host"); if (h) h.spec = !c.adminPlays;
      if (c.teams && c.assign === "r") assign(patch.nt !== undefined || patch.teams !== undefined);
      emit();
    }
    function mix() { if (G.phase === "lobby") { assign(true); emit(); } }
    function cycTeam(id) { var p = P(id); if (p && G.phase === "lobby") { p.team = (p.team + 1) % G.cfg.nt; emit(); } }

    function start() {
      if (G.phase !== "lobby") return "busy";
      var a = active();
      if (!a.length) return "Serve almeno un giocatore.";
      if (G.cfg.teams && a.length < G.cfg.nt) return "Servono almeno " + G.cfg.nt + " giocatori per " + G.cfg.nt + " squadre.";
      if (!G.cfg.games.length) return "Scegli almeno un gioco.";
      G.players.forEach(function (p) { p.score = 0; p.pu = true; });
      if (G.cfg.teams && G.cfg.assign === "r") assign(false);
      G.ns = Math.min(5, G.cfg.games.length); G.si = 0;
      sess(); return "";
    }
    function sess() {
      clearAll(); G.phase = "sess"; G.game = G.cfg.games[G.si]; G.cat = -1; G.res = null; G.q = null;
      after(vote, 2600); emit();
    }
    function vote() {
      clearAll(); G.phase = "vote"; votes = {}; puq = []; G.voted = []; G.cat = -1; G.catBy = ""; G.puBy = "";
      setDL(15000); after(resolveVote, 15000); emit();
    }
    function chkVote() { var l = live(); if (l.length && l.every(function (p) { return votes[p.id] !== undefined; })) resolveVote(); }
    function resolveVote() {
      if (G.phase !== "vote") return;
      clearAll();
      var n = [0, 0, 0, 0, 0, 0], k, w, by;
      for (k in votes) n[votes[k]]++;
      if (puq.length) { w = votes[puq[0]]; by = "power"; G.puBy = puq[0]; }
      else {
        var m = Math.max.apply(null, n), t = [];
        n.forEach(function (x, i) { if (x === m) t.push(i); });
        if (m === 0) { w = Math.floor(rnd() * 6); by = "random"; }
        else { w = t[Math.floor(rnd() * t.length)]; by = t.length > 1 ? "tie" : "majority"; }
      }
      G.cat = w; G.counts = n; G.catBy = by; G.phase = "voteres";
      after(goQ, 4200); emit();
    }

    function pick() {
      var pool = [], i;
      for (i = 0; i < bank.length; i++) if (bank[i][0] === G.cfg.diff && bank[i][1] === G.cat) pool.push(i);
      if (!pool.length) for (i = 0; i < bank.length; i++) if (bank[i][1] === G.cat) pool.push(i);
      var seen = env.seenGet(), un = pool.filter(function (x) { return seen.indexOf(x) < 0; });
      if (un.length < Math.min(NQ, pool.length)) { seen = seen.filter(function (x) { return pool.indexOf(x) < 0; }); un = pool; }
      var ch = shuf(un, rnd).slice(0, NQ);
      env.seenSet(seen.concat(ch));
      return ch.map(function (ix) {
        var b = bank[ix], k = G.game, o;
        if (k === "tf") {
          var truth = rnd() < 0.5;
          return { k: k, text: b[2], prop: truth ? b[3] : b[4][Math.floor(rnd() * b[4].length)], opts: ["Vero", "Falso"], c: truth ? 0 : 1, r: b[5] };
        }
        o = shuf([b[3]].concat(b[4]), rnd);
        return { k: k, text: b[2], prop: "", opts: o, c: o.indexOf(b[3]), r: b[5] };
      });
    }
    function goQ() { qs = pick(); qi = 0; ask(); }
    function ask() {
      clearAll();
      var q = qs[qi]; ans = {}; G.answered = []; G.res = null;
      q.dur = q.k === "tf" ? 10000 : q.k === "elim" ? 14000 : 15000;
      G.q = { i: qi, n: qs.length, k: q.k, text: q.text, prop: q.prop, opts: q.opts, hid: [] };
      G.phase = "q"; setDL(q.dur); after(reveal, q.dur);
      if (q.k === "elim") { after(function () { hide(); }, 4500); after(function () { hide(); }, 8500); }
      emit();
    }
    function hide() {
      if (G.phase !== "q") return;
      var q = qs[qi], c = [];
      q.opts.forEach(function (o, i) { if (i !== q.c && G.q.hid.indexOf(i) < 0) c.push(i); });
      if (c.length) { G.q.hid.push(c[Math.floor(rnd() * c.length)]); emit(); }
    }
    function chkAns() { var l = live(); if (l.length && l.every(function (p) { return ans[p.id] !== undefined; })) reveal(); }
    function onMsg(id, m) {
      var p = P(id); if (!p || p.spec) return;
      if (m.t === "vote" && G.phase === "vote" && m.c >= 0 && m.c < 6 && votes[id] === undefined) {
        votes[id] = m.c | 0;
        if (m.pu && p.pu) { p.pu = false; puq.push(id); }
        G.voted = Object.keys(votes); emit(); chkVote();
      } else if (m.t === "ans" && G.phase === "q" && ans[id] === undefined) {
        var i = m.i | 0;
        if (i < 0 || i >= qs[qi].opts.length || G.q.hid.indexOf(i) >= 0) return;
        ans[id] = { i: i, t: now(), vis: qs[qi].opts.length - G.q.hid.length };
        G.answered.push(id); emit(); chkAns();
      }
    }
    function reveal() {
      if (G.phase !== "q") return;
      clearAll();
      var q = qs[qi], gain = {}, picks = {};
      active().forEach(function (p) {
        var a = ans[p.id], g = 0;
        if (a) {
          picks[p.id] = a.i;
          if (a.i === q.c) {
            var rem = Math.max(0, Math.min(1, (dl - a.t) / q.dur));
            if (q.k === "tf") g = 60 + Math.round(40 * rem);
            else if (q.k === "elim") g = a.vis >= 4 ? 150 : a.vis === 3 ? 100 : 60;
            else g = 100 + Math.round(50 * rem);
          }
        }
        gain[p.id] = g; p.score += g;
      });
      G.res = { c: q.c, picks: picks, gain: gain, r: q.r };
      G.phase = "qres";
      after(function () { qi++; if (qi < qs.length) ask(); else part(); }, 3800); emit();
    }
    function part() { clearAll(); G.phase = "part"; after(next, 40000); emit(); }
    function next() {
      if (G.phase !== "part") return;
      clearAll();
      if (G.si < G.ns - 1) { G.si++; sess(); } else fin();
    }
    function ranks() { return root.Engine.ranks(G); }
    function fin() {
      clearAll(); G.phase = "final";
      var n = G.cfg.teams ? ranks().teams.length : ranks().players.length;
      G.wait = n * 900 + 2400;
      after(function () { G.phase = "win"; emit(); }, G.wait); emit();
    }
    function rematch() { clearAll(); G.phase = "lobby"; G.cat = -1; G.q = null; G.res = null; emit(); }

    return {
      G: G, addPlayer: addPlayer, setConn: setConn, setCfg: setCfg, mix: mix, cycTeam: cycTeam,
      start: start, onMsg: onMsg, next: next, rematch: rematch, emit: emit, stop: clearAll,
      rosterVer: function () { return rv; }
    };
  }

  function ranks(G) {
    var pl = G.players.filter(function (p) { return !p.spec; }).slice().sort(function (a, b) { return b.score - a.score; });
    var teams = [], i;
    for (i = 0; i < G.cfg.nt; i++) {
      var m = pl.filter(function (p) { return p.team === i; });
      if (m.length) teams.push({ t: i, name: G.tn[i], score: m.reduce(function (s, p) { return s + p.score; }, 0), members: m });
    }
    teams.sort(function (a, b) { return b.score - a.score; });
    return { players: pl, teams: teams };
  }

  root.Engine = { create: create, ranks: ranks, CATN: CATN, POOL: POOL, GAMES: GAMES, NQ: NQ };
  if (typeof module !== "undefined") module.exports = root.Engine;
})(typeof window !== "undefined" ? window : globalThis);
