// BREAK RSA (labs/rsa/): a puzzle game about why RSA works. Loaded as an island when it scrolls into view.
// Concept: primes are atoms; a composite number is a crystal made of them. Throw prime atoms at the lock: the right one
// cracks it. All maths is exact (BigInt) and runs in the visitor's browser: fresh primes, real textbook-RSA encryption,
// real remainders, and speeds measured on the visitor's device. Nothing is sent anywhere. Progress is kept in this
// browser only (localStorage), and the level in the address (?level=N, ?mode=daily) so a view can be shared.
(function () {
  var B = BigInt, ALPH = " ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  // Published challenge numbers. RSA-896: factored 19 Sep 2026, https://saweis.net/posts/rsa-896.html (factors verified to
  // multiply back exactly). RSA-2048: RSA Laboratories challenge number, not publicly factored as of 30 Nov 2026.
  var RSA896 = {
    n: "412023436986659543855531365332575948179811699844327982845455626433876445565248426198098870423161841879261420247188869492560931776375033421130982397485150944909106910269861031862704114880866970564902903653658867433731720813104105190864254793282601391257624033946373269391",
    p: "636606729769440499166579950236036751749912014371509557713570027508971809534551913252252094954941974952859310861988904737359709200557919",
    q: "647218161102195448058768698177623951380616936266986989243011933572862870905830904361851542450154852431416136790787107595965374752513489"
  };
  var RSA2048 = "25195908475657893494027183240048398571429282126204032027777137836043662020707595556264018525880784406918290641249515082189298559149176184502808489120072844992687392807287776735971418347270261896375014971824691165077613379859095700097330459748808428401797429100642458691817195118746121515172654632282216869987549182422433637259085141865462043576798423387184774447920739934236584823824281198163815010674810451660377306056201619676256133844143603833904414952634432190114657544454178424020924616515723350778707749817125772467962926386356373289912154831438167899885040445364023527381951378636564391212010397122822120720357";
  var WORDS = ["HELLO", "PRIME TIME", "EASY ONE WAY", "WORK SMARTER", "PATIENCE", "ATOMS", "OPEN SESAME", "SECRET", "TRAPDOOR", "KEYSTONE", "LOCKPICK", "EUREKA", "CIPHER", "SPARK", "ORBIT", "QUANTA"];

  // ---------- number theory ----------
  function modPow(b, e, m) { var r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function modInv(a, m) { var o = m, x = 0n, y = 1n; while (a > 1n) { var q = a / m, t = m; m = a % m; a = t; t = x; x = y - q * x; y = t; } return y < 0n ? y + o : y; }
  var SMALL = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
  function isPrime(n) { // Miller-Rabin, first 12 prime bases: deterministic below 3.3e24 (every generated prime here)
    if (n < 2n) return false;
    for (var i = 0; i < SMALL.length; i++) { if (n === SMALL[i]) return true; if (n % SMALL[i] === 0n) return false; }
    var d = n - 1n, r = 0; while (!(d & 1n)) { d >>= 1n; r++; }
    outer: for (var j = 0; j < SMALL.length; j++) {
      var x = modPow(SMALL[j], d, n);
      if (x === 1n || x === n - 1n) continue;
      for (var k = 1; k < r; k++) { x = x * x % n; if (x === n - 1n) continue outer; }
      return false;
    }
    return true;
  }
  function sieve(lim) { var a = [], s = new Uint8Array(lim + 1); for (var i = 2; i <= lim; i++) if (!s[i]) { a.push(i); for (var j = i * i; j <= lim; j += i) s[j] = 1; } return a; }
  var secureRand = function () { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function randomPrime(k, rnd) {
    for (;;) {
      var s = String(1 + Math.floor(rnd() * 9)); for (var i = 1; i < k; i++) s += Math.floor(rnd() * 10);
      var p = B(s) | 1n;
      while (p.toString().length === k) { if (isPrime(p)) return p; p += 2n; }
    }
  }
  function isqrt(n) { if (n < 2n) return n; var x = B(Math.floor(Math.sqrt(Number(n)))); while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; }
  function blockSize(n) { var k = 1; while (27n ** B(k + 1) < n) k++; return k; }
  function encode(text, k) { var out = []; for (var i = 0; i < text.length; i += k) { var m = 0n; for (var j = 0; j < k; j++) m = m * 27n + B(Math.max(0, ALPH.indexOf(text[i + j] || " "))); out.push(m); } return out; }
  function decode(blocks, k) { return blocks.map(function (m) { var s = ""; for (var j = 0; j < k; j++) { s = ALPH[Number(m % 27n)] + s; m /= 27n; } return s; }).join("").trim(); }
  function makeRsa(p, q, msg) {
    var n = p * q, phi = (p - 1n) * (q - 1n);
    var e = [65537n, 257n, 17n, 5n, 3n].filter(function (x) { return x < phi && gcd(x, phi) === 1n; })[0];
    var k = blockSize(n);
    return { n: n, p: p, q: q, e: e, phi: phi, k: k, msg: msg, cipher: encode(msg, k).map(function (m) { return modPow(m, e, n); }) };
  }

  // ---------- helpers ----------
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var fmt = function (x) { return Math.round(x).toLocaleString("en-IE"); };
  var clock = function (ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HUES = ["#5B7CFF", "#34D399", "#FFB86B", "#A78BFA", "#F472B6", "#22D3EE", "#A3E635", "#FB7185"];
  var PR = sieve(100);
  function hue(p) { var i = PR.indexOf(Number(p)); if (i < 0) i = Number(B(p) % 8n); return HUES[i % HUES.length]; }
  function humanTime(sec) {
    if (!isFinite(sec)) return "forever";
    if (Math.log10(sec) > 9.5) return "about 10^" + Math.round(Math.log10(sec) - 7.499) + " years";
    var u = [[31557600, "years"], [86400, "days"], [3600, "hours"], [60, "minutes"], [1, "seconds"]];
    for (var i = 0; i < u.length; i++) if (sec >= u[i][0]) return "about " + fmt(sec / u[i][0]) + " " + u[i][1];
    return "under a second";
  }
  function sliced(step, tick, stopped) { (function go() { if (stopped()) return; var t0 = performance.now(), done = false; while (!done && performance.now() - t0 < 28) done = step(); tick(); if (!done) setTimeout(go, 0); })(); }
  var store = {
    get: function () { try { return JSON.parse(localStorage.getItem("breakrsa") || "{}"); } catch (e) { return {}; } },
    set: function (o) { try { localStorage.setItem("breakrsa", JSON.stringify(o)); } catch (e) {} }
  };

  // ---------- sound (synthesised with Web Audio; starts only after a tap) ----------
  var snd = { ctx: null, on: store.get().mute !== true };
  function tone(freqs, dur, type, gain, slide) {
    if (!snd.on) return;
    try {
      snd.ctx = snd.ctx || new (window.AudioContext || window.webkitAudioContext)();
      var c = snd.ctx, t = c.currentTime;
      freqs.forEach(function (f, i) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || "sine"; o.frequency.setValueAtTime(f, t + i * 0.07);
        if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + i * 0.07 + dur);
        g.gain.setValueAtTime(0.0001, t + i * 0.07); g.gain.exponentialRampToValueAtTime(gain || 0.15, t + i * 0.07 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + dur);
        o.connect(g).connect(c.destination); o.start(t + i * 0.07); o.stop(t + i * 0.07 + dur + 0.05);
      });
    } catch (e) {}
  }
  var sfx = {
    tick: function () { tone([2400], 0.03, "square", 0.03); },
    throw: function () { tone([300], 0.18, "sine", 0.06, 3); },
    miss: function () { tone([110], 0.25, "sine", 0.25, 0.5); },
    crack: function () { tone([1568, 2349, 3136], 0.5, "triangle", 0.09); tone([70], 0.3, "sine", 0.3, 0.6); },
    win: function () { tone([523, 659, 784, 1047], 0.6, "triangle", 0.1); },
    hint: function () { tone([880, 1320], 0.25, "sine", 0.06); }
  };
  var buzz = function (ms) { var ua = navigator.userActivation; if (navigator.vibrate && (!ua || ua.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) {} }; // haptics only after a real tap

  // ---------- levels ----------
  var LEVELS = [
    { title: "Atoms", kind: "composite", intro: "Every whole number is built from primes, like a crystal made of atoms. Throw prime atoms to break this one down completely.", tray: 13 },
    { title: "The first lock", kind: "rsa", digits: 2, msg: "HELLO", tools: ["hint"], intro: "This lock is an RSA public key: two secret primes multiplied together. Find one and the message opens." },
    { title: "Too many atoms", kind: "rsa", digits: 3, msg: "PRIME TIME", tools: ["hint", "scan"], intro: "Three-digit primes. You could throw for a while… or build a machine. Try the Scanner." },
    { title: "The machine age", kind: "rsa", digits: 6, msg: "EASY ONE WAY", tools: ["scan"], trayless: true, intro: "Six-digit primes. No tray: only the machine is fast enough. Watch how much of the search it needs." },
    { title: "Work smarter", kind: "rsa", digits: 9, msg: "WORK SMARTER", tools: ["rho"], trayless: true, intro: "Brute force would need up to a billion tries here. Pollard's rho (1975) takes a cleverer path." },
    { title: "The wall", kind: "rsa", digits: 20, msg: "PATIENCE", tools: ["rho"], trayless: true, intro: "Forty digits. Even the clever algorithm slows to a crawl. Start it and read the estimate. You can skip this level." },
    { title: "RSA-2048", kind: "final", intro: "The real thing: the RSA-2048 challenge number, 617 digits. Nobody has publicly broken it." }
  ];
  function dailyInfo() {
    var d = new Date(), key = d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
    var num = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(2026, 10, 30)) / 864e5) + 1; // #1 = 30 Nov 2026 (UTC)
    var seed = 0; for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
    return { key: key, num: Math.max(1, num), rnd: mulberry(seed) };
  }

  window.islands = window.islands || {};
  window.islands.rsa = function (box) {
    var card = box.closest(".sandbox-card"), st = window.sandboxState;
    var save = store.get(); save.stars = save.stars || {}; save.daily = save.daily || {};
    var mode = st && st.get("mode") === "daily" ? "daily" : "campaign";
    var level = Math.min(LEVELS.length - 1, Math.max(0, (parseInt(st && st.get("level"), 10) || 1) - 1));
    var G = null, run = { stop: true };

    box.innerHTML =
      '<div class="br">' +
      '<div class="br-top"><div class="br-modes" role="group" aria-label="Game mode"><button type="button" data-mode="campaign">Campaign</button><button type="button" data-mode="daily">Daily lock</button></div>' +
      '<div class="br-hud" aria-live="off"><span data-h="throws">0 throws</span><span data-h="time">0:00</span></div>' +
      '<button type="button" class="br-mute" aria-label="Sound"></button></div>' +
      '<ol class="br-map" aria-label="Levels"></ol>' +
      '<div class="br-stage"><canvas class="br-fx" aria-hidden="true"></canvas>' +
      '<p class="br-title"></p><p class="br-intro"></p>' +
      '<div class="br-lockwrap"><div class="br-lock" aria-hidden="true"></div><div class="br-n" aria-live="polite"></div></div>' +
      '<div class="br-found" aria-label="Atoms found"></div>' +
      '<div class="br-cipher"></div>' +
      '<div class="br-toast" role="status" aria-live="polite"></div></div>' +
      '<div class="br-trayzone"><p class="br-sqrt"></p><div class="br-tray"></div>' +
      '<form class="br-type"><label for="br-num">Or type a number to throw</label><input id="br-num" inputmode="numeric" autocomplete="off"><button type="submit">Throw</button></form></div>' +
      '<div class="br-tools"></div><div class="br-panel" hidden></div>' +
      '<div class="br-win" hidden role="dialog" aria-modal="false" aria-labelledby="br-win-h"></div>' +
      "</div>";
    var root = $(".br", box), stage = $(".br-stage", root), lockEl = $(".br-lock", root), nEl = $(".br-n", root), toast = $(".br-toast", root);
    var tray = $(".br-tray", root), tools = $(".br-tools", root), panel = $(".br-panel", root), win = $(".br-win", root), found = $(".br-found", root);
    var mute = $(".br-mute", root);
    function paintMute() { mute.textContent = snd.on ? "Sound on" : "Sound off"; mute.setAttribute("aria-pressed", String(snd.on)); }
    mute.addEventListener("click", function () { snd.on = !snd.on; save.mute = !snd.on; store.set(save); paintMute(); });
    paintMute();
    Array.prototype.forEach.call(root.querySelectorAll("[data-mode]"), function (b) { b.addEventListener("click", function () { mode = b.dataset.mode; if (st) st.set("mode", mode); start(); }); });

    // ---------- particles ----------
    var fx = $(".br-fx", root), ctx = fx.getContext("2d"), parts = [], raf = 0;
    function burst(x, y, colour, n) {
      if (reduced) return;
      var r = stage.getBoundingClientRect(); fx.width = r.width; fx.height = r.height;
      for (var i = 0; i < (n || 40); i++) { var a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 7; parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, life: 1, c: colour }); }
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function loop() {
      ctx.clearRect(0, 0, fx.width, fx.height);
      parts = parts.filter(function (p) { return p.life > 0; });
      parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.18; p.vx *= 0.98; p.life -= 0.018; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, 7); ctx.fill(); });
      ctx.globalAlpha = 1;
      raf = parts.length ? requestAnimationFrame(loop) : 0;
    }
    function lockCentre() { var a = lockEl.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: a.left - s.left + a.width / 2, y: a.top - s.top + a.height / 2 }; }

    // ---------- the lock crystal ----------
    function drawLock(label, tint) {
      var small = label.length > 6;
      lockEl.innerHTML = '<svg viewBox="0 0 120 120"><defs><linearGradient id="brg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".45" stop-color="' + tint + '" stop-opacity=".6"/><stop offset="1" stop-color="#0B1030"/></linearGradient></defs>' +
        '<g class="br-dial"><circle cx="60" cy="60" r="57" fill="none" stroke="rgba(169,184,255,.25)" stroke-width="1" stroke-dasharray="2 4"/></g>' +
        '<g class="br-half br-left"><clipPath id="brl"><rect x="0" y="0" width="60" height="120"/></clipPath><g clip-path="url(#brl)"><polygon points="60,8 105,34 105,86 60,112 15,86 15,34" fill="url(#brg)" stroke="' + tint + '" stroke-width="1.5"/><polyline points="15,34 60,60 105,34" fill="none" stroke="rgba(255,255,255,.25)"/></g></g>' +
        '<g class="br-half br-right"><clipPath id="brr"><rect x="60" y="0" width="60" height="120"/></clipPath><g clip-path="url(#brr)"><polygon points="60,8 105,34 105,86 60,112 15,86 15,34" fill="url(#brg)" stroke="' + tint + '" stroke-width="1.5"/><polyline points="15,34 60,60 105,34" fill="none" stroke="rgba(255,255,255,.25)"/><line x1="60" y1="60" x2="60" y2="112" stroke="rgba(255,255,255,.2)"/></g></g>' +
        (small ? "" : '<text x="60" y="68" text-anchor="middle" class="br-lockn">' + esc(label) + "</text>") + "</svg>";
      lockEl.style.setProperty("--tint", tint);
      lockEl.className = "br-lock";
    }
    function shake() { lockEl.classList.remove("br-shake"); void lockEl.offsetWidth; lockEl.classList.add("br-shake"); }
    function crack(colour) { lockEl.classList.add("br-crack"); var c = lockCentre(); burst(c.x, c.y, colour, 70); burst(c.x, c.y, "#ffffff", 30); }
    function say(html, cls) { toast.innerHTML = html; toast.className = "br-toast " + (cls || ""); }

    // ---------- HUD ----------
    function hud() {
      $('[data-h="throws"]', root).textContent = G ? G.throws + (G.throws === 1 ? " throw" : " throws") + (G.hints ? " · " + G.hints + " hint" + (G.hints > 1 ? "s" : "") : "") : "";
    }
    setInterval(function () { if (G && G.t0 && !G.done) $('[data-h="time"]', root).textContent = clock(performance.now() - G.t0); }, 250);
    function startClock() { if (G && !G.t0) G.t0 = performance.now(); }

    function map() {
      var ol = $(".br-map", root);
      ol.hidden = mode !== "campaign";
      ol.innerHTML = LEVELS.map(function (L, i) {
        var s = save.stars[i] || 0;
        return '<li><button type="button" data-l="' + i + '"' + (i === level ? ' aria-current="step"' : "") + ' aria-label="Level ' + (i + 1) + ": " + esc(L.title) + (s ? ", " + s + " stars" : "") + '"><b>' + (i + 1) + "</b><small>" + "★★★".slice(0, s) + "<i>" + "★★★".slice(0, 3 - s) + "</i></small></button></li>";
      }).join("");
      Array.prototype.forEach.call(ol.querySelectorAll("[data-l]"), function (b) { b.addEventListener("click", function () { level = +b.dataset.l; if (st) st.set("level", String(level + 1)); start(); }); });
      Array.prototype.forEach.call(root.querySelectorAll("[data-mode]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === mode)); });
    }

    // ---------- start a level / the daily lock ----------
    function start() {
      run.stop = true; run = { stop: false };
      win.hidden = true; panel.hidden = true; panel.innerHTML = ""; found.innerHTML = ""; say("");
      $('[data-h="time"]', root).textContent = "0:00";
      map();
      var L, rsa = null;
      if (mode === "daily") {
        var D = dailyInfo(), primes = PR.filter(function (p) { return p > 20; }), a = 0, b = 0;
        while (a === b) { a = primes[Math.floor(D.rnd() * primes.length)]; b = primes[Math.floor(D.rnd() * primes.length)]; }
        L = { title: "Daily lock #" + D.num, kind: "rsa", tools: ["hint"], intro: "Same lock for everyone today (" + D.key + ", UTC). Fewest throws wins. Share your result.", daily: D };
        rsa = makeRsa(B(a), B(b), WORDS[Math.floor(D.rnd() * WORDS.length)]);
      } else {
        L = LEVELS[level];
        if (L.kind === "rsa") { var p, q; do { p = randomPrime(L.digits, secureRand); q = randomPrime(L.digits, secureRand); } while (p === q); rsa = makeRsa(p, q, L.msg); }
      }
      G = { L: L, rsa: rsa, throws: 0, hints: 0, misses: 0, log: [], t0: 0, done: false, tried: {} };
      $(".br-title", root).textContent = (mode === "daily" ? "" : "Level " + (level + 1) + " · ") + L.title;
      $(".br-intro", root).textContent = L.intro;
      hud();
      if (L.kind === "final") return startFinal();
      if (L.kind === "composite") {
        var pool = [60, 84, 90, 126, 132, 150, 180, 210, 252, 330, 390, 462];
        G.cur = B(pool[Math.floor(secureRand() * pool.length)]); G.orig = G.cur;
        drawLock(G.cur.toString(), "#5B7CFF");
        nEl.innerHTML = "";
        $(".br-cipher", root).innerHTML = "";
      } else {
        G.cur = rsa.n;
        drawLock(rsa.n.toString(), "#5B7CFF");
        var digits = rsa.n.toString().length;
        nEl.innerHTML = digits > 6 ? '<span class="br-big">' + rsa.n + "</span><small>" + digits + "-digit lock · public key e = " + rsa.e + "</small>" : "<small>public key: n = " + rsa.n + ", e = " + rsa.e + "</small>";
        $(".br-cipher", root).innerHTML = '<span class="br-k">Secret message</span> <span class="br-c">' + rsa.cipher.join(" · ") + "</span>";
      }
      buildTray(L);
      buildTools(L);
    }

    function buildTray(L) {
      var zone = $(".br-trayzone", root);
      zone.hidden = !!L.trayless;
      if (L.trayless) return;
      var lim = L.kind === "composite" ? L.tray : Math.min(1000, Number(isqrt(G.cur)) + 40);
      var root2 = Number(isqrt(G.cur));
      $(".br-sqrt", root).innerHTML = L.kind === "composite" ? "Prime atoms: tap one to throw it." : "√n ≈ <b>" + root2 + "</b>. The smaller prime can't be bigger than that, so atoms past the line are dimmed.";
      tray.innerHTML = sieve(lim).map(function (p) {
        var beyond = L.kind !== "composite" && p > root2;
        return '<button type="button" class="br-atom' + (beyond ? " br-beyond" : "") + '" data-p="' + p + '" style="--h:' + hue(p) + '" aria-label="Throw ' + p + '">' + p + "</button>";
      }).join("");
      var line = tray.querySelector(".br-beyond"); if (line) line.insertAdjacentHTML("beforebegin", '<span class="br-line" aria-hidden="true"></span>');
      Array.prototype.forEach.call(tray.querySelectorAll(".br-atom"), function (b) { b.addEventListener("click", function () { throwAt(B(b.dataset.p), b); }); });
      var form = $(".br-type", root);
      form.hidden = L.kind === "composite";
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var raw = $("#br-num", root).value.replace(/[^0-9]/g, "");
        if (!raw || B(raw) < 2n) return say("Type a whole number above 1.", "bad");
        throwAt(B(raw), null);
        $("#br-num", root).value = "";
      };
    }

    // ---------- throwing ----------
    function fly(from, colour, label, done) {
      if (reduced || !from) return done();
      var a = from.getBoundingClientRect(), s = stage.getBoundingClientRect(), c = lockCentre();
      var orb = document.createElement("span");
      orb.className = "br-atom br-flying"; orb.textContent = label; orb.style.setProperty("--h", colour);
      orb.style.left = a.left - s.left + "px"; orb.style.top = a.top - s.top + "px";
      stage.appendChild(orb);
      sfx.throw();
      var dx = c.x - (a.left - s.left + a.width / 2), dy = c.y - (a.top - s.top + a.height / 2);
      var an = orb.animate([{ transform: "translate(0,0) scale(1)" }, { transform: "translate(" + dx * 0.5 + "px," + (dy * 0.5 - 80) + "px) scale(1.4)" }, { transform: "translate(" + dx + "px," + dy + "px) scale(.6)" }], { duration: 420, easing: "cubic-bezier(.3,0,.6,1)" });
      an.onfinish = function () { orb.remove(); done(); };
    }

    function throwAt(p, btn) {
      if (!G || G.done || G.busy) return;
      var key = p.toString();
      if (G.tried[key]) return say(key + " already tried: remainder " + G.tried[key] + ".", "bad");
      startClock(); G.busy = true;
      fly(btn, hue(p), key, function () {
        G.busy = false; G.throws++;
        var r = G.cur % p;
        if (r === 0n && p > 1n && p < G.cur) hit(p, btn);
        else if (p >= G.cur) { G.misses++; G.log.push(0); shake(); sfx.miss(); buzz(12); say(key + " is not smaller than " + G.cur + ". The factor must be.", "bad"); }
        else miss(p, r, btn);
        hud();
      });
    }
    function miss(p, r, btn) {
      G.misses++; G.log.push(0); G.tried[p.toString()] = r.toString();
      shake(); sfx.miss(); buzz(12);
      say(G.cur + " ÷ " + p + " leaves remainder <b>" + r + "</b>. Not a factor.", "bad");
      if (btn) { btn.classList.add("br-tried"); btn.setAttribute("aria-label", p + ": tried, remainder " + r); btn.disabled = true; }
    }
    function hit(p, btn) {
      G.log.push(1);
      sfx.crack(); buzz([20, 40, 30]);
      crack(hue(p));
      if (btn && G.L.kind !== "composite") btn.classList.add("br-hit");
      found.insertAdjacentHTML("beforeend", '<span class="br-atom br-static" style="--h:' + hue(p) + '">' + p + "</span>");
      var rest = G.cur / p;
      if (G.L.kind === "composite") {
        G.cur = rest;
        say(p + " fits. " + (rest > 1n ? "What's left: " + rest + "." : ""), "good");
        setTimeout(function () {
          if (rest === 1n || isPrime(rest)) {
            if (rest > 1n) found.insertAdjacentHTML("beforeend", '<span class="br-atom br-static" style="--h:' + hue(rest) + '">' + rest + "</span>");
            return finish();
          }
          drawLock(rest.toString(), "#5B7CFF");
          Array.prototype.forEach.call(tray.querySelectorAll(".br-tried"), function (b) { b.classList.remove("br-tried"); b.disabled = false; b.setAttribute("aria-label", "Throw " + b.dataset.p); });
          G.tried = {};
        }, reduced ? 50 : 650);
      } else {
        found.insertAdjacentHTML("beforeend", '<span class="br-atom br-static" style="--h:' + hue(rest) + '">' + rest + "</span>");
        setTimeout(finish, reduced ? 50 : 700);
      }
    }

    // ---------- tools ----------
    function buildTools(L) {
      tools.innerHTML = "";
      (L.tools || []).forEach(function (t) {
        var b = document.createElement("button"); b.type = "button";
        b.textContent = { hint: "Hint", scan: "Scanner", rho: "Pollard's rho" }[t];
        b.className = "br-tool"; b.dataset.tool = t;
        b.addEventListener("click", function () { ({ hint: hint, scan: scan, rho: rho })[t](b); });
        tools.appendChild(b);
      });
    }
    function hint() {
      if (!G || G.done) return;
      startClock(); G.hints++; hud(); sfx.hint();
      var n = G.cur, ds = n.toString().split("").reduce(function (a, c) { return a + +c; }, 0);
      var tips = [
        n % 2n ? "n is odd, so 2 is not a factor. Every factor here is odd." : "n is even, so 2 divides it.",
        "Digit sum of n is " + ds + (ds % 3 ? ", not a multiple of 3, so 3 is not a factor." : ", a multiple of 3, so 3 divides n."),
        /[05]$/.test(n.toString()) ? "n ends in " + n.toString().slice(-1) + ", so 5 divides it." : "n doesn't end in 0 or 5, so 5 is not a factor.",
        "The two primes are close in size, so start near √n ≈ " + isqrt(n) + " and work down."
      ];
      var tip = tips[Math.min(G.hints - 1, tips.length - 1)];
      say("Hint: " + tip, "hint");
      [2n, 3n, 5n].forEach(function (s, i) { if (G.hints > i && n % s) { var b = tray.querySelector('[data-p="' + s + '"]'); if (b && !b.disabled) { b.classList.add("br-tried"); b.disabled = true; } } });
    }

    function scan(btn) {
      if (!G || G.done) return;
      startClock(); btn.disabled = true;
      var n = G.cur, root2 = isqrt(n), small = n <= B(Number.MAX_SAFE_INTEGER), N = Number(n), R = Number(root2);
      var c = 3, count = 0, t0 = performance.now(), atoms = tray.querySelectorAll(".br-atom"), visual = !G.L.trayless;
      panel.hidden = false;
      panel.innerHTML = '<p class="br-k">Scanner: trial division, testing 3, 5, 7, 9… up to √n ≈ ' + fmt(R) + '</p><div class="br-bar"><i></i></div><p class="br-live"></p>';
      var bar = $(".br-bar i", panel), live = $(".br-live", panel), hitP = null, idx = 0;
      if (visual) {
        // Visible mode: throw tray atoms in order, fast, so you watch the search.
        var list = Array.prototype.filter.call(atoms, function (a) { return !a.disabled; });
        (function step() {
          if (run.stop || G.done) return;
          var a = list[idx++];
          if (!a) return;
          var p = B(a.dataset.p); G.throws++; count++; hud(); sfx.tick();
          a.classList.add("br-scan"); setTimeout(function () { a.classList.remove("br-scan"); }, 160);
          a.scrollIntoView({ block: "nearest", inline: "center" });
          bar.style.width = Math.min(100, (Number(p) / R) * 100) + "%";
          live.textContent = fmt(count) + " atoms thrown · now " + p;
          if (n % p === 0n) return hit(p, a);
          G.log.push(0); G.tried[p.toString()] = (n % p).toString(); a.classList.add("br-tried"); a.disabled = true;
          setTimeout(step, Math.max(25, 140 - idx * 6));
        })();
        return;
      }
      sliced(function () {
        for (var i = 0; i < 20000; i++, c += 2) { count++; if (small ? N % c === 0 : n % B(c) === 0n) { hitP = B(c); return true; } }
        return false;
      }, function () {
        var secs = (performance.now() - t0) / 1000;
        bar.style.width = Math.min(100, (c / R) * 100) + "%";
        live.textContent = fmt(count) + " divisions" + (secs > 0.2 ? " · " + fmt(count / secs) + " per second" : "") + " · searched " + ((c / R) * 100).toFixed(1) + "% of the way to √n";
        if (hitP) { G.throws = count; G.unit = "divisions"; hud(); hit(hitP, null); }
      }, function () { return run.stop || G.done; });
    }

    function rho(btn) {
      if (!G || G.done) return;
      startClock(); btn.disabled = true;
      var n = G.cur, c = 1n, x = 2n, y = 2n, acc = 1n, i = 0, count = 0, t0 = performance.now(), hitP = null;
      var expected = Math.sqrt(Math.PI * Math.sqrt(Number(n)) / 2); // ≈ steps needed for the smaller prime p ≤ √n (rough upper estimate)
      panel.hidden = false;
      panel.innerHTML = '<p class="br-k">Pollard\'s rho: a pseudo-random walk x → x² + c (mod n). Modulo the hidden prime p it must eventually loop back on itself, a shape like the Greek letter ρ, and the loop gives p away.</p>' +
        '<canvas class="br-rho" width="320" height="320" aria-label="Plot of the random walk"></canvas><p class="br-live"></p><p class="br-k br-eta"></p>';
      var cv = $(".br-rho", panel), g = cv.getContext("2d"), live = $(".br-live", panel), eta = $(".br-eta", panel), last = null, drawn = 0;
      g.fillStyle = "#05060A"; g.fillRect(0, 0, 320, 320);
      var nF = Number(n);
      function plot(v) { // angle from the walk's value, radius from its step: a growing spiral of the walk
        var a = (Number(v % 100000n) / 100000) * Math.PI * 2, r = 30 + Math.min(125, Math.sqrt(drawn) * 2.2);
        var px = 160 + Math.cos(a) * r, py = 160 + Math.sin(a) * r;
        if (last) { g.strokeStyle = "hsla(" + (200 + drawn % 120) + ",80%,65%,.35)"; g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(px, py); g.stroke(); }
        last = [px, py]; drawn++;
      }
      sliced(function () {
        for (var j = 0; j < 4000; j++) {
          x = (x * x + c) % n; y = (y * y + c) % n; y = (y * y + c) % n;
          acc = acc * (x > y ? x - y : y - x) % n; count++;
          if (count % 97 === 0 && drawn < 4000) plot(x);
          if (++i % 64 === 0) {
            var d = gcd(acc, n);
            if (d === n) { c += 1n; x = y = 2n; acc = 1n; }
            else if (d > 1n) { hitP = d; return true; }
          }
        }
        return false;
      }, function () {
        var secs = (performance.now() - t0) / 1000, rate = count / Math.max(secs, 1e-3);
        live.textContent = fmt(count) + " steps" + (secs > 0.2 ? " · " + fmt(rate) + " per second" : "") + " · " + secs.toFixed(1) + " s";
        if (secs > 1.5 && !hitP) eta.textContent = "Estimated total on this device: " + humanTime(expected / rate) + " (rough). You can skip this level.";
        if (hitP) { g.fillStyle = "rgba(52,211,153,.9)"; g.beginPath(); g.arc(last[0], last[1], 8, 0, 7); g.fill(); G.throws = count; G.unit = "steps"; hud(); hit(hitP, null); }
      }, function () { return run.stop || G.done; });
      if (G.L.title === "The wall") tools.insertAdjacentHTML("beforeend", '<button type="button" class="br-tool" data-skip>Skip to the final level</button>');
      var sk = tools.querySelector("[data-skip]"); if (sk) sk.addEventListener("click", function () { level = LEVELS.length - 1; if (st) st.set("level", String(level + 1)); start(); });
    }

    // ---------- win ----------
    function stars() {
      if (G.L.kind === "rsa" && G.L.tools && G.L.tools[0] !== "hint") return 3; // machine levels: completing is the point
      var cost = G.misses + G.hints;
      return cost <= 2 ? 3 : cost <= 5 ? 2 : 1;
    }
    function finish() {
      G.done = true; sfx.win();
      var ms = G.t0 ? performance.now() - G.t0 : 0, s = stars(), R = G.rsa;
      if (mode === "campaign") { save.stars[level] = Math.max(save.stars[level] || 0, s); store.set(save); map(); }
      var plain = R ? decode(R.cipher.map(function (c) { return modPow(c, modInv(R.e, R.phi), R.n); }), R.k) : "";
      var dRes = null;
      if (mode === "daily") { dRes = { throws: G.throws, hints: G.hints, ms: ms, log: G.log.slice(0, 24) }; if (!save.daily[G.L.daily.key]) { save.daily[G.L.daily.key] = dRes; store.set(save); } }
      var d = R ? modInv(R.e, R.phi) : 0n;
      var maths = R ? '<details><summary>Show the maths</summary><p class="br-mono">n = ' + R.p + " × " + R.q + "<br>φ(n) = (p − 1)(q − 1) = " + R.phi + "<br>d = e⁻¹ mod φ(n) = " + d + "<br>message block = c<sup>d</sup> mod n, read as letters (A = 1 … Z = 26, space = 0)</p></details>" : "";
      win.innerHTML = '<p class="br-k">Unlocked</p><h3 id="br-win-h">' + (R ? '<span class="br-plain"></span>' : "Broken into atoms: " + esc(G.orig + " = " + Array.prototype.map.call(found.children, function (e) { return e.textContent; }).join(" × "))) + "</h3>" +
        '<p class="br-stars" aria-label="' + s + ' stars">' + "★★★".slice(0, s) + '<span>' + "☆☆☆".slice(0, 3 - s) + "</span></p>" +
        '<p class="br-k">' + fmt(G.throws) + " " + (G.unit || (G.throws === 1 ? "throw" : "throws")) + (G.hints ? " · " + G.hints + (G.hints === 1 ? " hint" : " hints") : "") + (ms ? " · " + clock(ms) : "") + "</p>" + maths +
        '<p class="br-actions">' + (mode === "daily" ? '<button type="button" data-share>Share result</button>' : level < LEVELS.length - 1 ? '<button type="button" data-next>Next level</button>' : "") + '<button type="button" data-again>' + (mode === "daily" ? "Practise with a random lock" : "Play again") + "</button></p>";
      win.hidden = false;
      if (R) { // typewriter decrypt
        var out = $(".br-plain", win), i = 0, scr = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&";
        (function type() { if (i > plain.length) return; out.textContent = plain.slice(0, i) + (i < plain.length ? scr[Math.floor(Math.random() * scr.length)] : ""); i++; setTimeout(type, reduced ? 0 : 60); })();
      }
      var nx = $("[data-next]", win); if (nx) { nx.addEventListener("click", function () { level++; if (st) st.set("level", String(level + 1)); start(); }); nx.focus(); }
      $("[data-again]", win).addEventListener("click", function () { if (mode === "daily") { mode = "campaign"; level = 1; if (st) st.set("mode", "campaign"); } start(); });
      var sh = $("[data-share]", win);
      if (sh) { sh.focus(); sh.addEventListener("click", function () {
        var r = save.daily[G.L.daily.key] || dRes;
        var text = "BREAK RSA · Daily lock #" + G.L.daily.num + "\n🔓 " + r.throws + (r.throws === 1 ? " throw" : " throws") + (r.hints ? " · " + r.hints + (r.hints === 1 ? " hint" : " hints") : "") + " · " + clock(r.ms) + "\n" + r.log.map(function (x) { return x ? "🟩" : "🟥"; }).join("") + "\nhttps://malavnaik.com/labs/rsa/?mode=daily";
        if (navigator.share) navigator.share({ text: text }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { sh.textContent = "Copied to clipboard"; });
      }); }
    }

    // ---------- final level: the real RSA-2048 ----------
    function startFinal() {
      $(".br-trayzone", root).hidden = true; $(".br-cipher", root).innerHTML = ""; found.innerHTML = "";
      drawLock("", "#FFB86B");
      lockEl.classList.add("br-vault");
      nEl.innerHTML = '<details class="br-wall"><summary>RSA-2048: 617 digits (show)</summary><p class="br-mono">' + RSA2048 + "</p></details>";
      tools.innerHTML = '<button type="button" class="br-tool" data-brute>Brute force for 10 seconds</button><button type="button" class="br-tool" data-verify>Verify a real record: RSA-896</button>';
      var N = B(RSA2048);
      $("[data-brute]", tools).addEventListener("click", function () {
        var b = this; b.disabled = true; startClock(); panel.hidden = false;
        panel.innerHTML = '<p class="br-k">Trial division against RSA-2048, on your device</p><div class="br-bar"><i style="width:0.4%"></i></div><p class="br-live"></p><p class="br-verdict" role="status"></p>';
        var live = $(".br-live", panel), verdict = $(".br-verdict", panel), c = 3n, count = 0, t0 = performance.now(), my = run;
        sliced(function () { for (var i = 0; i < 2000; i++, c += 2n) { count++; if (N % c === 0n) return true; } return performance.now() - t0 > 10000; }, function () {
          var secs = (performance.now() - t0) / 1000, rate = count / Math.max(secs, 1e-3);
          var log10Done = Math.log10(Math.max(1, count)), log10All = (RSA2048.length - 1) / 2 + Math.log10(Number("0." + RSA2048.slice(0, 15)) * 10) / 2 - Math.log10(2);
          live.textContent = fmt(count) + " divisions · " + fmt(rate) + " per second · progress: 10^" + (log10Done - log10All).toFixed(0) + " of the search";
          shake(); if (count % 20000 < 2000) sfx.tick();
          if (secs > 10) {
            var yrs = log10All - Math.log10(rate) - Math.log10(31557600);
            verdict.innerHTML = "No factor. At this speed, finishing would take <b>about 10^" + Math.round(yrs) + " years</b>. The universe is about 1.4 × 10^10 years old. The best real method, the General Number Field Sieve, is enormously faster than this, and RSA-2048 is still out of reach.";
            b.disabled = false; b.textContent = "Try again";
          }
        }, function () { return my.stop; });
      });
      $("[data-verify]", tools).addEventListener("click", function () {
        startClock();
        var t0 = performance.now(), ok = B(RSA896.p) * B(RSA896.q) === B(RSA896.n), ms = performance.now() - t0;
        var c = lockCentre(); burst(c.x, c.y, ok ? "#34D399" : "#F87171", 90); (ok ? sfx.win : sfx.miss)();
        panel.hidden = false;
        panel.innerHTML = '<p class="br-k">RSA-896: the two primes published on 19 September 2026</p><p class="br-mono br-small">p = ' + RSA896.p + "<br><br>q = " + RSA896.q + "</p>" +
          '<p class="' + (ok ? "br-good" : "br-bad") + '"><b>' + (ok ? "p × q equals RSA-896, digit for digit." : "Mismatch.") + "</b> Checked in " + (ms < 1 ? "under a millisecond" : ms.toFixed(1) + " ms") + ". Finding those primes took tens of GPU-years. That gap, easy to check and hard to find, is what keeps RSA safe. <a href=\"https://saweis.net/posts/rsa-896.html\">Source</a></p>";
      });
    }

    if (st && !card.querySelector(".share")) card.appendChild(st.link(card));
    start();
  };
})();
