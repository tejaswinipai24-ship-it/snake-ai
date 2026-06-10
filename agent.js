// ═══════════════════════════════════════════════════
//  Snake AI Agent — A* Pathfinding
// ═══════════════════════════════════════════════════

const GRID = 20;
const CELL = 400 / GRID;

const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d');

const scoreEl    = document.getElementById('score');
const highEl     = document.getElementById('highScore');
const stepsEl    = document.getElementById('steps');
const modeLbl    = document.getElementById('modeLabel');
const pathLenEl  = document.getElementById('pathLen');
const statusEl   = document.getElementById('agentStatus');
const dirEl      = document.getElementById('agentDir');
const overlay    = document.getElementById('overlay');
const overlayTit = document.getElementById('overlayTitle');
const overlayMsg = document.getElementById('overlayMsg');
const speedVal   = document.getElementById('speedVal');

let snake, food, dir, nextDir, score, steps, highScore;
let isAI     = true;
let isPaused = false;
let gameOver = false;
let gameLoop = null;
let interval = 80;
let aiPath   = [];

const DIRS = {
  UP:    { x: 0,  y: -1, label: '↑ UP'    },
  DOWN:  { x: 0,  y:  1, label: '↓ DOWN'  },
  LEFT:  { x: -1, y:  0, label: '← LEFT'  },
  RIGHT: { x:  1, y:  0, label: '→ RIGHT' },
};

highScore = parseInt(localStorage.getItem('snakeHS') || '0');
highEl.textContent = highScore;

function initGame() {
  snake    = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  dir      = DIRS.RIGHT;
  nextDir  = DIRS.RIGHT;
  score    = 0;
  steps    = 0;
  aiPath   = [];
  gameOver = false;
  isPaused = false;
  placeFood();
  updateUI();
  render();
}

function placeFood() {
  const occupied = new Set(snake.map(s => `${s.x},${s.y}`));
  let f;
  do {
    f = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
  } while (occupied.has(`${f.x},${f.y}`));
  food = f;
}

