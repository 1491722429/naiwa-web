// 排字规则：每行最多 4 字，最多 4 行。
function normalizeWish(raw) {
  const lines = [];
  String(raw == null ? '' : raw).replace(/\r/g, '').split('\n').forEach(function (line) {
    const chars = Array.from(line);
    if (!chars.length) { lines.push(''); return; }
    for (let i = 0; i < chars.length; i += 4) lines.push(chars.slice(i, i + 4).join(''));
  });
  return { value: lines.slice(0, 4).join('\n').trim(), overflow: lines.length > 4 };
}

function plainWish(message, max) {
  return Array.from(String(message || '').replace(/\s+/g, '')).slice(0, max || 12).join('');
}

function shareTitle(message, force) {
  const plain = plainWish(message, 12);
  if (!plain) return '';
  if (plain === '圣诞快乐' && !force) return '';
  return '奶娃把「' + plain + '」排成祝福送给你 🎄';
}

module.exports = { normalizeWish, plainWish, shareTitle };
