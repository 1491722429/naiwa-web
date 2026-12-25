// 奶娃 2048 的纯逻辑：4×4，方向 0 上 / 1 右 / 2 下 / 3 左。
const SIZE = 4, GOAL = 256;
function empty() { return new Array(16).fill(0); }
function clone(b) { return b.slice(); }
function addRandom(board, rng) {
  const rand = rng || Math.random;
  const emptyIdx = [];
  for (let i = 0; i < 16; i++) if (!board[i]) emptyIdx.push(i);
  if (!emptyIdx.length) return board;
  const idx = emptyIdx[Math.floor(rand() * emptyIdx.length)];
  board[idx] = rand() < 0.9 ? 2 : 4;
  return board;
}
function newBoard(rng) { const b = empty(); addRandom(b, rng); addRandom(b, rng); return b; }
function mergeLine(line) {
  const vals = line.filter((v) => v);
  const out = []; let gained = 0;
  for (let i = 0; i < vals.length; i++) {
    if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
      const v = vals[i] * 2; out.push(v); gained += v; i++;
    } else out.push(vals[i]);
  }
  while (out.length < SIZE) out.push(0);
  return { line: out, gained: gained };
}
function coordinate(dir, k, j) {
  // k = line index (row for left/right, column for up/down); j = position along movement direction.
  if (dir === 3) return k * SIZE + j;          // left: row k, col j
  if (dir === 1) return k * SIZE + (SIZE - 1 - j); // right
  if (dir === 0) return j * SIZE + k;          // up: col k, row j
  return (SIZE - 1 - j) * SIZE + k;           // down
}
function move(board, dir) {
  const src = clone(board);
  const next = clone(board);
  let gained = 0, moved = false;
  for (let k = 0; k < SIZE; k++) {
    const line = [];
    for (let j = 0; j < SIZE; j++) line.push(src[coordinate(dir, k, j)]);
    const m = mergeLine(line);
    gained += m.gained;
    for (let j = 0; j < SIZE; j++) next[coordinate(dir, k, j)] = m.line[j];
  }
  for (let i = 0; i < 16; i++) if (next[i] !== src[i]) { moved = true; break; }
  return { board: next, moved: moved, gained: gained };
}
function canMove(board) {
  for (let i = 0; i < 16; i++) if (!board[i]) return true;
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const v = board[r * SIZE + c];
    if (c + 1 < SIZE && board[r * SIZE + c + 1] === v) return true;
    if (r + 1 < SIZE && board[(r + 1) * SIZE + c] === v) return true;
  }
  return false;
}
function highest(board) { return board.reduce((m, v) => Math.max(m, v), 0); }

module.exports = { SIZE, GOAL, empty, newBoard, addRandom, mergeLine, move, canMove, highest };