// ── A* Pathfinding ───────────────────────────────────
function heuristic(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function astar(snakeBody, target) {
  const head    = snakeBody[0];
  const bodySet = new Set(snakeBody.map(s => `${s.x},${s.y}`));
  const key     = p => `${p.x},${p.y}`;
  const open    = new Map();
  const closed  = new Set();

  open.set(key(head), { x: head.x, y: head.y, g: 0, h: heuristic(head, target), parent: null });

  while (open.size > 0) {
    let current = null;
    for (const node of open.values()) {
      if (!current || (node.g + node.h) < (current.g + current.h)) current = node;
    }

    if (current.x === target.x && current.y === target.y) {
      const path = [];
      let n = current;
      while (n.parent) { path.unshift({ x: n.x, y: n.y }); n = n.parent; }
      return path;
    }

    open.delete(key(current));
    closed.add(key(current));

    for (const d of Object.values(DIRS)) {
      const nx = current.x + d.x;
      const ny = current.y + d.y;
      const nk = `${nx},${ny}`;

      if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
      if (closed.has(nk)) continue;

      const tail  = snakeBody[snakeBody.length - 1];
      const isTail = nx === tail.x && ny === tail.y;
      if (bodySet.has(nk) && !isTail) continue;

      const g = current.g + 1;
      if (!open.has(nk) || g < open.get(nk).g) {
        open.set(nk, { x: nx, y: ny, g, h: heuristic({ x: nx, y: ny }, target), parent: current });
      }
    }
  }
  return null;
}

function floodFill(head, snakeBody) {
  const bodySet = new Set(snakeBody.slice(0, -1).map(s => `${s.x},${s.y}`));
  const visited = new Set([`${head.x},${head.y}`]);
  const queue   = [head];
  while (queue.length) {
    const cur = queue.shift();
    for (const d of Object.values(DIRS)) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      const nk = `${nx},${ny}`;
      if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
      if (bodySet.has(nk) || visited.has(nk)) continue;
      visited.add(nk);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited.size;
}

function safeFallback() {
  let best = null, bestCount = -1;
  for (const d of Object.values(DIRS)) {
    if (d.x === -dir.x && d.y === -dir.y) continue;
    const nx = snake[0].x + d.x;
    const ny = snake[0].y + d.y;
    if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
    const bodySet = new Set(snake.slice(0, -1).map(s => `${s.x},${s.y}`));
    if (bodySet.has(`${nx},${ny}`)) continue;
    const count = floodFill({ x: nx, y: ny }, snake);
    if (count > bestCount) { bestCount = count; best = d; }
  }
  return best || dir;
}

function decideAI() {
  aiPath = astar(snake, food) || [];

  if (aiPath.length > 0) {
    const next        = aiPath[0];
    const futureSnake = [next, ...snake.slice(0, -1)];
    const openSpace   = floodFill(next, futureSnake);

    if (openSpace > snake.length * 0.5) {
      const dx = next.x - snake[0].x;
      const dy = next.y - snake[0].y;
      for (const d of Object.values(DIRS)) {
        if (d.x === dx && d.y === dy) { nextDir = d; return; }
      }
    }
  }

  aiPath  = [];
  nextDir = safeFallback();
  statusEl.textContent = 'Exploring';
}

// ── Game Tick ────────────────────────────────────────
function tick() {
  if (isPaused || gameOver) return;

  if (isAI) {
    decideAI();
    pathLenEl.textContent = aiPath.length > 0 ? aiPath.length : '—';
    dirEl.textContent     = nextDir.label;
    statusEl.textContent  = aiPath.length > 0 ? 'Pathfinding' : 'Exploring';
  }

  dir = nextDir;
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

  if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) { endGame(); return; }
  if (snake.some(s => s.x === head.x && s.y === head.y))             { endGame(); return; }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    score++;
    if (score > highScore) { highScore = score; localStorage.setItem('snakeHS', highScore); }
    placeFood();
    aiPath = [];
  } else {
    snake.pop();
  }

  steps++;
  updateUI();
  render();
}

// ── Render ───────────────────────────────────────────
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  if (aiPath.length > 0 && isAI) drawPath();
  drawFood();
  drawSnake();
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= GRID; i++) {
    ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(canvas.width, i * CELL); ctx.stroke();
  }
}

function drawPath() {
  ctx.fillStyle = 'rgba(0,229,160,0.12)';
  for (const p of aiPath) {
    ctx.beginPath();
    ctx.roundRect(p.x * CELL + 1, p.y * CELL + 1, CELL - 2, CELL - 2, 3);
    ctx.fill();
  }
}

