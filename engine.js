/* Bible Arena – motore di gioco. Gira sul telefono dell'amministratore (host).
   Ogni giocatore procede da solo, al proprio ritmo, fino alla fine della sessione. */
(function (root) {
  "use strict";
  var CATN = ["Personaggi", "Luoghi", "Eventi", "Libri biblici", "Profezie", "Vita di Gesù"];
  var POOL = ["Leviti", "Sacerdoti", "Re", "Giudici", "Condottieri", "Profeti"];
  var GAMES = {
    quiz: { n: "Quiz lampo", e: "⚡", d: "Rispondi in fretta: più sei veloce, più punti prendi." },
    tf: { n: "Vero o falso", e: "✅", d: "Decidi se la risposta proposta è giusta." },
    elim: { n: "Elimina e indovina", e: "🎯", d: "Le risposte sbagliate spariscono: rispondi presto per più punti." },
    who: { n: "Chi sono?", e: "🕵️", d: "Indizi sempre più chiari: più presto indovini, più punti prendi." },
    order: { n: "Metti in ordine", e: "📜", d: "Ordina eventi, re o libri nella sequenza giusta." }
  };
  var BONUS = {
    fast: { e: "⚡", n: "Il più veloce" }, alone: { e: "🧠", n: "Unico a saperlo" }, team: { e: "🤝", n: "Squadra in sintonia" },
    streak: { e: "🔥", n: "Serie" }, perfect: { e: "💯", n: "Sessione perfetta" }, voice: { e: "🗳️", n: "Voce della maggioranza" }
  };
  var NQ = 5, DUR = { quiz: 15000, tf: 10000, elim: 14000, who: 24000, order: 30000 };

  function shuf(a, rnd) {
    var b = a.slice(), i, j, t;
    for (i = b.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = b[i]; b[i] = b[j]; b[j] = t; }
    return b;
  }

  function create(env) {
    var rnd = env.rnd || Math.random, now = env.now || Date.now;
    var setT = env.setT || setTimeout, clrT = env.clrT || clearTimeout;
    var bank = env.bank, extra = env.extra || { who: [], order: [] };
    var pm = env.pm || function () { };
    var G = {
      phase: "lobby", code: env.code || "", players: [],
      cfg: { teams: false, nt: 2, assign: "r", diff: 0, games: ["quiz", "tf", "elim"], adminPlays: true },
      tn: POOL.slice(0, 4), si: 0, ns: 0, game: "", cat: -1, catBy: "", puBy: "",
      counts: [0, 0, 0, 0, 0, 0], voted: [], nq: 0, rem: 0, wait: 0, bonus: [], keep: false, round: 1, cats: [0, 1, 2, 3, 4, 5]
    };
    var timers = [], qs = [], dl = 0, votes = {}, puq = [], rv = 0, PS = {}, R = {}, fg = false;

    function after(fn, ms) { var h = setT(fn, ms); timers.push(h); return h; }
    function clr(h) { clrT(h); timers = timers.filter(function (x) { return x !== h; }); }
    function clearAll() { timers.forEach(function (t) { clrT(t); }); timers = []; }
    function setDL(ms) { dl = now() + ms; }
    function emit() { G.rem = G.phase === "vote" ? Math.max(0, dl - now()) : 0; env.emit(G, rv); }
    function P(id) { for (var i = 0; i < G.players.length; i++) if (G.players[i].id === id) return G.players[i]; return null; }
    function active() { return G.players.filter(function (p) { return !p.spec; }); }
    function live() { return active().filter(function (p) { return p.conn; }); }
    function addB(id, k, v, qq) { var p = P(id); p.score += v; var e = { p: id, k: k, v: v, s: G.si, q: qq === undefined ? -1 : qq }; G.bonus.push(e); return e; }

    /* ---------- giocatori e squadre ---------- */
    function addPlayer(id, prof) {
      var p = P(id);
      if (!p && G.phase !== "lobby") return false;
      if (!p) {
        p = { id: id, name: "", av: 0, img: null, team: 0, score: 0, base: 0, pu: true, conn: true, host: false, spec: false, k: 0, done: false };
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
      if (!c && G.phase === "lobby" && !p.host && !p.score && !G.keep) {
        G.players = G.players.filter(function (x) { return x.id !== id; }); rv++;
        if (G.cfg.teams && G.cfg.assign === "r") assign(false);
      } else p.conn = c;
      emit();
      if (!c) { if (G.phase === "vote") chkVote(); if (G.phase === "q") chkEnd(); }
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

    /* ---------- partita e sessioni ---------- */
    function start() {
      if (G.phase !== "lobby") return "busy";
      var a = active();
      if (!a.length) return "Serve almeno un giocatore.";
      if (G.cfg.teams && a.length < G.cfg.nt) return "Servono almeno " + G.cfg.nt + " giocatori per " + G.cfg.nt + " squadre.";
      if (!G.cfg.games.length) return "Scegli almeno un gioco.";
      G.players.forEach(function (p) { if (!G.keep) p.score = 0; p.base = p.score; p.pu = true; p.k = 0; p.done = false; }); G.bonus = [];
      if (G.cfg.teams && G.cfg.assign === "r") assign(false);
      G.ns = Math.min(5, G.cfg.games.length); G.si = 0;
      sess(); return "";
    }
    function sess() {
      clearAll(); G.phase = "sess"; G.game = G.cfg.games[G.si]; G.cat = -1;
      G.players.forEach(function (p) { p.k = 0; p.done = false; });
      after(vote, 2600); emit();
    }
    function catsFor(game) {
      if (game !== "who" && game !== "order") return [0, 1, 2, 3, 4, 5];
      var c = [], arr = extra[game], i;
      for (i = 0; i < arr.length; i++) if (c.indexOf(arr[i].c) < 0) c.push(arr[i].c);
      return c.sort();
    }
    function vote() {
      clearAll(); G.phase = "vote"; votes = {}; puq = []; G.voted = []; G.cat = -1; G.catBy = ""; G.puBy = ""; G.cats = catsFor(G.game);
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
        if (m === 0) { w = G.cats[Math.floor(rnd() * G.cats.length)]; by = "random"; }
        else { w = t[Math.floor(rnd() * t.length)]; by = t.length > 1 ? "tie" : "majority"; }
      }
      if (by === "majority") for (k in votes) if (votes[k] === w && P(k) && !P(k).spec) addB(k, "voice", 10);
      G.cat = w; G.counts = n; G.catBy = by; G.phase = "voteres";
      after(goQ, 4200); emit();
    }

    /* ---------- scelta delle domande ---------- */
    function pickExtra() {
      var g = G.game, arr = extra[g], pool = [], i, d = G.cfg.diff, idx = [];
      for (i = 0; i < arr.length; i++) if (arr[i].c === G.cat) idx.push(i);
      idx.sort(function (a, b) { return Math.abs(arr[a].l - d) - Math.abs(arr[b].l - d); });
      idx.forEach(function (x) { if (arr[x].l === d) pool.push(g[0] + x); });
      if (pool.length < NQ) idx.forEach(function (x) { if (arr[x].l !== d && pool.length < NQ) pool.push(g[0] + x); });
      var seen = env.seenGet(), un = pool.filter(function (x) { return seen.indexOf(x) < 0; });
      if (un.length < Math.min(NQ, pool.length)) { seen = seen.filter(function (x) { return pool.indexOf(x) < 0; }); un = pool; }
      var ch = shuf(un, rnd).slice(0, NQ);
      env.seenSet(seen.concat(ch));
      return ch.map(function (id) {
        var it = arr[+id.slice(1)], o;
        if (g === "who") { o = shuf([it.a].concat(it.w), rnd); return { k: "who", text: "Chi sono?", clues: it.clues, opts: o, c: o.indexOf(it.a), r: it.r }; }
        o = shuf(it.items, rnd);
        return { k: "order", text: it.q, opts: o, seq: it.items.map(function (x) { return o.indexOf(x); }), c: -1, r: it.r };
      });
    }
    function pick() {
      if (G.game === "who" || G.game === "order") return pickExtra();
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

    /* ---------- domande: ognuno va avanti da solo ---------- */
    function okOf(q, a) {
      if (!a) return false;
      if (q.k === "order") return a.o.every(function (x, j) { return x === q.seq[j]; });
      return a.i === q.c;
    }
    function goQ() {
      qs = pick(); R = {}; PS = {}; fg = false;
      qs.forEach(function (q) {
        q.dur = DUR[q.k];
        if (q.k === "elim") { var w = []; q.opts.forEach(function (o, i) { if (i !== q.c) w.push(i); }); q.hide = shuf(w, rnd).slice(0, 2); }
      });
      G.phase = "q"; G.nq = qs.length;
      active().forEach(function (p) { p.k = 0; p.done = false; PS[p.id] = { idx: 0, tm: null, locked: false }; R[p.id] = []; });
      active().forEach(function (p) { if (p.conn) send(p.id); });
      emit();
    }
    function qView(pid) {
      var s = PS[pid];
      if (!s) return { spec: true, n: qs.length };
      if (s.idx >= qs.length) return { done: true, n: qs.length };
      var q = qs[s.idx], v = { i: s.idx, n: qs.length, k: q.k, text: q.text, prop: q.prop || "", opts: q.opts, dur: q.dur };
      if (q.k === "who") v.clues = q.clues;
      if (q.k === "elim") v.hide = q.hide;
      return v;
    }
    function send(pid) {
      var s = PS[pid]; if (!s) return;
      if (s.tm) { clr(s.tm); s.tm = null; }
      if (s.idx < qs.length) {
        var i = s.idx, q = qs[i];
        s.tm = after(function () { answer(pid, { t: "ans", q: i, i: -1, ms: q.dur }); }, q.dur + 5000);
      }
      pm(pid, { t: "v", v: qView(pid) });
    }
    function answer(pid, m) {
      if (G.phase !== "q") return;
      var s = PS[pid], p = P(pid);
      if (!s || !p || p.spec || s.locked || s.idx >= qs.length || (m.q | 0) !== s.idx) return;
      var q = qs[s.idx], ms = Math.max(0, Math.min(q.dur, m.ms | 0)), a = null, n = q.opts.length;
      var nh = ms >= 8500 ? 2 : ms >= 4500 ? 1 : 0;
      if (q.k === "order") {
        if (m.o) {
          var o = m.o, seenI = {}, bad = o.length !== n;
          if (!bad) o.forEach(function (x) { x = x | 0; if (x < 0 || x >= n || seenI[x]) bad = true; seenI[x] = 1; });
          if (bad) return;
          a = { o: o.map(function (x) { return x | 0; }) };
        }
      } else if (m.i !== undefined && m.i >= 0) {
        var i = m.i | 0;
        if (i >= n) return;
        if (q.k === "elim" && q.hide.slice(0, nh).indexOf(i) >= 0) return;
        a = { i: i };
      }
      var ok = okOf(q, a), g = 0, pos = 0, rem = 1 - ms / q.dur;
      if (a) {
        if (q.k === "order") { a.o.forEach(function (x, j) { if (x === q.seq[j]) pos++; }); g = pos * 30 + (pos === n ? 60 : 0); }
        else if (ok) {
          if (q.k === "tf") g = 60 + Math.round(40 * rem);
          else if (q.k === "elim") g = nh === 0 ? 150 : nh === 1 ? 100 : 60;
          else if (q.k === "who") { var vis = 1 + Math.min(3, Math.floor(ms / 6000)); g = vis === 1 ? 150 : vis === 2 ? 110 : vis === 3 ? 80 : 50; }
          else g = 100 + Math.round(50 * rem);
        }
      }
      R[pid][s.idx] = { ok: ok, g: g, ms: a ? ms : q.dur };
      p.score += g; p.k = s.idx + 1; s.locked = true;
      if (s.tm) { clr(s.tm); s.tm = null; }
      pm(pid, { t: "fb", i: s.idx, c: q.k === "order" ? q.seq : q.c, pick: a ? (q.k === "order" ? a.o : a.i) : null, g: g, ok: ok, r: q.r, pos: pos });
      var last = s.idx + 1 >= qs.length;
      after(function () {
        s.idx++; s.locked = false;
        if (last) { p.done = true; pm(pid, { t: "v", v: { done: true, n: qs.length } }); emit(); chkEnd(); }
        else send(pid);
      }, q.k === "order" ? 3200 : 2300);
      emit();
    }
    function chkEnd() {
      if (G.phase !== "q") return;
      var l = live(), pend = l.filter(function (p) { return !p.done; });
      if (!pend.length) { endSession(); return; }
      if (pend.length === 1 && l.length >= 2 && !fg) { fg = true; after(endSession, 20000); }
    }
    function endSession() {
      if (G.phase !== "q") return;
      clearAll();
      var act = active(), n = qs.length, i;
      act.forEach(function (p) { for (i = 0; i < n; i++) if (!R[p.id][i]) R[p.id][i] = { ok: false, g: 0, ms: qs[i].dur }; p.done = true; p.k = n; });
      for (i = 0; i < n; i++) {
        (function (i) {
          var okp = act.filter(function (p) { return R[p.id][i].ok; });
          if (okp.length && act.length >= 2) {
            var mt = Math.min.apply(null, okp.map(function (p) { return R[p.id][i].ms; }));
            okp.forEach(function (p) { if (R[p.id][i].ms - mt <= 300) addB(p.id, "fast", 30, i); });
          }
          if (okp.length === 1 && act.length >= 3) addB(okp[0].id, "alone", 40, i);
          if (G.cfg.teams) {
            for (var t = 0; t < G.cfg.nt; t++) {
              var mm = act.filter(function (p) { return p.team === t; });
              if (mm.length > 1 && mm.every(function (p) { return R[p.id][i].ok; })) mm.forEach(function (p) { addB(p.id, "team", 20, i); });
            }
          }
        })(i);
      }
      act.forEach(function (p) {
        var run = 0, all = true;
        for (i = 0; i < n; i++) { if (R[p.id][i].ok) { run++; if (run === 3) addB(p.id, "streak", 20, i); } else { run = 0; all = false; } }
        if (all && n >= 4) addB(p.id, "perfect", 50);
      });
      G.phase = "part"; emit();
    }
    function resend(pid) { if (G.phase === "q" && PS[pid] && !PS[pid].locked) send(pid); }

    function next() {
      if (G.phase !== "part") return;
      clearAll();
      if (G.si < G.ns - 1) { G.si++; sess(); } else fin();
    }
    function fin() {
      clearAll(); G.phase = "final";
      var n = G.cfg.teams ? ranks(G).teams.length : ranks(G).players.length;
      G.wait = n * 900 + 2400;
      after(function () { G.phase = "win"; emit(); }, G.wait); emit();
    }
    function rematch(keep) {
      clearAll(); G.keep = !!keep; G.round = keep ? G.round + 1 : 1;
      if (!keep) G.players.forEach(function (p) { p.score = 0; p.base = 0; });
      G.phase = "lobby"; G.cat = -1; emit();
    }

    function onMsg(id, m) {
      var p = P(id); if (!p || p.spec || !m) return;
      if (m.t === "vote" && G.phase === "vote" && G.cats.indexOf(m.c | 0) >= 0 && votes[id] === undefined) {
        votes[id] = m.c | 0;
        if (m.pu && p.pu) { p.pu = false; puq.push(id); }
        G.voted = Object.keys(votes); emit(); chkVote();
      } else if (m.t === "ans") answer(id, m);
    }

    return {
      G: G, addPlayer: addPlayer, setConn: setConn, setCfg: setCfg, mix: mix, cycTeam: cycTeam,
      start: start, onMsg: onMsg, next: next, rematch: rematch, emit: emit, stop: clearAll, resend: resend,
      rosterVer: function () { return rv; },
      peek: function (pid) { var s = PS[pid || "host"]; return s ? qs[s.idx] : null; },
      view: qView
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

  root.Engine = { create: create, ranks: ranks, CATN: CATN, POOL: POOL, GAMES: GAMES, NQ: NQ, BONUS: BONUS };
  if (typeof module !== "undefined") module.exports = root.Engine;
})(typeof window !== "undefined" ? window : globalThis);
