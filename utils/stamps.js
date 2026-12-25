// 四页集章：逛首页 / 玩树 / 排字 / 戴帽子，各盖一枚；集满解锁隐藏款。
// 只用本地存储，不上传；换设备/清缓存会重来。
const KEY = 'naiwa_stamps';
const ORDER = ['home', 'tree', 'text', 'hat'];
const ITEMS = {
  home: { id: 'home', name: '逛逛首页', mark: '家' },
  tree: { id: 'tree', name: '圣诞树', mark: '树' },
  text: { id: 'text', name: '排成字', mark: '字' },
  hat: { id: 'hat', name: '戴帽子', mark: '帽' }
};

function normalize(value) {
  let arr = [];
  try { arr = Array.isArray(value) ? value : JSON.parse(value || '[]'); } catch (_) { arr = []; }
  const out = [];
  ORDER.forEach((id) => { if (arr.indexOf(id) >= 0) out.push(id); });
  return out;
}
function get() {
  try { return normalize(wx.getStorageSync(KEY)); } catch (_) { return []; }
}
function save(list) {
  try { wx.setStorageSync(KEY, normalize(list)); } catch (_) {}
}
function add(id) {
  if (ORDER.indexOf(id) < 0) return { list: get(), all: false, added: false };
  const before = get();
  const had = before.indexOf(id) >= 0;
  const list = before.indexOf(id) < 0 ? before.concat([id]) : before;
  save(list);
  const all = ORDER.every((x) => list.indexOf(x) >= 0);
  return { list: list, all: all, added: !had, allNew: all && !ORDER.every((x) => before.indexOf(x) >= 0) };
}
function allDone() { const list = get(); return ORDER.every((x) => list.indexOf(x) >= 0); }

module.exports = { KEY, ORDER, ITEMS, normalize, get, add, allDone };
