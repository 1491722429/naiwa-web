/* 排成字预览：复用 utils/tree.js 的 text 形状和 utils/wish.js 的排字规则。 */
(function () {
  'use strict';
  const Tree = window.__mods.tree;
  const wish = window.__mods.wish;
  const Sound = window.PreviewSound;
  const canvas = document.getElementById('stage');
  const loading = document.getElementById('loading');
  const hint = document.getElementById('hint');
  const bottomBar = document.getElementById('bottomBar');
  const editor = document.getElementById('editor');
  const messageInput = document.getElementById('messageInput');
  const writeBtn = document.getElementById('writeBtn');
  const saveTextBtn = document.getElementById('saveTextBtn');
  const shareBtn = document.getElementById('shareBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  const applyBtn = document.getElementById('applyBtn');
  const zoomBar = document.getElementById('zoomBar');
  const zoomPct = document.getElementById('zoomPct');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');

  let scene = null;
  let active = null;
  const pointers = new Map();
  let pinching = false;
  let message = '圣诞快乐';

  try {
    const shared = PreviewUI.param('wish');
    if (shared) {
      const v = wish.normalizeWish(shared).value;
      if (v) message = v;
    } else {
      const saved = localStorage.getItem('naiwa_wish');
      if (saved) {
        const v = wish.normalizeWish(saved).value;
        if (v) message = v;
      }
    }
  } catch (_) {}

  function hideHint() { if (hint) hint.style.opacity = '0'; }
  function pointOf(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function syncZoom() {
    if (!scene || !zoomPct) return;
    const v = scene.view();
    zoomPct.textContent = Math.round(v.zoom * 100) + '%';
    zoomOutBtn.classList.toggle('off', v.zoom <= 0.8);
    zoomInBtn.classList.toggle('off', v.zoom >= 4);
    zoomResetBtn.classList.toggle('off', Math.abs(v.zoom - 1) < 0.01);
  }
  function zoomStep(dir) {
    if (!scene) return;
    const v = scene.view();
    let next;
    if (dir > 0) next = v.zoom < 1 ? 1 : Math.min(4, v.zoom + 0.5);
    else next = v.zoom <= 1 ? 0.8 : Math.max(1, v.zoom - 0.5);
    const r = canvas.getBoundingClientRect();
    scene.zoomAt(next, r.width / 2, r.height * 0.48);
    syncZoom();
    Sound.tap();
  }
  zoomInBtn.addEventListener('click', function () { zoomStep(1); });
  zoomOutBtn.addEventListener('click', function () { zoomStep(-1); });
  zoomResetBtn.addEventListener('click', function () { if (scene) { scene.resetView(); syncZoom(); } });

  canvas.createImage = () => new Image();
  canvas.requestAnimationFrame = (cb) => window.requestAnimationFrame(cb);
  canvas.cancelAnimationFrame = (id) => window.cancelAnimationFrame(id);

  const rect = canvas.getBoundingClientRect();
  Tree.create(canvas, {
    width: rect.width,
    height: rect.height,
    dpr: Math.min(window.devicePixelRatio || 1, 1.5),
    base: '../assets/'
  }).then(function (s) {
    scene = s;
    window.__scene = s;
    s.message(message);
    s.shape('text');
    s.open();
    s.start();
    loading.hidden = true;
    bottomBar.hidden = false;
    hint.hidden = false;
    zoomBar.hidden = false;
    syncZoom();
  }).catch(function (err) {
    console.error('[text]', err);
    if (loading) loading.textContent = '字暂时没能排出来，刷新试试';
  });

  function firstTwo() { const vals = Array.from(pointers.values()); return [vals[0], vals[1]]; }
  canvas.addEventListener('pointerdown', function (e) {
    if (!scene) return;
    e.preventDefault();
    pointers.set(e.pointerId, pointOf(e));
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    hideHint();
    if (pointers.size >= 2) {
      active = null;
      pinching = true;
      if (scene.up) scene.up();
      const pair = firstTwo();
      scene.pinchStart(pair[0], pair[1]);
      return;
    }
    if (pinching) return;
    active = e.pointerId;
    const result = scene.down(pointOf(e));
    Sound.tap();
    if (result === 'hit') { Sound.bounce(); PreviewUI.buzz(); }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!scene) return;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, pointOf(e));
    if (pinching && pointers.size >= 2) {
      e.preventDefault();
      const pair = firstTwo();
      scene.pinchMove(pair[0], pair[1]);
      return;
    }
    if (active !== e.pointerId) return;
    e.preventDefault();
    scene.move(pointOf(e));
  });
  function endPointer(e) {
    if (pointers.has(e.pointerId)) pointers.delete(e.pointerId);
    if (pinching) {
      if (pointers.size < 2) {
        pinching = false;
        active = null;
        if (scene) { scene.pinchEnd(); syncZoom(); }
      }
      return;
    }
    if (active === null) return;
    if (e.pointerId !== undefined && e.pointerId !== active) return;
    active = null;
    if (scene) scene.up();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', function (e) {
    if (!scene) return;
    e.preventDefault();
    hideHint();
    const p = pointOf(e);
    const v = scene.view();
    scene.zoomAt(v.zoom * Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    syncZoom();
  }, { passive: false });

  function openEditor() {
    hideHint();
    messageInput.value = message;
    editor.hidden = false;
    setTimeout(function () { try { messageInput.focus(); } catch (_) {} }, 80);
  }
  function closeEditor() { editor.hidden = true; }
  writeBtn.addEventListener('click', openEditor);
  cancelBtn.addEventListener('click', closeEditor);
  applyBtn.addEventListener('click', function () {
    const result = wish.normalizeWish(messageInput.value);
    if (!result.value) { PreviewUI.toast('先写几个字吧'); return; }
    if (result.overflow) PreviewUI.toast('最多显示 4 行，后面的先没排', 1500);
    message = result.value;
    editor.hidden = true;
    if (scene) { scene.message(message); scene.shape('text'); }
    syncZoom();
    if (window.PreviewStamps) {
      try { const r = PreviewStamps.add('text'); if (r.allNew) PreviewUI.toast('集满 4 枚！隐藏款解锁', 2200); } catch (_) {}
    }
    Sound.chime();
    try { localStorage.setItem('naiwa_wish', message); } catch (_) {}
    try {
      const u = new URL(location.href);
      if (message && message !== '圣诞快乐') u.searchParams.set('wish', message);
      else u.searchParams.delete('wish');
      history.replaceState(null, '', u.toString());
    } catch (_) {}
  });
  editor.addEventListener('pointerdown', function (e) { if (e.target === editor) closeEditor(); });

  saveTextBtn.addEventListener('click', function () {
    if (!scene) return;
    const v = scene.view();
    if (Math.abs(v.zoom - 1) > 0.01 || v.panX || v.panY) { scene.resetView(); syncZoom(); }
    // 等一帧完整祝福画好，再把整张画布导出成 JPG。
    setTimeout(function () {
      canvas.toBlob(function (blob) {
        if (!blob) { PreviewUI.toast('保存失败，再试一次'); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = '奶娃祝福.jpg';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        PreviewUI.toast('祝福成图已保存（在下载里）', 1900);
      }, 'image/jpeg', 0.94);
    }, 180);
  });

  shareBtn.addEventListener('click', async function () {
    let url = location.href;
    try {
      const u = new URL(location.href);
      u.search = '';
      if (message) u.searchParams.set('wish', message);
      url = u.toString();
    } catch (_) {}
    const ok = await PreviewUI.copyText(url);
    PreviewUI.toast(ok ? '祝福链接已复制，可以发给朋友了' : '复制失败，直接复制地址栏吧', 1900);
  });

  let lastW = 0, lastH = 0, timer = 0;
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      const r = canvas.getBoundingClientRect();
      // 只跟宽度变化（横竖屏）走；输入法弹起只改高度，不能因此 reload 把正在写的字关掉。
      if (lastW && Math.abs(r.width - lastW) > 3) {
        clearTimeout(timer);
        timer = setTimeout(function () { location.reload(); }, 320);
      }
      lastW = r.width; lastH = r.height;
    }).observe(canvas);
  }
})();
