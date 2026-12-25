/* 浏览器预览共用：声音（BGM + 音效）、喇叭图标、toast、小工具。 */
(function () {
  'use strict';

  const Sound = (function () {
    const base = '../assets/';
    let enabled = true;
    try { enabled = localStorage.getItem('naiwa_sound_on') !== 'off'; } catch (_) {}
    const players = {};
    let bgm = null;
    let lastTap = 0;
    let nextLaugh = 0;

    function add(name, file, loop, volume, absolute) {
      try {
        const a = new Audio(absolute ? file : base + file);
        a.preload = 'auto';
        a.loop = loop;
        a.volume = volume;
        players[name] = a;
      } catch (_) {}
    }
    // 网页预览直接用用户给的 320kbps 原始文件（和小程序里的压缩版同源同曲）
    add('bgm', './bgm.mp3', true, 0.34, true);
    add('tap', 'tap.wav', false, 0.32);
    add('chime', 'chime.wav', false, 0.36);
    add('bounce', 'bounce.wav', false, 0.36);
    add('bing', 'bing.mp3', false, 0.62);
    add('laughA', 'laugh.mp3', false, 0.58);
    add('laughB', 'laugh.mp3', false, 0.58);
    add('laughBig', 'laugh-big.mp3', false, 0.46);
    bgm = players.bgm || null;

    function ensure() {
      if (!enabled || !bgm) return;
      try { if (bgm.paused) { const p = bgm.play(); if (p && p.catch) p.catch(() => {}); } } catch (_) {}
    }
    function playFx(name) {
      if (!enabled) return;
      const a = players[name];
      if (!a) return;
      try { a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    }
    function stopFx() {
      ['tap', 'chime', 'bounce', 'bing', 'laughA', 'laughB', 'laughBig'].forEach(function (k) {
        try { players[k].pause(); players[k].currentTime = 0; } catch (_) {}
      });
    }
    function tap() {
      ensure();
      const now = Date.now();
      if (now - lastTap > 110) { lastTap = now; playFx('tap'); }
    }
    function chime() { ensure(); playFx('chime'); }
    function bounce() { ensure(); playFx('bounce'); }
    function bing() { ensure(); playFx('bing'); }
    function laugh() {
      ensure();
      const a = players[nextLaugh++ % 2 ? 'laughB' : 'laughA'];
      if (!a) return;
      try { a.currentTime = 0; a.playbackRate = 0.94 + Math.random() * 0.16; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    }
    function laughBig() { ensure(); playFx('laughBig'); }
    function toggle() {
      enabled = !enabled;
      try { localStorage.setItem('naiwa_sound_on', enabled ? 'on' : 'off'); } catch (_) {}
      if (enabled) { ensure(); playFx('chime'); }
      else { if (bgm) { try { bgm.pause(); } catch (_) {} } stopFx(); }
      return enabled;
    }
    function isEnabled() { return enabled; }
    function debug() {
      return { enabled: enabled, paused: bgm ? bgm.paused : null, currentTime: bgm ? bgm.currentTime : null, src: bgm ? bgm.src : null, duration: bgm ? bgm.duration : null };
    }
    return { ensure, tap, chime, bounce, bing, laugh, laughBig, stopFx, toggle, isEnabled, debug };
  })();
  window.PreviewSound = Sound;

  // 首次手势后启动 BGM（浏览器自动播放限制）
  window.addEventListener('pointerdown', function () { Sound.ensure(); }, { capture: true, once: true });

  function initSoundBtn(tone) {
    const btn = document.getElementById('soundBtn');
    if (!btn) return;
    const img = btn.querySelector('img');
    function sync() {
      const on = Sound.isEnabled();
      img.src = '../assets/icons/sound-' + (on ? 'on' : 'off') + '-' + tone + '.png';
      btn.setAttribute('aria-label', on ? '关闭声音' : '打开声音');
    }
    btn.addEventListener('click', function () { Sound.toggle(); sync(); });
    sync();
  }

  let toastTimer = 0;
  function toast(text, ms) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.hidden = true;
      (document.querySelector('.page') || document.body).appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, ms || 1600);
  }
  function buzz() {
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (_) { return false; }
    }
  }
  function param(name) { try { return new URLSearchParams(location.search).get(name); } catch (_) { return null; } }

  // 四页集章（和 mini 的 utils/stamps.js 行为一致，只是用 localStorage）
  const STAMP_ORDER = ['home', 'tree', 'text', 'hat'];
  const STAMP_NAMES = { home: '逛逛首页', tree: '圣诞树', text: '排成字', hat: '戴帽子' };
  const STAMP_MARKS = { home: '家', tree: '树', text: '字', hat: '帽' };
  function stampGet() {
    let arr = [];
    try { arr = JSON.parse(localStorage.getItem('naiwa_stamps') || '[]'); } catch (_) { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    return STAMP_ORDER.filter(function (id) { return arr.indexOf(id) >= 0; });
  }
  function stampAdd(id) {
    if (STAMP_ORDER.indexOf(id) < 0) return { list: stampGet(), all: false, added: false, allNew: false };
    const before = stampGet();
    const had = before.indexOf(id) >= 0;
    const list = had ? before : before.concat([id]);
    try { localStorage.setItem('naiwa_stamps', JSON.stringify(list)); } catch (_) {}
    return { list: list, all: list.length === 4, added: !had, allNew: list.length === 4 && before.length < 4 };
  }
  function stampAllDone() { return stampGet().length === 4; }
  window.PreviewStamps = { ORDER: STAMP_ORDER, NAMES: STAMP_NAMES, MARKS: STAMP_MARKS, get: stampGet, add: stampAdd, allDone: stampAllDone, clear: function () { try { localStorage.removeItem('naiwa_stamps'); } catch (_) {} } };
  window.PreviewUI = { initSoundBtn, toast, buzz, copyText, param };
})();
