const LEVELS = {
  easy:   { rows: 9,  cols: 9,  mines: 10 },
  medium: { rows: 16, cols: 16, mines: 40 },
  hard:   { rows: 16, cols: 30, mines: 99 },
};

const boardEl = document.getElementById('board');
const mineCountEl = document.getElementById('mine-count');
const timerEl = document.getElementById('timer');
const faceEl = document.getElementById('face');
const msgEl = document.getElementById('msg');
const levelBtns = document.querySelectorAll('#difficulty button');

let level = 'easy';
let rows, cols, totalMines;
let grid = [];
let started = false;
let gameOver = false;
let flags = 0;
let revealedCount = 0;
let timerId = null;
let seconds = 0;

function pad3(n) {
  n = Math.max(-99, Math.min(999, n));
  const sign = n < 0 ? '-' : '';
  return sign + String(Math.abs(n)).padStart(3, '0');
}

function updateMineCount() {
  mineCountEl.textContent = pad3(totalMines - flags);
}

function updateTimer() {
  timerEl.textContent = pad3(seconds);
}

function startTimer() {
  if (timerId) return;
  timerId = setInterval(() => {
    seconds = Math.min(999, seconds + 1);
    updateTimer();
  }, 1000);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

function applyCellSize() {
  const vw = window.innerWidth || document.documentElement.clientWidth || 360;
  // 预留 body 内边距、game/board 边框、board-wrap 内边距滚动条
  const avail = vw - 12 * 2 - 6 * 2 - 6 * 2;
  let size = Math.floor(avail / cols);
  size = Math.max(16, Math.min(30, size));
  const root = document.documentElement;
  root.style.setProperty('--cell-size', size + 'px');
  boardEl.style.gridTemplateColumns = `repeat(${cols}, ${size}px)`;
}

function reset() {
  const cfg = LEVELS[level];
  rows = cfg.rows;
  cols = cfg.cols;
  totalMines = cfg.mines;
  grid = [];
  started = false;
  gameOver = false;
  flags = 0;
  revealedCount = 0;
  seconds = 0;
  stopTimer();
  updateTimer();
  updateMineCount();
  faceEl.textContent = '🙂';
  msgEl.className = 'msg';

  applyCellSize();
  boardEl.innerHTML = '';
  for (let r = 0; r < rows; r++) {
    grid[r] = [];
    for (let c = 0; c < cols; c++) {
      const cell = {
        r, c,
        mine: false,
        revealed: false,
        flagged: false,
        adjacent: 0,
        el: null,
      };
      const el = document.createElement('div');
      el.className = 'cell';
      el.addEventListener('click', () => onReveal(r, c));
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        onFlag(r, c);
      });
      el.addEventListener('dblclick', () => onChord(r, c));
      bindLongPress(el, r, c);
      cell.el = el;
      boardEl.appendChild(el);
      grid[r][c] = cell;
    }
  }
}

function bindLongPress(el, r, c) {
  let pressTimer = null;
  let longPressed = false;
  const start = () => {
    longPressed = false;
    pressTimer = setTimeout(() => {
      longPressed = true;
      onFlag(r, c);
    }, 500);
  };
  const cancel = () => {
    clearTimeout(pressTimer);
    pressTimer = null;
  };
  el.addEventListener('touchstart', (e) => {
    start();
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    cancel();
    if (longPressed) e.preventDefault();
  });
  el.addEventListener('touchmove', cancel);
  el.addEventListener('touchcancel', cancel);
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    start();
  });
  el.addEventListener('pointerup', () => {
    cancel();
  });
}

function placeMines(safeR, safeC) {
  const forbidden = new Set();
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = safeR + dr, nc = safeC + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
        forbidden.add(nr * cols + nc);
      }
    }
  }
  const candidates = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!forbidden.has(r * cols + c)) candidates.push([r, c]);
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (let i = 0; i < totalMines && i < candidates.length; i++) {
    const [r, c] = candidates[i];
    grid[r][c].mine = true;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c].mine) continue;
      let count = 0;
      forEachNeighbor(r, c, (nr, nc) => {
        if (grid[nr][nc].mine) count++;
      });
      grid[r][c].adjacent = count;
    }
  }
}

function forEachNeighbor(r, c, fn) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) fn(nr, nc);
    }
  }
}

function onReveal(r, c) {
  if (gameOver) return;
  const cell = grid[r][c];
  if (cell.flagged || cell.revealed) return;

  if (!started) {
    started = true;
    placeMines(r, c);
    startTimer();
  }

  if (cell.mine) {
    lose(cell);
    return;
  }

  floodReveal(r, c);
  checkWin();
}

function floodReveal(r, c) {
  const stack = [[r, c]];
  while (stack.length) {
    const [cr, cc] = stack.pop();
    const cell = grid[cr][cc];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;
    cell.el.classList.add('revealed');
    revealedCount++;
    if (cell.adjacent > 0) {
      cell.el.textContent = cell.adjacent;
      cell.el.classList.add('c' + cell.adjacent);
    } else {
      forEachNeighbor(cr, cc, (nr, nc) => {
        const n = grid[nr][nc];
        if (!n.revealed && !n.flagged && !n.mine) {
          stack.push([nr, nc]);
        }
      });
    }
  }
}

function onFlag(r, c) {
  if (gameOver) return;
  const cell = grid[r][c];
  if (cell.revealed) return;
  cell.flagged = !cell.flagged;
  if (cell.flagged) {
    cell.el.classList.add('flag');
    cell.el.textContent = '🚩';
    flags++;
  } else {
    cell.el.classList.remove('flag');
    cell.el.textContent = '';
    flags--;
  }
  updateMineCount();
}

function onChord(r, c) {
  if (gameOver) return;
  const cell = grid[r][c];
  if (!cell.revealed || cell.adjacent === 0) return;
  let flagCount = 0;
  forEachNeighbor(r, c, (nr, nc) => {
    if (grid[nr][nc].flagged) flagCount++;
  });
  if (flagCount !== cell.adjacent) return;
  let hitMine = null;
  forEachNeighbor(r, c, (nr, nc) => {
    const n = grid[nr][nc];
    if (!n.flagged && !n.revealed) {
      if (n.mine) hitMine = n;
      else floodReveal(nr, nc);
    }
  });
  if (hitMine) {
    lose(hitMine);
    return;
  }
  checkWin();
}

function lose(hitCell) {
  gameOver = true;
  stopTimer();
  faceEl.textContent = '😵';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.mine) {
        cell.revealed = true;
        cell.el.classList.add('revealed', 'mine-revealed');
        cell.el.textContent = '💣';
      } else if (cell.flagged) {
        cell.el.classList.add('wrong-flag');
        cell.el.textContent = '❌';
      }
    }
  }
  hitCell.el.classList.add('mine-bang');
  hitCell.el.textContent = '💥';
  msgEl.textContent = '💥 踩雷了';
  msgEl.className = 'msg show';
}

function checkWin() {
  if (revealedCount === rows * cols - totalMines) {
    gameOver = true;
    stopTimer();
    faceEl.textContent = '😎';
    msgEl.textContent = '🎉 你赢了!';
    msgEl.className = 'msg show';
  }
}

faceEl.addEventListener('click', reset);
levelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    levelBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    level = btn.dataset.level;
    reset();
  });
});

reset();

window.addEventListener('resize', () => {
  if (grid.length) applyCellSize();
});
