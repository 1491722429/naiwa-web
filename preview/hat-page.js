/* 戴帽子预览：与小程序 package-hat/pages/hat/hat.js 相同的照片锚点、帽子参数和拖放逻辑。 */
(function () {
  'use strict';
  const PHOTOS = window.__mods.photos;
  const HATS = window.__mods.hats;
  const Sound = window.PreviewSound;
  const VW = 640, VH = 900;
  const PHOTO = { x: 14, y: 272, w: 612, h: 612, r: 20 };
  const PS = PHOTO.w / 640;
  const LAUGHS = ['哈哈哈'];
  const ARC_RX = 0.5, ARC_RY = 0.42, ARC_SNAP = 105;
  const MAX_WORN = 5;

  const canvas = document.getElementById('hatStage');
  const photoStrip = document.getElementById('photoStrip');
  const hatStrip = document.getElementById('hatStrip');
  const clearBtn = document.getElementById('clearBtn');
  const tip = document.getElementById('tip');
  const tipMain = document.getElementById('tipMain');
  const tipSub = document.getElementById('tipSub');
  const bubble = document.getElementById('bubble');
  const loading = document.getElementById('loading');
  const saveBtn = document.getElementById('saveBtn');
  const shareBtn = document.getElementById('shareBtn');
  const avatarBtn = document.getElementById('avatarBtn');
  const albumInput = document.getElementById('albumInput');
  const hatZoomBar = document.getElementById('hatZoomBar');
  const hatZoomOutBtn = document.getElementById('hatZoomOutBtn');
  const hatZoomInBtn = document.getElementById('hatZoomInBtn');
  const hatZoomPct = document.getElementById('hatZoomPct');
  const hatZoomResetBtn = document.getElementById('hatZoomResetBtn');

  let ctx = null;
  let dpr = 1;
  let view = { s: 1, ox: 0, oy: 0 };
  let rect = { left: 0, top: 0, width: 0, height: 0 };
  let ready = false;
  let photoIndex = 0;
  let selectedHat = null;
  let placed = false;
  let hatPos = null;
  let hatTilt = 0;
  let hatArc = 0;
  let dragging = false;
  let grabDX = 0, grabDY = 0;
  let bubbleTimer = 0;
  let worn = [];
  let customActive = false;
  let albumPhoto = null;
  let albumImg = null;
  let albumSrc = '';
  let unlocked = false;
  // 相机：世界(640×900) → 虚部舞台坐标；view 再负责虚部 → CSS 像素。
  let zoom = 1, panX = 0, panY = 0;
  const ZOOM_MIN = 0.8, ZOOM_MAX = 4, ZAX = 320, ZAY = 578;
  const pointers = new Map();
  let pinching = false, pinchStart = null, panning = false, panLast = null;
  const photoImgs = {};
  const hatImgs = {};

  const toLocal = (src) => src.replace(/^\/package-hat\/assets\//, '../package-hat/assets/');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const randTilt = () => (Math.random() * 2 - 1) * 0.12;
  const hatById = (id) => HATS.find(function (h) { return h.id === id; }) || null;
  const visiblePhotos = () => PHOTOS.filter(function (p) { return !p.hidden || unlocked; });
  const visibleHats = () => HATS.filter(function (h) { return !h.hidden || unlocked; });
  function drawCover(c, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width || w, ih = img.naturalHeight || img.height || h;
    const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
    c.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  }

  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image ' + src)); };
      img.src = src;
    });
  }

  function buildStrips() {
    const album = document.createElement('div');
    album.className = 'photo-thumb album-thumb';
    album.id = 'album-chip';
    album.setAttribute('aria-label', '从相册选照片');
    album.innerHTML = '<div class="album-empty"><span class="album-plus">＋</span><span class="album-txt">相册</span></div>';
    album.addEventListener('click', function () { if (albumInput) albumInput.click(); });
    photoStrip.appendChild(album);
    visiblePhotos().forEach(function (p, i) {
      const d = document.createElement('div');
      d.className = 'photo-thumb';
      d.dataset.index = String(i);
      d.setAttribute('aria-label', p.name);
      const img = document.createElement('img');
      img.src = toLocal(p.src);
      img.alt = '';
      d.appendChild(img);
      d.addEventListener('click', function () { pickPhoto(i); });
      photoStrip.appendChild(d);
    });
    visibleHats().forEach(function (h, i) {
      const d = document.createElement('div');
      d.className = 'hat-chip';
      d.dataset.index = String(i);
      d.setAttribute('aria-label', h.name);
      const img = document.createElement('img');
      img.src = toLocal(h.src);
      img.alt = '';
      const name = document.createElement('span');
      name.className = 'hn';
      name.textContent = h.name;
      d.appendChild(img);
      d.appendChild(name);
      d.addEventListener('click', function () { pickHat(i); });
      hatStrip.appendChild(d);
    });
  }

  function applyInitialFromURL() {
    const p = PreviewUI.param('photo');
    if (p) {
      const idx = PHOTOS.findIndex(function (x) { return x.id === p; });
      if (idx >= 0 && (!PHOTOS[idx].hidden || unlocked)) photoIndex = idx;
    }
    const h = PreviewUI.param('hat');
    if (h) {
      const hat = HATS.find(function (x) { return x.id === h && (!x.hidden || unlocked); });
      if (hat) {
        selectedHat = hat;
        placed = true;
        hatArc = 0;
        hatPos = Object.assign({}, arcPoint(0));
        hatTilt = arcTilt(0);
      }
    }
  }

  function currentPhoto() {
    if (customActive && albumPhoto) return albumPhoto;
    return PHOTOS[photoIndex] || PHOTOS[0];
  }
  function target() {
    const h = currentPhoto().head;
    return { x: PHOTO.x + h.x * PS, y: PHOTO.y + h.y * PS, w: h.w * PS };
  }
  function dimsFor(hat) {
    const t = target();
    const w = t.w * hat.factor;
    return { w: w, h: w * hat.aspect };
  }
  function hatDims() {
    return dimsFor(selectedHat);
  }
  function hoverPos() {
    const t = target();
    return { x: t.x + t.w * 0.52, y: t.y - 26 };
  }
  function arcPoint(phi) {
    const t = target();
    return { x: t.x + t.w * ARC_RX * Math.sin(phi), y: t.y + t.w * ARC_RY * (1 - Math.cos(phi)) };
  }
  function nearestArc(p) {
    let best = 0, bestDist = 1e9;
    for (let d = 0; d <= 65; d += 2.5) {
      for (const s of (d === 0 ? [1] : [-1, 1])) {
        const phi = s * d * Math.PI / 180;
        const a = arcPoint(phi);
        const dist = Math.hypot(p.x - a.x, p.y - a.y);
        if (dist < bestDist) { bestDist = dist; best = phi; }
      }
    }
    return { phi: best, dist: bestDist, pos: arcPoint(best) };
  }
  function arcTilt(phi) {
    return phi * 0.62 + (Math.random() * 2 - 1) * 0.045;
  }
  function tipData() {
    if (!selectedHat) {
      if (worn.length) return { main: '挑一顶帽子', sub: '再挑一顶叠着戴，点已戴的可以拿下来' };
      return { main: '挑一顶帽子', sub: '点帽子，再拖到头顶、两侧圆弧或相册照片上' };
    }
    if (placed) return { main: '戴好啦 · 可以叠一顶', sub: '' };
    if (customActive) return { main: '把帽子拖到照片里', sub: '想戴在哪就拖到哪' };
    return { main: '把帽子拖到奶娃头上', sub: '头顶或两侧圆弧都可以' };
  }

  function updateUI() {
    const albumChip = document.getElementById('album-chip');
    if (albumChip) {
      albumChip.classList.toggle('on', customActive);
      if (albumSrc) {
        if (!albumChip.querySelector('img')) albumChip.innerHTML = '';
        let img = albumChip.querySelector('img');
        if (!img) { img = document.createElement('img'); img.alt = ''; albumChip.appendChild(img); }
        img.src = albumSrc;
      }
    }
    const photoEls = Array.from(photoStrip.querySelectorAll('.photo-thumb:not(.album-thumb)'));
    photoEls.forEach(function (el, i) { el.classList.toggle('on', !customActive && i === photoIndex); });
    Array.from(hatStrip.children).forEach(function (el, i) {
      const h = visibleHats()[i];
      el.classList.toggle('on', !!selectedHat && !!h && h.id === selectedHat.id);
    });
    clearBtn.hidden = !selectedHat;
    const data = tipData();
    tipMain.textContent = data.main;
    tipSub.textContent = data.sub;
    tipSub.hidden = !data.sub;
    tip.classList.toggle('big', !selectedHat);
    centerInStrip(photoStrip.parentElement, customActive ? albumChip : photoStrip.querySelector('.photo-thumb.on'));
    centerInStrip(hatStrip.parentElement, hatStrip.querySelector('.on'));
  }
  function centerInStrip(container, item) {
    if (!container || !item) return;
    const cr = container.getBoundingClientRect(), er = item.getBoundingClientRect();
    if (!cr.width) return;
    container.scrollLeft += (er.left + er.width / 2) - (cr.left + cr.width / 2);
  }

  function measure() {
    rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, Math.max(1.5, 1080 / Math.max(1, rect.height), window.devicePixelRatio || 1));
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx = canvas.getContext('2d');
    const s = Math.min(rect.width / VW, rect.height / VH);
    view = { s: s, ox: (rect.width - VW * s) / 2, oy: (rect.height - VH * s) / 2 };
  }

  function stagePoint(e) {
    return { x: (e.clientX - rect.left - view.ox) / view.s, y: (e.clientY - rect.top - view.oy) / view.s };
  }
  function worldToStage(x, y) {
    return { x: ZAX + (x - ZAX) * zoom + panX, y: ZAY + (y - ZAY) * zoom + panY };
  }
  function clampCamera() {
    if (zoom <= 1.0001) { panX = 0; panY = 0; return; }
    const mx = ZAX * (zoom - 1), myMax = ZAY * (zoom - 1), myMin = -(900 - ZAY) * (zoom - 1);
    panX = clamp(panX, -mx, mx);
    panY = clamp(panY, myMin, myMax);
  }
  function syncZoom() {
    if (!hatZoomPct) return;
    hatZoomPct.textContent = Math.round(zoom * 100) + '%';
    if (hatZoomOutBtn) hatZoomOutBtn.classList.toggle('off', zoom <= ZOOM_MIN + 0.001);
    if (hatZoomInBtn) hatZoomInBtn.classList.toggle('off', zoom >= ZOOM_MAX - 0.001);
    if (hatZoomResetBtn) hatZoomResetBtn.classList.toggle('off', Math.abs(zoom - 1) < 0.01 && !panX && !panY);
  }
  function zoomAt(next, fx, fy) {
    next = clamp(next, ZOOM_MIN, ZOOM_MAX);
    const wx = ZAX + (fx - ZAX - panX) / zoom;
    const wy = ZAY + (fy - ZAY - panY) / zoom;
    zoom = next;
    panX = fx - ZAX - (wx - ZAX) * zoom;
    panY = fy - ZAY - (wy - ZAY) * zoom;
    clampCamera(); syncZoom(); draw();
  }
  function zoomStep(dir) {
    let next;
    if (dir > 0) next = zoom < 1 ? 1 : Math.min(ZOOM_MAX, zoom + 0.5);
    else next = zoom <= 1 ? ZOOM_MIN : Math.max(1, zoom - 0.5);
    const fx = (rect.width / 2 - view.ox) / view.s, fy = (rect.height / 2 - view.oy) / view.s;
    zoomAt(next, fx, fy);
    Sound.tap();
  }
  function resetZoom() {
    zoom = 1; panX = 0; panY = 0;
    syncZoom(); draw();
  }

  function draw() {
    if (!ctx || !ready) return;
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#f8f0dd';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    c.translate(view.ox, view.oy);
    c.scale(view.s, view.s);
    // 相机：围绕照片中心 (320,578) 缩放/平移；放大后看细节，帽子仍按世界坐标挂着。
    c.translate(ZAX + panX, ZAY + panY);
    c.scale(zoom, zoom);
    c.translate(-ZAX, -ZAY);

    c.save();
    c.shadowColor = 'rgba(70,55,25,.2)';
    c.shadowBlur = 24;
    c.shadowOffsetY = 10;
    c.fillStyle = '#fffdf7';
    roundRect(c, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, PHOTO.r);
    c.fill();
    c.restore();
    c.save();
    roundRect(c, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, PHOTO.r);
    c.clip();
    const pImg = customActive ? albumImg : photoImgs[currentPhoto().id];
    if (pImg) drawCover(c, pImg, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
    c.restore();

    const drawOne = function (hat, x, y, tilt) {
      if (!hat) return;
      const dims = dimsFor(hat);
      const img = hatImgs[hat.id];
      if (!img) return;
      c.save();
      c.translate(x, y);
      c.rotate(tilt || 0);
      c.drawImage(img, -hat.ax * dims.w, -hat.ay * dims.h, dims.w, dims.h);
      c.restore();
    };
    worn.forEach(function (w) { drawOne(hatById(w.hatId), w.x, w.y, w.tilt); });
    if (selectedHat && hatPos) drawOne(selectedHat, hatPos.x, hatPos.y, hatTilt);
    c.restore();
  }

  function clearBubble() {
    if (bubbleTimer) { clearTimeout(bubbleTimer); bubbleTimer = 0; }
    bubble.hidden = true;
  }
  function showBubble() {
    const t = target();
    const base = hatPos || target();
    const sp = worldToStage(clamp(base.x + t.w * 0.3, 40, 588), base.y - 52);
    const x = view.ox + sp.x * view.s;
    const y = view.oy + sp.y * view.s;
    bubble.textContent = LAUGHS[Math.floor(Math.random() * LAUGHS.length)];
    bubble.style.left = x.toFixed(1) + 'px';
    bubble.style.top = y.toFixed(1) + 'px';
    bubble.hidden = false;
    bubble.style.animation = 'none';
    void bubble.offsetWidth;
    bubble.style.animation = '';
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () { bubble.hidden = true; bubbleTimer = 0; }, 1400);
  }
  function laugh() {
    if (selectedHat && selectedHat.id === 'green') Sound.laughBig();
    else Sound.laugh();
  }

  function pickPhoto(i) {
    if (!ready || (!customActive && i === photoIndex)) return;
    Sound.tap();
    photoIndex = i;
    customActive = false;
    if (selectedHat) {
      if (placed) {
        if (hatArc !== null && hatArc !== undefined) {
          hatPos = Object.assign({}, arcPoint(hatArc));
          hatTilt = arcTilt(hatArc);
        }
      } else { hatPos = hoverPos(); hatTilt = -0.16; }
    }
    reanchorWorn();
    clearBubble();
    updateUI();
    draw();
  }
  function reanchorWorn() {
    if (customActive) return;
    worn.forEach(function (w) {
      if (w.arc !== null && w.arc !== undefined) {
        const p = arcPoint(w.arc);
        w.x = p.x; w.y = p.y; w.tilt = arcTilt(w.arc);
      }
    });
  }
  function commitActive() {
    if (!selectedHat || !placed || !hatPos) return true;
    if (worn.length >= MAX_WORN) { PreviewUI.toast('最多叠 ' + (MAX_WORN + 1) + ' 顶啦'); return false; }
    worn.push({ hatId: selectedHat.id, x: hatPos.x, y: hatPos.y, tilt: hatTilt || 0, arc: hatArc });
    return true;
  }
  function markStamp() {
    if (!window.PreviewStamps) return;
    const r = PreviewStamps.add('hat');
    if (r.allNew) PreviewUI.toast('集满 4 枚！隐藏款解锁', 2200);
    if (r.all) unlocked = true;
  }
  function pickHat(i) {
    if (!ready) return;
    const hat = visibleHats()[i];
    if (!hat) return;
    if (!commitActive()) return;
    Sound.tap();
    selectedHat = hat;
    placed = false;
    hatPos = hoverPos();
    hatTilt = -0.16;
    hatArc = 0;
    clearBubble();
    updateUI();
    draw();
  }
  function clearHat() {
    if (!ready || !selectedHat) return;
    Sound.tap();
    selectedHat = null;
    placed = false;
    hatPos = null;
    hatArc = 0;
    clearBubble();
    updateUI();
    draw();
  }
  function hitWorn(v) {
    for (let i = worn.length - 1; i >= 0; i--) {
      const w = worn[i], hat = hatById(w.hatId);
      if (!hat) continue;
      const dims = dimsFor(hat), left = w.x - hat.ax * dims.w, top = w.y - hat.ay * dims.h;
      if (v.x >= left - 22 && v.x <= left + dims.w + 22 && v.y >= top - 22 && v.y <= top + dims.h + 22) return i;
    }
    return -1;
  }
  function pickWorn(i) {
    if (i < 0 || i >= worn.length) return;
    if (!commitActive()) return;
    const w = worn.splice(i, 1)[0];
    selectedHat = hatById(w.hatId);
    hatPos = { x: w.x, y: w.y };
    hatTilt = w.tilt || 0;
    hatArc = w.arc === undefined ? null : w.arc;
    placed = false;
  }

  function toVirtual(e) {
    const s = stagePoint(e);
    return { x: ZAX + (s.x - ZAX - panX) / zoom, y: ZAY + (s.y - ZAY - panY) / zoom };
  }
  function beginPinch() {
    const vals = Array.from(pointers.values()).slice(0, 2);
    if (vals.length < 2) return;
    if (dragging) endDrag();
    dragging = false; panning = false; panLast = null; pinching = true;
    const dist = Math.max(1, Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y));
    const mid = { x: (vals[0].x + vals[1].x) / 2, y: (vals[0].y + vals[1].y) / 2 };
    pinchStart = {
      dist: dist, zoom: zoom, mid: mid,
      world: { x: ZAX + (mid.x - ZAX - panX) / zoom, y: ZAY + (mid.y - ZAY - panY) / zoom }
    };
    clearBubble();
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (!ready) return;
    e.preventDefault();
    Sound.ensure();
    const sp = stagePoint(e);
    pointers.set(e.pointerId, sp);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    if (pointers.size >= 2) { beginPinch(); return; }
    const v = toVirtual(e);
    if (selectedHat && hatPos) {
      const dims = hatDims();
      const a = hatPos;
      const left = a.x - selectedHat.ax * dims.w;
      const top = a.y - selectedHat.ay * dims.h;
      if (v.x >= left - 26 && v.x <= left + dims.w + 26 && v.y >= top - 26 && v.y <= top + dims.h + 26) {
        dragging = true;
        grabDX = a.x - v.x;
        grabDY = a.y - v.y;
        clearBubble();
        if (placed) {
          placed = false;
          updateUI();
          draw();
        }
        return;
      }
    }
    const wi = hitWorn(v);
    if (wi >= 0) {
      pickWorn(wi);
      dragging = true;
      grabDX = hatPos.x - v.x;
      grabDY = hatPos.y - v.y;
      clearBubble();
      updateUI();
      draw();
      return;
    }
    // 空白处单指拖动：放大后平移画布看细节（不移动帽子）
    if (zoom > 1.0001) { panning = true; panLast = sp; }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, stagePoint(e));
    if (pinching && pointers.size >= 2) {
      e.preventDefault();
      const vals = Array.from(pointers.values()).slice(0, 2);
      const dist = Math.max(1, Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y));
      const mid = { x: (vals[0].x + vals[1].x) / 2, y: (vals[0].y + vals[1].y) / 2 };
      zoom = clamp(pinchStart.zoom * dist / pinchStart.dist, ZOOM_MIN, ZOOM_MAX);
      panX = mid.x - ZAX - (pinchStart.world.x - ZAX) * zoom;
      panY = mid.y - ZAY - (pinchStart.world.y - ZAY) * zoom;
      clampCamera(); syncZoom(); draw(); return;
    }
    if (dragging && selectedHat) {
      e.preventDefault();
      const v = toVirtual(e);
      hatPos = {
        x: clamp(v.x + grabDX, 20, 620),
        y: clamp(v.y + grabDY, 24, 885)
      };
      draw(); return;
    }
    if (panning && pointers.size === 1) {
      e.preventDefault();
      const sp = stagePoint(e);
      if (panLast) { panX += sp.x - panLast.x; panY += sp.y - panLast.y; }
      panLast = sp; clampCamera(); syncZoom(); draw();
    }
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    if (!selectedHat || !hatPos) return;
    if (customActive) {
      hatPos = {
        x: clamp(hatPos.x, PHOTO.x + 18, PHOTO.x + PHOTO.w - 18),
        y: clamp(hatPos.y, PHOTO.y + 18, PHOTO.y + PHOTO.h - 18)
      };
      hatArc = null;
      placed = true;
      hatTilt = clamp((hatPos.x - 320) / 320, -1, 1) * 0.25 + (Math.random() * 2 - 1) * 0.045;
      laugh();
      PreviewUI.buzz();
      showBubble();
      markStamp();
    } else {
      const near = nearestArc(hatPos);
      if (near.dist <= ARC_SNAP) {
        hatArc = near.phi;
        hatPos = { x: near.pos.x, y: near.pos.y };
        placed = true;
        hatTilt = arcTilt(near.phi);
        laugh();
        PreviewUI.buzz();
        showBubble();
        markStamp();
      }
    }
    updateUI();
    draw();
  }
  function finishPointer(e) {
    pointers.delete(e.pointerId);
    if (pinching) {
      if (pointers.size < 2) { pinching = false; pinchStart = null; dragging = false; panning = false; panLast = null; }
      return;
    }
    if (dragging) endDrag();
    panning = false; panLast = null;
  }
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('wheel', function (e) {
    if (!ready) return;
    e.preventDefault();
    const sp = stagePoint(e);
    zoomAt(zoom * Math.exp(-e.deltaY * 0.0015), sp.x, sp.y);
    Sound.ensure();
  }, { passive: false });

  clearBtn.addEventListener('click', clearHat);
  if (hatZoomInBtn) hatZoomInBtn.addEventListener('click', function () { zoomStep(1); });
  if (hatZoomOutBtn) hatZoomOutBtn.addEventListener('click', function () { zoomStep(-1); });
  if (hatZoomResetBtn) hatZoomResetBtn.addEventListener('click', function () { resetZoom(); Sound.tap(); });

  if (albumInput) {
    albumInput.addEventListener('change', function () {
      const f = albumInput.files && albumInput.files[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      loadImage(url).then(function (img) {
        if (!ready) return;
        albumImg = img;
        albumSrc = url;
        customActive = true;
        albumPhoto = { id: 'album', name: '相册照片', src: url, custom: true, head: { x: 320, y: 110, w: 230 } };
        if (selectedHat) {
          if (placed) hatArc = null;
          else { hatPos = hoverPos(); hatTilt = -0.16; }
        }
        clearBubble();
        updateUI();
        draw();
        Sound.tap();
        albumInput.value = '';
      }).catch(function () { PreviewUI.toast('这张照片打不开，换一张试试'); });
    });
  }

  saveBtn.addEventListener('click', function () {
    if (!ready) return;
    // 和排成字一样：保存成图按完整 100% 画面导出，不把放大后的局部截进去。
    if (Math.abs(zoom - 1) > 0.01 || panX || panY) resetZoom();
    setTimeout(function () {
      canvas.toBlob(function (blob) {
        if (!blob) { PreviewUI.toast('保存失败，再试一次'); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '奶娃戴帽子.jpg';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        PreviewUI.toast('图片已保存（在下载里）', 1900);
      }, 'image/jpeg', 0.94);
    }, 150);
  });

  function avatarHats() {
    const list = worn.map(function (w) { return { hat: hatById(w.hatId), x: w.x, y: w.y, tilt: w.tilt }; });
    if (selectedHat && placed && hatPos) list.push({ hat: selectedHat, x: hatPos.x, y: hatPos.y, tilt: hatTilt });
    return list.filter(function (it) { return !!it.hat; });
  }
  function paintAvatar(c, size) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.fillStyle = '#f8f0dd'; c.fillRect(0, 0, size, size);
    const pad = 26, box = size - pad * 2, k = box / PHOTO.w, ox = pad - PHOTO.x * k, oy = pad - PHOTO.y * k;
    c.save(); roundRect(c, pad, pad, box, box, 44); c.clip();
    c.fillStyle = '#fffdf7'; c.fillRect(pad, pad, box, box);
    const img = customActive ? albumImg : photoImgs[currentPhoto().id];
    if (img) drawCover(c, img, pad, pad, box, box);
    avatarHats().forEach(function (it) {
      const d = dimsFor(it.hat), hi = hatImgs[it.hat.id];
      if (!hi) return;
      c.save(); c.translate(ox + it.x * k, oy + it.y * k); c.rotate(it.tilt || 0);
      c.drawImage(hi, -it.hat.ax * d.w * k, -it.hat.ay * d.h * k, d.w * k, d.h * k); c.restore();
    });
    c.restore();
    c.save(); roundRect(c, pad + 3, pad + 3, box - 6, box - 6, 41); c.strokeStyle = '#e7cf99'; c.lineWidth = 6; c.stroke(); c.restore();
  }
  if (avatarBtn) avatarBtn.addEventListener('click', function () {
    if (!ready) return;
    const cvs = document.createElement('canvas'); cvs.width = 640; cvs.height = 640;
    paintAvatar(cvs.getContext('2d'), 640);
    cvs.toBlob(function (blob) {
      if (!blob) { PreviewUI.toast('头像生成失败，再试一次'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = '奶娃头像.jpg';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      PreviewUI.toast('头像已保存（在下载里）', 1900);
    }, 'image/jpeg', 0.94);
  });

  shareBtn.addEventListener('click', async function () {
    const photo = currentPhoto();
    let hat = null;
    if (selectedHat && placed) hat = selectedHat;
    else if (worn.length) hat = hatById(worn[worn.length - 1].hatId);
    const hasHat = !!hat;
    let u;
    try {
      u = new URL(location.href);
      u.search = '';
      if (!photo.custom) u.searchParams.set('photo', photo.id);
      if (hasHat) u.searchParams.set('hat', hat.id);
    } catch (_) { u = null; }
    const title = photo.custom
      ? (hasHat ? '我给照片戴了顶「' + hat.name + '」🎄' : '来给照片戴顶帽子 🎄')
      : (hasHat ? '我给奶娃戴了顶「' + hat.name + '」🎄' : '来给奶娃戴顶帽子 🎄');
    if (u && navigator.share) {
      try { await navigator.share({ title: title, url: u.toString() }); return; } catch (_) {}
    }
    const ok = u ? await PreviewUI.copyText(u.toString()) : false;
    PreviewUI.toast(ok ? '链接已复制，可以发给朋友了' : '复制失败，直接复制地址栏吧', 1900);
  });

  async function init() {
    unlocked = !!(window.PreviewStamps && PreviewStamps.allDone());
    buildStrips();
    applyInitialFromURL();
    updateUI();
    const tasks = [];
    PHOTOS.forEach(function (p) { tasks.push(loadImage(toLocal(p.src)).then(function (img) { photoImgs[p.id] = img; })); });
    HATS.forEach(function (h) { tasks.push(loadImage(toLocal(h.src)).then(function (img) { hatImgs[h.id] = img; })); });
    try { await Promise.all(tasks); } catch (err) {
      console.error('[hat]', err);
      loading.textContent = '照片没加载出来，刷新试试';
      return;
    }
    measure();
    ready = true;
    loading.hidden = true;
    if (hatZoomBar) hatZoomBar.hidden = false;
    syncZoom();
    updateUI();
    draw();

    let resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (!ready) return;
        measure();
        clampCamera();
        syncZoom();
        clearBubble();
        draw();
      }, 140);
    });
  }

  window.__hatState = function () {
    return {
      ready: ready, photoIndex: photoIndex, hatId: selectedHat ? selectedHat.id : null,
      placed: placed, hatPos: hatPos ? { x: hatPos.x, y: hatPos.y } : null, hatTilt: hatTilt,
      hatArc: hatArc,
      worn: worn.map(function (w) { return { hatId: w.hatId, x: w.x, y: w.y, tilt: w.tilt, arc: w.arc }; }),
      customActive: customActive, unlocked: unlocked,
      target: target(),
      zoom: zoom, panX: Math.round(panX), panY: Math.round(panY), zoomMin: ZOOM_MIN, zoomMax: ZOOM_MAX,
      hatZoomPct: hatZoomPct ? hatZoomPct.textContent : '',
      view: view, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    };
  };

  init();
})();
