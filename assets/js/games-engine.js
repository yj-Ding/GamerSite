(function () {
  const scoreStore = {
    get(key) {
      return Number(localStorage.getItem("gmscore_" + key) || 0);
    },
    set(key, value) {
      const old = this.get(key);
      if (value > old) {
        localStorage.setItem("gmscore_" + key, String(value));
        return true;
      }
      return false;
    }
  };

  function isMobile() {
    return window.matchMedia("(max-width: 800px)").matches;
  }

  class BaseGame {
    constructor(meta, root) {
      this.meta = meta;
      this.root = root;
      this.timers = new Set();
      this.rafs = new Set();
      this.listeners = [];
    }
    tInterval(fn, ms) {
      const id = setInterval(fn, ms);
      this.timers.add(id);
      return id;
    }
    tTimeout(fn, ms) {
      const id = setTimeout(fn, ms);
      this.timers.add(id);
      return id;
    }
    tFrame(fn) {
      const id = requestAnimationFrame(fn);
      this.rafs.add(id);
      return id;
    }
    on(el, event, fn, options) {
      el.addEventListener(event, fn, options);
      this.listeners.push({ el, event, fn, options });
    }
    createPad(actions) {
      if (!isMobile()) return;
      const pad = document.createElement("div");
      pad.className = "mobile-pad";
      actions.forEach((a) => {
        const b = document.createElement("button");
        b.textContent = a.label;
        b.onclick = a.fn;
        pad.appendChild(b);
      });
      this.root.querySelector(".game-box").appendChild(pad);
    }
    destroy() {
      this.timers.forEach((x) => {
        clearTimeout(x);
        clearInterval(x);
      });
      this.rafs.forEach((x) => cancelAnimationFrame(x));
      this.listeners.forEach((x) => x.el.removeEventListener(x.event, x.fn, x.options));
      this.timers.clear();
      this.rafs.clear();
      this.listeners = [];
    }
  }

  class GomokuGame extends BaseGame {
    start() {
      this.size = 15;
      this.cell = 34;
      this.turn = 1;
      this.moves = 0;
      this.win = 0;
      this.board = Array.from({ length: this.size }, () => Array(this.size).fill(0));
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">当前: <b id="turn">黑棋</b></span><span class="pill">最高步数: ' + scoreStore.get(this.meta.id) + '</span><button class="btn" id="reset">重开</button></div><canvas id="cv" width="520" height="520"></canvas></div>';
      this.cv = this.root.querySelector("#cv");
      this.ctx = this.cv.getContext("2d");
      this.turnEl = this.root.querySelector("#turn");
      this.root.querySelector("#reset").onclick = () => this.start();
      const onClick = (x, y) => {
        if (this.win) return;
        const c = Math.round((x - 20) / this.cell);
        const r = Math.round((y - 20) / this.cell);
        if (r < 0 || c < 0 || r >= this.size || c >= this.size || this.board[r][c] !== 0) return;
        this.board[r][c] = this.turn;
        this.moves += 1;
        if (this.checkWin(r, c, this.turn)) {
          this.win = this.turn;
          this.turnEl.textContent = this.turn === 1 ? "黑棋胜" : "白棋胜";
          scoreStore.set(this.meta.id, this.moves);
        } else {
          this.turn *= -1;
          this.turnEl.textContent = this.turn === 1 ? "黑棋" : "白棋";
        }
        this.draw();
      };
      this.on(this.cv, "click", (e) => {
        const r = this.cv.getBoundingClientRect();
        onClick(e.clientX - r.left, e.clientY - r.top);
      });
      this.on(this.cv, "touchstart", (e) => {
        e.preventDefault();
        const r = this.cv.getBoundingClientRect();
        onClick(e.touches[0].clientX - r.left, e.touches[0].clientY - r.top);
      }, { passive: false });
      this.draw();
    }
    checkWin(r, c, p) {
      const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
      return dirs.some((d) => {
        let count = 1;
        [1, -1].forEach((s) => {
          let nr = r + d[0] * s;
          let nc = c + d[1] * s;
          while (nr >= 0 && nc >= 0 && nr < this.size && nc < this.size && this.board[nr][nc] === p) {
            count += 1;
            nr += d[0] * s;
            nc += d[1] * s;
          }
        });
        return count >= 5;
      });
    }
    draw() {
      this.ctx.clearRect(0, 0, 520, 520);
      this.ctx.fillStyle = "#f6deb4";
      this.ctx.fillRect(0, 0, 520, 520);
      this.ctx.strokeStyle = "#6e4f2d";
      for (let i = 0; i < this.size; i += 1) {
        const p = 20 + i * this.cell;
        this.ctx.beginPath();
        this.ctx.moveTo(20, p);
        this.ctx.lineTo(20 + (this.size - 1) * this.cell, p);
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.moveTo(p, 20);
        this.ctx.lineTo(p, 20 + (this.size - 1) * this.cell);
        this.ctx.stroke();
      }
      for (let r = 0; r < this.size; r += 1) {
        for (let c = 0; c < this.size; c += 1) {
          if (!this.board[r][c]) continue;
          this.ctx.beginPath();
          this.ctx.arc(20 + c * this.cell, 20 + r * this.cell, 13, 0, Math.PI * 2);
          this.ctx.fillStyle = this.board[r][c] === 1 ? "#111" : "#fafafa";
          this.ctx.fill();
          this.ctx.strokeStyle = "#555";
          this.ctx.stroke();
        }
      }
    }
  }

  class SnakeGame extends BaseGame {
    start() {
      this.grid = 20;
      this.size = 20;
      this.score = 0;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重新开始</button></div><canvas id="cv" width="400" height="400"></canvas></div>';
      this.cv = this.root.querySelector("#cv");
      this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score");
      this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
      this.dir = { x: 1, y: 0 };
      this.next = { x: 1, y: 0 };
      this.spawnFood();
      this.on(window, "keydown", (e) => {
        if (e.key === "ArrowUp" && this.dir.y !== 1) this.next = { x: 0, y: -1 };
        if (e.key === "ArrowDown" && this.dir.y !== -1) this.next = { x: 0, y: 1 };
        if (e.key === "ArrowLeft" && this.dir.x !== 1) this.next = { x: -1, y: 0 };
        if (e.key === "ArrowRight" && this.dir.x !== -1) this.next = { x: 1, y: 0 };
      });
      this.createPad([
        { label: "⬅", fn: () => { if (this.dir.x !== 1) this.next = { x: -1, y: 0 }; } },
        { label: "⬆", fn: () => { if (this.dir.y !== 1) this.next = { x: 0, y: -1 }; } },
        { label: "⬇", fn: () => { if (this.dir.y !== -1) this.next = { x: 0, y: 1 }; } },
        { label: "➡", fn: () => { if (this.dir.x !== -1) this.next = { x: 1, y: 0 }; } }
      ]);
      this.tInterval(() => this.tick(), 120);
      this.draw();
    }
    spawnFood() {
      this.food = { x: Math.floor(Math.random() * this.size), y: Math.floor(Math.random() * this.size) };
      if (this.snake.some((x) => x.x === this.food.x && x.y === this.food.y)) this.spawnFood();
    }
    tick() {
      this.dir = this.next;
      const h = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };
      if (h.x < 0 || h.y < 0 || h.x >= this.size || h.y >= this.size || this.snake.some((x) => x.x === h.x && x.y === h.y)) {
        alert("游戏结束，得分 " + this.score);
        this.start();
        return;
      }
      this.snake.unshift(h);
      if (h.x === this.food.x && h.y === this.food.y) {
        this.score += 10;
        this.scoreEl.textContent = String(this.score);
        if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
        this.spawnFood();
      } else this.snake.pop();
      this.draw();
    }
    draw() {
      this.ctx.fillStyle = "#f2fff2";
      this.ctx.fillRect(0, 0, 400, 400);
      this.ctx.fillStyle = "#f55353";
      this.ctx.fillRect(this.food.x * 20 + 2, this.food.y * 20 + 2, 16, 16);
      this.ctx.fillStyle = "#2b9f57";
      this.snake.forEach((s) => this.ctx.fillRect(s.x * 20 + 2, s.y * 20 + 2, 16, 16));
    }
  }

  class MinesweeperGame extends BaseGame {
    start() {
      this.rows = 9; this.cols = 9; this.mines = 10; this.flags = 0; this.opened = 0; this.flagMode = false;
      const best = scoreStore.get(this.meta.id);
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">雷数: <b id="left">10</b></span><span class="pill">时间: <b id="time">0</b>s</span><span class="pill">最佳: <b id="best">' + (best ? best : '--') + '</b></span><button class="btn" id="reset">重开</button><button class="btn" id="flag">标记模式: 关</button></div><div class="mine-board" id="board"></div></div>';
      this.leftEl = this.root.querySelector("#left");
      this.timeEl = this.root.querySelector("#time");
      this.bestEl = this.root.querySelector("#best");
      this.boardEl = this.root.querySelector("#board");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.root.querySelector("#flag").onclick = (e) => {
        this.flagMode = !this.flagMode;
        e.target.textContent = "标记模式: " + (this.flagMode ? "开" : "关");
      };
      this.time = 0;
      this.tInterval(() => { this.time += 1; this.timeEl.textContent = String(this.time); }, 1000);
      this.cells = [];
      for (let r = 0; r < 9; r += 1) {
        this.cells[r] = [];
        for (let c = 0; c < 9; c += 1) {
          const b = document.createElement("button");
          b.className = "mine-cell";
          this.boardEl.appendChild(b);
          this.cells[r][c] = { mine: false, open: false, flag: false, n: 0, el: b };
        }
      }
      let left = 10;
      while (left > 0) {
        const r = Math.floor(Math.random() * 9); const c = Math.floor(Math.random() * 9);
        if (!this.cells[r][c].mine) { this.cells[r][c].mine = true; left -= 1; }
      }
      for (let r = 0; r < 9; r += 1) {
        for (let c = 0; c < 9; c += 1) {
          this.cells[r][c].n = this.countNear(r, c);
          this.on(this.cells[r][c].el, "click", () => this.flagMode ? this.toggleFlag(r, c) : this.openCell(r, c));
          this.on(this.cells[r][c].el, "contextmenu", (e) => { e.preventDefault(); this.toggleFlag(r, c); });
        }
      }
    }
    countNear(r, c) {
      let n = 0;
      for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
        if (!dr && !dc) continue;
        const nr = r + dr; const nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < 9 && nc < 9 && this.cells[nr][nc].mine) n += 1;
      }
      return n;
    }
    toggleFlag(r, c) {
      const x = this.cells[r][c];
      if (x.open) return;
      x.flag = !x.flag;
      x.el.textContent = x.flag ? "🚩" : "";
      this.flags += x.flag ? 1 : -1;
      this.leftEl.textContent = String(10 - this.flags);
    }
    openCell(r, c) {
      const x = this.cells[r][c];
      if (x.open || x.flag) return;
      x.open = true;
      x.el.classList.add("open");
      this.opened += 1;
      if (x.mine) {
        x.el.textContent = "💣";
        alert("踩雷了");
        this.start();
        return;
      }
      if (x.n) x.el.textContent = String(x.n);
      else for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
        const nr = r + dr; const nc = c + dc;
        if (nr >= 0 && nc >= 0 && nr < 9 && nc < 9) this.openCell(nr, nc);
      }
      if (this.opened === 71) {
        const score = Math.max(1, 1000 - this.time);
        if (scoreStore.set(this.meta.id, score)) this.bestEl.textContent = String(score);
        alert("扫雷成功");
      }
    }
  }

  class Game2048 extends BaseGame {
    start() {
      this.size = 4;
      this.score = 0;
      this.board = Array.from({ length: 4 }, () => Array(4).fill(0));
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><div class="grid-2048" id="grid"></div></div>';
      this.grid = this.root.querySelector("#grid");
      this.scoreEl = this.root.querySelector("#score");
      this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.add(); this.add(); this.render();
      this.on(window, "keydown", (e) => {
        const map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
        if (map[e.key]) { e.preventDefault(); this.move(map[e.key]); }
      });
    }
    add() {
      const e = [];
      for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) if (!this.board[r][c]) e.push([r, c]);
      if (!e.length) return;
      const p = e[Math.floor(Math.random() * e.length)];
      this.board[p[0]][p[1]] = Math.random() < 0.9 ? 2 : 4;
    }
    compress(line) {
      const arr = line.filter(Boolean);
      for (let i = 0; i < arr.length - 1; i += 1) if (arr[i] === arr[i + 1]) { arr[i] *= 2; this.score += arr[i]; arr.splice(i + 1, 1); }
      while (arr.length < 4) arr.push(0);
      return arr;
    }
    move(dir) {
      const prev = JSON.stringify(this.board);
      if (dir === "left") this.board = this.board.map((x) => this.compress(x));
      if (dir === "right") this.board = this.board.map((x) => this.compress(x.slice().reverse()).reverse());
      if (dir === "up") for (let c = 0; c < 4; c += 1) { const col = this.compress(this.board.map((x) => x[c])); for (let r = 0; r < 4; r += 1) this.board[r][c] = col[r]; }
      if (dir === "down") for (let c = 0; c < 4; c += 1) { const col = this.compress(this.board.map((x) => x[c]).reverse()).reverse(); for (let r = 0; r < 4; r += 1) this.board[r][c] = col[r]; }
      if (JSON.stringify(this.board) !== prev) this.add();
      if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
      this.render();
    }
    render() {
      this.scoreEl.textContent = String(this.score);
      this.grid.innerHTML = "";
      this.board.flat().forEach((v) => {
        const d = document.createElement("div");
        d.className = "cell-2048";
        d.textContent = v ? String(v) : "";
        d.style.background = v ? "hsl(" + (45 - Math.min(35, Math.log2(v) * 3)) + ",80%," + Math.max(45, 80 - Math.log2(v) * 6) + "%)" : "rgba(255,255,255,.35)";
        d.style.color = v >= 16 ? "#fff" : "#5f4a28";
        this.grid.appendChild(d);
      });
    }
  }

  class BreakoutGame extends BaseGame {
    start() {
      this.score = 0; this.life = 3;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">生命: <b id="life">3</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><canvas id="cv" width="720" height="440"></canvas></div>';
      this.cv = this.root.querySelector("#cv"); this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score"); this.lifeEl = this.root.querySelector("#life"); this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.paddle = { x: 300, y: 410, w: 110, h: 14 };
      this.ball = { x: 360, y: 380, vx: 3.4, vy: -3.4, r: 8 };
      this.bricks = [];
      for (let r = 0; r < 6; r += 1) for (let c = 0; c < 10; c += 1) this.bricks.push({ x: 18 + c * 68, y: 56 + r * 26, w: 62, h: 18, hp: 1 });
      const move = (clientX) => {
        const rect = this.cv.getBoundingClientRect();
        const p = (clientX - rect.left) * (this.cv.width / rect.width);
        this.paddle.x = Math.max(0, Math.min(610, p - this.paddle.w / 2));
      };
      this.on(this.cv, "mousemove", (e) => move(e.clientX));
      this.on(this.cv, "touchmove", (e) => { e.preventDefault(); move(e.touches[0].clientX); }, { passive: false });
      this.loop();
    }
    loop() {
      const b = this.ball;
      b.x += b.vx; b.y += b.vy;
      if (b.x < b.r || b.x > 720 - b.r) b.vx *= -1;
      if (b.y < b.r) b.vy *= -1;
      if (b.y > 460) {
        this.life -= 1; this.lifeEl.textContent = String(this.life);
        if (this.life <= 0) { alert("游戏结束"); this.start(); return; }
        this.ball = { x: 360, y: 380, vx: 3.4, vy: -3.4, r: 8 };
      }
      if (b.y + b.r >= this.paddle.y && b.x >= this.paddle.x && b.x <= this.paddle.x + this.paddle.w && b.vy > 0) {
        b.vy = -Math.abs(b.vy);
        b.vx = (b.x - (this.paddle.x + this.paddle.w / 2)) / 14;
      }
      this.bricks.forEach((br) => {
        if (br.hp <= 0) return;
        if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          br.hp = 0; b.vy *= -1; this.score += 5; this.scoreEl.textContent = String(this.score);
          if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
        }
      });
      if (this.bricks.every((x) => x.hp <= 0)) { alert("通关"); this.start(); return; }
      this.draw();
      this.tFrame(() => this.loop());
    }
    draw() {
      this.ctx.fillStyle = "#f4fff5"; this.ctx.fillRect(0, 0, 720, 440);
      this.ctx.fillStyle = "#2ea95f"; this.ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h);
      this.ctx.beginPath(); this.ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); this.ctx.fillStyle = "#ff9800"; this.ctx.fill();
      this.bricks.forEach((br, i) => { if (br.hp <= 0) return; this.ctx.fillStyle = "hsl(" + ((i * 8) % 360) + ",80%,58%)"; this.ctx.fillRect(br.x, br.y, br.w, br.h); });
    }
  }

  class TetrisGame extends BaseGame {
    start() {
      this.cols = 10; this.rows = 20; this.block = 24; this.score = 0;
      this.shapes = [[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[1,1,0],[0,1,1]],[[0,1,1],[1,1,0]]];
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><canvas id="cv" width="240" height="480"></canvas></div>';
      this.cv = this.root.querySelector("#cv"); this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score"); this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
      this.spawn();
      this.last = performance.now(); this.drop = 0;
      this.on(window, "keydown", (e) => {
        if (e.key === "ArrowLeft") this.tryMove(-1, 0);
        if (e.key === "ArrowRight") this.tryMove(1, 0);
        if (e.key === "ArrowDown") this.tryMove(0, 1);
        if (e.key === "ArrowUp") this.rotate();
      });
      this.createPad([
        { label: "⬅", fn: () => this.tryMove(-1, 0) }, { label: "⤾", fn: () => this.rotate() },
        { label: "⬇", fn: () => this.tryMove(0, 1) }, { label: "➡", fn: () => this.tryMove(1, 0) }
      ]);
      this.loop();
    }
    spawn() {
      const m = this.shapes[Math.floor(Math.random() * this.shapes.length)].map((x) => x.slice());
      this.piece = { m, x: 3, y: 0, c: Math.floor(Math.random() * 6) + 1 };
      if (this.collide(0, 0, m)) { alert("游戏结束"); this.start(); }
    }
    collide(dx, dy, m) {
      for (let y = 0; y < m.length; y += 1) for (let x = 0; x < m[y].length; x += 1) if (m[y][x]) {
        const nx = this.piece.x + x + dx; const ny = this.piece.y + y + dy;
        if (nx < 0 || nx >= this.cols || ny >= this.rows) return true;
        if (ny >= 0 && this.board[ny][nx]) return true;
      }
      return false;
    }
    tryMove(dx, dy) {
      if (!this.collide(dx, dy, this.piece.m)) { this.piece.x += dx; this.piece.y += dy; return; }
      if (dy === 1) {
        this.piece.m.forEach((r, y) => r.forEach((v, x) => { if (v) this.board[this.piece.y + y][this.piece.x + x] = this.piece.c; }));
        this.clearLines();
        this.spawn();
      }
    }
    clearLines() {
      let lines = 0;
      for (let y = this.rows - 1; y >= 0; y -= 1) if (this.board[y].every(Boolean)) { this.board.splice(y, 1); this.board.unshift(Array(this.cols).fill(0)); lines += 1; y += 1; }
      if (lines) {
        this.score += lines * 100; this.scoreEl.textContent = String(this.score);
        if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
      }
    }
    rotate() {
      const m = this.piece.m; const rot = m[0].map((_, i) => m.map((r) => r[i]).reverse());
      if (!this.collide(0, 0, rot)) this.piece.m = rot;
    }
    loop() {
      const now = performance.now();
      this.drop += now - this.last; this.last = now;
      if (this.drop > 600) { this.tryMove(0, 1); this.drop = 0; }
      this.draw();
      this.tFrame(() => this.loop());
    }
    drawCell(x, y, v) {
      if (!v) return;
      const colors = ["#000", "#4caf50", "#ff9800", "#55c0ff", "#ff5d8f", "#8c73ff", "#f6b73c"];
      this.ctx.fillStyle = colors[v]; this.ctx.fillRect(x * 24, y * 24, 23, 23);
    }
    draw() {
      this.ctx.fillStyle = "#f1fff2"; this.ctx.fillRect(0, 0, 240, 480);
      this.board.forEach((r, y) => r.forEach((v, x) => this.drawCell(x, y, v)));
      this.piece.m.forEach((r, y) => r.forEach((v, x) => { if (v) this.drawCell(this.piece.x + x, this.piece.y + y, this.piece.c); }));
    }
  }

  class MemoryGame extends BaseGame {
    start() {
      this.icons = ["🍓", "🍇", "🍋", "🍒", "🍉", "🍍", "🥝", "🍑"];
      this.cards = this.icons.concat(this.icons).sort(() => Math.random() - 0.5);
      this.steps = 0; this.time = 0; this.first = null; this.lock = false; this.matched = 0;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">步数: <b id="steps">0</b></span><span class="pill">时间: <b id="time">0</b>s</span><span class="pill">最佳: <b id="best">' + (scoreStore.get(this.meta.id) || "--") + '</b></span><button class="btn" id="reset">重开</button></div><div class="memory-board" id="board"></div></div>';
      this.stepEl = this.root.querySelector("#steps"); this.timeEl = this.root.querySelector("#time"); this.bestEl = this.root.querySelector("#best"); this.boardEl = this.root.querySelector("#board");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.tInterval(() => { this.time += 1; this.timeEl.textContent = String(this.time); }, 1000);
      this.cards.forEach((icon) => {
        const b = document.createElement("button");
        b.className = "memory-card"; b.textContent = icon;
        b.onclick = () => this.flip(b, icon);
        this.boardEl.appendChild(b);
      });
    }
    flip(btn, icon) {
      if (this.lock || btn.classList.contains("flipped") || btn.classList.contains("matched")) return;
      btn.classList.add("flipped");
      if (!this.first) { this.first = { btn, icon }; return; }
      this.steps += 1; this.stepEl.textContent = String(this.steps);
      if (this.first.icon === icon) {
        btn.classList.add("matched"); this.first.btn.classList.add("matched");
        this.first = null; this.matched += 2;
        if (this.matched === this.cards.length) {
          const score = 1000 - this.steps;
          if (scoreStore.set(this.meta.id, score)) this.bestEl.textContent = String(score);
          alert("完成");
        }
      } else {
        this.lock = true;
        const old = this.first;
        this.tTimeout(() => { btn.classList.remove("flipped"); old.btn.classList.remove("flipped"); this.first = null; this.lock = false; }, 600);
      }
    }
  }

  class ReactionGame extends BaseGame {
    start() {
      this.best = scoreStore.get(this.meta.id) || 9999;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">当前: <b id="now">--</b></span><span class="pill">最佳: <b id="best">' + (this.best === 9999 ? "--" : this.best + "ms") + '</b></span><button class="btn" id="start">开始</button></div><div class="reaction-box" id="box">点击开始后等待变绿，再快速点击</div></div>';
      this.nowEl = this.root.querySelector("#now"); this.bestEl = this.root.querySelector("#best"); this.box = this.root.querySelector("#box");
      this.root.querySelector("#start").onclick = () => this.arm();
      this.on(this.box, "click", () => this.hit());
      this.state = "idle";
    }
    arm() {
      this.state = "wait";
      this.box.style.background = "#e46363";
      this.box.textContent = "准备中...";
      this.tTimeout(() => { this.state = "ready"; this.from = performance.now(); this.box.style.background = "#24a65c"; this.box.textContent = "现在点击"; }, 1200 + Math.random() * 1800);
    }
    hit() {
      if (this.state === "wait") { this.box.textContent = "太早了"; return; }
      if (this.state === "ready") {
        const ms = Math.round(performance.now() - this.from);
        this.nowEl.textContent = ms + "ms";
        this.box.textContent = "反应时间: " + ms + "ms";
        this.state = "idle";
        const score = 10000 - ms;
        if (scoreStore.set(this.meta.id, score)) this.bestEl.textContent = ms + "ms";
      }
    }
  }

  class GuessGame extends BaseGame {
    start() {
      this.target = Math.floor(Math.random() * 100) + 1;
      this.steps = 0;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">尝试: <b id="steps">0</b></span><span class="pill">最佳: <b id="best">' + (scoreStore.get(this.meta.id) || "--") + '</b></span><button class="btn" id="reset">重开</button></div><div class="note">输入 1-100 猜测数字</div><input id="input" type="number" min="1" max="100" style="padding:8px;border-radius:8px;border:1px solid #cfe6d5;max-width:200px" /><button class="btn" id="submit" style="margin-left:8px">提交</button><div class="pill" id="msg" style="margin-top:10px;width:max-content">开始吧</div></div>';
      this.stepEl = this.root.querySelector("#steps"); this.bestEl = this.root.querySelector("#best"); this.msg = this.root.querySelector("#msg"); this.input = this.root.querySelector("#input");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.root.querySelector("#submit").onclick = () => this.submit();
      this.on(this.input, "keydown", (e) => { if (e.key === "Enter") this.submit(); });
    }
    submit() {
      const n = Number(this.input.value);
      if (!Number.isInteger(n) || n < 1 || n > 100) { this.msg.textContent = "请输入 1-100 整数"; return; }
      this.steps += 1; this.stepEl.textContent = String(this.steps);
      if (n === this.target) {
        this.msg.textContent = "猜中了";
        const score = 1000 - this.steps;
        if (scoreStore.set(this.meta.id, score)) this.bestEl.textContent = String(score);
      } else this.msg.textContent = n < this.target ? "小了" : "大了";
      this.input.value = "";
    }
  }

  class BounceGame extends BaseGame {
    start() {
      this.score = 0; this.balls = 5;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">球数: <b id="balls">5</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><canvas id="cv" width="720" height="460"></canvas><div class="note">点击屏幕发射弹球</div></div>';
      this.cv = this.root.querySelector("#cv"); this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score"); this.ballEl = this.root.querySelector("#balls"); this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.ball = { x: 360, y: 420, r: 9, vx: 0, vy: 0 };
      this.bricks = [];
      for (let r = 0; r < 5; r += 1) for (let c = 0; c < 9; c += 1) this.bricks.push({ x: 24 + c * 75, y: 40 + r * 32, w: 65, h: 20, hp: 1 + (r % 3) });
      const launch = (cx, cy) => {
        if (this.ball.vx || this.ball.vy || this.balls <= 0) return;
        const rect = this.cv.getBoundingClientRect();
        const x = (cx - rect.left) * (this.cv.width / rect.width); const y = (cy - rect.top) * (this.cv.height / rect.height);
        const dx = x - this.ball.x; const dy = y - this.ball.y; const len = Math.hypot(dx, dy) || 1;
        this.ball.vx = (dx / len) * 5; this.ball.vy = (dy / len) * 5;
      };
      this.on(this.cv, "click", (e) => launch(e.clientX, e.clientY));
      this.on(this.cv, "touchstart", (e) => launch(e.touches[0].clientX, e.touches[0].clientY));
      this.loop();
    }
    loop() {
      const b = this.ball;
      if (b.vx || b.vy) {
        b.x += b.vx; b.y += b.vy;
        if (b.x < b.r || b.x > 720 - b.r) b.vx *= -1;
        if (b.y < b.r) b.vy *= -1;
        this.bricks.forEach((br) => {
          if (br.hp <= 0) return;
          if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
            br.hp -= 1; b.vy *= -1;
            if (br.hp <= 0) {
              this.score += 8; this.scoreEl.textContent = String(this.score);
              if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
            }
          }
        });
        if (b.y > 490) {
          this.balls -= 1; this.ballEl.textContent = String(this.balls);
          if (this.balls <= 0) { alert("本局结束"); this.start(); return; }
          this.ball = { x: 360, y: 420, r: 9, vx: 0, vy: 0 };
        }
      }
      this.draw();
      this.tFrame(() => this.loop());
    }
    draw() {
      this.ctx.fillStyle = "#f3fff4"; this.ctx.fillRect(0, 0, 720, 460);
      this.bricks.forEach((br) => {
        if (br.hp <= 0) return;
        this.ctx.fillStyle = ["#a7dd7e", "#4caf50", "#2f8c44"][Math.min(2, br.hp - 1)];
        this.ctx.fillRect(br.x, br.y, br.w, br.h);
      });
      this.ctx.beginPath(); this.ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); this.ctx.fillStyle = "#ff9800"; this.ctx.fill();
    }
  }

  class RunnerTemplateGame extends BaseGame {
    start() {
      this.score = 0;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><div class="note">左右移动，躲避障碍并收集星星。</div><canvas id="cv" width="720" height="420"></canvas></div>';
      this.cv = this.root.querySelector("#cv"); this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score"); this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.player = { x: 340, y: 360, w: 40, h: 40, vx: 0 };
      this.items = [];
      this.spawnCd = 0;
      this.on(window, "keydown", (e) => {
        if (e.key === "ArrowLeft") this.player.vx = -6;
        if (e.key === "ArrowRight") this.player.vx = 6;
      });
      this.on(window, "keyup", () => { this.player.vx = 0; });
      this.createPad([{ label: "⬅", fn: () => (this.player.vx = -6) }, { label: "⏹", fn: () => (this.player.vx = 0) }, { label: "➡", fn: () => (this.player.vx = 6) }]);
      this.loop();
    }
    loop() {
      this.player.x += this.player.vx;
      this.player.x = Math.max(0, Math.min(680, this.player.x));
      this.spawnCd -= 1;
      if (this.spawnCd <= 0) {
        this.spawnCd = 30 + Math.random() * 20;
        const good = Math.random() > 0.45;
        this.items.push({ x: Math.random() * 680, y: -20, s: good ? 16 : 22, vy: 2.5 + Math.random() * 2, good });
      }
      this.items.forEach((i) => { i.y += i.vy; });
      this.items = this.items.filter((i) => i.y < 450);
      this.items.forEach((i) => {
        if (i.x < this.player.x + this.player.w && i.x + i.s > this.player.x && i.y < this.player.y + this.player.h && i.y + i.s > this.player.y) {
          if (i.good) {
            this.score += 2;
            this.scoreEl.textContent = String(this.score);
            if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
          } else {
            alert("撞到障碍，得分 " + this.score);
            this.start();
          }
          i.y = 999;
        }
      });
      this.draw();
      this.tFrame(() => this.loop());
    }
    draw() {
      this.ctx.fillStyle = "#ecfff2"; this.ctx.fillRect(0, 0, 720, 420);
      this.ctx.fillStyle = "#2ea95f"; this.ctx.fillRect(this.player.x, this.player.y, this.player.w, this.player.h);
      this.items.forEach((i) => {
        this.ctx.fillStyle = i.good ? "#ffbf24" : "#e74c3c";
        this.ctx.fillRect(i.x, i.y, i.s, i.s);
      });
    }
  }

  class ShooterTemplateGame extends BaseGame {
    start() {
      this.score = 0;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><div class="note">左右移动并自动发射，击落敌人。</div><canvas id="cv" width="720" height="420"></canvas></div>';
      this.cv = this.root.querySelector("#cv"); this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score"); this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.player = { x: 350, y: 380, w: 22, h: 22, vx: 0 };
      this.bullets = [];
      this.enemies = [];
      this.cd = 0; this.ecd = 0;
      this.on(window, "keydown", (e) => {
        if (e.key === "ArrowLeft") this.player.vx = -6;
        if (e.key === "ArrowRight") this.player.vx = 6;
      });
      this.on(window, "keyup", () => { this.player.vx = 0; });
      this.createPad([{ label: "⬅", fn: () => (this.player.vx = -6) }, { label: "⏹", fn: () => (this.player.vx = 0) }, { label: "➡", fn: () => (this.player.vx = 6) }]);
      this.loop();
    }
    loop() {
      this.player.x = Math.max(0, Math.min(698, this.player.x + this.player.vx));
      this.cd -= 1; this.ecd -= 1;
      if (this.cd <= 0) { this.cd = 8; this.bullets.push({ x: this.player.x + 9, y: this.player.y, vy: -7 }); }
      if (this.ecd <= 0) { this.ecd = 24; this.enemies.push({ x: Math.random() * 690, y: -20, s: 24, vy: 2 + Math.random() * 2 }); }
      this.bullets.forEach((b) => { b.y += b.vy; });
      this.enemies.forEach((e) => { e.y += e.vy; });
      this.bullets = this.bullets.filter((b) => b.y > -30);
      this.enemies = this.enemies.filter((e) => e.y < 440);
      this.enemies.forEach((e) => {
        if (e.x < this.player.x + this.player.w && e.x + e.s > this.player.x && e.y < this.player.y + this.player.h && e.y + e.s > this.player.y) {
          alert("被击中，得分 " + this.score);
          this.start();
        }
        this.bullets.forEach((b) => {
          if (b.x > e.x && b.x < e.x + e.s && b.y > e.y && b.y < e.y + e.s) {
            e.y = 999; b.y = -100;
            this.score += 3; this.scoreEl.textContent = String(this.score);
            if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
          }
        });
      });
      this.draw();
      this.tFrame(() => this.loop());
    }
    draw() {
      this.ctx.fillStyle = "#f0fff7"; this.ctx.fillRect(0, 0, 720, 420);
      this.ctx.fillStyle = "#2c7be5"; this.ctx.fillRect(this.player.x, this.player.y, this.player.w, this.player.h);
      this.ctx.fillStyle = "#ff7f50"; this.bullets.forEach((b) => this.ctx.fillRect(b.x, b.y, 4, 10));
      this.ctx.fillStyle = "#ef4444"; this.enemies.forEach((e) => this.ctx.fillRect(e.x, e.y, e.s, e.s));
    }
  }

  class TapTemplateGame extends BaseGame {
    start() {
      this.score = 0; this.time = 30;
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">分数: <b id="score">0</b></span><span class="pill">剩余: <b id="time">30</b>s</span><span class="pill">最高分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><div class="note">在倒计时内尽量多点击目标。</div><canvas id="cv" width="720" height="420"></canvas></div>';
      this.cv = this.root.querySelector("#cv"); this.ctx = this.cv.getContext("2d");
      this.scoreEl = this.root.querySelector("#score"); this.timeEl = this.root.querySelector("#time"); this.bestEl = this.root.querySelector("#best");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.target = this.newTarget();
      this.on(this.cv, "click", (e) => this.hit(e.clientX, e.clientY));
      this.on(this.cv, "touchstart", (e) => this.hit(e.touches[0].clientX, e.touches[0].clientY));
      this.tInterval(() => {
        this.time -= 1; this.timeEl.textContent = String(this.time);
        if (this.time <= 0) {
          if (scoreStore.set(this.meta.id, this.score)) this.bestEl.textContent = String(this.score);
          alert("时间到，得分 " + this.score);
          this.start();
        }
      }, 1000);
      this.loop();
    }
    newTarget() { return { x: 60 + Math.random() * 600, y: 60 + Math.random() * 300, r: 26 }; }
    hit(cx, cy) {
      const rect = this.cv.getBoundingClientRect();
      const x = (cx - rect.left) * (this.cv.width / rect.width);
      const y = (cy - rect.top) * (this.cv.height / rect.height);
      if (Math.hypot(x - this.target.x, y - this.target.y) <= this.target.r) {
        this.score += 1; this.scoreEl.textContent = String(this.score); this.target = this.newTarget();
      }
    }
    loop() {
      this.ctx.fillStyle = "#f7fff4"; this.ctx.fillRect(0, 0, 720, 420);
      this.ctx.beginPath(); this.ctx.arc(this.target.x, this.target.y, this.target.r, 0, Math.PI * 2); this.ctx.fillStyle = "#ff9800"; this.ctx.fill();
      this.ctx.beginPath(); this.ctx.arc(this.target.x, this.target.y, this.target.r * 0.45, 0, Math.PI * 2); this.ctx.fillStyle = "#fff"; this.ctx.fill();
      this.tFrame(() => this.loop());
    }
  }

  class PuzzleTemplateGame extends BaseGame {
    start() {
      this.size = 4;
      this.empty = 15;
      this.moves = 0;
      this.board = Array.from({ length: 16 }, (_, i) => i);
      for (let i = 0; i < 120; i += 1) this.shuffleStep();
      this.root.innerHTML = '<div class="game-box"><div class="game-hud"><span class="pill">步数: <b id="moves">0</b></span><span class="pill">最佳分: <b id="best">' + scoreStore.get(this.meta.id) + '</b></span><button class="btn" id="reset">重开</button></div><div class="note">滑块拼图：点击与空位相邻的数字进行移动。</div><div id="board" style="display:grid;grid-template-columns:repeat(4,78px);gap:8px;width:max-content"></div></div>';
      this.movesEl = this.root.querySelector("#moves"); this.bestEl = this.root.querySelector("#best"); this.boardEl = this.root.querySelector("#board");
      this.root.querySelector("#reset").onclick = () => this.start();
      this.render();
    }
    shuffleStep() {
      const n = this.neighbors(this.empty);
      const pick = n[Math.floor(Math.random() * n.length)];
      this.swap(pick, this.empty);
      this.empty = pick;
    }
    neighbors(idx) {
      const r = Math.floor(idx / 4); const c = idx % 4;
      const arr = [];
      if (r > 0) arr.push(idx - 4);
      if (r < 3) arr.push(idx + 4);
      if (c > 0) arr.push(idx - 1);
      if (c < 3) arr.push(idx + 1);
      return arr;
    }
    swap(a, b) {
      const t = this.board[a]; this.board[a] = this.board[b]; this.board[b] = t;
    }
    click(i) {
      if (!this.neighbors(this.empty).includes(i)) return;
      this.swap(i, this.empty);
      this.empty = i;
      this.moves += 1;
      this.movesEl.textContent = String(this.moves);
      this.render();
      if (this.board.every((v, idx) => v === idx)) {
        const score = Math.max(1, 2000 - this.moves);
        if (scoreStore.set(this.meta.id, score)) this.bestEl.textContent = String(score);
        alert("拼图完成");
      }
    }
    render() {
      this.boardEl.innerHTML = "";
      this.board.forEach((v, i) => {
        const b = document.createElement("button");
        b.style.width = "78px"; b.style.height = "78px"; b.style.border = "none"; b.style.borderRadius = "10px"; b.style.cursor = "pointer";
        if (v === 15) {
          b.style.background = "#dff1e3";
          b.textContent = "";
        } else {
          b.style.background = "#5dc886";
          b.style.color = "#fff";
          b.style.fontSize = "1.25rem";
          b.textContent = String(v + 1);
        }
        b.onclick = () => this.click(i);
        this.boardEl.appendChild(b);
      });
    }
  }

  function createGame(meta, root) {
    const hard = {
      gomoku: GomokuGame,
      snake: SnakeGame,
      minesweeper: MinesweeperGame,
      game2048: Game2048,
      breakout: BreakoutGame,
      tetris: TetrisGame,
      memory: MemoryGame,
      reaction: ReactionGame,
      guess: GuessGame,
      bounce: BounceGame
    };
    if (hard[meta.id]) return new hard[meta.id](meta, root);
    const map = { runner: RunnerTemplateGame, shooter: ShooterTemplateGame, tap: TapTemplateGame, puzzle: PuzzleTemplateGame };
    return new map[meta.mode || "tap"](meta, root);
  }

  window.GameEngine = {
    current: null,
    boot(gameId, mountEl) {
      const meta = (window.GAME_LIST || []).find((g) => g.id === gameId);
      if (!meta) {
        mountEl.innerHTML = "<div class='game-box'>游戏不存在</div>";
        return;
      }
      if (this.current) this.current.destroy();
      this.current = createGame(meta, mountEl);
      this.current.start();
      return meta;
    },
    destroy() {
      if (this.current) this.current.destroy();
      this.current = null;
    }
  };
})();
