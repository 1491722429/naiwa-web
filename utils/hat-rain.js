/* 帽子雨：接住掉下来的圣诞帽，漏接 3 顶就结束；奶娃是道具（大容器 / 加速）。
   纯 Canvas 场景，mini 与网页预览共用；不是完整游戏引擎，只是一局小游戏。 */
const HAT_IDS = ['santa', 'santapom', 'earflap', 'knit', 'tree', 'antlers', 'crown', 'gift', 'halo', 'party', 'snowman', 'green'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 难度分两段：前 10 秒是热身（每秒 +2%、约 0.72s→0.50s 掉一个），10 秒后突然进入暴雪
// （每秒 +12%，生成间隔 0.50/(1+0.22(t-10)) 一路缩，最快 0.06s 一个）；不设最高速度。
// 奶娃道具每 8 次掉落才出 1 个（约 12.5%）；每个效果 5 秒。
const WARM_SEC = 10, WARM_RAMP = 0.02, HOT_RAMP = 0.12;
const WARM_SPAWN0 = 0.72, WARM_SPAWN1 = 0.50, HOT_SPAWN_GROW = 0.22, MIN_SPAWN = 0.06;
const POWER_EVERY = 8, EFFECT_SEC = 5;
function rampAt(t) {
  t = Math.max(0, t);
  if (t <= WARM_SEC) return 1 + WARM_RAMP * t;
  return (1 + WARM_RAMP * WARM_SEC) * (1 + HOT_RAMP * (t - WARM_SEC));
}

function create(canvas, config) {
  const w = config.width, h = config.height, dpr = clamp(config.dpr || 1, 1, 2);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  if (!g) throw Error('2D canvas unavailable');
  const hatBase = config.hatBase || '/package-hat/assets/hats/';
  const frogBigBase = (config.frogBase || '/assets/') + 'frog-8.png';
  const frogFastBase = (config.frogBase || '/assets/') + 'frog-7.png';
  const hats = {}, frogs = {};
  let alive = true, running = false, over = false, raf = 0, last = 0;
  let score = 0, misses = 0, caught = 0, powerCaught = 0, time = 0;
  let basketX = w / 2, bigUntil = -1, fastUntil = -1;
  let items = [], spawnTimer = 0, spawnCount = 0, nextId = 1;
  let lastSound = '', bingCount = 0, msg = '', msgUntil = -1, flash = 0, endSent = false;
  let dropHats = 0, dropFrogs = 0;
  const snow = Array.from({ length: 34 }, (_, i) => ({ x: (i * 97.3) % w, y: (i * 61.7) % h, s: 0.7 + (i % 3) * 0.5, sp: 10 + (i % 7) * 3 }));
  // 平时容器（小桶）的宽度刚好等于一个掉落物的宽度；吃到「大」奶娃才变成 1.5 倍。
  const ITEM_W = Math.max(40, Math.min(52, w * 0.125));
  const baseBasketW = ITEM_W;
  const basketY = h - 64;

  function loadImage(src) {
    return new Promise((resolve) => {
      let im = null;
      try { im = canvas.createImage(); } catch (_) { resolve(null); return; }
      im.onload = () => { im.onload = null; im.onerror = null; resolve(im); };
      im.onerror = () => { im.onload = null; im.onerror = null; resolve(null); };
      im.src = src;
    });
  }
  async function loadAll() {
    const jobs = HAT_IDS.map((id) => loadImage(hatBase + id + '.png').then((im) => { if (im) hats[id] = im; }));
    jobs.push(loadImage(frogBigBase).then((im) => { if (im) frogs.big = im; }));
    jobs.push(loadImage(frogFastBase).then((im) => { if (im) frogs.fast = im; }));
    await Promise.all(jobs);
  }
  function roundRect(x, y, rw, rh, r) {
    r = Math.min(r, rw / 2, rh / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + rw - r, y); g.quadraticCurveTo(x + rw, y, x + rw, y + r);
    g.lineTo(x + rw, y + rh - r); g.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    g.lineTo(x + r, y + rh); g.quadraticCurveTo(x, y + rh, x, y + rh - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function basketW() { return bigUntil > time ? baseBasketW * 1.5 : baseBasketW; }
  function spawnEvery() {
    const t = Math.max(0, time);
    let base;
    if (t <= WARM_SEC) base = WARM_SPAWN0 + (WARM_SPAWN1 - WARM_SPAWN0) * (t / WARM_SEC);
    else base = WARM_SPAWN1 / (1 + HOT_SPAWN_GROW * (t - WARM_SEC));
    return Math.max(MIN_SPAWN, base) / ((fastUntil > time) ? 1.35 : 1);
  }
  function reset() {
    score = 0; misses = 0; caught = 0; powerCaught = 0; time = 0;
    basketX = w / 2; bigUntil = -1; fastUntil = -1;
    items = []; spawnTimer = 0.05; spawnCount = 0; nextId = 1;
    lastSound = ''; bingCount = 0; msg = ''; msgUntil = -1; flash = 0; endSent = false; over = false; last = 0; dropHats = 0; dropFrogs = 0;
  }
  function sound(name) {
    lastSound = name;
    if (typeof config.onSound === 'function') { try { config.onSound(name); } catch (_) {} }
  }
  function spawn() {
    const isFrog = spawnCount > 0 && spawnCount % POWER_EVERY === 0;
    const power = (Math.floor(spawnCount / POWER_EVERY) % 2 === 0) ? 'big' : 'fast';
    const size = isFrog ? Math.max(38, Math.min(48, w * 0.115)) : ITEM_W;
    const margin = size * 0.7;
    const x = margin + Math.random() * Math.max(1, w - margin * 2);
    if (isFrog) {
      dropFrogs++;
      items.push({ id: nextId++, kind: 'frog', power: power, x: x, y: -size, size: size, rot: (Math.random() * 2 - 1) * 0.2, vr: 0, vy: 120 + Math.random() * 40 });
    } else {
      dropHats++;
      const hatId = HAT_IDS[Math.floor(Math.random() * HAT_IDS.length)];
      items.push({ id: nextId++, kind: 'hat', hatId: hatId, x: x, y: -size, size: size, rot: (Math.random() * 2 - 1) * 0.35, vr: (Math.random() * 2 - 1) * 0.9, vy: 140 + Math.random() * 60 });
    }
    spawnCount++;
  }
  function update(dt) {
    time += dt;
    if (flash > 0) flash -= dt;
    if (msgUntil > 0 && time > msgUntil) msg = '';
    const fast = fastUntil > time;
    const ramp = rampAt(time);
    const speed = (fast ? 1.45 : 1) * ramp;
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawn();
      // 前 10 秒热身：0.72→0.50s 一个；10 秒后 0.50/(1+0.22(t-10))，最快 0.06s；「快」再 ×1.35 的频率。
      spawnTimer = spawnEvery();
    }
    const bw = basketW();
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.y += it.vy * speed * dt; it.rot += it.vr * dt;
      const nearTop = it.y + it.size * 0.34 >= basketY;
      const within = Math.abs(it.x - basketX) <= bw / 2 + it.size * 0.16;
      if (nearTop && within && it.y - it.size * 0.2 <= basketY + 30) {
        items.splice(i, 1);
        if (it.kind === 'frog') {
          powerCaught++;
          if (it.power === 'big') { bigUntil = time + EFFECT_SEC; msg = '大容器 +' + EFFECT_SEC + 's'; } else { fastUntil = time + EFFECT_SEC; msg = '加速 +' + EFFECT_SEC + 's'; }
          msgUntil = time + 1.5; sound('chime'); flash = 0.2;
        } else {
          caught++; score++; bingCount++; sound('bing'); flash = 0.22;
        }
        continue;
      }
      if (it.y - it.size * 0.5 > h + 12) {
        items.splice(i, 1);
        if (it.kind === 'hat') {
          misses++; sound('miss');
          if (misses >= 3 && !over) {
            over = true; running = false;
            if (!endSent) { endSent = true; if (typeof config.onEnd === 'function') { try { config.onEnd({ score: score, caught: caught, misses: misses }); } catch (_) {} } }
          }
        }
      }
    }
  }
  function drawHat(it) {
    const img = hats[it.hatId];
    g.save(); g.translate(it.x, it.y); g.rotate(it.rot);
    g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    if (img) g.drawImage(img, -it.size / 2, -it.size * 0.48, it.size, it.size * 0.96);
    else { g.fillStyle = '#d55741'; g.fillRect(-it.size / 2, -it.size / 2, it.size, it.size); }
    g.restore();
  }
  function drawFrog(it) {
    const img = frogs[it.power] || frogs.big || frogs.fast;
    g.save(); g.translate(it.x, it.y);
    g.shadowColor = 'rgba(255,214,120,.65)'; g.shadowBlur = 12;
    g.fillStyle = 'rgba(255,240,200,.16)'; g.beginPath(); g.arc(0, 0, it.size * 0.6, 0, Math.PI * 2); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    if (img) g.drawImage(img, -it.size / 2, -it.size / 2, it.size, it.size);
    else { g.fillStyle = '#f6d25b'; g.beginPath(); g.arc(0, 0, it.size * 0.42, 0, Math.PI * 2); g.fill(); }
    const bx = it.size * 0.34, by = -it.size * 0.36;
    g.fillStyle = it.power === 'big' ? '#f6c45c' : '#f08d61';
    g.strokeStyle = '#4a2e27'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(bx, by, it.size * 0.25, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#3d2a20'; g.font = 'bold ' + Math.max(11, it.size * 0.29) + 'px "KaiTi","STKaiti",serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(it.power === 'big' ? '大' : '快', bx, by + 0.5);
    g.restore();
  }
  function drawBasket() {
    const bw = basketW(), bh = 46;
    const x = basketX - bw / 2, y = basketY + 4;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    // 红色小桶（梯形 + 圆底），奶油桶沿 + 金星星
    g.beginPath();
    g.moveTo(x, y + 8); g.lineTo(x + bw, y + 8); g.lineTo(x + bw * 0.88, y + bh - 8);
    g.quadraticCurveTo(x + bw * 0.86, y + bh, x + bw * 0.76, y + bh);
    g.lineTo(x + bw * 0.24, y + bh); g.quadraticCurveTo(x + bw * 0.14, y + bh, x + bw * 0.12, y + bh - 8);
    g.closePath();
    g.fillStyle = '#cc5945'; g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = '#4a2e27'; g.lineWidth = 2; g.stroke();
    // 桶身高光与竖纹
    g.fillStyle = 'rgba(255,225,175,.18)'; g.fillRect(x + bw * 0.16, y + 14, bw * 0.12, bh - 22);
    g.strokeStyle = 'rgba(90,42,34,.28)'; g.lineWidth = 1.2;
    for (let k = 1; k < 5; k++) { const tx = x + bw * (0.22 + k * 0.13); g.beginPath(); g.moveTo(tx, y + 14); g.lineTo(tx - 1 + k * 0.3, y + bh - 8); g.stroke(); }
    // 奶油桶沿
    roundRect(x - 3, y + 2, bw + 6, 14, 7); g.fillStyle = '#fff3d9'; g.fill(); g.strokeStyle = '#4a2e27'; g.lineWidth = 1.6; g.stroke();
    // 金色小星星
    g.save(); g.translate(basketX, y + 31); g.fillStyle = '#f7cf74'; g.strokeStyle = '#6a3b26'; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 3.2 : 7; if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.stroke(); g.restore();
    g.restore();
  }
  function drawHud() {
    g.save();
    g.textBaseline = 'middle';
    g.font = 'bold 17px "KaiTi","STKaiti","Songti SC",serif';
    g.fillStyle = '#f8e8bd'; g.textAlign = 'left';
    g.fillText('接到 ' + score + ' 顶', 18, 24);
    g.font = '12px "KaiTi","STKaiti","Songti SC",serif'; g.fillStyle = '#b9c3ad';
    g.fillText('漏接 ' + misses + ' / 3', 18, 46);
    const left = 3 - misses;
    g.textAlign = 'right'; g.font = '17px sans-serif'; g.fillStyle = '#f1a08e';
    let hearts = ''; for (let i = 0; i < 3; i++) hearts += i < left ? '♥' : '♡';
    g.fillText(hearts, w - 18, 24);
    g.textAlign = 'center'; g.font = 'bold 11px "KaiTi","STKaiti",serif'; g.fillStyle = '#d9d2b0';
    g.fillText('速度 ×' + rampAt(time).toFixed(1), w / 2, 24);
    if (bigUntil > time || fastUntil > time) {
      let px = 18;
      g.textAlign = 'left'; g.font = 'bold 11px "KaiTi","STKaiti",serif';
      if (bigUntil > time) { const label = '大容器 ' + Math.ceil(bigUntil - time) + 's'; g.fillStyle = '#f6d28a'; g.fillText(label, px, 68); px += g.measureText(label).width + 12; }
      if (fastUntil > time) { const label = '加速 ' + Math.ceil(fastUntil - time) + 's'; g.fillStyle = '#f7b899'; g.fillText(label, px, 68); }
    }
    if (msg) { g.textAlign = 'center'; g.font = 'bold 15px "KaiTi","STKaiti",serif'; g.fillStyle = '#ffe8ad'; g.fillText(msg, w / 2, 94); }
    if (flash > 0) { g.globalAlpha = Math.min(1, flash * 2.2); g.fillStyle = '#fff2c4'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    g.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#071a1c'); bg.addColorStop(0.55, '#153a30'); bg.addColorStop(1, '#081713');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, w * 0.75); glow.addColorStop(0, 'rgba(160,180,110,.16)'); glow.addColorStop(1, 'rgba(16,44,35,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(245,237,208,.38)';
    for (const p of snow) { p.y = (p.y + 0.45 * p.sp) % h; g.beginPath(); g.arc(p.x + Math.sin(time * 0.3 + p.x) * 4, p.y, p.s, 0, Math.PI * 2); g.fill(); }
    for (const it of items) { if (it.kind === 'hat') drawHat(it); else drawFrog(it); }
    drawBasket();
    drawHud();
  }
  function tick(now) {
    if (!alive) return;
    raf = canvas.requestAnimationFrame(tick);
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (running && !over) update(dt);
    draw();
  }
  function start() {
    if (!alive || running) return;
    if (over) reset();
    running = true; last = 0;
    if (!raf) raf = canvas.requestAnimationFrame(tick);
  }
  function stop() { running = false; last = 0; }
  function restart() {
    if (!alive) return;
    reset(); running = true; last = 0;
    if (!raf) raf = canvas.requestAnimationFrame(tick);
    else draw();
  }
  function dispose() { alive = false; running = false; if (raf) canvas.cancelAnimationFrame(raf); raf = 0; items = []; }
  function moveTo(x) { basketX = clamp(Number(x) || 0, basketW() / 2, w - basketW() / 2); }
  function nudge(dx) { moveTo(basketX + dx); }

  reset(); draw();
  return {
    ready: loadAll().then(() => { draw(); return true; }),
    start, stop, restart, dispose, moveTo, nudge,
    state() { return { running: running, over: over, score: score, misses: misses, lives: 3 - misses, caught: caught, powerCaught: powerCaught, time: time, speed: Number(((fastUntil > time ? 1.45 : 1) * rampAt(time)).toFixed(2)), ramp: Number(rampAt(time).toFixed(2)), spawnEvery: Number(spawnEvery().toFixed(3)), onscreen: items.length, big: bigUntil > time, fast: fastUntil > time, bigLeft: Math.max(0, Number((bigUntil - time).toFixed(1))), fastLeft: Math.max(0, Number((fastUntil - time).toFixed(1))), basketX: basketX, basketW: basketW(), baseBasketW: baseBasketW, itemW: ITEM_W, lastSound: lastSound, bingCount: bingCount, dropHats: dropHats, dropFrogs: dropFrogs, items: items.map((i) => ({ kind: i.kind, x: Math.round(i.x), y: Math.round(i.y), size: Math.round(i.size), hatId: i.hatId || '', power: i.power || '' })) }; }
  };
}

module.exports = { create, HAT_IDS };
