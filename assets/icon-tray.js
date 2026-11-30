// Work page icon box ("grab an icon & throw it"). Drag an icon with a mouse or finger and let go to throw it: it keeps its speed,
// slows with friction, bounces off the walls and the other icons, tilts as it moves, and drifts away from the mouse.
// A quick click (no drag) is a normal link to the project's card (assets/work.js does the jump and highlight).
// Plain JavaScript, no physics library. Loaded only on /work/.
// Runs only when animations are allowed, the screen is at least 768px wide and the box is on screen; otherwise the icons stay
// the still grid of links the HTML already shows (also what visitors without JavaScript get).
(function () {
  var box = document.querySelector(".itray");
  if (!box || !window.requestAnimationFrame) return;
  var area = box.querySelector(".itray-area"), caption = box.querySelector(".itray-caption"), still = caption.textContent;
  var items = Array.prototype.slice.call(area.children); // one <li> per project
  var allowed = matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
  var R = 32;              // icon radius in px (icons are 64px; they collide as circles)
  var FRICTION = 0.985;    // share of speed kept per frame (at 60 frames a second)
  var BOUNCE = 0.75;       // share of speed kept after hitting a wall or another icon
  var SHY = 90;            // icons within this many px of the mouse drift away from it
  var bodies = [], W = 0, H = 0, raf = 0, last = 0, live = false, onScreen = false, mouse = null;

  var clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  function measure() {
    W = area.clientWidth; H = area.clientHeight;
    bodies.forEach(function (b) { b.x = clamp(b.x, R, W - R); b.y = clamp(b.y, R, H - R); });
  }

  function start() {
    live = true;
    box.classList.add("is-live");
    caption.textContent = caption.dataset.live;
    measure();
    // Start spread over a grid, each with a small random push, so they drift and settle in.
    var cols = Math.ceil(items.length / 2), kick = function () { return (Math.random() - 0.5) * 6; };
    bodies = items.map(function (el, i) {
      return { el: el, x: (i % cols + 0.5) * W / cols, y: (Math.floor(i / cols) + 0.5) * H / 2, vx: kick(), vy: kick(), drag: null };
    });
    draw();
    wake();
  }
  function stop() {
    live = false;
    cancelAnimationFrame(raf); raf = 0;
    box.classList.remove("is-live");
    caption.textContent = still;
    items.forEach(function (el) { el.style.transform = ""; });
    bodies = [];
  }

  // One step of the simulation; k = frames passed at 60 a second, so speed doesn't depend on the screen's refresh rate.
  function step(k) {
    var fr = Math.pow(FRICTION, k);
    bodies.forEach(function (b) {
      if (b.drag) return;
      if (mouse) {
        var dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.sqrt(dx * dx + dy * dy);
        // Gentle, and none once the cursor is on the icon itself, so an icon can always be clicked.
        if (d > R && d < SHY) { var f = (1 - d / SHY) * 0.25 * k; b.vx += dx / d * f; b.vy += dy / d * f; }
      }
      b.vx *= fr; b.vy *= fr;
      b.x += b.vx * k; b.y += b.vy * k;
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * BOUNCE; } else if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * BOUNCE; }
      if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * BOUNCE; } else if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy) * BOUNCE; }
    });
    // Icons push each other apart. A dragged icon acts like a wall: only the other one moves.
    for (var i = 0; i < bodies.length; i++) for (var j = i + 1; j < bodies.length; j++) {
      var a = bodies[i], c = bodies[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      if (d >= 2 * R || (a.drag && c.drag)) continue;
      var nx = dx / d, ny = dy / d, over = 2 * R - d;
      var sa = a.drag ? 0 : c.drag ? 1 : 0.5, sc = 1 - sa;
      a.x -= nx * over * sa; a.y -= ny * over * sa; c.x += nx * over * sc; c.y += ny * over * sc;
      var closing = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (closing < 0) {
        var push = -closing * (1 + BOUNCE);
        a.vx -= nx * push * sa; a.vy -= ny * push * sa; c.vx += nx * push * sc; c.vy += ny * push * sc;
      }
    }
  }
  function draw() {
    bodies.forEach(function (b) {
      var tilt = clamp(b.vx * 1.5, -18, 18); // a slight lean in the direction it's moving
      b.el.style.transform = "translate(" + (b.x - R).toFixed(1) + "px," + (b.y - R).toFixed(1) + "px) rotate(" + tilt.toFixed(1) + "deg)";
    });
  }
  function loop(now) {
    raf = 0;
    if (!live || !onScreen || document.hidden) return; // paused off screen or in a background tab
    step(last ? Math.min((now - last) / (1000 / 60), 3) : 1);
    last = now;
    draw();
    // Sleep once everything is still; any pointer action wakes it again.
    if (mouse || bodies.some(function (b) { return b.drag || Math.abs(b.vx) + Math.abs(b.vy) > 0.02; })) raf = requestAnimationFrame(loop);
  }
  function wake() { if (live && onScreen && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(loop); } }

  // Dragging and throwing. The throw speed comes from the last ~100 ms of movement.
  var at = function (e) { var r = area.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }; };
  items.forEach(function (el, i) {
    el.addEventListener("pointerdown", function (e) {
      if (!live || e.button > 0) return;
      var b = bodies[i], p = at(e);
      b.drag = { id: e.pointerId, ox: p.x - b.x, oy: p.y - b.y, start: p, moved: false, trail: [p] };
      b.vx = b.vy = 0;
      box.classList.add("is-dragging");
      e.preventDefault(); // no text selection or browser image drag
      wake();
    });
    el.addEventListener("pointermove", function (e) {
      var b = bodies[i], d = b && b.drag;
      if (!d || d.id !== e.pointerId) return;
      var p = at(e);
      // Hold on to the pointer only once it's really a drag: capturing on press would send a plain click to the <li>, not the link.
      if (!d.moved && Math.abs(p.x - d.start.x) + Math.abs(p.y - d.start.y) > 6) { d.moved = true; el.setPointerCapture(e.pointerId); }
      b.x = clamp(p.x - d.ox, R, W - R); b.y = clamp(p.y - d.oy, R, H - R);
      d.trail.push({ x: b.x, y: b.y, t: p.t });
      while (d.trail.length > 2 && p.t - d.trail[0].t > 100) d.trail.shift();
    });
    function release(e) {
      var b = bodies[i], d = b && b.drag;
      if (!d || d.id !== e.pointerId) return;
      b.drag = null;
      box.classList.remove("is-dragging");
      var a = d.trail[0], z = d.trail[d.trail.length - 1], ms = z.t - a.t;
      if (d.moved && ms > 0 && e.timeStamp - z.t < 100) { // still moving when let go: throw it
        b.vx = clamp((z.x - a.x) / ms * (1000 / 60), -40, 40);
        b.vy = clamp((z.y - a.y) / ms * (1000 / 60), -40, 40);
      }
      el.dataset.dragged = d.moved ? "1" : "";
      wake();
    }
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
  });
  // After a drag, the click the browser fires is not a "go to this project" click: stop it before work.js sees it.
  area.addEventListener("click", function (e) {
    var li = e.target.closest("li");
    if (li && li.dataset.dragged) { e.preventDefault(); e.stopPropagation(); li.dataset.dragged = ""; }
  }, true);

  area.addEventListener("pointermove", function (e) { if (live && e.pointerType === "mouse") { mouse = at(e); wake(); } });
  area.addEventListener("pointerleave", function () { mouse = null; });

  new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; wake(); }).observe(box);
  document.addEventListener("visibilitychange", wake);
  if (window.ResizeObserver) new ResizeObserver(function () { if (live) { measure(); draw(); wake(); } }).observe(area);
  function check() { if (allowed.matches && !live) start(); else if (!allowed.matches && live) stop(); }
  if (allowed.addEventListener) allowed.addEventListener("change", check); else allowed.addListener(check);
  check();
})();
