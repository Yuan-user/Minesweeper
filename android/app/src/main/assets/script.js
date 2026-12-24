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
let customConfig = { rows: 16, cols: 16, mines: 40 };
let fastConfig = null;
let godMode = false;

const customDialog = document.getElementById('custom-dialog');
const customRowsEl = document.getElementById('custom-rows');
const customColsEl = document.getElementById('custom-cols');
const customMinesEl = document.getElementById('custom-mines');
const customErrorEl = document.getElementById('custom-error');
const customOkEl = document.getElementById('custom-ok');
const customCancelEl = document.getElementById('custom-cancel');

function currentConfig() {
  if (level === 'fast' && fastConfig) return fastConfig;
  if (level === 'custom') return customConfig;
  return LEVELS[level];
}

function startFastMode() {
  // 极速模式：随机棋盘（行/列）与随机雷数，保证可玩性
  const rows = 5 + Math.floor(Math.random() * 16); // 5..20
  const cols = 5 + Math.floor(Math.random() * 16); // 5..20
  const cells = rows * cols;
  const maxMines = Math.max(3, Math.min(cells - 10, Math.floor(cells * 0.28)));
  const mines = Math.max(3, Math.floor(Math.random() * (maxMines - 2)) + 3);
  fastConfig = { rows: rows, cols: cols, mines: mines };
  level = 'fast';
  levelBtns.forEach((b) => b.classList.remove('active'));
  reset();
}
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

const boardWrapEl = document.getElementById('board-wrap');
const zoomLabelEl = document.getElementById('zoom-label');
const zoomInEl = document.getElementById('zoom-in');
const zoomOutEl = document.getElementById('zoom-out');
const modeRevealEl = document.getElementById('mode-reveal');
const modeFlagEl = document.getElementById('mode-flag');
const modeMoveEl = document.getElementById('mode-move');

// 操作模式：'reveal' 排雷 / 'flag' 插旗 / 'move' 拖动
let mode = 'reveal';

function setMode(next) {
  mode = next;
  modeRevealEl.classList.toggle('active', mode === 'reveal');
  modeFlagEl.classList.toggle('active', mode === 'flag');
  modeMoveEl.classList.toggle('active', mode === 'move');
}

// 棋盘缩放与平移状态
const view = {
  zoom: 1,
  minZoom: 1,
  maxZoom: 3,
  tx: 0,
  ty: 0,
  baseCell: 30,
  moved: false,
  lastTouch: null,
};

function baseCellSize() {
  const vw = window.innerWidth || document.documentElement.clientWidth || 360;
  const avail = vw - 12 * 2 - 6 * 2 - 6 * 2;
  let size = Math.floor(avail / cols);
  return Math.max(24, Math.min(30, size));
}

function applyCellSize() {
  if (!cols) return;
  view.baseCell = baseCellSize();
  const root = document.documentElement;
  root.style.setProperty('--cell-size', view.baseCell + 'px');
  boardEl.style.gridTemplateColumns = `repeat(${cols}, ${view.baseCell}px)`;
  clampView();
  applyTransform();
}

function boardWidth() { return cols * view.baseCell; }
function boardHeight() { return rows * view.baseCell; }

function clampView() {
  const vw = boardWrapEl.clientWidth - 12;
  const vh = boardWrapEl.clientHeight - 12;
  view.zoom = Math.max(view.minZoom, Math.min(view.maxZoom, view.zoom));
  const bw = boardWidth() * view.zoom;
  const bh = boardHeight() * view.zoom;
  const minX = Math.min(0, vw - bw);
  const minY = Math.min(0, vh - bh);
  // 只有一个维度没超出时，在该维度上居中；其余维度保持当前平移（缩放中心补偿）
  view.tx = bw <= vw ? (vw - bw) / 2 : Math.max(minX, Math.min(0, view.tx));
  view.ty = bh <= vh ? (vh - bh) / 2 : Math.max(minY, Math.min(0, view.ty));
}

function applyTransform() {
  boardEl.style.transform =
    `translate(${view.tx}px, ${view.ty}px) scale(${view.zoom})`;
  zoomLabelEl.textContent = Math.round(view.zoom * 100) + '%';
}

