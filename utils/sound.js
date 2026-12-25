// 全局声音：用户提供的整首原曲（主包内是便于放进 2MB 的 AAC 版）+ 几个小音效。
// 目录栏/首页的喇叭图标都通过它开关。
const KEY = 'naiwa_sound_on';
const BGM_SRC = '/assets/bgm.m4a';

let inited = false;
let enabled = true;
let bgm = null;
let lastTap = 0;
let nextLaugh = 0;
const fx = {};
const subs = [];

function init() {
  if (inited) return;
  inited = true;
  try {
    if (wx.getStorageSync(KEY) === 'off') enabled = false;
  } catch (_) {}
  try {
    bgm = wx.createInnerAudioContext();
    bgm.src = BGM_SRC;
    bgm.loop = true;
    bgm.volume = 0.34;
    bgm.onError(function () {});
  } catch (_) { bgm = null; }
  addFx('tap', '/assets/tap.wav', false, 0.32);
  addFx('chime', '/assets/chime.wav', false, 0.36);
  addFx('bounce', '/assets/bounce.wav', false, 0.36);
  addFx('bing', '/assets/bing.mp3', false, 0.62);
  addFx('laughA', '/assets/laugh.mp3', false, 0.58);
  addFx('laughB', '/assets/laugh.mp3', false, 0.58);
  addFx('laughBig', '/assets/laugh-big.mp3', false, 0.46);
}

function addFx(name, src, loop, volume) {
  try {
    const a = wx.createInnerAudioContext();
    a.src = src;
    a.loop = loop;
    a.volume = volume;
    a.onError(function () {});
    fx[name] = a;
  } catch (_) {}
}

function notify() {
  subs.slice().forEach(function (fn) { try { fn(enabled); } catch (_) {} });
}

function ensure() {
  init();
  if (!enabled || !bgm) return;
  try { if (bgm.paused) bgm.play(); } catch (_) {}
}

function playFx(name) {
  if (!enabled) return;
  const a = fx[name];
  if (!a) return;
  try { a.stop(); a.play(); } catch (_) {}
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
  const a = fx[nextLaugh++ % 2 ? 'laughB' : 'laughA'];
  if (!a) return;
  try { a.stop(); a.playbackRate = 0.94 + Math.random() * 0.16; a.play(); } catch (_) {}
}
function laughBig() { ensure(); playFx('laughBig'); }
function stopFx() {
  Object.keys(fx).forEach(function (k) { try { fx[k].stop(); } catch (_) {} });
}
function toggle() {
  init();
  enabled = !enabled;
  try { wx.setStorageSync(KEY, enabled ? 'on' : 'off'); } catch (_) {}
  if (enabled) { ensure(); playFx('chime'); }
  else { if (bgm) { try { bgm.pause(); } catch (_) {} } stopFx(); }
  notify();
  return enabled;
}
function isEnabled() { init(); return enabled; }
function subscribe(fn) {
  init();
  subs.push(fn);
  try { fn(enabled); } catch (_) {}
  return function () { const i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); };
}
function onAppShow() { init(); if (enabled) ensure(); }
function onAppHide() { init(); if (bgm) { try { bgm.pause(); } catch (_) {} } stopFx(); }

module.exports = { init, ensure, tap, chime, bounce, bing, laugh, laughBig, stopFx, toggle, isEnabled, subscribe, onAppShow, onAppHide };
