/* 奶娃 2048 预览：逻辑复用 utils/game2048.js。 */
(function () {
  'use strict';
  const G = window.__mods.game2048;
  const Sound = window.PreviewSound;
  const boardEl = document.getElementById('board');
  const overlay = document.getElementById('overlay');
  const overEmoji = document.getElementById('overEmoji');
  const overTitle = document.getElementById('overTitle');
  const overSub = document.getElementById('overSub');
  const keepBtn = document.getElementById('keepBtn');
  const scoreNum = document.getElementById('scoreNum');
  const bestNum = document.getElementById('bestNum');
  // 2048 每格随机奶蛙：2–8 号笑脸/侧脸帧 + 圣诞装（与 utils/frog-styles.js 的 GAME_FACES 一致）。
  const FACES = ['../assets/frog-2.png', '../assets/frog-3.png', '../assets/frog-4.png', '../assets/frog-5.png', '../assets/frog-6.png', '../assets/frog-7.png', '../assets/frog-8.png', '../assets/home/santa.png'];
  function pickFace() { return FACES[Math.floor(Math.random() * FACES.length)]; }
  const cells = [];
  for (let i = 0; i < 16; i++) {
    const d = document.createElement('div');
    d.className = 'cell';
    boardEl.insertBefore(d, overlay);
    cells.push(d);
  }
  let board = G.newBoard(), score = 0, best = 0, winShown = false, overlayState = '';
  try { best = Number(localStorage.getItem('naiwa_2048_best')) || 0; } catch (_) {}

  function render() {
    for (let i = 0; i < 16; i++) {
      const v = board[i] || 0;
      cells[i].className = 'cell' + (v ? ' has v' + v : '');
      cells[i].innerHTML = v ? '<img class="tile-frog" src="' + pickFace() + '" alt=""><span class="tile-num">' + v + '</span>' : '';
    }
    scoreNum.textContent = String(score);
    bestNum.textContent = String(best);
  }
  function reset() {
    board = G.newBoard(); score = 0; winShown = false; overlayState = '';
    overlay.hidden = true;
    render();
    Sound.chime();
  }
  function setOverlay(kind) {
    overlayState = kind;
    overlay.hidden = false;
    overEmoji.textContent = kind === 'win' ? '🎉' : '🥲';
    overTitle.textContent = kind === 'win' ? '合到 256 奶娃王！' : '格子满啦';
    overSub.textContent = kind === 'win' ? '你已经是今年的圣诞奶娃王了' : '再来一局，手气会更好的';
    keepBtn.hidden = kind !== 'win';
    Sound.chime();
  }
  function move(dir) {
    if (overlayState) return;
    const r = G.move(board, dir);
    if (!r.moved) { Sound.tap(); return; }
    board = r.board; score += r.gained;
    if (score > best) { best = score; try { localStorage.setItem('naiwa_2048_best', String(best)); } catch (_) {} }
    G.addRandom(board);
    render();
    if (r.gained > 0) Sound.bing(); else Sound.bounce();
    if (!winShown && G.highest(board) >= G.GOAL) { winShown = true; setOverlay('win'); return; }
    if (!G.canMove(board)) setOverlay('lose');
  }
  document.querySelectorAll('.dir').forEach(function (b) {
    b.addEventListener('click', function () { move(Number(b.dataset.dir)); });
  });
  document.getElementById('againBtn').addEventListener('click', reset);
  document.getElementById('overAgainBtn').addEventListener('click', reset);
  keepBtn.addEventListener('click', function () { overlayState = ''; overlay.hidden = true; });
  window.addEventListener('keydown', function (e) {
    const map = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
    if (map[e.key] !== undefined) { e.preventDefault(); move(map[e.key]); }
    else if (e.key === 'r' || e.key === 'R') reset();
  });
  let tx = null, ty = null;
  boardEl.addEventListener('touchstart', function (e) { const t = e.touches[0]; if (t) { tx = t.clientX; ty = t.clientY; } }, { passive: true });
  boardEl.addEventListener('touchend', function (e) {
    const t = e.changedTouches[0];
    if (!t || tx === null) return;
    const dx = t.clientX - tx, dy = t.clientY - ty; tx = null; ty = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  }, { passive: true });
  let mx = null, my = null;
  boardEl.addEventListener('mousedown', function (e) { mx = e.clientX; my = e.clientY; });
  window.addEventListener('mouseup', function (e) {
    if (mx === null) return;
    const dx = e.clientX - mx, dy = e.clientY - my; mx = null; my = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
  render();
})();