function setZoom(nextZoom, clientX, clientY) {
  const rect = boardWrapEl.getBoundingClientRect();
  const px = clientX != null ? clientX - rect.left - 6 : (rect.width - 12) / 2;
  const py = clientY != null ? clientY - rect.top - 6 : (rect.height - 12) / 2;
  const prev = view.zoom;
  const z = Math.max(view.minZoom, Math.min(view.maxZoom, nextZoom));
  if (z === prev) return;
  // 保持手指/中心点下的棋盘位置不变
  const bx = (px - view.tx) / prev;
  const by = (py - view.ty) / prev;
  view.zoom = z;
  view.tx = px - bx * z;
  view.ty = py - by * z;
  clampView();
  applyTransform();
}

function bindBoardViewport() {
  const startTouch = (e) => {
    view.moved = false;
    if (e.touches.length === 1) {
      view.lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
      view.pinchStart = {
        dist: touchDist(e.touches),
        zoom: view.zoom,
        x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
      };
      view.lastTouch = null;
    }
  };

  boardWrapEl.addEventListener('touchstart', startTouch, { passive: true });

  boardWrapEl.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && view.pinchStart) {
      e.preventDefault();
      const dist = touchDist(e.touches);
      const ratio = dist / view.pinchStart.dist;
      const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      setZoom(view.pinchStart.zoom * ratio, cx, cy);
      view.moved = true;
      return;
    }
    // 拖动模式：单指平移棋盘
    if (mode === 'move' && e.touches.length === 1 && view.lastTouch) {
      e.preventDefault();
      const dx = e.touches[0].clientX - view.lastTouch.x;
      const dy = e.touches[0].clientY - view.lastTouch.y;
      view.tx += dx;
      view.ty += dy;
      view.lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      clampView();
      applyTransform();
      if (Math.abs(dx) + Math.abs(dy) > 2) view.moved = true;
    }
  }, { passive: false });

  boardWrapEl.addEventListener('touchend', (e) => {
    if (e.touches.length === 0) {
      view.pinchStart = null;
      view.lastTouch = null;
    } else if (e.touches.length === 1) {
      view.pinchStart = null;
      view.lastTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  });
  boardWrapEl.addEventListener('touchcancel', () => {
    view.pinchStart = null;
    view.lastTouch = null;
  });

  zoomInEl.addEventListener('click', () => setZoom(view.zoom + 0.25));
  zoomOutEl.addEventListener('click', () => setZoom(view.zoom - 0.25));

  let wheelTimer = null;
  boardWrapEl.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    setZoom(view.zoom * factor, e.clientX, e.clientY);
  }, { passive: false });

  window.addEventListener('resize', () => {
    if (!grid.length) return;
    view.baseCell = baseCellSize();
    document.documentElement.style.setProperty('--cell-size', view.baseCell + 'px');
    boardEl.style.gridTemplateColumns = `repeat(${cols}, ${view.baseCell}px)`;
    clampView();
    applyTransform();
  });
}

function touchDist(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy) || 1;
}

function reset() {
  const cfg = currentConfig();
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

  view.zoom = 1;
  view.tx = 0;
  view.ty = 0;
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
      el.addEventListener('click', () => {
        // 拖动或捏合结束后触发的那一下 click 忽略掉
        if (view.moved) {
          view.moved = false;
          return;
        }
        if (mode === 'flag') {
          onFlag(r, c);
        } else if (mode === 'reveal') {
          onReveal(r, c);
        }
      });
      el.addEventListener('dblclick', () => onChord(r, c));
      cell.el = el;
      boardEl.appendChild(el);
      grid[r][c] = cell;
    }
  }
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

function focusCell(r, c) {
  const vw = boardWrapEl.clientWidth - 12;
  const vh = boardWrapEl.clientHeight - 12;
  const cellPx = view.baseCell * view.zoom;
  const bx = c * cellPx + cellPx / 2;
  const by = r * cellPx + cellPx / 2;
  view.tx = vw / 2 - bx;
  view.ty = vh / 2 - by;
  clampView();
  applyTransform();
}

