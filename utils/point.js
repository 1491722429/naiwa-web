// 把触摸点换算成“相对 canvas 左上角”的 CSS 像素坐标。
// 不同基础库 / 平台给 canvas 触摸事件的 x/y 含义不完全一致（canvas 相对或视口相对），这里用 clientX 对一下：
// 哪个和 clientX 的关系更接近“canvas 相对”，就用哪个。
function canvasPoint(t, rect) {
  rect = rect || {};
  const rx = rect.left || 0;
  const ry = rect.top || 0;
  if (t.clientX !== undefined && t.clientY !== undefined) {
    const cx = t.clientX - rx;
    const cy = t.clientY - ry;
    if (t.x === undefined || t.y === undefined) return { x: cx, y: cy };
    const canvasDist = Math.abs(t.x - cx) + Math.abs(t.y - cy);
    const viewDist = Math.abs(t.x - t.clientX) + Math.abs(t.y - t.clientY);
    if (canvasDist <= viewDist + 0.5) return { x: t.x, y: t.y };
    return { x: cx, y: cy };
  }
  return { x: t.x, y: t.y };
}

module.exports = { canvasPoint };
