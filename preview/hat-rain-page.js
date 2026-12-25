/* 帽子雨预览：逻辑复用 utils/hat-rain.js。 */
(function () {
  'use strict';
  const Rain = window.__mods.hatRain;
  const Sound = window.PreviewSound;
  const canvas = document.getElementById('rainCanvas');
  const overlay = document.getElementById('rainOver');
  const finalScore = document.getElementById('finalScore');
  const bestScore = document.getElementById('bestScore');
  const againBtn = document.getElementById('againBtn');
  let best = 0;
  try { best = Number(localStorage.getItem('naiwa_hat_rain_best')) || 0; } catch (_) {}
  if (bestScore) bestScore.textContent = String(best);

  canvas.createImage = () => new Image();
  canvas.requestAnimationFrame = (cb) => window.requestAnimationFrame(cb);
  canvas.cancelAnimationFrame = (id) => window.cancelAnimationFrame(id);
  const rect = canvas.getBoundingClientRect();
  const scene = Rain.create(canvas, {
    width: rect.width,
    height: rect.height,
    dpr: Math.min(window.devicePixelRatio || 1, 1.5),
    hatBase: '../package-hat/assets/hats/',
    frogBase: '../assets/',
    onSound: function (name) {
      if (name === 'bing') Sound.bing();
      else if (name === 'chime') Sound.chime();
      else if (name === 'miss') Sound.tap();
    },
    onEnd: function (r) {
      best = Math.max(best, r.score);
      try { localStorage.setItem('naiwa_hat_rain_best', String(best)); } catch (_) {}
      if (finalScore) finalScore.textContent = String(r.score);
      if (bestScore) bestScore.textContent = String(best);
      if (overlay) overlay.hidden = false;
      Sound.chime();
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
    }
  });
  scene.ready.then(function () {
    window.__rain = scene;
    scene.start();
  }).catch(function (err) {
    console.error('[hat-rain]', err);
  });

  function moveFromEvent(e) {
    if (!window.__rain) return;
    scene.moveTo(e.clientX - rect.left);
  }
  canvas.addEventListener('pointerdown', moveFromEvent);
  canvas.addEventListener('pointermove', moveFromEvent);
  canvas.addEventListener('touchmove', function (e) { if (e.touches && e.touches[0]) { scene.moveTo(e.touches[0].clientX - rect.left); e.preventDefault(); } }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (!window.__rain) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); scene.nudge(-30); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); scene.nudge(30); }
    else if ((e.key === 'r' || e.key === 'R') && overlay && !overlay.hidden) { overlay.hidden = true; scene.restart(); }
  });
  if (againBtn) againBtn.addEventListener('click', function () {
    if (overlay) overlay.hidden = true;
    Sound.tap();
    scene.restart();
  });
  if (window.ResizeObserver) {
    let timer = 0, lw = rect.width, lh = rect.height;
    new ResizeObserver(function () {
      const r = canvas.getBoundingClientRect();
      if (Math.abs(r.width - lw) > 3 || Math.abs(r.height - lh) > 3) { clearTimeout(timer); timer = setTimeout(function () { location.reload(); }, 320); }
    }).observe(canvas);
  }
})();