function drawFood() {
  const x = food.x * CELL + CELL / 2;
  const y = food.y * CELL + CELL / 2;
  const r = CELL / 2 - 3;

  const grd = ctx.createRadialGradient(x, y, 0, x, y, r + 6);
  grd.addColorStop(0, 'rgba(255,159,67,0.6)');
  grd.addColorStop(1, 'rgba(255,159,67,0)');
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(x, y, r + 6, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#ff9f43';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

function drawSnake() {
  for (let i = snake.length - 1; i >= 0; i--) {
    const s = snake[i];
    const isHead = i === 0;
    const t = i / snake.length;

    const rr = Math.round(0x1a + (0x00 - 0x1a) * t);
    const gg = Math.round(0x9e + (0xe5 - 0x9e) * (1 - t));
    const bb = Math.round(0x72 + (0xa0 - 0x72) * t);

    ctx.fillStyle = isHead ? '#00e5a0' : `rgb(${rr},${gg},${bb})`;
    ctx.beginPath();
    ctx.roundRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2, isHead ? 6 : 4);
    ctx.fill();

    if (isHead) {
      const eyeOff = 3;
      const ex1 = s.x * CELL + CELL / 2 + (dir.x !== 0 ? dir.x * eyeOff : -3);
      const ey1 = s.y * CELL + CELL / 2 + (dir.y !== 0 ? dir.y * eyeOff : -3);
      const ex2 = s.x * CELL + CELL / 2 + (dir.x !== 0 ? dir.x * eyeOff :  3);
      const ey2 = s.y * CELL + CELL / 2 + (dir.y !== 0 ? dir.y * eyeOff :  3);

      ctx.fillStyle = '#0d0f14';
      ctx.beginPath(); ctx.arc(ex1, ey1, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex2, ey2, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex1 + 0.5, ey1 - 0.5, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex2 + 0.5, ey2 - 0.5, 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function endGame() {
  gameOver = true;
  clearInterval(gameLoop);
  statusEl.textContent  = 'Dead';
  pathLenEl.textContent = '—';
  showOverlay('Game Over', `Score: ${score} · Steps: ${steps}`, true);
}

function showOverlay(title, msg, showRestart = false) {
  overlayTit.textContent = title;
  overlayMsg.textContent = msg;
  if (showRestart) {
    document.getElementById('startAI').textContent    = '▶ Play Again (AI)';
    document.getElementById('startHuman').textContent = '🎮 Play Again (You)';
  }
  overlay.classList.remove('hidden');
}

function startLoop() {
  clearInterval(gameLoop);
  gameLoop = setInterval(tick, interval);
}

function startGame(ai) {
  isAI = ai;
  modeLbl.textContent = ai ? 'AI' : 'YOU';
  overlay.classList.add('hidden');
  initGame();
  startLoop();
}

function updateUI() {
  scoreEl.textContent = score;
  highEl.textContent  = highScore;
  stepsEl.textContent = steps;
}

// ── Event Listeners ──────────────────────────────────
document.getElementById('startAI').addEventListener('click', () => startGame(true));
document.getElementById('startHuman').addEventListener('click', () => startGame(false));
document.getElementById('restartBtn').addEventListener('click', () => startGame(isAI));

document.getElementById('toggleAI').addEventListener('click', () => {
  if (!gameOver) {
    isPaused = !isPaused;
    document.getElementById('toggleAI').textContent = isPaused ? '▶ Resume AI' : '⏸ Pause AI';
    statusEl.textContent = isPaused ? 'Paused' : 'Pathfinding';
  }
});

document.getElementById('modeToggle').addEventListener('change', (e) => {
  isAI = e.target.checked;
  modeLbl.textContent = isAI ? 'AI' : 'YOU';
  if (!gameOver) {
    statusEl.textContent  = isAI ? 'Pathfinding' : 'Manual';
    dirEl.textContent     = '—';
    pathLenEl.textContent = '—';
  }
});

document.getElementById('speedSlider').addEventListener('input', (e) => {
  interval = parseInt(e.target.value);
  speedVal.textContent = interval;
  if (!gameOver) { clearInterval(gameLoop); gameLoop = setInterval(tick, interval); }
});

document.querySelectorAll('.speed-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    interval = parseInt(btn.dataset.speed);
    document.getElementById('speedSlider').value = interval;
    speedVal.textContent = interval;
    if (!gameOver) { clearInterval(gameLoop); gameLoop = setInterval(tick, interval); }
  });
});

document.addEventListener('keydown', (e) => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d',' ','r'].includes(e.key)) {
    e.preventDefault();
  }
  if (e.key === 'r' || e.key === 'R') { startGame(isAI); return; }
  if (e.key === ' ') {
    isPaused = !isPaused;
    document.getElementById('toggleAI').textContent = isPaused ? '▶ Resume AI' : '⏸ Pause AI';
    return;
  }
  if (!isAI) {
    const map = {
      ArrowUp: DIRS.UP, w: DIRS.UP,
      ArrowDown: DIRS.DOWN, s: DIRS.DOWN,
      ArrowLeft: DIRS.LEFT, a: DIRS.LEFT,
      ArrowRight: DIRS.RIGHT, d: DIRS.RIGHT,
    };
    const nd = map[e.key];
    if (nd && !(nd.x === -dir.x && nd.y === -dir.y)) nextDir = nd;
  }
});

initGame();