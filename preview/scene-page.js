/* 圣诞树预览：Canvas 场景直接复用 utils/tree.js。 */
(function () {
  'use strict';
  const Tree = window.__mods && window.__mods.tree;
  const Sound = window.PreviewSound;
  const cfg = window.SCENE_CONFIG || {};
  const canvas = document.getElementById('stage');
  const hint = document.getElementById('hint');
  const loading = document.getElementById('loading');
  const counter = document.getElementById('counter');
  const minusBtn = document.getElementById('minusBtn');
  const plusBtn = document.getElementById('plusBtn');
  const countNum = document.getElementById('countNum');
  const frogPicker = document.getElementById('frogPicker');
  const wishLine = document.getElementById('wishLine');
  const wishText = document.getElementById('wishText');
  const waveBtn = document.getElementById('waveBtn');
  const wishModal = document.getElementById('wishModal');
  const wishInput = document.getElementById('wishInput');
  const wishCount = document.getElementById('wishCount');
  const wishClearBtn = document.getElementById('wishClearBtn');
  const wishCancelBtn = document.getElementById('wishCancelBtn');
  const wishSaveBtn = document.getElementById('wishSaveBtn');
  const shareTreeBtn = document.getElementById('shareTreeBtn');
  const ornModal = document.getElementById('ornModal');
  const ornPhotos = document.getElementById('ornPhotos');
  const ornInput = document.getElementById('ornInput');
  const ornCancelBtn = document.getElementById('ornCancelBtn');
  const ornSaveBtn = document.getElementById('ornSaveBtn');
  const ornFile = document.getElementById('ornFile');
  let count = 88;
  try {
    const saved = Number(localStorage.getItem('naiwa_tree_count'));
    if (saved) count = Math.max(24, Math.min(104, Math.round((saved - 24) / 8) * 8 + 24));
  } catch (_) {}
  let scene = null;
  let active = null;
  let wish = '';
  try { wish = localStorage.getItem('naiwa_tree_wish') || ''; } catch (_) {}
  let ornTarget = -1;
  let savedOrns = [];
  try { const raw = JSON.parse(localStorage.getItem('naiwa_tree_ornaments') || '[]'); savedOrns = Array.isArray(raw) ? raw : []; } catch (_) { savedOrns = []; }
  function showWish() {
    if (!wishLine) return;
    wishLine.hidden = !wish;
    if (wishText) wishText.textContent = wish;
  }
  function syncWishCount() { if (wishCount && wishInput) wishCount.textContent = (wishInput.value || '').length + ' / 24'; }
  function openWish() {
    if (!wishModal) return;
    wishInput.value = wish;
    syncWishCount();
    if (wishClearBtn) wishClearBtn.hidden = !wish;
    wishModal.hidden = false;
    setTimeout(function () { try { wishInput.focus(); } catch (_) {} }, 60);
  }
  function closeWish() { if (wishModal) wishModal.hidden = true; }
  showWish();
  if (wishInput) wishInput.addEventListener('input', syncWishCount);
  if (wishCancelBtn) wishCancelBtn.addEventListener('click', closeWish);
  if (wishSaveBtn) wishSaveBtn.addEventListener('click', function () {
    const text = String((wishInput && wishInput.value) || '').trim().slice(0, 24);
    if (!text) { PreviewUI.toast('先写一句愿望吧'); return; }
    wish = text;
    try { localStorage.setItem('naiwa_tree_wish', wish); } catch (_) {}
    showWish(); closeWish(); Sound.chime(); PreviewUI.buzz();
    PreviewUI.toast('愿望挂上星星啦 ✦', 1800);
  });
  if (wishClearBtn) wishClearBtn.addEventListener('click', function () {
    wish = '';
    try { localStorage.removeItem('naiwa_tree_wish'); } catch (_) {}
    showWish(); closeWish(); Sound.tap();
  });
  if (wishModal) wishModal.addEventListener('click', function (e) { if (e.target === wishModal) closeWish(); });
  if (waveBtn) waveBtn.addEventListener('click', function () {
    if (!scene) return;
    scene.wave(); Sound.chime(); PreviewUI.buzz();
    if (window.PreviewStamps) { try { PreviewStamps.add('tree'); } catch (_) {} }
  });
  // ---- 给奶娃挂小拍立得 / 愿望：树上挂件 ----
  const ORN_PHOTOS = [
    { key: 'p14', name: '雀跃', thumb: '../assets/covers/p14.jpg' },
    { key: 'p16', name: '双V', thumb: '../assets/covers/p16.jpg' },
    { key: 'p05', name: '叉腰', thumb: '../assets/covers/p05.jpg' }
  ];
  function buildOrnPhotos() {
    if (!ornPhotos) return;
    ornPhotos.innerHTML = '';
    ORN_PHOTOS.forEach(function (p) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'orn-photo';
      b.innerHTML = '<span class="orn-thumb"><img src="' + p.thumb + '" alt=""></span><span class="orn-photo-name">' + p.name + '</span>';
      b.addEventListener('click', function () { addOrn({ type: 'photo', key: p.key }); });
      ornPhotos.appendChild(b);
    });
    const a = document.createElement('button'); a.type = 'button'; a.className = 'orn-photo album';
    a.innerHTML = '<span class="orn-thumb"><span class="orn-plus">＋</span></span><span class="orn-photo-name">相册</span>';
    a.addEventListener('click', function () { if (ornFile) ornFile.click(); });
    ornPhotos.appendChild(a);
  }
  buildOrnPhotos();
  function openOrn(frogId) {
    if (!ornModal) return;
    ornTarget = frogId;
    if (ornInput) ornInput.value = '';
    ornModal.hidden = false;
  }
  function closeOrn() { if (ornModal) ornModal.hidden = true; ornTarget = -1; }
  function addOrn(data) {
    if (!scene || ornTarget < 0) return;
    scene.addOrnament(ornTarget, data).then(function (orn) {
      if (!orn) { PreviewUI.toast('照片没加载成功，换一张试试'); return; }
      const stored = { id: orn.id, frogId: orn.frogId, type: orn.type };
      if (orn.key) stored.key = orn.key;
      if (orn.src) stored.src = orn.src;
      if (orn.text) stored.text = orn.text;
      savedOrns = savedOrns.concat([stored]);
      try { localStorage.setItem('naiwa_tree_ornaments', JSON.stringify(savedOrns)); } catch (_) {}
      closeOrn(); Sound.chime(); PreviewUI.buzz();
      PreviewUI.toast(orn.type === 'photo' ? '小拍立得挂上树啦 ✦' : '愿望挂上树啦 ✦', 1600);
    });
  }
  if (ornCancelBtn) ornCancelBtn.addEventListener('click', closeOrn);
  if (ornModal) ornModal.addEventListener('click', function (e) { if (e.target === ornModal) closeOrn(); });
  if (ornSaveBtn) ornSaveBtn.addEventListener('click', function () {
    const text = String((ornInput && ornInput.value) || '').trim().slice(0, 12);
    if (!text) { PreviewUI.toast('先写一句愿望吧'); return; }
    addOrn({ type: 'wish', text: text });
  });
  if (ornInput) ornInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ornSaveBtn && ornSaveBtn.click(); } });
  function readOrnFile(file) {
    return new Promise(function (resolve) {
      if (!file) { resolve(null); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        try {
          const c = document.createElement('canvas'); const s = 360; c.width = s; c.height = s;
          const g = c.getContext('2d'); const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
          const sc = Math.max(s / iw, s / ih), sw = s / sc, sh = s / sc;
          g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, s, s);
          resolve(c.toDataURL('image/jpeg', 0.82));
        } catch (_) { resolve(null); }
        try { URL.revokeObjectURL(url); } catch (_) {}
      };
      img.onerror = function () { try { URL.revokeObjectURL(url); } catch (_) {} resolve(null); };
      img.src = url;
    });
  }
  if (ornFile) ornFile.addEventListener('change', function () {
    const f = ornFile.files && ornFile.files[0]; if (!f) return;
    readOrnFile(f).then(function (dataUrl) {
      ornFile.value = '';
      if (!dataUrl) { PreviewUI.toast('这张照片打不开，换一张试试'); return; }
      addOrn({ type: 'photo', src: dataUrl });
    });
  });
  if (shareTreeBtn) shareTreeBtn.addEventListener('click', function () {
    if (!scene) return;
    setTimeout(function () {
      canvas.toBlob(function (blob) {
        if (!blob) { PreviewUI.toast('导出失败，再试一次'); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = '我的圣诞树.jpg';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        PreviewUI.copyText(location.href).then(function (ok) {
          PreviewUI.toast(ok ? '我的圣诞树已保存，链接也复制啦' : '我的圣诞树已保存（在下载里）', 2000);
        });
      }, 'image/jpeg', 0.9);
    }, 160);
  });

  function initPicker(s) {
    const styles = window.__mods && window.__mods.frogStyles && window.__mods.frogStyles.TREE_STYLES;
    if (!frogPicker || !styles) return;
    let cur = 'classic';
    try { cur = localStorage.getItem('naiwa_tree_frog') || 'classic'; } catch (_) {}
    if (!styles.some(function (x) { return x.id === cur; })) cur = 'classic';
    function sync() {
      Array.from(frogPicker.children).forEach(function (el) { el.classList.toggle('on', el.dataset.id === cur); });
    }
    styles.forEach(function (st) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'frog-chip'; b.dataset.id = st.id;
      b.setAttribute('aria-label', st.name);
      b.innerHTML = '<span class="frog-thumb"><img src="' + st.thumb.replace(/^\/assets\//, '../assets/') + '" alt=""></span><span class="frog-name">' + st.name + '</span>';
      b.addEventListener('click', function () {
        if (!s.frogStyle(st.id)) return;
        cur = st.id;
        try { localStorage.setItem('naiwa_tree_frog', cur); } catch (_) {}
        sync(); Sound.tap();
        if (window.PreviewStamps) { try { PreviewStamps.add('tree'); } catch (_) {} }
      });
      frogPicker.appendChild(b);
    });
    s.frogStyle(cur);
    sync();
    frogPicker.hidden = false;
  }

  function pointOf(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function hideHint() { if (hint) hint.style.opacity = '0'; }
  function updateCount() {
    if (countNum) countNum.textContent = String(count);
    if (minusBtn) minusBtn.classList.toggle('disabled', count <= 24);
    if (plusBtn) plusBtn.classList.toggle('disabled', count >= 104);
  }
  function bump(delta) {
    if (!scene) return;
    const next = Math.max(24, Math.min(104, count + delta));
    if (next === count) return;
    count = next;
    scene.count(count);
    updateCount();
    Sound.tap();
    if (window.PreviewStamps) { try { PreviewStamps.add('tree'); } catch (_) {} }
    PreviewUI.buzz();
    try { localStorage.setItem('naiwa_tree_count', String(count)); } catch (_) {}
  }
  if (minusBtn) minusBtn.addEventListener('click', function () { bump(-8); });
  if (plusBtn) plusBtn.addEventListener('click', function () { bump(8); });
  updateCount();

  canvas.createImage = () => new Image();
  canvas.requestAnimationFrame = (cb) => window.requestAnimationFrame(cb);
  canvas.cancelAnimationFrame = (id) => window.cancelAnimationFrame(id);

  const rect = canvas.getBoundingClientRect();
  Tree.create(canvas, {
    width: rect.width,
    height: rect.height,
    dpr: Math.min(window.devicePixelRatio || 1, 1.5),
    base: '../assets/',
    count: count
  }).then(function (s) {
    scene = s;
    window.__scene = s;
    s.message('圣诞快乐');
    s.shape(cfg.shape || 'tree');
    s.open();
    s.start();
    if (loading) loading.hidden = true;
    if (hint) hint.hidden = false;
    if (counter) counter.hidden = false;
    if (waveBtn) waveBtn.hidden = false;
    if (shareTreeBtn) shareTreeBtn.hidden = false;
    s.setOrnaments(savedOrns);
    initPicker(s);
  }).catch(function (err) {
    console.error('[scene]', err);
    if (loading) loading.textContent = '画面暂时打不开，刷新试试';
  });

  canvas.addEventListener('pointerdown', function (e) {
    if (!scene) return;
    if (window.PreviewStamps) { try { PreviewStamps.add('tree'); } catch (_) {} }
    e.preventDefault();
    active = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    hideHint();
    const result = scene.down(pointOf(e));
    Sound.tap();
    if (result === 'hit') { Sound.bing(); PreviewUI.buzz(); }
    else if (result === 'star') openWish();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!scene || active !== e.pointerId) return;
    e.preventDefault();
    scene.move(pointOf(e));
  });
  function endPointer(e) {
    if (active === null) return;
    if (e.pointerId !== undefined && e.pointerId !== active) return;
    active = null;
    const id = scene ? scene.up() : -1;
    if (e.type === 'pointerup' && id >= 0) openOrn(id);
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // 视口尺寸变化（例如切到手机宽度）时重载预览，保证画布比例正确
  let lastW = 0, lastH = 0, timer = 0;
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      const r = canvas.getBoundingClientRect();
      // 只跟宽度变化（横竖屏）走；许愿/挂件输入法弹起只改高度，不重载丢输入。
      if (lastW && Math.abs(r.width - lastW) > 3) {
        clearTimeout(timer);
        timer = setTimeout(function () { location.reload(); }, 320);
      }
      lastW = r.width; lastH = r.height;
    }).observe(canvas);
  }
})();
