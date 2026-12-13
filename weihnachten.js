/* ============================================================
   RHÖNWERK — Weihnachts-Schnee (leicht, automatisch saisonal)
   - Läuft nur vom 1. Dezember bis 6. Januar, danach von selbst aus.
   - Eine einzige, schlanke Canvas-Ebene (keine Filter, kein Blur).
   - Pausiert, wenn der Tab im Hintergrund ist.
   - Kleiner Schalter unten links ("Schnee an/aus"), Wahl wird gemerkt.
   Zum sofortigen Entfernen: die Zeile <script src="weihnachten.js">
   aus den HTML-Seiten löschen.
   ============================================================ */
(function () {
  'use strict';

  var now = new Date();
  var y = now.getFullYear();
  var seasonStart = new Date(y, 11, 1);   // 1. Dezember
  var seasonEnd = new Date(y, 0, 7);      // bis einschließlich 6. Januar
  var inSeason = now >= seasonStart || now < seasonEnd;
  if (!inSeason) return;

  var KEY = 'rw-snow';
  function readPref() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function writePref(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* ohne Speicher weiter */ } }

  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* egal */ }

  /* ---------- Weihnachtsgruß im Footer ---------- */
  function greet() {
    var claims = document.querySelectorAll('.footer-bottom .claim');
    for (var i = 0; i < claims.length; i++) {
      claims[i].textContent = 'Frohe Weihnachten & ein gutes neues Jahr';
    }
  }

  /* ---------- Styles (nur für den Schnee) ---------- */
  var css = '' +
    '#rw-snow{position:fixed;inset:0;width:100%;height:100%;z-index:40;pointer-events:none;contain:strict}' +
    '.rw-snow-toggle{position:fixed;left:16px;bottom:16px;z-index:45;display:inline-grid;place-items:center;width:38px;height:38px;padding:0;' +
    'border-radius:50%;border:1px solid rgba(242,245,241,.18);background:rgba(16,22,21,.88);color:#b7c2bd;cursor:pointer;' +
    'transition:color .25s,border-color .25s,background .25s}' +
    '.rw-snow-toggle:hover,.rw-snow-toggle:focus-visible{color:#cef79e;border-color:rgba(206,247,158,.5)}' +
    '.rw-snow-toggle svg{width:18px;height:18px}' +
    '.rw-snow-toggle[aria-pressed="false"]{opacity:.7}' +
    '.rw-snow-toggle[aria-pressed="false"]::after{content:"";position:absolute;width:22px;height:2px;border-radius:2px;background:currentColor;transform:rotate(-45deg)}';
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- Canvas ---------- */
  var canvas = document.createElement('canvas');
  canvas.id = 'rw-snow';
  canvas.setAttribute('aria-hidden', 'true');
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Vorgerenderte weiche Flocken (günstig zu zeichnen)
  var sizes = [1.1, 1.6, 2.2, 3.0];
  var sprites = sizes.map(function (r) {
    var d = Math.ceil(r * 6);
    var c = document.createElement('canvas');
    c.width = c.height = d;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(255,255,255,.9)');
    grad.addColorStop(0.7, 'rgba(255,255,255,.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, d, d);
    return c;
  });

  var W = 0, H = 0, flakes = [], running = false, raf = 0, last = 0, enabled = true;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function makeFlake(randomY) {
    var s = Math.random();
    var idx = s < 0.45 ? 0 : s < 0.78 ? 1 : s < 0.94 ? 2 : 3;   // meist kleine, wenige große Flocken
    var depth = (idx + 1) / sprites.length;                      // große Flocken wirken näher: etwas schneller
    return {
      x: rnd(0, W),
      y: randomY ? rnd(-20, H) : rnd(-40, -6),
      i: idx,
      sp: (0.35 + depth * 0.55) * (reduced ? 0.5 : 1),
      ph: rnd(0, Math.PI * 2),
      amp: rnd(0.12, 0.38),
      a: 0.5 + depth * 0.35
    };
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W;
    canvas.height = H;
    var target = Math.round(Math.min(60, Math.max(24, W / 24)) * (reduced ? 0.5 : 1));
    while (flakes.length < target) flakes.push(makeFlake(true));
    if (flakes.length > target) flakes.length = target;
  }

  function frame(ts) {
    if (!running) return;
    var dt = (ts - last) / 16.67;
    last = ts;
    if (dt > 3) dt = 3;
    if (dt < 0.05) dt = 0.05;

    ctx.clearRect(0, 0, W, H);
    var wind = Math.sin(ts * 0.00025) * 0.18;                    // sanfter Wind
    for (var n = 0; n < flakes.length; n++) {
      var f = flakes[n];
      f.y += f.sp * dt;
      f.x += (Math.sin(ts * 0.0007 + f.ph) * f.amp + wind) * dt;
      if (f.y > H + 12) { flakes[n] = f = makeFlake(false); }
      if (f.x < -12) f.x = W + 8; else if (f.x > W + 12) f.x = -8;
      var sp = sprites[f.i];
      ctx.globalAlpha = f.a;
      ctx.drawImage(sp, f.x - sp.width / 2, f.y - sp.height / 2);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || !enabled || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ---------- Schalter ---------- */
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'rw-snow-toggle';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M12 2v20M4.2 7l15.6 10M19.8 7L4.2 17M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2"/></svg>';

  function render() {
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.setAttribute('aria-label', enabled ? 'Schneefall ausschalten' : 'Schneefall einschalten');
    btn.title = enabled ? 'Schnee aus' : 'Schnee an';
    canvas.style.display = enabled ? '' : 'none';
  }

  btn.addEventListener('click', function () {
    enabled = !enabled;
    writePref(enabled ? 'on' : 'off');
    render();
    if (enabled) { resize(); start(); } else { stop(); ctx.clearRect(0, 0, W, H); }
  });

  /* ---------- Start ---------- */
  function init() {
    enabled = readPref() !== 'off';
    document.body.appendChild(canvas);
    document.body.appendChild(btn);
    greet();
    render();
    resize();
    if (enabled) start();

    var t;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () { if (enabled) resize(); }, 150);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else if (enabled) start();
    });
  }

  if (document.body) init();
  else document.addEventListener('DOMContentLoaded', init);
})();