function onReveal(r, c) {
  if (gameOver) return;
  const cell = grid[r][c];
  if (cell.flagged || cell.revealed) return;

  // 放大后没有单指拖动：点击边缘格子时自动把该格带入视野
  if (view.zoom > view.minZoom + 0.01) {
    focusCell(r, c);
  }

  if (!started) {
    started = true;
    placeMines(r, c);
    startTimer();
  }

  if (cell.mine) {
    if (godMode) {
      // 后门开启：踩雷不死，标记该格并继续游戏
      cell.revealed = true;
      cell.el.classList.add('revealed', 'mine-revealed');
      cell.el.textContent = '💣';
      revealedCount++;
      if (view.zoom > view.minZoom + 0.01) focusCell(r, c);
      checkWin();
      return;
    }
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
    if (godMode) {
      hitMine.revealed = true;
      hitMine.el.classList.add('revealed', 'mine-revealed');
      hitMine.el.textContent = '💣';
      revealedCount++;
    } else {
      lose(hitMine);
      return;
    }
  }
  checkWin();
}

function lose(hitCell) {
  if (godMode) {
    // 后门开启时不会结束游戏
    hitCell.revealed = true;
    hitCell.el.classList.add('revealed', 'mine-revealed');
    hitCell.el.textContent = '💣';
    revealedCount++;
    checkWin();
    return;
  }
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
  let safeRevealed = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (cell.revealed && !cell.mine) safeRevealed++;
    }
  }
  if (safeRevealed === rows * cols - totalMines) {
    gameOver = true;
    stopTimer();
    faceEl.textContent = '😎';
    msgEl.textContent = '🎉 你赢了!';
    msgEl.className = 'msg show';
  }
}

faceEl.addEventListener('click', reset);

(function bindFaceLongPress() {
  let timer = null;
  let longPressed = false;
  const start = () => {
    longPressed = false;
    timer = setTimeout(() => {
      longPressed = true;
      startFastMode();
      if (navigator.vibrate) navigator.vibrate(20);
    }, 600);
  };
  const cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  faceEl.addEventListener('touchstart', start, { passive: true });
  faceEl.addEventListener('touchend', (e) => {
    cancel();
    if (longPressed) {
      e.preventDefault();
      longPressed = false;
    }
  });
  faceEl.addEventListener('touchmove', cancel);
  faceEl.addEventListener('touchcancel', cancel);
  faceEl.addEventListener('mousedown', start);
  faceEl.addEventListener('mouseup', cancel);
  faceEl.addEventListener('mouseleave', cancel);
})();
levelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.level === 'custom') {
      openCustomDialog();
      return;
    }
    levelBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    level = btn.dataset.level;
    reset();
  });
});

function openCustomDialog() {
  customRowsEl.value = customConfig.rows;
  customColsEl.value = customConfig.cols;
  customMinesEl.value = customConfig.mines;
  customErrorEl.textContent = '';
  customDialog.classList.add('show');
}

function closeCustomDialog() {
  customDialog.classList.remove('show');
}

customCancelEl.addEventListener('click', closeCustomDialog);
customDialog.addEventListener('click', (e) => {
  if (e.target === customDialog) closeCustomDialog();
});

customOkEl.addEventListener('click', () => {
  const r = parseInt(customRowsEl.value, 10);
  const c = parseInt(customColsEl.value, 10);
  const m = parseInt(customMinesEl.value, 10);
  if (!Number.isFinite(r) || !Number.isFinite(c) || !Number.isFinite(m)) {
    customErrorEl.textContent = '请输入有效数字';
    return;
  }
  if (r < 5 || r > 40 || c < 5 || c > 50) {
    customErrorEl.textContent = '行数 5–40，列数 5–50';
    return;
  }
  if (m < 1 || m >= r * c) {
    customErrorEl.textContent = '雷数不能超过格子总数';
    return;
  }
  customConfig = { rows: r, cols: c, mines: m };
  levelBtns.forEach((b) => b.classList.remove('active'));
  document.getElementById('custom-btn').classList.add('active');
  level = 'custom';
  closeCustomDialog();
  reset();
});

reset();

window.addEventListener('resize', () => {
  if (grid.length) applyCellSize();
});

if (!bindBoardViewport._bound) {
  bindBoardViewport._bound = true;
  bindBoardViewport();
}

// 阻止 WebView 自身的缩放/滚动接管手势
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

