// BREAK RSA (labs/rsa/): a puzzle game about why RSA works. Loaded as an island when it scrolls into view.
// Concept: primes are atoms; a composite number is a crystal made of them. Throw prime atoms at the lock: the right one
// cracks it. All maths is exact (BigInt) and runs in the visitor's browser: fresh primes, real textbook-RSA encryption,
// real remainders, and speeds measured on the visitor's device. Nothing is sent anywhere. Progress is kept in this
// browser only (localStorage), and the level in the address (?level=N, ?mode=daily|blitz) so a view can be shared.
// Arcade layer: a title screen, full-screen play (Esc or Back leaves), Blitz (60 s, combos, fever), XP ranks,
// achievements, a synthesised synthwave music loop and canvas effects. All of it is visual; the rules above are unchanged.
(function () {
  var SELF = (document.currentScript && document.currentScript.src) || ""; // to find rsa-lanka3d.js next to this file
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
  var each = function (sel, fn, r) { Array.prototype.forEach.call(r.querySelectorAll(sel), fn); };
  var ymd = function (d) { return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); };

  // ---------- sound and music (synthesised with Web Audio; starts only after a tap) ----------
  var snd = { ctx: null, on: store.get().mute !== true };
  // Phones. iPhones mute web audio while the side switch is on silent unless the page asks to be treated as media
  // ("playback"): the Audio Session API does that on Safari 16.4+, a silent looping <audio> element on older iPhones.
  // Phones also pause audio (calls, app switches), so each tap during play wakes it again.
  var keepAlive = null, isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function silentWav() { // half a second of silence as a WAV file, built in memory
    var n = 4000, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = function (o, str) { for (var i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }
  function unlockAudio(playing) {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    try { var c = snd.ctx; if (c) { if (c.state !== "running") c.resume(); var s0 = c.createBufferSource(); s0.buffer = c.createBuffer(1, 1, 22050); s0.connect(c.destination); s0.start(0); } } catch (e) {} // older iPhones unlock only when a sound starts inside the tap
    if (playing && isIOS && !navigator.audioSession) try { if (!keepAlive) { keepAlive = new Audio(silentWav()); keepAlive.loop = true; } if (keepAlive.paused) keepAlive.play().catch(function () {}); } catch (e) {}
  }
  function ac() { // one audio context: a master bus with a soft hall reverb (an impulse made from decaying noise), then a
    // compressor and make-up gain so the mix stays clearly audible on small phone speakers
    try {
      if (!snd.ctx) {
        unlockAudio(false);
        var c = snd.ctx = new (window.AudioContext || window.webkitAudioContext)();
        var comp = c.createDynamicsCompressor(), make = c.createGain();
        comp.threshold.value = -22; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.25; make.gain.value = 1.6;
        comp.connect(make).connect(c.destination);
        snd.bus = c.createGain(); snd.bus.connect(comp);
        var len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
        for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
        var conv = c.createConvolver(), wet = c.createGain(); conv.buffer = ir; wet.gain.value = 0.22;
        snd.bus.connect(conv).connect(wet).connect(comp);
        loadBank(c);
      }
      return snd.ctx;
    } catch (e) { snd.err = e && e.message; return null; }
  }
  function voice(c, f, t, dur, type, gain, slide, dest) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || snd.bus || c.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  function noiseBuf(c) { if (!snd.noise) { snd.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); var d = snd.noise.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return snd.noise; }
  function sweep(c, t, dur, gain, f0, f1) { // air rushing past: band-passed noise whose pitch falls
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf(c); f.type = "bandpass"; f.Q.value = 1.4; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(snd.bus || c.destination); s.start(t); s.stop(t + dur + 0.02);
  }
  // Recorded instruments: the FluidR3_GM soundfont (CC BY 3.0, via MIDI.js Soundfonts; see assets/audio/fluidr3/CREDITS.txt).
  // Loaded once, after the first sound; until they arrive, or if they fail, the code-made sounds play instead.
  var NOTE = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
  var SAMPLES = { strings: ["string_ensemble_1", "D2 A2 D3 Gb3 A3 D4 Gb4 A4"], flute: ["flute", "D5 Gb5 A5 D6"], shehnai: ["shanai", "D4 Gb4 A4 D5"],
    sitar: ["sitar", "D2 D3 A3 D4 A4"], taiko: ["taiko_drum", "D2 A2"], timpani: ["timpani", "D2 A2"], bell: ["tubular_bells", "D5 A5"],
    horn: ["french_horn", "D3 A3"], swell: ["reverse_cymbal", "C4"], shot: ["gunshot", "C3"], breath: ["breath_noise", "C4"] };
  var bank = {}, bankLoading = false;
  function loadBank(c) {
    if (bankLoading || !SELF || !window.fetch) return; bankLoading = true;
    var base = new URL("../audio/fluidr3/", SELF).href;
    Object.keys(SAMPLES).forEach(function (k) {
      bank[k] = [];
      SAMPLES[k][1].split(" ").forEach(function (n) {
        var m = /^([A-G]b?)(\d)$/.exec(n), note = 12 * (+m[2] + 1) + NOTE[m[1]];
        fetch(base + SAMPLES[k][0] + "/" + n + ".mp3").then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(function (a) { return new Promise(function (ok, no) { c.decodeAudioData(a, ok, no); }); })
          .then(function (b) { bank[k].push({ note: note, buf: b }); }).catch(function () {});
      });
    });
  }
  function samp(k, note, t, o) { // play the nearest recorded note, re-pitched; false if that instrument has not loaded yet
    var list = bank[k], c = snd.ctx; if (!list || !list.length || !c || !snd.on) return false;
    o = o || {};
    var best = list[0]; list.forEach(function (x) { if (Math.abs(x.note - note) < Math.abs(best.note - note)) best = x; });
    var src = c.createBufferSource(), g = c.createGain(), rate = Math.pow(2, (note - best.note) / 12), gain = o.gain || 0.5, att = o.att || 0.005;
    var dur = o.dur || best.buf.duration / rate, rel = Math.min(o.rel || 0.3, dur / 2);
    src.buffer = best.buf;
    if (o.bend) { src.playbackRate.setValueAtTime(rate * o.bend[0], t); src.playbackRate.linearRampToValueAtTime(rate, t + o.bend[1]); } else src.playbackRate.value = rate;
    if (o.loop) { src.loop = true; src.loopStart = 0.6; src.loopEnd = best.buf.duration - 0.5; } // the steady middle of a sustained note
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + att); g.gain.setValueAtTime(gain, t + Math.max(att, dur - rel)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(g).connect(o.dest || snd.bus || c.destination); src.start(t); src.stop(t + dur + 0.05);
    return true;
  }
  function noise(c, t, dur, gain, hp, dest) {
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf(c); f.type = "highpass"; f.frequency.value = hp;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur + 0.02);
  }
  function tone(freqs, dur, type, gain, slide) {
    if (!snd.on) return;
    var c = ac(); if (!c) return;
    try { freqs.forEach(function (f, i) { voice(c, f, c.currentTime + i * 0.07, dur, type, gain, slide); }); } catch (e) {}
  }
  var sfx = {
    tick: function () { tone([2400], 0.03, "square", 0.03); },
    throw: function () { // bowstring twang + rush of air
      var c = snd.on && ac(); if (!c) return;
      try { var t = c.currentTime;
        if (!samp("sitar", 38, t, { gain: 0.32, dur: 0.4, rel: 0.3 })) voice(c, 165, t, 0.22, "triangle", 0.12, 0.7);
        if (!samp("breath", 67, t + 0.02, { gain: 0.55, dur: 0.38, rel: 0.3, bend: [1.25, 0.3] })) sweep(c, t + 0.02, 0.34, 0.16, 2600, 450);
      } catch (e) {} },
    miss: function () { tone([110], 0.25, "sine", 0.25, 0.5); },
    crack: function () { var c = snd.on && ac(); if (!(c && samp("bell", 81, c.currentTime, { gain: 0.45 }) && samp("timpani", 38, c.currentTime, { gain: 0.35 }))) bell(); },
    win: function () { var c = snd.on && ac(); if (!(c && samp("horn", 50, c.currentTime, { gain: 0.7, att: 0.3, dur: 2.4, rel: 0.8, bend: [0.94, 0.5] }))) shankh(); }, // the conch, played on a low horn
    hint: function () { tone([880, 1320], 0.25, "sine", 0.06); },
    combo: function (n) { tone([440 * Math.pow(2, Math.min(n, 14) / 12)], 0.12, "square", 0.04); },
    fever: function () { tone([523, 784, 1047, 1568], 0.3, "sawtooth", 0.05); },
    count: function () { tone([660], 0.12, "square", 0.06); },
    go: function () { tone([1320], 0.3, "square", 0.07); tone([55], 0.5, "sine", 0.4, 0.5); },
    timeup: function () { tone([784, 523, 392], 0.35, "triangle", 0.1); },
    rank: function () { tone([523, 659, 784, 1047, 1319], 0.5, "triangle", 0.1); },
    ach: function () { tone([1175, 1568], 0.3, "sine", 0.08); },
    boom: function () { // a head falling: an explosion built from recorded timpani, taiko and a pitched-down crack, plus a rumble
      var c = snd.on && ac(); if (!c) return;
      try { var t = c.currentTime;
        samp("shot", 36, t, { gain: 0.8 }); samp("timpani", 33, t, { gain: 1 }); samp("taiko", 38, t + 0.02, { gain: 0.9 }); samp("timpani", 26, t + 0.12, { gain: 0.8 });
        tone([46], 1.6, "sine", 0.6, 0.4); noise(c, t, 1.4, 0.22, 60, snd.bus); noise(c, t, 0.35, 0.12, 1200, snd.bus);
      } catch (e) {} },
    splash: function () { var c = snd.on && ac(); if (c) try { noise(c, c.currentTime, 0.7, 0.14, 700, snd.bus); noise(c, c.currentTime + 0.05, 1.1, 0.06, 2500, snd.bus); } catch (e) {} }
  };
  function bell() { // temple bell (ghanta): inharmonic partials with long decay
    var c = snd.on && ac(); if (!c) return;
    try { var t = c.currentTime; [1, 2.76, 5.4, 8.9].forEach(function (r, k) { voice(c, 620 * r, t, 1.8 / (k + 1), "sine", 0.1 / (k + 1)); }); voice(c, 80, t, 0.3, "sine", 0.3, 0.6); } catch (e) {}
  }
  function shankh() { // conch: a buzzy tone with slow attack, vibrato and a bandpass "shell"
    var c = snd.on && ac(); if (!c) return;
    try {
      var t = c.currentTime, o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(220, t); o.frequency.linearRampToValueAtTime(233, t + 0.6);
      v.frequency.value = 5; vg.gain.value = 3; v.connect(vg).connect(o.frequency);
      f.type = "bandpass"; f.frequency.value = 880; f.Q.value = 2.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.35); g.gain.setValueAtTime(0.2, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(f).connect(g).connect(snd.bus || c.destination); o.start(t); v.start(t); o.stop(t + 2.3); v.stop(t + 2.3);
    } catch (e) {}
  }
  var buzz = function (ms) { var ua = navigator.userActivation; if (navigator.vibrate && (!ua || ua.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) {} }; // haptics only after a real tap

  // The score, for the whole game: a slow epic in raga Bhairav on D (semitones 0 1 4 5 7 8 11), 72 beats a minute,
  // a 4-bar loop scheduled slightly ahead of the audio clock. Layers: a drone on Sa and Pa, warm string pads that swell,
  // a dhol-like drum (a deep hit with a falling pitch), and a bansuri-like flute that glides between notes, all through
  // the hall reverb. Blitz's fever adds driving eighth-note drums.
  var midi = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  var SA = 38, PADS = [[0, 4, 7], [1, 5, 8], [0, 4, 7], [-1, 4, 7]];
  var FLUTE = [[0, 7, 2], [2, 8, 1], [3, 7, 1], [4, 4, 2.5], [7, 5, 1], [8, 4, 1.5], [9.5, 1, 1], [10.5, 0, 3], [14, -1, 1], [15, 0, 1]]; // [beat, note, beats]
  function pad(c, f, t, dur, gain, dest) { // two detuned saws through a filter that opens and closes: a soft string section
    var g = c.createGain(), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(1300, t + dur * 0.5); lp.frequency.linearRampToValueAtTime(480, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    [-7, 7].forEach(function (ct) { var o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = ct; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); });
    lp.connect(g).connect(dest);
  }
  function drum(c, t, gain, dest) { voice(c, 110, t, 0.5, "sine", gain, 0.45, dest); noise(c, t, 0.08, gain * 0.25, 300, dest); }
  function flute(c, f, t, dur, gain, dest, from) { // breathy, with vibrato that grows, gliding in from the previous note
    var o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(from || f, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.008, t + dur * 0.6); lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.08); g.gain.setValueAtTime(gain, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    noise(c, t, 0.12, gain * 0.15, 2500, dest);
  }
  var music = { on: store.get().music !== false, playing: false, fever: false, bpm: 72, step: 0, next: 0, t0: 0, timer: 0, out: null,
    start: function () {
      if (music.playing || !snd.on || !music.on) return;
      var c = ac(); if (!c) return;
      try {
        if (c.state === "suspended") c.resume();
        music.out = c.createGain(); music.out.gain.value = 0.6; music.out.connect(snd.bus || c.destination);
        music.playing = true; music.step = 0; music.next = music.t0 = c.currentTime + 0.06;
        music.timer = setInterval(schedule, 25);
      } catch (e) { music.playing = false; }
    },
    stop: function () {
      if (!music.playing) return;
      clearInterval(music.timer); music.playing = false;
      var o = music.out, c = snd.ctx;
      try { o.gain.setTargetAtTime(0.0001, c.currentTime, 0.05); setTimeout(function () { o.disconnect(); }, 400); } catch (e) {}
    }
  };
  function schedule() {
    var c = snd.ctx; if (!c || !music.playing) return;
    var e8 = 60 / music.bpm / 2, out = music.out;
    try {
      while (music.next < c.currentTime + 0.15) {
        var s = music.step % 32, bar = s >> 3, loop = Math.floor(music.step / 32), t = music.next;
        var drone = function (n, g) { if (!samp("strings", n, t, { gain: g * 5, att: 2, dur: e8 * 32, rel: 2, loop: true, dest: out })) pad(c, midi(n), t, e8 * 32, g, out); };
        if (s === 0) { drone(SA, 0.05); drone(SA + 7, 0.035); }
        if (s % 8 === 0) PADS[bar].forEach(function (n) { if (!samp("strings", SA + 24 + n, t, { gain: 0.13, att: 0.9, dur: e8 * 8.5, rel: 0.9, loop: true, dest: out })) pad(c, midi(SA + 24 + n), t, e8 * 8.5, 0.028, out); });
        var hit = function (g, n) { if (!samp("taiko", n || 38, t, { gain: g * 1.4, dest: out })) drum(c, t, g, out); };
        if (s % 8 === 0) hit(0.5); else if (s % 8 === 4) hit(0.3, 45); else if (s % 8 === 7) hit(0.16, 45);
        if (music.fever && s % 2 === 1) { hit(0.13, 45); noise(c, t, 0.03, 0.05, 5000, out); }
        if (loop >= 1 && s % 8 === 0) PADS[bar].forEach(function (n, k) { samp("sitar", SA + 12 + n, t + k * e8 * 0.5, { gain: 0.16, dest: out }); }); // sitar arpeggio
        var lead = loop % 4 === 3 ? "shehnai" : "flute", oct = lead === "flute" ? 36 : 24;
        if (loop % 2 === 1) FLUTE.forEach(function (n, k) { if (n[0] * 2 === s) { var pv = FLUTE[(k + FLUTE.length - 1) % FLUTE.length], len = n[2] * e8 * 2;
          if (!samp(lead, SA + oct + n[1], t, { gain: lead === "flute" ? 0.32 : 0.26, att: 0.06, dur: len, rel: 0.25, bend: [Math.pow(2, (pv[1] - n[1]) / 12), 0.12], dest: out }))
            flute(c, midi(SA + 36 + n[1]), t, len, 0.055, out, midi(SA + 36 + pv[1])); } });
        if (s === 0 && loop % 4 === 2 && !samp("bell", 74, t, { gain: 0.18, dest: out })) [1, 2.76, 5.4].forEach(function (r, k) { voice(c, 620 * r, t, 2.2 / (k + 1), "sine", 0.03 / (k + 1), 0, out); }); // a distant temple bell
        music.next += e8; music.step++;
      }
    } catch (e) {}
  }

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
  var BLITZ = [2, 3, 5, 7, 11, 13, 17, 19, 23]; // Blitz tray: keys 1–9
  // Siege of Lanka (?mode=ramayana): from the ancient epic, not any film. Ravana's ten heads are ten locks; Rama's arrows are
  // primes. Head names follow a popular reading of the ten heads as ten vices. Same lock kinds and maths as the campaign.
  var RAMA = [
    { v: "Kama", en: "desire", kind: "composite", tray: 13 },
    { v: "Krodha", en: "anger", kind: "composite", tray: 13 },
    { v: "Moha", en: "delusion", kind: "rsa", digits: 2, tools: ["hint"] },
    { v: "Lobha", en: "greed", kind: "rsa", digits: 2, tools: ["hint"] },
    { v: "Mada", en: "pride", kind: "rsa", digits: 2, tools: ["hint"] },
    { v: "Matsarya", en: "envy", kind: "rsa", digits: 3, tools: ["hint", "scan"] },
    { v: "Manas", en: "restless mind", kind: "rsa", digits: 3, tools: ["scan"] },
    { v: "Buddhi", en: "clouded intellect", kind: "rsa", digits: 6, tools: ["scan"], trayless: true },
    { v: "Chitta", en: "stubborn will", kind: "rsa", digits: 9, tools: ["rho"], trayless: true },
    { v: "Ahankara", en: "ego", kind: "rsa", digits: 3, tools: ["hint", "scan"], msg: "DHARMA PREVAILS" }
  ];
  // Ravana: a colossal ten-headed silhouette rising out of the storm behind the lock (original art, rim-lit by the sun).
  // Heads 1–8 in an arc, 9 in the centre, ego (10) behind and above. RV_POS is in fighting order; RV_Z is drawing order.
  var RV_POS = [[115, 445, 0.78], [885, 445, 0.78], [210, 388, 0.86], [790, 388, 0.86], [308, 342, 0.95], [692, 342, 0.95], [404, 312, 1.04], [596, 312, 1.04], [500, 300, 1.22], [500, 150, 0.98]];
  var RV_Z = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8];
  function ravanaSvg() {
    var head = function (i) {
      var q = RV_POS[i];
      return '<g class="rv-h" data-i="' + i + '" transform="translate(' + q[0] + "," + q[1] + ") scale(" + q[2] + ')"><g class="rv-in">' +
        '<path class="rv-crown" d="M-30,-36 L-27,-74 L-18,-58 L-10,-96 L0,-80 L10,-96 L18,-58 L27,-74 L30,-36 Z"/><path class="rv-crest" d="M-30,-36 L-27,-74 L-18,-58 L-10,-96 L0,-80"/>' +
        '<path class="rv-band" d="M-36,-38 L36,-38 L33,-28 L-33,-28 Z"/><circle class="rv-gem" cy="-33" r="4"/>' +
        '<path class="rv-face" d="M-33,-30 C-37,4 -27,42 0,54 C27,42 37,4 33,-30 Z"/>' +
        '<path class="rv-eye" d="M-22,-6 L-6,-1 L-21,3 Z M22,-6 L6,-1 L21,3 Z"/>' +
        '<circle class="rv-ring" cx="-36" cy="12" r="5"/><circle class="rv-ring" cx="36" cy="12" r="5"/></g></g>';
    };
    return '<svg viewBox="0 -40 1000 740"><defs>' +
      '<linearGradient id="rvrim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFD9A0"/><stop offset=".45" stop-color="#E8A34A" stop-opacity=".5"/><stop offset="1" stop-color="#E8A34A" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="rvc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7D79A"/><stop offset=".22" stop-color="#9A6A24"/><stop offset=".65" stop-color="#3A250C"/><stop offset="1" stop-color="#120B04"/></linearGradient>' +
      '<radialGradient id="rva" cx=".5" cy=".45" r=".55"><stop offset="0" stop-color="#FF5A1F" stop-opacity=".34"/><stop offset=".6" stop-color="#7A1408" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<filter id="rvglow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
      '<ellipse cx="500" cy="320" rx="495" ry="320" fill="url(#rva)"/>' +
      RV_Z.map(head).join("") + "</svg>";
  }

  // Siege of Lanka scene, rendered with one WebGL fragment shader (no library): sun-lit storm clouds and light rays,
  // golden Lanka on Trikuta's peaks, a reflective sea with Ram Setu, embers, filmic tone-mapping and teal/orange grading.
  // D (0–1) = heads defeated / 10: the storm thins and the light grows. Falls back to the 2D scene without WebGL.
  var GLV = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  var GLF = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH", "precision highp float;", "#else", "precision mediump float;", "#endif",
    "uniform vec2 R;uniform float T,D,F;vec2 SUN;float A,CX;const float HZ=.40;",
    "float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}",
    "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return s;}",
    "float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*n2(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return s;}",
    "float g2(float d,float w){float a=d/w;return exp(-a*a);}",
    "float mtn(float x){float d=x-CX;float h=.15*g2(d+.16,.10)+.24*g2(d,.11)+.15*g2(d-.17,.10)+.05*g2(d,.45);return h*(.85+.3*fbm3(vec2(x*9.,1.)));}",
    "float towers(vec2 p,out float tv){tv=0.;float base=HZ+.075,m=0.;for(int i=0;i<9;i++){float fi=float(i);",
    " float xi=CX+(fi-4.)*.045+(h1(vec2(fi,2.))-.5)*.012,hi=.05+.09*h1(vec2(fi,5.))+.06*g2(fi-4.,2.),wi=.010+.008*h1(vec2(fi,9.)),t=(p.y-base)/hi;",
    " if(t>0.&&t<1.18){float w=t<.42?wi:wi*pow(max(0.,1.-(t-.42)/.58),.75);if(t>1.)w=.0012;if(abs(p.x-xi)<w){m=1.;tv=(p.x-xi)/max(w,.001);}}}return m;}",
    "vec3 skyc(vec2 p){float y=p.y-HZ;vec3 top=mix(vec3(.015,.03,.06),vec3(.05,.12,.22),D),mid=mix(vec3(.07,.12,.18),vec3(.25,.35,.45),D),hor=mix(vec3(.95,.45,.18),vec3(1.,.72,.45),D);",
    " vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.18,.62,y));vec2 v=p-SUN;float d=length(v*vec2(1.,1.15));",
    " c+=vec3(1.,.55,.25)*exp(-d*3.2)*.7+vec3(1.,.82,.55)*exp(-d*14.)*.9+vec3(1.,.95,.85)*smoothstep(.034,.028,d);",
    " vec2 dir=normalize(v+1e-4);float rays=pow(n2(dir*7.+vec2(T*.03,0.)),4.)*exp(-d*1.6);c+=vec3(1.,.68,.38)*rays*.5*smoothstep(-.05,.1,y);return c;}",
    "vec3 clouds(vec2 p,vec3 c,float hq){float y=p.y-HZ;if(y<0.)return c;vec2 q=vec2(p.x*.9+T*.006,y*2.6);",
    " float den=hq>.5?fbm(q*vec2(1.6,3.)+vec2(T*.004,0.)):fbm3(q*vec2(1.6,3.));den+=.22*smoothstep(-.1,.5,p.x-CX+.3)*(1.-D*.7);",
    " float cov=smoothstep(.55+D*.12,.95,den)*smoothstep(.03,.14,y);float d2=fbm3(q*vec2(1.6,3.)+normalize(SUN-p)*vec2(.25,.6));",
    " float lit=clamp((den-d2)*3.+.35,0.,1.),sd=length(p-SUN);vec3 cc=mix(vec3(.03,.05,.08),vec3(.55,.42,.38),lit*.6)+vec3(1.,.55,.25)*lit*exp(-sd*2.2)*1.4;",
    " float storm=smoothstep(0.,.4,p.x-CX+.25),bolt=step(.93,h1(vec2(floor(T*2.5),11.)))*(1.-D);cc+=vec3(1.,.28,.12)*storm*den*(.18+bolt*1.2*n2(q*4.));return mix(c,cc,cov*.92);}",
    "vec3 land(vec2 p,vec3 c){float fy=HZ+.018+.03*fbm3(vec2(p.x*3.5,7.));if(p.y<fy)c=mix(c,vec3(.13,.16,.22)+vec3(.9,.5,.3)*.25*exp(-abs(p.x-SUN.x)*3.),.85);",
    " float my=HZ+mtn(p.x),mk=smoothstep(-.0025,.0025,my-p.y);if(mk>0.){float rim=exp(-max(my-p.y,0.)*90.)*smoothstep(0.,.3,CX-p.x+.2);vec3 mc=vec3(.012,.018,.028)+vec3(1.,.6,.3)*rim*.55;",
    "  mc+=vec3(.8,.18,.06)*exp(-length((p-vec2(CX,HZ+.08))*vec2(1.,2.))*6.)*.35*(1.-D*.6);c=mix(c,mc,mk);}",
    " float tv;float tw=towers(p,tv);float base=HZ+.075;bool wall=abs(p.y-base+.004)<.012&&abs(p.x-CX)<.21;",
    " if(tw>.5||wall){float yy=p.y-base;vec3 g=mix(vec3(.35,.18,.04),vec3(1.,.75,.3),clamp(yy*7.+.3,0.,1.));g*=.55+.45*smoothstep(1.,-1.,tv);g+=vec3(1.,.85,.5)*pow(max(0.,-tv),6.)*.8;",
    "  vec2 wc=floor(vec2(p.x*260.,p.y*190.));float win=step(.82,h1(wc))*(.6+.4*sin(T*3.+h1(wc+3.)*30.))*step(.3,fract(p.x*260.))*step(.3,fract(p.y*190.));g+=vec3(1.,.8,.45)*win*.8;c=wall?g*.55:g;}",
    " c+=vec3(1.,.55,.2)*exp(-length((p-vec2(CX,base+.04))*vec2(.9,2.2))*7.)*.22;c=mix(c,vec3(.6,.45,.38),exp(-(p.y-HZ)*28.)*.3);return c;}",
    "vec3 above(vec2 p,float hq){vec3 c=skyc(p);c=clouds(p,c,hq);return land(p,c);}",
    "float wav(vec2 w){float t=T*.5;return n2(w*vec2(2.,5.)+vec2(t*.2,t))*.6+n2(w*vec2(6.,14.)+vec2(-t*.3,t*1.6))*.3+n2(w*vec2(15.,30.)+vec2(t,t*2.))*.1;}",
    "void main(){vec2 uv=gl_FragCoord.xy/R;A=R.x/R.y;float hw=max(.5*A,.625);vec2 p=vec2((uv.x-.5)*2.*hw,uv.y);SUN=vec2(-.6*hw,HZ+.045+D*.09);CX=.52*hw;A=2.*hw;vec3 c;",
    " if(p.y>=HZ)c=above(p,1.);else{float dy=HZ-p.y,z=.05/dy;vec2 w=vec2(p.x*z,z);float e=.02,h0=wav(w);vec2 n=vec2(h0-wav(w+vec2(e,0.)),h0-wav(w+vec2(0.,e)))/e;",
    "  vec2 rp=vec2(p.x+n.x*.012,max(HZ+dy+n.y*.01*(.2+dy),HZ+.001));vec3 rc=above(rp,0.);float fres=.25+.75*pow(1.-clamp(dy*2.2,0.,1.),5.);c=mix(vec3(.006,.03,.045),rc,fres);",
    "  float gx=abs(p.x-SUN.x)/(.02+dy*.9);c+=vec3(1.,.72,.4)*pow(max(0.,1.-gx),2.)*smoothstep(.55,.9,n2(w*vec2(8.,20.)+T*.8))*1.6;",
    "  c+=vec3(1.,.6,.25)*pow(max(0.,1.-abs(p.x-CX)/.18),2.)*smoothstep(.6,.95,n2(w*vec2(10.,25.)-T*.6))*.5*exp(-dy*6.);",
    "  float bx=CX-.02+(-.62*A-CX)*pow(clamp(dy/HZ,0.,1.),.85),bw=.006+dy*.42,lx=(p.x-bx)/bw;",
    "  if(abs(lx)<1.){vec2 sc=vec2(lx*2.2,z*14.),id=floor(sc),f=fract(sc)-.5;f.x+=(h1(id)-.5)*.2;float r=length(f*vec2(1.,1.25)),st=smoothstep(.48,.36,r);",
    "   vec3 s3=mix(vec3(.05,.06,.07),vec3(.32,.27,.22),clamp(.6-f.y*1.4,0.,1.))+vec3(1.,.62,.3)*smoothstep(.1,-.4,f.y)*.35*exp(-abs(p.x-SUN.x)*1.5);",
    "   s3+=vec3(1.,.75,.35)*smoothstep(.09,0.,abs(r-.18))*.25*step(.55,h1(id+7.));c=mix(c,s3,st*(1.-exp(-dy*40.)*.6));}",
    "  c=mix(c,vec3(.28,.18,.12),exp(-dy*40.)*.5);}",
    " for(int L=0;L<2;L++){float fl=float(L);vec2 q=p*vec2(26.+fl*14.)+vec2(fl*7.,-T*(.9+fl*.5)),id=floor(q),f=fract(q)-.5;float r=h1(id+fl*13.);",
    "  if(r>.93){vec2 o=vec2(h1(id+1.)-.5,h1(id+2.)-.5)*.6;float d=length(f-o);c+=vec3(1.,.5,.15)*exp(-d*d*120.)*smoothstep(0.,.35,p.x-CX+.3)*(.6+.4*sin(T*6.+r*40.))*(1.-D*.5);}}",
    " c+=F*vec3(1.,.85,.6)*.6;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);float l=dot(c,vec3(.299,.587,.114));c=mix(c*vec3(.86,.98,1.12),c*vec3(1.08,1.,.9),smoothstep(.05,.6,l));",
    " vec2 vv=uv-.5;c*=1.-dot(vv,vv)*.9;c+=(h1(uv*R+fract(T)*100.)-.5)*.03;gl_FragColor=vec4(clamp(c,0.,1.),1.);}"
  ].join("\n");
  RAMA.forEach(function (h, i) {
    h.title = "Head " + (i + 1) + " of 10: " + h.v + " (" + h.en + ")";
    h.msg = h.msg || h.en.toUpperCase() + " DEFEATED";
    h.intro = i === 0 ? "Ravana has sealed Lanka behind ten crowned locks, one for each of his ten heads. Rama's arrows are prime numbers: find the ones that split each lock." :
      i === 9 ? "The last head: ego. Break it and the gates of Lanka open." : "Head " + (i + 1) + ", " + h.en + ". Find the prime arrow that divides this lock.";
  });
  var RANKS = [[0, "Novice"], [300, "Code breaker"], [1000, "Cryptanalyst"], [2500, "Prime hunter"], [5000, "Number theorist"], [10000, "RSA legend"]];
  var ACH = [
    ["first", "First crack", "Break your first lock"], ["stars3", "Flawless", "Get 3 stars on a level"],
    ["fever", "On fire", "Reach a 5-hit combo in Blitz"], ["combo10", "Unstoppable", "Reach a 10-hit combo in Blitz"],
    ["blitz2k", "Speed breaker", "Score 2,000 in Blitz"], ["blitz5k", "Lightning hands", "Score 5,000 in Blitz"],
    ["daily", "Daily habit", "Open a daily lock"], ["streak3", "Three in a row", "Open the daily lock 3 days running"],
    ["rho", "Work smarter", "Crack a lock with Pollard's rho"], ["wall", "Faced the wall", "Brute-force RSA-2048 for 10 seconds"],
    ["verify", "Record checker", "Verify RSA-896"], ["campaign", "Full campaign", "Clear levels 1 to 6"],
    ["lanka", "Siege of Lanka", "Defeat all ten of Ravana's heads"]
  ];
  function rankOf(xp) { var r = 0; while (r + 1 < RANKS.length && xp >= RANKS[r + 1][0]) r++; return r; }

  window.islands = window.islands || {};
  window.islands.rsa = function (box) {
    var card = box.closest(".sandbox-card"), st = window.sandboxState;
    var save = store.get(); save.stars = save.stars || {}; save.daily = save.daily || {};
    save.ach = save.ach || {}; save.xp = save.xp || 0; save.blitz = save.blitz || { best: 0, games: 0 }; // arcade fields, alongside the originals
    var qMode = st && st.get("mode"), qLevel = parseInt(st && st.get("level"), 10);
    var mode = qMode === "daily" || qMode === "blitz" || qMode === "ramayana" ? qMode : "campaign";
    var head = Math.min(9, save.rama || 0); // Siege of Lanka: next head to fight (save.rama = heads defeated)
    var firstOpen = LEVELS.findIndex(function (L, i) { return !save.stars[i]; });
    var level = Math.min(LEVELS.length - 1, Math.max(0, qLevel ? qLevel - 1 : Math.max(0, firstOpen)));
    var G = null, run = { stop: true }, full = false, vis = true, feverOn = false, blitzTimer = 0, TS = 1, tsT = 0; // TS: effects clock (1 normal, 0.22 slow motion, 0 hit-stop)

    box.innerHTML =
      '<div class="br">' +
      '<canvas class="br-sky" aria-hidden="true"></canvas><canvas class="br-gl" aria-hidden="true"></canvas><canvas class="br-3d" aria-hidden="true"></canvas>' +
      '<div class="br-menu"></div>' +
      '<div class="br-play" hidden>' +
      '<div class="br-top"><button type="button" class="br-back" aria-label="Leave the game (Esc)">‹ Menu</button>' +
      '<div class="br-hud" aria-live="off"><span data-h="score"></span><span data-h="combo"></span><span data-h="throws">0 throws</span><span data-h="time">0:00</span></div>' +
      '<button type="button" class="br-soundfix" hidden>Tap to turn sound on</button><span class="br-audio"><button type="button" data-snd="sfx"></button><button type="button" data-snd="music"></button></span></div>' +
      '<ol class="br-map" aria-label="Levels"></ol>' +
      '<div class="br-stage">' +
      '<h2 class="br-title" tabindex="-1"></h2><p class="br-intro"></p>' +
      '<div class="br-lockwrap"><div class="br-ravana" aria-hidden="true"></div><div class="br-lock" aria-hidden="true"></div><div class="br-n" aria-live="polite"></div></div>' +
      '<div class="br-found" aria-label="Atoms found"></div>' +
      '<div class="br-cipher"></div>' +
      '<div class="br-toast" role="status" aria-live="polite"></div></div>' +
      '<div class="br-trayzone"><p class="br-sqrt"></p><div class="br-tray"></div>' +
      '<form class="br-type"><label for="br-num">Or type a number to throw</label><input id="br-num" inputmode="numeric" autocomplete="off"><button type="submit">Throw</button></form></div>' +
      '<div class="br-tools"></div><div class="br-panel" hidden></div>' +
      '<div class="br-win" hidden role="dialog" aria-modal="false" aria-labelledby="br-win-h"></div>' +
      '</div>' +
      '<canvas class="br-fx" aria-hidden="true"></canvas><div class="br-layer" aria-hidden="true"></div>' +
      '<div class="br-toasts" role="status" aria-live="polite"></div>' +
      "</div>";
    var root = $(".br", box), menu = $(".br-menu", root), play = $(".br-play", root), stage = $(".br-stage", root), lockEl = $(".br-lock", root), nEl = $(".br-n", root), toast = $(".br-toast", root);
    var tray = $(".br-tray", root), tools = $(".br-tools", root), panel = $(".br-panel", root), win = $(".br-win", root), found = $(".br-found", root);
    var layer = $(".br-layer", root), toasts = $(".br-toasts", root);
    var h = function (k) { return $('[data-h="' + k + '"]', root); };
    $(".br-ravana", root).innerHTML = ravanaSvg();
    var isRama = function () { return root.classList.contains("br-rama"); };
    function drawRavana() { each(".rv-h", function (g) { var i = +g.getAttribute("data-i"); g.classList.toggle("rv-down", i < (save.rama || 0) && i !== head); g.classList.toggle("rv-cur", i === head); }, root); if (L3) L3.setHeads(save.rama || 0, head); }
    var glCv = $(".br-gl", root), gl = null, glU = null, glScale = 0.75, glSlow = 0;
    glCv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); gl = false; root.classList.remove("br-webgl"); });
    function glOn() {
      if (gl !== null) return gl;
      gl = false;
      try {
        var g = glCv.getContext("webgl", { antialias: false, depth: false, alpha: false, powerPreference: "high-performance" });
        if (!g) return gl;
        var mk = function (type, src) { var sh = g.createShader(type); g.shaderSource(sh, src); g.compileShader(sh); if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(sh)); return sh; };
        var pr = g.createProgram(); g.attachShader(pr, mk(g.VERTEX_SHADER, GLV)); g.attachShader(pr, mk(g.FRAGMENT_SHADER, GLF)); g.linkProgram(pr);
        if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(pr));
        g.useProgram(pr);
        g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
        var loc = g.getAttribLocation(pr, "a"); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
        glU = { R: g.getUniformLocation(pr, "R"), T: g.getUniformLocation(pr, "T"), D: g.getUniformLocation(pr, "D"), F: g.getUniformLocation(pr, "F") };
        gl = g;
      } catch (e) { if (window.console) console.warn("BREAK RSA: WebGL scene unavailable, using the 2D scene.", e && e.message); }
      return gl;
    }
    // Siege of Lanka in 3D: loaded on first use from rsa-lanka3d.js (Three.js). Until it is ready, or if it fails, the
    // shader scene above is shown instead, so the game never depends on it.
    var cv3 = $(".br-3d", root), L3 = null, L3load = null;
    function want3d() {
      if (L3 || L3load || !SELF || !window.WebGL2RenderingContext) return;
      L3load = import(new URL("rsa-lanka3d.js", SELF).href).then(function (m) {
        L3 = m.create(cv3, { reduced: reduced, defeated: save.rama || 0, force: !!(st && st.get("gfx") === "high"), sound: function (n) { (sfx[n] || function () {})(); }, onLost: function () { L3 = null; L3load = "off"; root.classList.remove("br-3d-on"); drawLock(lockEl.dataset.n || "", G && G.tint || "#F59E0B"); } });
        L3.setHeads(save.rama || 0, head);
        if (full) { root.classList.add("br-3d-on"); L3.setRavana(mode === "ramayana"); if (mode === "ramayana") L3.intro(); wake(); }
      }).catch(function (e) { L3 = null; if (window.console) console.warn("BREAK RSA: 3D Lanka unavailable, keeping the 2D scene.", e && e.message); });
    }
    var on3d = function () { return !!L3 && root.classList.contains("br-3d-on"); };
    function lockRect(rr) { var b = lockEl.getBoundingClientRect(); return b.width ? { x: (b.left + b.width / 2 - rr.left) / rr.width, y: (b.top + b.height / 2 - rr.top) / rr.height, h: b.height / rr.height } : null; }
    function lankaGL(t) {
      var g = glOn(); if (!g) return false;
      root.classList.add("br-webgl");
      g.viewport(0, 0, glCv.width, glCv.height);
      g.uniform2f(glU.R, glCv.width, glCv.height); g.uniform1f(glU.T, reduced ? 20 : t / 1000);
      g.uniform1f(glU.D, Math.min(1, (save.rama || 0) / 10)); g.uniform1f(glU.F, skyFlash);
      skyFlash = skyFlash > 0.01 ? skyFlash * 0.86 : 0;
      g.drawArrays(g.TRIANGLES, 0, 3);
      return true;
    }

    function paintAudio() {
      each("[data-snd]", function (b) {
        var fx = b.dataset.snd === "sfx", on = fx ? snd.on : music.on && snd.on;
        b.textContent = (fx ? "Sound " : "Music ") + (on ? "on" : "off"); b.setAttribute("aria-pressed", String(on));
        if (!fx) b.disabled = !snd.on;
      }, root);
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-snd]"); if (!b) return;
      if (b.dataset.snd === "sfx") snd.on = !snd.on; else music.on = !music.on;
      save.mute = !snd.on; save.music = music.on; store.set(save);
      if (full && snd.on && music.on) music.start(); else music.stop();
      if (snd.on && b.dataset.snd === "sfx") { unlockAudio(full); var c = ac(); if (c) Promise.resolve(c.resume()).then(function () { sfx.ach(); }).catch(function () {}); }
      paintAudio();
    });
    $(".br-back", root).addEventListener("click", function () { leave(); });
    var soundfix = $(".br-soundfix", root);
    soundfix.addEventListener("click", function () {
      unlockAudio(true); var c = ac(); if (!c) return;
      Promise.resolve(c.resume()).then(function () { sfx.ach(); music.start(); }).catch(function () {});
    });
    setInterval(function () { // shown only while sound is on but the phone has not let it start
      var c = snd.ctx, blocked = full && snd.on && (c ? c.state !== "running" : music.on);
      soundfix.hidden = !blocked;
    }, 1000);

    // ---------- background sky (2D canvas, half resolution) ----------
    var skyCv = $(".br-sky", root), sc = skyCv.getContext("2d"), skyFlash = 0;
    var STARS = []; for (var si = 0; si < 110; si++) STARS.push({ x: Math.random(), y: Math.random() * 0.6, r: 0.4 + Math.random() * 1.1, p: Math.random() * 7 });
    var EMB = []; for (var ei = 0; ei < 45; ei++) EMB.push({ x: 0.56 + Math.random() * 0.44, o: Math.random(), sp: 0.4 + Math.random() * 0.8, r: 0.6 + Math.random() * 1.4 });
    // Siege of Lanka scene: dusk sky, golden Lanka on Trikuta's peaks, the sea, and Ram Setu leading to it. It grows lighter
    // with every head defeated (Lanka's darkness giving way to Rama's light).
    function lanka(t) {
      var W = skyCv.width, H = skyCv.height, hz = H * 0.6, dawn = Math.min(1, (save.rama || 0) / 10), k;
      var g = sc.createLinearGradient(0, 0, 0, hz);
      g.addColorStop(0, dawn > 0.5 ? "#1c1640" : "#07061a"); g.addColorStop(0.5, "#3b0d22"); g.addColorStop(0.85, "#a3361f"); g.addColorStop(1, "#f0a03c");
      sc.fillStyle = g; sc.fillRect(0, 0, W, hz);
      if (dawn) { sc.fillStyle = "rgba(255,170,80," + dawn * 0.22 + ")"; sc.fillRect(0, 0, W, hz); }
      sc.fillStyle = "#fff";
      STARS.forEach(function (s) { if (s.y > 0.4) return; sc.globalAlpha = (1 - dawn) * (0.25 + 0.6 * Math.abs(Math.sin(t / 1100 + s.p))); sc.fillRect(s.x * W, s.y * H, s.r, s.r); });
      sc.globalAlpha = 1;
      var sx = W * 0.27, sr = H * 0.13, halo = sc.createRadialGradient(sx, hz, 0, sx, hz, sr * 4);
      halo.addColorStop(0, "rgba(255,214,120,.85)"); halo.addColorStop(0.3, "rgba(255,150,60,.35)"); halo.addColorStop(1, "rgba(255,120,40,0)");
      sc.fillStyle = halo; sc.fillRect(0, 0, W, hz);
      sc.fillStyle = "#ffd27a"; sc.beginPath(); sc.arc(sx, hz, sr, Math.PI, 0); sc.fill();
      // Lanka's glow and smoke
      var lx = W * 0.79, red = sc.createRadialGradient(lx, hz - H * 0.12, 0, lx, hz - H * 0.12, W * 0.3);
      red.addColorStop(0, "rgba(220,50,30," + (0.42 - dawn * 0.25 + Math.sin(t / 400) * 0.04) + ")"); red.addColorStop(1, "rgba(120,20,20,0)");
      sc.fillStyle = red; sc.fillRect(W * 0.45, 0, W * 0.55, hz);
      // Trikuta: three peaks
      sc.fillStyle = "#14060b"; sc.beginPath(); sc.moveTo(W * 0.52, hz);
      [[0.6, 0.15], [0.66, 0.1], [0.72, 0.24], [0.78, 0.16], [0.84, 0.3], [0.9, 0.18], [0.96, 0.22], [1.02, 0.12]].forEach(function (q) { sc.lineTo(W * q[0], hz - H * q[1]); });
      sc.lineTo(W * 1.02, hz); sc.fill();
      // the golden city: a wall and temple towers (shikharas) with lit windows
      var base = hz - H * 0.13, gold = sc.createLinearGradient(0, hz - H * 0.42, 0, base);
      gold.addColorStop(0, "#fff0b3"); gold.addColorStop(0.4, "#f5b032"); gold.addColorStop(1, "#7a3e06");
      sc.fillStyle = "#5a2a06"; sc.fillRect(W * 0.6, base - H * 0.025, W * 0.38, H * 0.04);
      sc.fillStyle = gold;
      [[0.63, 0.018, 0.1], [0.67, 0.024, 0.15], [0.715, 0.03, 0.22], [0.76, 0.022, 0.14], [0.8, 0.036, 0.29], [0.845, 0.024, 0.17], [0.885, 0.03, 0.21], [0.93, 0.02, 0.12], [0.96, 0.017, 0.09]].forEach(function (q) {
        var x = W * q[0], w = W * q[1], hh = H * q[2], b = base - H * 0.02;
        sc.beginPath(); sc.moveTo(x - w / 2, b); sc.lineTo(x - w / 2, b - hh * 0.45); sc.quadraticCurveTo(x - w * 0.46, b - hh * 0.97, x, b - hh); sc.quadraticCurveTo(x + w * 0.46, b - hh * 0.97, x + w / 2, b - hh * 0.45); sc.lineTo(x + w / 2, b); sc.fill();
        sc.fillRect(x - 0.6, b - hh * 1.14, 1.2, hh * 0.14);
      });
      for (k = 0; k < 26; k++) { sc.fillStyle = "rgba(255,240,180," + (0.4 + 0.6 * Math.abs(Math.sin(t / 300 + k * 7))) + ")"; sc.fillRect(W * (0.62 + (k * 0.0137) % 0.34), base - H * (0.03 + (k * 0.037) % 0.09), 1.2, 1.2); }
      // sea
      var sea = sc.createLinearGradient(0, hz, 0, H); sea.addColorStop(0, "#3a1420"); sea.addColorStop(1, "#05040c");
      sc.fillStyle = sea; sc.fillRect(0, hz, W, H - hz);
      for (k = 0; k < 40; k++) { var yy = hz + (H - hz) * Math.pow(k / 40, 1.6), ww = W * (0.02 + k * 0.004), wob = Math.sin(t / 500 + k) * W * 0.01;
        sc.fillStyle = "rgba(255,190,90," + (0.6 - k * 0.012) + ")"; sc.fillRect(sx - ww / 2 + wob, yy, ww, 1);
        sc.fillStyle = "rgba(255,200,90," + (0.25 - k * 0.006) + ")"; sc.fillRect(lx - ww / 3 - wob, yy, ww * 0.6, 1); }
      // Ram Setu: floating stones from the near shore to Lanka
      for (k = 30; k >= 0; k--) {
        var u = k / 30, bx = (1 - u) * (1 - u) * W * 0.04 + 2 * u * (1 - u) * W * 0.3 + u * u * W * 0.6, by = (1 - u) * (1 - u) * H * 1.02 + 2 * u * (1 - u) * (hz + H * 0.14) + u * u * (hz + 1);
        var rr = (1 - u) * H * 0.05 + H * 0.004, bob = Math.sin(t / 700 + k) * rr * 0.08;
        for (var j = -1; j <= 1; j++) { sc.fillStyle = "#2c2430"; sc.beginPath(); sc.ellipse(bx + j * rr * 1.5, by + bob, rr, rr * 0.45, 0, 0, 6.283); sc.fill();
          sc.fillStyle = "rgba(255,190,100,.35)"; sc.beginPath(); sc.ellipse(bx + j * rr * 1.5 - rr * 0.2, by + bob - rr * 0.18, rr * 0.6, rr * 0.18, 0, 0, 6.283); sc.fill(); }
      }
      // embers rising from Lanka
      sc.fillStyle = "#ffae42";
      EMB.forEach(function (e) { var y = hz - ((t / 1000 * e.sp * 0.08 + e.o) % 1) * H * 0.5; sc.globalAlpha = (1 - dawn * 0.7) * 0.8; sc.fillRect(e.x * W + Math.sin(t / 600 + e.o * 9) * 3, y, e.r, e.r); });
      sc.globalAlpha = 1;
      if (skyFlash > 0.01) { sc.fillStyle = "rgba(255,230,160," + skyFlash * 0.4 + ")"; sc.fillRect(0, 0, W, H); skyFlash *= 0.86; } else skyFlash = 0;
    }
    function sky(t) {
      if (!skyCv.width) return;
      if (on3d()) { var rr = root.getBoundingClientRect(); L3.render(t, lockRect(rr), Math.round(rr.width), Math.round(rr.height)); return; }
      if (lankaGL(t)) return;
      root.classList.remove("br-webgl"); lanka(t);
    }

    // ---------- particles on the .br-fx canvas ----------
    var fx = $(".br-fx", root), fc = fx.getContext("2d"), parts = [], DPR = Math.min(2, window.devicePixelRatio || 1), rafId = 0, lastT = 0;
    function add(p) { if (reduced) return; parts.push(p); if (parts.length > 700) parts.splice(0, parts.length - 700); wake(); }
    function burst(x, y, c, n) { for (var i = 0; i < (n || 40); i++) { var a = Math.random() * 6.283, s = 2 + Math.random() * 7; add({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, g: 0.18, life: 1, dc: 0.018, c: c, s: 2.5 }); } }
    function trail(x, y, c) { add({ x: x + Math.random() * 6 - 3, y: y + Math.random() * 6 - 3, vx: 0, vy: 0, life: 0.8, dc: 0.05, c: c, s: 3.5 }); }
    function ring(x, y, c, r) { add({ k: 3, x: x, y: y, vx: 0, vy: 0, r: 6, sp: (r || 140) / 28, life: 1, dc: 0.035, c: c }); }
    function shards(x, y, c, n) { for (var i = 0; i < (n || 16); i++) { var a = Math.random() * 6.283, s = 3 + Math.random() * 8; add({ k: 1, x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3, g: 0.25, life: 1, dc: 0.014, c: c, s: 5 + Math.random() * 8, rot: Math.random() * 6, vr: Math.random() * 0.4 - 0.2 }); } }
    function confetti(n) {
      var W = fx.width / DPR, petals = isRama(), cs = petals ? ["#FF8C00", "#FFB000", "#FFD24A", "#E85D04", "#FFF1B8", "#DC2626"] : ["#FFB86B", "#34D399", "#5B7CFF", "#F472B6", "#FDE68A", "#22D3EE"];
      for (var i = 0; i < (n || 120); i++) add({ k: petals ? 4 : 2, x: Math.random() * W, y: -20 - Math.random() * 200, vx: Math.random() * 2 - 1, vy: 2 + Math.random() * 3, g: 0.03, life: 1.6, dc: 0.006, c: cs[i % cs.length], s: 5 + Math.random() * 5, rot: Math.random() * 6, vr: Math.random() * 0.3 - 0.15 });
    }
    function drawParts(dt) {
      fc.setTransform(DPR, 0, 0, DPR, 0, 0); fc.clearRect(0, 0, fx.width, fx.height);
      if (!parts.length) return;
      var d = dt * TS;
      parts = parts.filter(function (p) { return p.life > 0; });
      parts.forEach(function (p) {
        p.x += p.vx * d; p.y += p.vy * d; p.vy += (p.g || 0) * d; p.vx *= Math.pow(0.985, d); p.life -= p.dc * d; p.rot = (p.rot || 0) + (p.vr || 0) * d;
        fc.globalAlpha = Math.max(0, Math.min(1, p.life)); fc.fillStyle = fc.strokeStyle = p.c;
        fc.globalCompositeOperation = p.k === 2 || p.k === 4 ? "source-over" : "lighter";
        if (p.k === 3) { p.r += p.sp * d; fc.lineWidth = 3 * p.life; fc.beginPath(); fc.arc(p.x, p.y, p.r, 0, 6.283); fc.stroke(); }
        else if (p.k) { fc.save(); fc.translate(p.x, p.y); fc.rotate(p.rot); fc.beginPath(); if (p.k === 1) { fc.moveTo(0, -p.s); fc.lineTo(p.s * 0.6, p.s * 0.5); fc.lineTo(-p.s * 0.5, p.s * 0.4); fc.fill(); } else if (p.k === 4) { fc.beginPath(); fc.ellipse(0, 0, p.s / 2, p.s / 3.2, 0, 0, 6.283); fc.fill(); } else fc.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); fc.restore(); }
        else { fc.beginPath(); fc.arc(p.x, p.y, p.s, 0, 6.283); fc.fill(); }
      });
      fc.globalAlpha = 1; fc.globalCompositeOperation = "source-over";
    }
    // One animation loop for sky and particles; it stops when the game is off screen or the tab is hidden.
    function frame(t) {
      rafId = 0;
      if (!vis || document.hidden) return;
      var dt = lastT ? Math.min(3, (t - lastT) / 16.67) : 1; lastT = t;
      if (gl && full && mode === "ramayana") { glSlow = dt > 1.4 ? glSlow + 1 : 0; if (glSlow > 40 && glScale > 0.46) { glScale *= 0.8; glSlow = 0; resize(); } } // auto quality: lower the scene's resolution while frames are slow
      sky(t); drawParts(dt);
      rafId = requestAnimationFrame(frame);
    }
    function wake() { if (reduced) { sky(0); return; } if (!rafId && vis && !document.hidden) { lastT = 0; rafId = requestAnimationFrame(frame); } }
    function resize() {
      var r = root.getBoundingClientRect(); if (!r.width) return;
      skyCv.width = Math.ceil(r.width / 2); skyCv.height = Math.ceil(r.height / 2);
      fx.width = Math.ceil(r.width * DPR); fx.height = Math.ceil(r.height * DPR);
      var gs = Math.min(glScale, Math.sqrt(520000 / (r.width * r.height))); glCv.width = Math.ceil(r.width * gs); glCv.height = Math.ceil(r.height * gs);
      if (reduced) sky(0);
    }
    function slowmo(stopMs, slowMs) { if (reduced) return; clearTimeout(tsT); TS = 0; tsT = setTimeout(function () { TS = 0.22; tsT = setTimeout(function () { TS = 1; }, slowMs); }, stopMs); }
    function rel(el) { var a = el.getBoundingClientRect(), s = root.getBoundingClientRect(); return { x: a.left - s.left + a.width / 2, y: a.top - s.top + a.height / 2 }; }
    function lockCentre() { return rel(lockEl); }

    // ---------- the lock crystal ----------
    var FIS = ["M60 60 L49 42 L53 31 L44 17", "M60 60 L79 69 L87 63 L101 72", "M60 60 L57 82 L66 93 L61 108", "M60 60 L37 67 L30 57 L17 62"];
    function drawLock(label, tint, fissures) {
      var small = label.length > 6, hex = "60,8 105,34 105,86 60,112 15,86 15,34";
      var fis = FIS.slice(0, fissures || 0).map(function (d) { return '<path class="br-fis" d="' + d + '"/>'; }).join(""), petals = "";
      var rama = full, ticks = ""; // the gold-and-glass seal in every mode
      for (var pk = 0; pk < 8; pk++) petals += '<path transform="rotate(' + (pk * 45 + 22.5) + ' 60 60)" d="M60,4 C71,14 71,25 60,33 C49,25 49,14 60,4 Z" fill="url(#lkp)" stroke="url(#lkm)" stroke-width="1"/>';
      for (pk = 0; pk < 48; pk++) ticks += '<line x1="60" y1="' + (pk % 6 ? 1.5 : 0) + '" x2="60" y2="3.5" transform="rotate(' + pk * 7.5 + ' 60 60)" stroke="rgba(255,214,150,' + (pk % 6 ? 0.35 : 0.85) + ')" stroke-width="' + (pk % 6 ? 0.6 : 1.2) + '"/>';
      var body = rama ? petals + '<circle cx="60" cy="60" r="38" fill="none" stroke="url(#lkm)" stroke-width="5"/><circle cx="60" cy="60" r="33" fill="url(#lkc)" stroke="rgba(255,226,160,.45)" stroke-width=".6"/>' +
        '<path d="M39,49 A23,23 0 0 1 81,49" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="3" stroke-linecap="round"/>' + fis : '<polygon points="' + hex + '" fill="url(#brg)" stroke="' + tint + '" stroke-width="1.5"/>' +
        '<polygon points="60,8 105,34 60,60" fill="rgba(255,255,255,.2)"/><polygon points="15,34 60,8 60,60" fill="rgba(255,255,255,.08)"/>' +
        '<polygon points="60,60 105,86 60,112" fill="rgba(0,0,0,.28)"/><polygon points="15,86 60,60 60,112" fill="rgba(0,0,0,.12)"/>' +
        '<polyline points="15,34 60,60 105,34" fill="none" stroke="rgba(255,255,255,.3)"/><line x1="60" y1="60" x2="60" y2="112" stroke="rgba(255,255,255,.2)"/>' +
        FIS.slice(0, fissures || 0).map(function (d) { return '<path class="br-fis" d="' + d + '"/>'; }).join("");
      lockEl.innerHTML = '<svg viewBox="0 0 120 120"><defs><linearGradient id="brg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="' + tint + '" stop-opacity=".65"/><stop offset="1" stop-color="#0B1030"/></linearGradient>' +
        (rama ? '<linearGradient id="lkm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF4C9"/><stop offset=".28" stop-color="#E2A944"/><stop offset=".5" stop-color="#7A4E10"/><stop offset=".72" stop-color="#F3CD78"/><stop offset="1" stop-color="#5C3A0C"/></linearGradient>' +
          '<linearGradient id="lkp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3D6" stop-opacity=".6"/><stop offset=".55" stop-color="#F2C276" stop-opacity=".2"/><stop offset="1" stop-color="#FF9A3C" stop-opacity=".45"/></linearGradient>' +
          '<radialGradient id="lkc" cx=".5" cy=".38" r=".65"><stop offset="0" stop-color="#1E3442"/><stop offset=".7" stop-color="#0A141C"/><stop offset="1" stop-color="#03070B"/></radialGradient>' +
          '<linearGradient id="lks" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
          '<clipPath id="lkclip"><circle cx="60" cy="60" r="33"/></clipPath>' : "") +
        '<clipPath id="brl"><rect x="0" y="0" width="60" height="120"/></clipPath><clipPath id="brr"><rect x="60" y="0" width="60" height="120"/></clipPath></defs>' +
        '<g class="br-dial">' + (rama ? ticks : '<circle cx="60" cy="60" r="57" fill="none" stroke="rgba(169,184,255,.25)" stroke-width="1" stroke-dasharray="2 4"/>') + "</g>" +
        '<g class="br-half br-left"><g clip-path="url(#brl)">' + body + "</g></g>" +
        '<g class="br-half br-right"><g clip-path="url(#brr)">' + body + "</g></g>" +
        (rama ? '<g class="br-sheen" clip-path="url(#lkclip)"><rect x="-40" y="0" width="34" height="120" fill="url(#lks)"/></g>' : "") +
        (small ? "" : '<text x="60" y="68" text-anchor="middle" class="br-lockn">' + esc(label) + "</text>") + "</svg>";
      lockEl.style.setProperty("--tint", tint);
      lockEl.dataset.n = label;
      lockEl.className = "br-lock";
      if (on3d()) L3.lock();
    }
    function shake() { lockEl.classList.remove("br-shake"); void lockEl.offsetWidth; lockEl.classList.add("br-shake"); }
    var lastFlash = 0;
    function impactFrame() { // white flash + screen quake; at most one flash every 350 ms (under 3 a second)
      if (reduced) return;
      var now = performance.now();
      if (now - lastFlash > 350) { lastFlash = now; skyFlash = 1; var f = document.createElement("div"); f.className = "br-flash"; layer.appendChild(f); f.animate([{ opacity: 0.35 }, { opacity: 0 }], { duration: 160 }).onfinish = function () { f.remove(); }; }
      play.classList.remove("br-quake"); void play.offsetWidth; play.classList.add("br-quake");
      if (L3) L3.hit();
    }
    function crack(colour) { if (isRama()) colour = "#FFC94A"; if (on3d()) L3.shatter(); lockEl.classList.add("br-crack"); var c = lockCentre(); burst(c.x, c.y, colour, 70); burst(c.x, c.y, "#ffffff", 30); shards(c.x, c.y, colour, 18); ring(c.x, c.y, colour, 160); impactFrame(); }
    function deflect(orb, dx, dy) {
      if (on3d()) L3.deflect();
      if (!orb) return;
      var side = (Math.random() < 0.5 ? -1 : 1) * (80 + Math.random() * 60);
      orb.animate([{ transform: "translate(" + dx + "px," + dy + "px) scale(.6)", opacity: 1 }, { transform: "translate(" + (dx + side) + "px," + (dy - 110) + "px) rotate(" + (side > 0 ? 540 : -540) + "deg) scale(.4)", opacity: 0 }], { duration: 480, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = function () { orb.remove(); };
      var c = lockCentre(); ring(c.x, c.y, "#F87171", 90);
    }
    function finale() { if (reduced) return; var c = lockCentre(); confetti(140); ring(c.x, c.y, "#FFB86B", 260); ring(c.x, c.y, "#ffffff", 180); burst(c.x, c.y, "#FDE68A", 80); slowmo(80, 500); }
    function say(html, cls) { toast.innerHTML = html; toast.className = "br-toast " + (cls || ""); }

    // ---------- pop-ups: floating score text, big splash text, achievement toasts ----------
    function pop(text, x, y, cls) {
      var s = document.createElement("span"); s.className = "br-pop " + (cls || ""); s.textContent = text; s.style.left = x + "px"; s.style.top = y + "px";
      layer.appendChild(s);
      s.animate(reduced ? [{ opacity: 1 }, { opacity: 1 }] : [{ transform: "translate(-50%,0) scale(.6)", opacity: 0 }, { transform: "translate(-50%,-26px) scale(1.2)", opacity: 1, offset: 0.25 }, { transform: "translate(-50%,-80px) scale(1)", opacity: 0 }], { duration: 900, easing: "ease-out" }).onfinish = function () { s.remove(); };
    }
    function splash(big, sub, ms) {
      var s = document.createElement("div"); s.className = "br-splash"; s.innerHTML = esc(big) + (sub ? "<small>" + esc(sub) + "</small>" : "");
      layer.appendChild(s);
      s.animate(reduced ? [{ opacity: 1 }, { opacity: 1 }] : [{ transform: "translate(-50%,-50%) scale(1.8)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: 0.75 }, { transform: "translate(-50%,-50%) scale(.9)", opacity: 0 }], { duration: ms || 700, easing: "ease-out" }).onfinish = function () { s.remove(); };
    }
    function toastMsg(title, sub) {
      var t = document.createElement("div"); t.className = "br-ach"; t.innerHTML = "<b>" + esc(title) + "</b><span>" + esc(sub) + "</span>";
      toasts.appendChild(t); setTimeout(function () { t.remove(); }, 3600);
    }
    function award(id) {
      if (save.ach[id]) return;
      var a = ACH.filter(function (x) { return x[0] === id; })[0];
      save.ach[id] = ymd(new Date()); store.set(save);
      toastMsg("Achievement: " + a[1], a[2]); sfx.ach();
    }
    function addXp(n) {
      var before = rankOf(save.xp); save.xp += Math.max(0, Math.round(n)); store.set(save);
      var after = rankOf(save.xp);
      if (after > before) setTimeout(function () { splash("RANK UP", RANKS[after][1], 1600); sfx.rank(); toastMsg("New rank: " + RANKS[after][1], fmt(save.xp) + " XP"); }, 900);
    }
    function streak() { // consecutive UTC days with a solved daily lock, counting back from today (or yesterday)
      var d = new Date(), n = 0, grace = true;
      for (var i = 0; i < 400; i++) { if (save.daily[ymd(d)]) { n++; grace = false; } else if (grace) grace = false; else break; d.setUTCDate(d.getUTCDate() - 1); }
      return n;
    }
    function fever(on) { if (feverOn === on) return; feverOn = on; music.fever = on; root.classList.toggle("br-fever", on); }

    // ---------- title screen ----------
    function renderMenu() {
      var r = rankOf(save.xp), cur = RANKS[r], nx = RANKS[r + 1], pct = nx ? (save.xp - cur[0]) / (nx[0] - cur[0]) * 100 : 100;
      var D = dailyInfo(), sk = streak(), got = ACH.filter(function (a) { return save.ach[a[0]]; }).length;
      var stars = Object.keys(save.stars).reduce(function (a, k) { return a + (save.stars[k] || 0); }, 0), hot = qMode || qLevel;
      var cardH = function (m, title, body, foot) { return '<button type="button" class="br-card' + (hot && m === mode ? " br-hot" : "") + '" data-go="' + m + '"><b>' + title + "</b><span>" + body + "</span><small>" + foot + "</small></button>"; };
      menu.innerHTML = '<div class="br-menu-in">' +
        '<h2 class="br-logo" aria-label="BREAK RSA"><span>BREAK</span> <b>RSA</b></h2>' +
        '<p class="br-tag">Throw prime atoms. Crack real encryption.</p>' +
        '<div class="br-rank"><p><b>' + esc(cur[1]) + "</b> · " + fmt(save.xp) + ' XP</p><div class="br-bar" role="img" aria-label="' + Math.round(pct) + '% of the way to the next rank"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<p class="br-k">' + (nx ? "Next rank: " + esc(nx[1]) + " at " + fmt(nx[0]) + " XP" : "Top rank reached") + "</p></div>" +
        '<div class="br-cards">' +
        cardH("campaign", "Campaign", "7 levels, from a number you can crack by hand to RSA-2048.", "Level " + (level + 1) + ": " + esc(LEVELS[level].title) + " · ★ " + stars + "/21") +
        cardH("blitz", "Blitz", "60 seconds. Break as many crystals as you can. Combos score double.", save.blitz.best ? "Best: " + fmt(save.blitz.best) : "No score yet") +
        cardH("daily", "Daily lock #" + D.num, "The same lock for everyone today. Fewest throws wins.", (save.daily[D.key] ? "Solved today ✓" : "New lock today") + (sk ? " · streak " + sk : "")) +
        cardH("ramayana", "Siege of Lanka", "A Ramayana quest: break Ravana's ten heads with prime arrows.", (save.rama || 0) >= 10 ? "All ten heads defeated ✓" : "Heads defeated: " + (save.rama || 0) + "/10") +
        "</div>" +
        '<div class="br-opts"><button type="button" data-snd="sfx"></button><button type="button" data-snd="music"></button></div>' +
        '<details class="br-achs"><summary>Achievements ' + got + "/" + ACH.length + "</summary><ul>" +
        ACH.map(function (a) { return '<li class="' + (save.ach[a[0]] ? "br-got" : "") + '"><b>' + (save.ach[a[0]] ? "✓ " : "") + esc(a[1]) + "</b> <span>" + esc(a[2]) + "</span></li>"; }).join("") + "</ul></details>" +
        '<p class="br-k">Keys: 1–9 throw atoms · Esc leaves the game</p></div>';
      each("[data-go]", function (b) { b.addEventListener("click", function () { go(b.dataset.go); }); }, menu);
      paintAudio();
    }

    // ---------- full-screen play: Esc and the browser's Back button both leave ----------
    function go(m) {
      mode = m;
      if (m === "ramayana") { head = Math.min(9, save.rama || 0); shankh(); if (L3) L3.intro(); }
      if (st) { st.set("mode", m); if (m === "campaign") st.set("level", String(level + 1)); }
      enter();
      if (m === "blitz") startBlitz(); else start();
      $(".br-title", root).focus({ preventScroll: true });
    }
    // A phone in "Desktop site" mode lays the page out about 980 px wide and shrinks it to the screen, so the game's
    // buttons become too small to tap; enlarge the game to compensate.
    function phoneZoom() {
      var z = navigator.maxTouchPoints > 0 && screen.width < 700 && innerWidth > screen.width * 1.4 ? Math.min(2, Math.max(1, innerWidth / screen.width * 0.7)) : 1;
      play.style.zoom = z > 1 ? z.toFixed(2) : "";
    }
    window.addEventListener("resize", function () { if (full) phoneZoom(); });
    function enter() {
      if (!full) {
        full = true; root.classList.add("br-full"); document.documentElement.classList.add("br-noscroll");
        try { history.pushState({ br: 1 }, ""); } catch (e) {}
      }
      menu.hidden = true; play.hidden = false; play.scrollTop = 0; phoneZoom();
      resize(); if (snd.on) unlockAudio(true); music.start(); wake();
    }
    function leave() { if (history.state && history.state.br) history.back(); else exitFull(); }
    function exitFull() {
      run.stop = true; if (G) G.done = true; G = null; clearInterval(blitzTimer); fever(false);
      root.classList.remove("br-rama", "br-3d-on");
      full = false; root.classList.remove("br-full"); document.documentElement.classList.remove("br-noscroll");
      play.hidden = true; menu.hidden = false; music.stop(); parts = []; if (keepAlive) keepAlive.pause();
      renderMenu(); resize(); wake();
      var b = menu.querySelector('[data-go="' + mode + '"]'); if (b) b.focus();
    }
    window.addEventListener("popstate", function () { if (full) exitFull(); });
    document.addEventListener("keydown", function (e) {
      if (!full) return;
      if (e.key === "Escape") { e.preventDefault(); return leave(); }
      if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !$(".br-trayzone", root).hidden) {
        var a = tray.querySelectorAll(".br-atom")[+e.key - 1];
        if (a && !a.disabled) { e.preventDefault(); a.click(); }
      }
    });
    ["pointerdown", "touchend", "keydown"].forEach(function (ev) { document.addEventListener(ev, function () { if (full && snd.on) unlockAudio(true); }, true); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { try { if (snd.ctx) snd.ctx.suspend(); } catch (e) {} if (G && G.blitz && G.end && !G.done) G.paused = performance.now(); }
      else { try { if (snd.ctx && snd.on) snd.ctx.resume(); } catch (e) {} if (G && G.paused) { G.end += performance.now() - G.paused; G.paused = 0; } wake(); }
    });
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { vis = full || en[0].isIntersecting; if (vis) wake(); }).observe(root);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(root); else window.addEventListener("resize", resize);

    // ---------- HUD ----------
    function hud() {
      if (!G) return;
      var b = !!G.blitz;
      h("score").hidden = h("combo").hidden = !b; h("throws").hidden = b;
      if (b) {
        h("score").textContent = fmt(G.score) + " pts";
        h("combo").textContent = G.combo > 1 ? "×" + G.combo + " combo" : "";
        h("combo").classList.toggle("br-hot", G.combo >= 5);
        h("time").textContent = clock(G.end ? Math.max(0, G.end - performance.now()) + 999 : 60000);
      } else h("throws").textContent = G.throws + (G.throws === 1 ? " throw" : " throws") + (G.hints ? " · " + G.hints + " hint" + (G.hints > 1 ? "s" : "") : "");
    }
    setInterval(function () { if (G && G.t0 && !G.done && !G.blitz) h("time").textContent = clock(performance.now() - G.t0); }, 250);
    function startClock() { if (G && !G.t0) G.t0 = performance.now(); }

    function map() {
      var ol = $(".br-map", root);
      ol.hidden = mode !== "campaign" && mode !== "ramayana";
      if (mode === "ramayana") {
        ol.innerHTML = RAMA.map(function (H, i) {
          var done = i < (save.rama || 0);
          return '<li><button type="button" data-head="' + i + '"' + (i === head ? ' aria-current="step"' : "") + (i > (save.rama || 0) ? " disabled" : "") + ' aria-label="Head ' + (i + 1) + ": " + esc(H.v) + (done ? ", defeated" : "") + '"><b>' + (i + 1) + "</b><small>" + (done ? "♛" : "<i>♛</i>") + "</small></button></li>";
        }).join("");
        return each("[data-head]", function (b) { b.addEventListener("click", function () { head = +b.dataset.head; start(); }); }, ol);
      }
      ol.innerHTML = LEVELS.map(function (L, i) {
        var s = save.stars[i] || 0;
        return '<li><button type="button" data-l="' + i + '"' + (i === level ? ' aria-current="step"' : "") + ' aria-label="Level ' + (i + 1) + ": " + esc(L.title) + (s ? ", " + s + " stars" : "") + '"><b>' + (i + 1) + "</b><small>" + "★★★".slice(0, s) + "<i>" + "★★★".slice(0, 3 - s) + "</i></small></button></li>";
      }).join("");
      each("[data-l]", function (b) { b.addEventListener("click", function () { level = +b.dataset.l; if (st) st.set("level", String(level + 1)); start(); }); }, ol);
    }
    function reset() {
      run.stop = true; run = { stop: false }; clearInterval(blitzTimer); fever(false);
      root.classList.toggle("br-rama", mode === "ramayana");
      root.classList.toggle("br-3d-on", !!L3); want3d(); if (L3) L3.setRavana(mode === "ramayana"); // every mode plays in the same world; Ravana only in Siege of Lanka
      win.hidden = true; panel.hidden = true; panel.innerHTML = ""; found.innerHTML = ""; say("");
      h("time").textContent = "0:00";
      map();
    }

    // ---------- start a level / the daily lock ----------
    function start() {
      reset();
      var L, rsa = null;
      if (mode === "daily") {
        var D = dailyInfo(), primes = PR.filter(function (p) { return p > 20; }), a = 0, b = 0;
        while (a === b) { a = primes[Math.floor(D.rnd() * primes.length)]; b = primes[Math.floor(D.rnd() * primes.length)]; }
        L = { title: "Daily lock #" + D.num, kind: "rsa", tools: ["hint"], intro: "Same lock for everyone today (" + D.key + ", UTC). Fewest throws wins. Share your result.", daily: D };
        rsa = makeRsa(B(a), B(b), WORDS[Math.floor(D.rnd() * WORDS.length)]);
      } else {
        L = mode === "ramayana" ? RAMA[head] : LEVELS[level];
        if (L.kind === "rsa") { var p, q; do { p = randomPrime(L.digits, secureRand); q = randomPrime(L.digits, secureRand); } while (p === q); rsa = makeRsa(p, q, L.msg); }
      }
      G = { L: L, rsa: rsa, throws: 0, hints: 0, misses: 0, log: [], t0: 0, done: false, tried: {}, fis: 0 };
      G.tint = mode === "daily" ? "#34D399" : mode === "ramayana" ? "#F59E0B" : "#4FB3C9";
      $(".br-title", root).textContent = (mode === "campaign" ? "Level " + (level + 1) + " · " : "") + L.title;
      $(".br-intro", root).textContent = L.intro;
      hud();
      if (mode === "ramayana") drawRavana();
      if (!reduced) splash(mode === "daily" ? "DAILY #" + L.daily.num : mode === "ramayana" ? L.en.toUpperCase() : "LEVEL " + (level + 1), mode === "ramayana" ? "Head " + (head + 1) + " of 10 · " + L.v : L.title, mode === "ramayana" ? 1500 : 1100);
      if (L.kind === "final") return startFinal();
      if (L.kind === "composite") {
        var pool = [60, 84, 90, 126, 132, 150, 180, 210, 252, 330, 390, 462];
        G.cur = B(pool[Math.floor(secureRand() * pool.length)]); G.orig = G.cur;
        drawLock(G.cur.toString(), G.tint);
        nEl.innerHTML = "";
        $(".br-cipher", root).innerHTML = "";
      } else {
        G.cur = rsa.n;
        drawLock(rsa.n.toString(), G.tint);
        var digits = rsa.n.toString().length;
        nEl.innerHTML = digits > 6 ? '<span class="br-big">' + rsa.n + "</span><small>" + digits + "-digit lock · public key e = " + rsa.e + "</small>" : "<small>public key: n = " + rsa.n + ", e = " + rsa.e + "</small>";
        $(".br-cipher", root).innerHTML = '<span class="br-k">Secret message</span> <span class="br-c">' + rsa.cipher.join(" · ") + "</span>";
      }
      buildTray(L);
      buildTools(L);
    }

    function atomHtml(p, extra, k) { return '<button type="button" class="br-atom' + (extra || "") + '" data-p="' + p + '"' + (k ? ' data-k="' + k + '"' : "") + ' style="--h:' + hue(p) + '" aria-label="Throw ' + p + (k ? " (key " + k + ")" : "") + '">' + p + "</button>"; }
    function wireTray() { each(".br-atom", function (b) { b.addEventListener("click", function () { throwAt(B(b.dataset.p), b); }); }, tray); }
    function buildTray(L) {
      var zone = $(".br-trayzone", root);
      zone.hidden = !!L.trayless;
      if (L.trayless) return;
      var lim = L.kind === "composite" ? L.tray : Math.min(1000, Number(isqrt(G.cur)) + 40);
      var root2 = Number(isqrt(G.cur));
      $(".br-sqrt", root).innerHTML = L.kind === "composite" ? (isRama() ? "Rama's arrows are primes: tap one to loose it (or press 1–6)." : "Prime atoms: tap one to throw it (or press 1–6).") : "√n ≈ <b>" + root2 + "</b>. The smaller prime can't be bigger than that, so " + (isRama() ? "arrows" : "atoms") + " past the line are dimmed.";
      tray.innerHTML = sieve(lim).map(function (p, i) { return atomHtml(p, L.kind !== "composite" && p > root2 ? " br-beyond" : "", i < 9 ? i + 1 : 0); }).join("");
      var line = tray.querySelector(".br-beyond"); if (line) line.insertAdjacentHTML("beforebegin", '<span class="br-line" aria-hidden="true"></span>');
      wireTray();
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
      if (reduced || !from) return done(null, 0, 0);
      var a = from.getBoundingClientRect(), s = root.getBoundingClientRect(), c = lockCentre();
      var orb = document.createElement("span"), x0 = a.left - s.left, y0 = a.top - s.top;
      if (on3d()) { var rr3 = root.getBoundingClientRect(); sfx.throw(); return L3.arrow((a.left + a.width / 2 - rr3.left) / rr3.width, (a.top + a.height / 2 - rr3.top) / rr3.height, function () { done(null, 0, 0); }); }
      var arrow = full, dx = c.x - (x0 + a.width / 2), dy = c.y - (y0 + a.height / 2), live = true, ang = Math.atan2(dx, -dy) * 57.2958;
      orb.className = arrow ? "br-arrow br-flying" : "br-atom br-flying"; orb.textContent = arrow ? "" : label; orb.style.setProperty("--h", colour);
      orb.style.left = (arrow ? x0 + a.width / 2 - 1.5 : x0) + "px"; orb.style.top = (arrow ? y0 + a.height / 2 - 42 : y0) + "px";
      if (arrow) colour = "#FFB347";
      layer.appendChild(orb);
      sfx.throw();
      var an = arrow ? orb.animate([{ transform: "rotate(" + ang + "deg)" }, { transform: "translate(" + dx + "px," + dy + "px) rotate(" + ang + "deg)" }], { duration: 230, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" }) : orb.animate([{ transform: "translate(0,0) scale(1)" }, { transform: "translate(" + dx * 0.5 + "px," + (dy * 0.5 - 80) + "px) scale(1.4)" }, { transform: "translate(" + dx + "px," + dy + "px) scale(.6)" }], { duration: G && G.blitz ? 240 : 420, easing: "cubic-bezier(.3,0,.6,1)", fill: "forwards" });
      (function tr() { if (!live) return; var p = rel(orb); trail(p.x, p.y, colour); requestAnimationFrame(tr); })();
      an.onfinish = function () { live = false; done(orb, dx, dy); };
    }

    function throwAt(p, btn) {
      if (!G || G.done || G.busy) return;
      var key = p.toString(), g = G;
      if (!g.blitz && g.tried[key]) return say(key + " already tried: remainder " + g.tried[key] + ".", "bad");
      startClock(); g.busy = true;
      fly(btn, hue(p), key, function (orb, dx, dy) {
        if (G !== g || g.done) { if (orb) orb.remove(); return; }
        g.busy = false; g.throws++;
        var r = g.cur % p;
        if (g.blitz) { if (r === 0n) hit(p, btn, orb); else miss(p, r, btn, orb, dx, dy); return hud(); }
        if (r === 0n && p > 1n && p < g.cur) hit(p, btn, orb);
        else if (p >= g.cur) { g.misses++; g.log.push(0); shake(); deflect(orb, dx, dy); sfx.miss(); buzz(12); say(key + " is not smaller than " + g.cur + ". The factor must be.", "bad"); }
        else miss(p, r, btn, orb, dx, dy);
        hud();
      });
    }
    function miss(p, r, btn, orb, dx, dy) {
      G.misses++; G.log.push(0);
      shake(); deflect(orb, dx, dy); sfx.miss(); buzz(12);
      var c = lockCentre();
      if (G.blitz) { // a miss costs 2 seconds and the combo
        G.combo = 0; fever(false); G.end -= 2000;
        pop("−2 s", c.x, c.y - 40, "bad");
        return say(G.cur + " ÷ " + p + " leaves " + r + ". Combo lost.", "bad");
      }
      G.tried[p.toString()] = r.toString();
      pop("r = " + r, c.x, c.y - 40, "bad");
      say(G.cur + " ÷ " + p + " leaves remainder <b>" + r + "</b>. Not a factor.", "bad");
      if (btn) { btn.classList.add("br-tried"); btn.setAttribute("aria-label", p + ": tried, remainder " + r); btn.disabled = true; }
    }
    function hit(p, btn, orb) {
      var g = G, c = lockCentre();
      if (orb) orb.remove();
      g.log.push(1);
      buzz([20, 40, 30]);
      if (g.blitz) return blitzHit(p, c);
      sfx.crack();
      crack(hue(p));
      pop("✓ " + p, c.x, c.y - 50);
      if (btn && g.L.kind !== "composite") btn.classList.add("br-hit");
      found.insertAdjacentHTML("beforeend", '<span class="br-atom br-static" style="--h:' + hue(p) + '">' + p + "</span>");
      var rest = g.cur / p;
      if (g.L.kind === "composite") {
        g.cur = rest;
        say(p + " fits. " + (rest > 1n ? "What's left: " + rest + "." : ""), "good");
        setTimeout(function () {
          if (G !== g) return;
          if (rest === 1n || isPrime(rest)) {
            if (rest > 1n) found.insertAdjacentHTML("beforeend", '<span class="br-atom br-static" style="--h:' + hue(rest) + '">' + rest + "</span>");
            return finish();
          }
          drawLock(rest.toString(), g.tint, ++g.fis);
          each(".br-tried", function (b) { b.classList.remove("br-tried"); b.disabled = false; b.setAttribute("aria-label", "Throw " + b.dataset.p + (b.dataset.k ? " (key " + b.dataset.k + ")" : "")); }, tray);
          g.tried = {};
        }, reduced ? 50 : 650);
      } else {
        slowmo(70, 380);
        found.insertAdjacentHTML("beforeend", '<span class="br-atom br-static" style="--h:' + hue(rest) + '">' + rest + "</span>");
        setTimeout(function () { if (G === g) finish(); }, reduced ? 50 : 700);
      }
    }

    // ---------- Blitz: 60 seconds, crystals made of small primes, combos and fever ----------
    function startBlitz() {
      reset();
      $(".br-map", root).hidden = true; tools.innerHTML = ""; nEl.innerHTML = ""; $(".br-cipher", root).innerHTML = "";
      G = { blitz: true, L: { title: "Blitz", kind: "blitz" }, score: 0, combo: 0, maxCombo: 0, crystals: 0, throws: 0, misses: 0, hints: 0, log: [], tried: {}, t0: 0, end: 0, busy: true, done: false, fis: 0 };
      $(".br-title", root).textContent = "Blitz · 60 seconds";
      $(".br-intro", root).textContent = "Break each crystal all the way down to 1. Five hits in a row starts a fever: double points. A miss costs 2 seconds.";
      $(".br-trayzone", root).hidden = false; $(".br-type", root).hidden = true;
      $(".br-sqrt", root).textContent = "Tap an atom or press keys 1–9.";
      tray.innerHTML = BLITZ.map(function (p, i) { return atomHtml(p, "", i + 1); }).join("");
      wireTray();
      newCrystal(); hud();
      var g = G, n = reduced ? 0 : 3;
      (function count() {
        if (G !== g) return;
        if (n) { splash(String(n), "", 600); sfx.count(); n--; setTimeout(count, 650); return; }
        splash("GO!", "", 600); sfx.go();
        g.busy = false; g.t0 = performance.now(); g.end = g.t0 + 60000;
        blitzTimer = setInterval(blitzTick, 100);
      })();
    }
    function newCrystal() {
      var k = 2 + Math.min(2, Math.floor(G.crystals / 4)), lim = Math.min(9, 4 + G.crystals), n = 1n;
      for (var i = 0; i < k; i++) n *= B(BLITZ[Math.floor(secureRand() * lim)]);
      G.cur = n; G.fis = 0;
      G.tint = HUES[G.crystals % HUES.length];
      drawLock(n.toString(), G.tint, 0);
      say("Crystal " + (G.crystals + 1) + ": " + n, "");
    }
    function blitzHit(p, c) {
      var g = G;
      g.combo++; g.maxCombo = Math.max(g.maxCombo, g.combo);
      var pts = 100 * (g.combo >= 5 ? 2 : 1) * (1 + Math.floor(g.combo / 10));
      g.score += pts; g.cur /= p;
      sfx.combo(g.combo);
      pop("+" + pts, c.x, c.y - 50, g.combo >= 5 ? "hot" : "");
      burst(c.x, c.y, hue(p), 24); ring(c.x, c.y, hue(p), 80);
      if (g.combo === 5) { fever(true); splash("FEVER!", "double points", 900); sfx.fever(); award("fever"); }
      if (g.combo === 10) award("combo10");
      if (g.cur === 1n) {
        g.crystals++; g.score += 250; sfx.crack(); crack(g.tint);
        setTimeout(function () { pop("+250 CLEAR", c.x, c.y - 90, "hot"); }, 120);
        if (g.crystals === 1) award("first");
        setTimeout(function () { if (G === g && !g.done) newCrystal(); }, reduced ? 0 : 260);
      } else {
        drawLock(g.cur.toString(), g.tint, ++g.fis);
        say(p + " fits. What's left: " + g.cur + ".", "good");
      }
      hud();
    }
    function blitzTick() {
      var g = G; if (!g || !g.blitz || g.done || !g.end || g.paused) return;
      var left = g.end - performance.now(), sec = Math.ceil(left / 1000);
      hud();
      if (left <= 0) return blitzOver();
      if (sec <= 5 && sec !== g.lastSec) { g.lastSec = sec; sfx.tick(); }
    }
    function blitzOver() {
      var g = G; g.done = true; clearInterval(blitzTimer); fever(false); sfx.timeup(); splash("TIME!", "", 900);
      h("time").textContent = "0:00";
      var best = save.blitz.best || 0, isBest = g.score > best && g.score > 0;
      save.blitz = { best: Math.max(best, g.score), games: (save.blitz.games || 0) + 1, last: g.score }; store.set(save);
      var acc = g.throws ? Math.round((g.throws - g.misses) / g.throws * 100) : 0;
      addXp(g.score / 20);
      if (g.score >= 2000) award("blitz2k");
      if (g.score >= 5000) award("blitz5k");
      if (isBest) finale();
      setTimeout(function () {
        if (G !== g) return;
        win.innerHTML = '<p class="br-k">Time\'s up</p><h3 id="br-win-h">' + fmt(g.score) + " points</h3>" +
          (isBest ? '<p class="br-best">NEW BEST</p>' : '<p class="br-k">Best: ' + fmt(save.blitz.best) + "</p>") +
          '<p class="br-k">' + g.crystals + (g.crystals === 1 ? " crystal" : " crystals") + " · best combo ×" + g.maxCombo + " · " + acc + "% accuracy · +" + fmt(Math.round(g.score / 20)) + " XP</p>" +
          '<p class="br-actions"><button type="button" data-again>Play again</button><button type="button" data-share>Share</button><button type="button" data-menu>Menu</button></p>';
        win.hidden = false;
        $("[data-again]", win).addEventListener("click", startBlitz);
        $("[data-menu]", win).addEventListener("click", leave);
        var sh = $("[data-share]", win);
        sh.addEventListener("click", function () {
          var text = "BREAK RSA · Blitz\n⚡ " + fmt(g.score) + " points · " + g.crystals + " crystals · best combo ×" + g.maxCombo + "\nhttps://malavnaik.com/labs/rsa/?mode=blitz";
          if (navigator.share) navigator.share({ text: text }).catch(function () {});
          else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { sh.textContent = "Copied to clipboard"; }).catch(function () { window.prompt("Copy your result:", text); });
        });
        $("[data-again]", win).focus();
      }, reduced ? 0 : 900);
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
      G.done = true; sfx.win(); finale();
      var ms = G.t0 ? performance.now() - G.t0 : 0, s = stars(), R = G.rsa, xp = 0;
      if (mode === "campaign") { save.stars[level] = Math.max(save.stars[level] || 0, s); store.set(save); map(); xp = 30 * s; }
      if (mode === "ramayana") {
        if (head + 1 > (save.rama || 0)) { save.rama = head + 1; store.set(save); xp = 50; }
        map();
        var hd = root.querySelector('.rv-h[data-i="' + head + '"]');
        if (hd) { var hp = rel(hd), hs = on3d() && L3.headScreen(head); if (hs) { var rr4 = root.getBoundingClientRect(); hp = { x: hs.x * rr4.width, y: hs.y * rr4.height }; } burst(hp.x, hp.y, "#FFB347", 70); burst(hp.x, hp.y, "#FF4A1C", 30); ring(hp.x, hp.y, "#FFD58A", 120); hd.classList.remove("rv-cur"); hd.classList.add("rv-down"); }
        if (L3) L3.headDown(head);
        if (head === 9) { award("lanka"); if (!reduced) setTimeout(function () { splash("VICTORY", "Dharma prevails", 2600); confetti(200); }, 700); }
      }
      var plain = R ? decode(R.cipher.map(function (c) { return modPow(c, modInv(R.e, R.phi), R.n); }), R.k) : "";
      var dRes = null;
      if (mode === "daily") { dRes = { throws: G.throws, hints: G.hints, ms: ms, log: G.log.slice(0, 24) }; if (!save.daily[G.L.daily.key]) { save.daily[G.L.daily.key] = dRes; store.set(save); xp = 150; } award("daily"); if (streak() >= 3) award("streak3"); }
      award("first");
      if (s === 3 && mode === "campaign") award("stars3");
      if (G.unit === "steps") award("rho");
      if ([0, 1, 2, 3, 4, 5].every(function (i) { return save.stars[i]; })) award("campaign");
      if (xp) addXp(xp);
      var d = R ? modInv(R.e, R.phi) : 0n;
      var maths = R ? '<details><summary>Show the maths</summary><p class="br-mono">n = ' + R.p + " × " + R.q + "<br>φ(n) = (p − 1)(q − 1) = " + R.phi + "<br>d = e⁻¹ mod φ(n) = " + d + "<br>message block = c<sup>d</sup> mod n, read as letters (A = 1 … Z = 26, space = 0)</p></details>" : "";
      win.innerHTML = '<p class="br-k">Unlocked</p><h3 id="br-win-h">' + (R ? '<span class="br-plain"></span>' : (isRama() ? "Shattered by arrows: " : "Broken into atoms: ") + esc(G.orig + " = " + Array.prototype.map.call(found.children, function (e) { return e.textContent; }).join(" × "))) + "</h3>" +
        '<p class="br-stars" aria-label="' + s + ' stars">' + "★★★".slice(0, s) + '<span>' + "☆☆☆".slice(0, 3 - s) + "</span></p>" +
        '<p class="br-k">' + fmt(G.throws) + " " + (G.unit || (G.throws === 1 ? "throw" : "throws")) + (G.hints ? " · " + G.hints + (G.hints === 1 ? " hint" : " hints") : "") + (ms ? " · " + clock(ms) : "") + (xp ? " · +" + xp + " XP" : "") + "</p>" + maths +
        '<p class="br-actions">' + (mode === "daily" ? '<button type="button" data-share>Share result</button>' : mode === "ramayana" ? (head < 9 ? '<button type="button" data-next>Next head</button>' : "") : level < LEVELS.length - 1 ? '<button type="button" data-next>Next level</button>' : "") + '<button type="button" data-again>' + (mode === "daily" ? "Practise with a random lock" : "Play again") + '</button><button type="button" data-menu>Menu</button></p>';
      win.hidden = false;
      if (R) { // typewriter decrypt
        var out = $(".br-plain", win), i = 0, scr = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&";
        (function type() { if (i > plain.length) return; out.textContent = plain.slice(0, i) + (i < plain.length ? scr[Math.floor(Math.random() * scr.length)] : ""); i++; setTimeout(type, reduced ? 0 : 60); })();
      }
      var nx = $("[data-next]", win); if (nx) nx.addEventListener("click", function () { if (mode === "ramayana") head++; else { level++; if (st) st.set("level", String(level + 1)); } start(); });
      var g0 = G, showWin = function () { if (G !== g0) return; win.hidden = false; var fb = $("[data-next]", win) || $("[data-share]", win); if (fb) fb.focus(); };
      if (on3d() && mode === "ramayana") { win.hidden = true; setTimeout(showWin, reduced ? 0 : 2300); } else showWin(); // in 3D, let the head fall play first
      $("[data-again]", win).addEventListener("click", function () { if (mode === "daily") { mode = "campaign"; level = 1; if (st) { st.set("mode", "campaign"); st.set("level", "2"); } } start(); });
      $("[data-menu]", win).addEventListener("click", leave);
      var sh = $("[data-share]", win);
      if (sh) { sh.focus(); sh.addEventListener("click", function () {
        var r = save.daily[G.L.daily.key] || dRes;
        var text = "BREAK RSA · Daily lock #" + G.L.daily.num + "\n🔓 " + r.throws + (r.throws === 1 ? " throw" : " throws") + (r.hints ? " · " + r.hints + (r.hints === 1 ? " hint" : " hints") : "") + " · " + clock(r.ms) + "\n" + r.log.map(function (x) { return x ? "🟩" : "🟥"; }).join("") + "\nhttps://malavnaik.com/labs/rsa/?mode=daily";
        if (navigator.share) navigator.share({ text: text }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { sh.textContent = "Copied to clipboard"; }).catch(function () { window.prompt("Copy your result:", text); });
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
            b.disabled = false; b.textContent = "Try again"; award("wall");
          }
        }, function () { return my.stop; });
      });
      $("[data-verify]", tools).addEventListener("click", function () {
        startClock();
        var t0 = performance.now(), ok = B(RSA896.p) * B(RSA896.q) === B(RSA896.n), ms = performance.now() - t0;
        var c = lockCentre(); burst(c.x, c.y, ok ? "#34D399" : "#F87171", 90); (ok ? sfx.win : sfx.miss)();
        if (ok) { ring(c.x, c.y, "#FDE68A", 220); impactFrame(); award("verify"); }
        panel.hidden = false;
        panel.innerHTML = '<p class="br-k">RSA-896: the two primes published on 19 September 2026</p><p class="br-mono br-small">p = ' + RSA896.p + "<br><br>q = " + RSA896.q + "</p>" +
          '<p class="' + (ok ? "br-good" : "br-bad") + '"><b>' + (ok ? "p × q equals RSA-896, digit for digit." : "Mismatch.") + "</b> Checked in " + (ms < 1 ? "under a millisecond" : ms.toFixed(1) + " ms") + ". Finding those primes took tens of GPU-years. That gap, easy to check and hard to find, is what keeps RSA safe. <a href=\"https://saweis.net/posts/rsa-896.html\">Source</a></p>";
      });
    }

    // Sound check panel, only with ?debug=audio in the address: shows what the phone is doing with the game's sound and
    // offers two tests (the game's sound system, and a plain audio file), so a screenshot shows where sound is blocked.
    if (st && st.get("debug") === "audio") {
      var dbg = document.createElement("div"); dbg.className = "br-debug";
      dbg.innerHTML = '<p><b>Sound check</b></p><pre></pre><p><button type="button" data-t="game">Test 1: game sound</button> <button type="button" data-t="plain">Test 2: plain audio file</button> <button type="button" data-t="beep">Test 3: simple beep</button> <button type="button" data-t="copy">Copy results</button></p><p class="br-debug-r"></p>';
      card.appendChild(dbg);
      var out = $("pre", dbg), res = $(".br-debug-r", dbg), log2 = [], say2 = function (t) { log2.push(t); res.textContent = log2.join("\n"); };
      setInterval(function () {
        var c = snd.ctx, n = Object.keys(bank).reduce(function (a, k) { return a + bank[k].length; }, 0);
        out.textContent = "Sound switch: " + (snd.on ? "on" : "off") + " · Music switch: " + (music.on ? "on" : "off") + " · music playing: " + music.playing +
          "\nAudio engine: " + (c ? c.state + ", " + c.sampleRate + " Hz" : "not started yet") + (snd.err ? " · error: " + snd.err : "") +
          "\nRecorded notes loaded: " + n + " of 32 · iPhone/iPad: " + isIOS + " · audio session: " + (navigator.audioSession ? navigator.audioSession.type : "not supported") +
          "\nBrowser: " + navigator.userAgent;
      }, 500);
      dbg.addEventListener("click", function (e) {
        var b = e.target.closest("[data-t]"); if (!b) return;
        if (b.dataset.t === "game") { unlockAudio(true); var c = ac(); if (!c) return say2("Test 1: the game's sound system could not start (" + (snd.err || "no detail") + ")."); Promise.resolve(c.resume()).then(function () { tone([523, 659, 784, 1047], 0.6, "triangle", 0.2); say2("Test 1 played a 4-note chime through the game's sound system. Audio engine: " + c.state + "."); }).catch(function (er) { say2("Test 1 failed: " + er); }); }
        else if (b.dataset.t === "plain") { var a = new Audio(new URL("../audio/fluidr3/flute/D5.mp3", SELF).href); a.play().then(function () { say2("Test 2 is playing a flute note as a plain audio file."); }).catch(function (er) { say2("Test 2 was blocked: " + (er && er.name) + " " + (er && er.message)); }); }
        else if (b.dataset.t === "beep") { // a one-second 660 Hz tone written as a WAV file in memory: no download, no file format question
          var n3 = 22050, buf3 = new ArrayBuffer(44 + n3 * 2), v3 = new DataView(buf3), w3 = function (o, t) { for (var i = 0; i < t.length; i++) v3.setUint8(o + i, t.charCodeAt(i)); };
          w3(0, "RIFF"); v3.setUint32(4, 36 + n3 * 2, true); w3(8, "WAVEfmt "); v3.setUint32(16, 16, true); v3.setUint16(20, 1, true); v3.setUint16(22, 1, true);
          v3.setUint32(24, 22050, true); v3.setUint32(28, 44100, true); v3.setUint16(32, 2, true); v3.setUint16(34, 16, true); w3(36, "data"); v3.setUint32(40, n3 * 2, true);
          for (var k3 = 0; k3 < n3; k3++) v3.setInt16(44 + k3 * 2, Math.sin(k3 / 22050 * 660 * 6.2832) * 12000 * Math.min(1, (n3 - k3) / 2000), true);
          var a3 = new Audio(URL.createObjectURL(new Blob([buf3], { type: "audio/wav" })));
          a3.play().then(function () { say2("Test 3 is playing a one-second beep."); }).catch(function (er) { say2("Test 3 was blocked: " + (er && er.name) + " " + (er && er.message)); });
        }
        else { var txt = out.textContent + "\n" + res.textContent, done = function () { b.textContent = "Copied"; };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(function () { window.prompt("Copy these results:", txt); });
          else window.prompt("Copy these results:", txt); }
      });
    }
    if (st && !card.querySelector(".share")) card.appendChild(st.link(card));
    renderMenu(); resize(); wake();
  };
})();