modeRevealEl.addEventListener('click', () => setMode('reveal'));
modeFlagEl.addEventListener('click', () => setMode('flag'));
modeMoveEl.addEventListener('click', () => setMode('move'));
setMode('reveal');

const floatBtn = document.getElementById('float-btn');
floatBtn.addEventListener('click', () => {
  if (window.AndroidBridge && typeof window.AndroidBridge.openFloating === 'function') {
    window.AndroidBridge.openFloating();
  } else {
    alert('悬浮窗仅在 Android APK 中可用');
  }
});

// 悬浮窗内：隐藏“切换到悬浮窗”按钮，并让棋盘高度自适应小窗口
if (location.search.indexOf('floating=1') !== -1) {
  document.documentElement.classList.add('floating-mode');
}

// 悬浮窗模式菜单（由 Android 标题栏 ⚙ 按钮调用）
(function bindFloatMenu() {
  const menu = document.getElementById('float-menu');
  const current = document.getElementById('float-menu-current');
  const labels = { reveal: '排雷', flag: '插旗', move: '拖动' };
  function refresh() {
    if (current) current.textContent = '当前模式：' + (labels[mode] || mode);
  }
  window.toggleFloatMenu = function () {
    menu.classList.toggle('show');
    refresh();
  };
  menu.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMode(btn.dataset.fmode);
      refresh();
      menu.classList.remove('show');
    });
  });
  // 打开/刷新时保持当前模式显示
  const origSetMode = setMode;
  window.setMode = function (next) {
    origSetMode(next);
    refresh();
  };
})();

// 关于 / 免责声明
(function bindAbout() {
  const aboutDialog = document.getElementById('about-dialog');
  const aboutBtn = document.getElementById('about-btn');
  const aboutClose = document.getElementById('about-close');
  const ABOUT_SEEN_KEY = 'minesweeper_about_seen';
  if (!aboutBtn || !aboutDialog) return;

  let forceTimer = null;

  function openAbout(force) {
    aboutDialog.classList.add('show');
    if (force) {
      let remain = 5;
      aboutClose.disabled = true;
      aboutClose.textContent = '请阅读 ' + remain + ' 秒';
      aboutDialog.classList.add('force-read');
      forceTimer = setInterval(() => {
        remain--;
        if (remain > 0) {
          aboutClose.textContent = '请阅读 ' + remain + ' 秒';
        } else {
          clearInterval(forceTimer);
          forceTimer = null;
          aboutClose.disabled = false;
          aboutClose.textContent = '我已知晓';
          aboutDialog.classList.remove('force-read');
        }
      }, 1000);
    } else {
      aboutClose.disabled = false;
      aboutClose.textContent = '知道了';
      aboutDialog.classList.remove('force-read');
    }
  }

  function closeAbout() {
    if (aboutClose.disabled) return;
    if (forceTimer) {
      clearInterval(forceTimer);
      forceTimer = null;
    }
    aboutDialog.classList.remove('show');
    aboutDialog.classList.remove('force-read');
    try { localStorage.setItem(ABOUT_SEEN_KEY, '1'); } catch (e) {}
  }

  // 后门按钮
  const backdoorBtn = document.getElementById('backdoor-btn');
  function showToast(text) {
    const toast = document.getElementById('god-toast') || (function () {
      const el = document.createElement('div');
      el.id = 'god-toast';
      el.className = 'god-toast';
      document.body.appendChild(el);
      return el;
    })();
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('show'), 1600);
  }
  if (backdoorBtn) {
    backdoorBtn.addEventListener('click', () => {
      godMode = !godMode;
      backdoorBtn.classList.toggle('active', godMode);
      showToast(godMode ? '已开启无敌' : '已关闭无敌');
    });
  }

  aboutBtn.addEventListener('click', () => openAbout(false));
  aboutClose.addEventListener('click', closeAbout);
  aboutDialog.addEventListener('click', (e) => {
    if (e.target === aboutDialog) closeAbout();
  });

  // 首次启动强制阅读 5 秒
  let seen = false;
  try { seen = localStorage.getItem(ABOUT_SEEN_KEY) === '1'; } catch (e) {}
  if (!seen) openAbout(true);
})();
