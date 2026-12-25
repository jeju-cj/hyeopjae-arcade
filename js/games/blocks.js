'use strict';
// 6. 블록 대전 — 줄을 지우면 상대에게 방해 줄
(function () {
  var BW = 10, BH = 20, CS = 22, BY = 68;
  var BX = [150, W - 150 - BW * CS];
  var COLORS = [null, '#ff9a1f', '#3cb4e6', '#ffd23f', '#7bd14a', '#e8433a', '#9b6bff', '#ff6fb0', '#6b7280'];
  var SHAPES = [null,
    { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]] }, // I
    { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] }, // J
    { n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]] }, // O
    { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] }, // S
    { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] }, // Z
    { n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] }, // T
    { n: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] }  // L
  ];
  function cells(t, r) {
    var sh = SHAPES[t], out = [];
    sh.c.forEach(function (c) {
      var x = c[0], y = c[1];
      for (var i = 0; i < (r & 3); i++) { var nx = sh.n - 1 - y, ny = x; x = nx; y = ny; }
      out.push([x, y]);
    });
    return out;
  }
  var ATTACK = [0, 0, 1, 2, 4];
  function newBoard(seed) {
    var b = { grid: new Array(BW * BH).fill(0), seed: seed, bag: [], next: [], cur: null, fall: 0, lock: 0, resets: 0, das: 0, dasDir: 0, combo: -1, pending: [], dead: false, lines: 0, sent: 0, flash: [], flashT: 0, count: 0, shake: 0 };
    for (var i = 0; i < 4; i++) b.next.push(draw(b));
    spawn(b);
    return b;
  }
  function draw(b) {
    if (!b.bag.length) { b.bag = [1, 2, 3, 4, 5, 6, 7]; for (var i = 6; i > 0; i--) { var j = Math.floor(rnd(b) * (i + 1)); var t = b.bag[i]; b.bag[i] = b.bag[j]; b.bag[j] = t; } }
    return b.bag.pop();
  }
  function fits(b, t, r, x, y) {
    var cs = cells(t, r);
    for (var i = 0; i < 4; i++) {
      var cx = x + cs[i][0], cy = y + cs[i][1];
      if (cx < 0 || cx >= BW || cy >= BH) return false;
      if (cy >= 0 && b.grid[cy * BW + cx]) return false;
    }
    return true;
  }
  function spawn(b) {
    var t = b.next.shift(); b.next.push(draw(b));
    b.cur = { t: t, r: 0, x: t === 3 ? 4 : 3, y: t === 1 ? -1 : 0 };
    b.fall = 0; b.lock = 0; b.resets = 0; b.count++;
    if (!fits(b, b.cur.t, 0, b.cur.x, b.cur.y)) { b.dead = true; }
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', start: 1.5 };
    var bs = (seed * 7 + 13) | 0;
    s.b = [newBoard(bs), newBoard(bs)];
    return s;
  }
  function tryMove(b, dx, dy, dr) {
    var c = b.cur, nr = (c.r + (dr || 0) + 4) & 3;
    if (!dr) { if (fits(b, c.t, c.r, c.x + dx, c.y + dy)) { c.x += dx; c.y += dy; return true; } return false; }
    var kicks = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];
    for (var i = 0; i < kicks.length; i++) {
      if (fits(b, c.t, nr, c.x + kicks[i][0], c.y + kicks[i][1])) { c.x += kicks[i][0]; c.y += kicks[i][1]; c.r = nr; return true; }
    }
    return false;
  }
  function lockPiece(s, p) {
    var b = s.b[p], o = s.b[1 - p], c = b.cur;
    cells(c.t, c.r).forEach(function (q) { var x = c.x + q[0], y = c.y + q[1]; if (y >= 0) b.grid[y * BW + x] = c.t; else b.dead = true; });
    var full = [];
    for (var y = 0; y < BH; y++) { var f = true; for (var x = 0; x < BW; x++) if (!b.grid[y * BW + x]) { f = false; break; } if (f) full.push(y); }
    if (full.length) {
      full.forEach(function (yy) { b.grid.splice(yy * BW, BW); b.grid.unshift.apply(b.grid, new Array(BW).fill(0)); });
      b.lines += full.length; b.combo++;
      var atk = ATTACK[full.length] + (b.combo > 0 ? Math.min(3, Math.floor((b.combo + 1) / 2)) : 0);
      var cleared = true; for (var i = 0; i < b.grid.length; i++) if (b.grid[i]) { cleared = false; break; }
      if (cleared) atk += 4;
      // 연속 테트리스(4줄 뒤 또 4줄)는 1줄 더 (원작 대전의 연속 보너스)
      if (full.length === 4) { if (b.b2b) { atk += 1; b.msg = '연속 테트리스! +1'; b.msgT = 1.2; } b.b2b = true; } else if (full.length) b.b2b = false;
      if (b.combo >= 2 && !b.msgT) { b.msg = (b.combo + 1) + '연속 콤보!'; b.msgT = 1; }
      // 받을 방해 줄부터 지우고 남은 만큼 보내기
      while (atk > 0 && b.pending.length) { var take = Math.min(atk, b.pending[0]); b.pending[0] -= take; atk -= take; if (!b.pending[0]) b.pending.shift(); }
      if (atk > 0) { o.pending.push(atk); b.sent += atk; }
      b.flash = full; b.flashT = 0.2;
      ev(s, full.length >= 4 ? 'tetra' : 'line');
    } else {
      b.combo = -1;
      var add = 0;
      while (b.pending.length && add < 8) { var n = Math.min(8 - add, b.pending[0]); b.pending[0] -= n; add += n; if (!b.pending[0]) b.pending.shift(); }
      if (add) {
        var hole = Math.floor(rnd(b) * BW);
        for (var k = 0; k < add; k++) {
          for (var xx = 0; xx < BW; xx++) if (b.grid[xx]) b.dead = true;
          b.grid.splice(0, BW);
          var row = new Array(BW).fill(8); row[hole] = 0;
          if (rnd(b) < 0.3) hole = Math.floor(rnd(b) * BW);
          b.grid.push.apply(b.grid, row);
        }
        b.shake = 0.25; ev(s, 'garbage');
      }
    }
    if (!b.dead) spawn(b);
  }
  function stepBoard(s, p, inp) {
    var b = s.b[p];
    b.flashT = Math.max(0, b.flashT - DT); b.shake = Math.max(0, b.shake - DT); if (b.msgT > 0) b.msgT -= DT;
    var rot = pressed(s, p, inp, 'a'), hard = pressed(s, p, inp, 'b');
    if (b.dead || s.start > 0) return;
    var moved = false;
    if (rot && tryMove(b, 0, 0, 1)) { moved = true; ev(s, 'rot'); }
    var dir = Math.abs(inp.dx) > 0.5 ? sign(inp.dx) : 0;
    if (dir !== b.dasDir) { b.dasDir = dir; b.das = 0; if (dir && tryMove(b, dir, 0)) { moved = true; ev(s, 'move'); } }
    else if (dir) { b.das += DT; if (b.das > 0.17) { b.das -= 0.045; if (tryMove(b, dir, 0)) moved = true; } }
    if (hard) {
      var dropped = 0; while (tryMove(b, 0, 1)) dropped++;
      ev(s, 'drop'); lockPiece(s, p); return;
    }
    var lvl = Math.floor(s.t / 30), interval = Math.max(0.07, 0.8 * Math.pow(0.8, lvl));
    if (inp.dy > 0.5) interval = Math.min(interval, 0.085); // ▼: 눈에 보이게 한 칸씩 빨리
    var canFall = fits(b, b.cur.t, b.cur.r, b.cur.x, b.cur.y + 1);
    if (canFall) {
      b.lock = 0;
      b.fall += DT;
      while (b.fall >= interval) { b.fall -= interval; if (!tryMove(b, 0, 1)) break; }
    } else {
      if (moved && b.resets < 15) { b.lock = 0; b.resets++; }
      b.lock += DT;
      if (b.lock > 0.5) lockPiece(s, p);
    }
  }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.start > 0) s.start -= DT;
    stepBoard(s, 0, inp[0]); stepBoard(s, 1, inp[1]);
    var d0 = s.b[0].dead, d1 = s.b[1].dead;
    if (d0 || d1) {
      s.over = d0 && d1 ? -1 : d0 ? 1 : 0;
      s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 승리!';
      ev(s, 'win');
    }
  }
  function result(s) { return s.over > -2 && s.overT > 1.5 ? { winner: s.over } : null; }

  // 도트 블록 (8도트 타일, 테두리 밝게·어둡게, 반짝 점)
  var BT = {};
  function blockT(c) {
    if (BT[c]) return BT[c];
    var g = new PIX.Grid(8, 8), base = COLORS[c], lt = PIX.hex(base, 0.4), dk = PIX.hex(base, -0.35), md = PIX.hex(base, -0.15);
    g.rect(0, 0, 8, 8, base); g.rect(0, 0, 8, 1, lt); g.rect(0, 0, 1, 8, lt); g.rect(0, 7, 8, 1, dk); g.rect(7, 0, 1, 8, dk);
    g.rect(2, 2, 4, 4, md); g.rect(2, 2, 3, 3, base); g.set(1, 1, '#ffffff'); g.set(2, 1, PIX.hex(base, 0.6));
    BT[c] = g.toCanvas(); return BT[c];
  }
  function cell(ctx, x, y, c, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    PIX.blit(ctx, blockT(c), x, y, CS, CS);
    ctx.globalAlpha = 1;
  }
  function drawBoard(ctx, s, p, x0, view) {
    var b = s.b[p], sh = b.shake > 0 ? Math.sin(s.t * 80) * 4 * b.shake / 0.25 : 0;
    ctx.save(); ctx.translate(sh, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(ctx, x0 - 8, BY - 8, BW * CS + 16, BH * CS + 16, 10); ctx.fill();
    ctx.strokeStyle = CHAR[p].color; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#121a30'; ctx.fillRect(x0, BY, BW * CS, BH * CS);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
    for (var gx = 1; gx < BW; gx++) { ctx.beginPath(); ctx.moveTo(x0 + gx * CS, BY); ctx.lineTo(x0 + gx * CS, BY + BH * CS); ctx.stroke(); }
    for (var y = 0; y < BH; y++) for (var x = 0; x < BW; x++) { var v = b.grid[y * BW + x]; if (v) cell(ctx, x0 + x * CS, BY + y * CS, v); }
    if (!b.dead && b.cur) {
      var c = b.cur, gy = c.y; while (fits(b, c.t, c.r, c.x, gy + 1)) gy++;
      cells(c.t, c.r).forEach(function (q) { if (gy + q[1] >= 0) cell(ctx, x0 + (c.x + q[0]) * CS, BY + (gy + q[1]) * CS, c.t, 0.22); });
      cells(c.t, c.r).forEach(function (q) { if (c.y + q[1] >= 0) cell(ctx, x0 + (c.x + q[0]) * CS, BY + (c.y + q[1]) * CS, c.t); });
    }
    if (b.flashT > 0) { ctx.fillStyle = 'rgba(255,255,255,' + b.flashT * 3 + ')'; b.flash.forEach(function (yy) { ctx.fillRect(x0, BY + yy * CS, BW * CS, CS); }); }
    // 받을 방해 줄 막대
    var pend = b.pending.reduce(function (a, v) { return a + v; }, 0);
    var mx = p === (view.swap ? 1 : 0) ? x0 + BW * CS + 12 : x0 - 20;
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(mx, BY, 8, BH * CS);
    ctx.fillStyle = '#ff4d4d'; var hh = Math.min(BH, pend) * CS; ctx.fillRect(mx, BY + BH * CS - hh, 8, hh);
    // 다음 블록
    var nx = p === (view.swap ? 1 : 0) ? x0 - 98 : x0 + BW * CS + 26;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; rrect(ctx, nx, BY, 72, 196, 10); ctx.fill();
    txt(ctx, '다음', nx + 36, BY + 14, 12, 'rgba(255,255,255,0.7)');
    b.next.slice(0, 3).forEach(function (t, i) {
      var cs = cells(t, 0), mnx = 9, mxx = -9, mny = 9, mxy = -9;
      cs.forEach(function (q) { mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); });
      var sc = 14, ox = nx + 36 - (mxx - mnx + 1) * sc / 2, oy = BY + 46 + i * 52 - (mxy - mny + 1) * sc / 2;
      cs.forEach(function (q) { PIX.blit(ctx, blockT(t), ox + (q[0] - mnx) * sc, oy + (q[1] - mny) * sc, sc, sc); });
    });
    // 이름
    drawChar(ctx, p, x0 + 22, BY - 32, 16, { noShadow: true });
    txt(ctx, CHAR[p].name + (view.me === p ? ' (나)' : ''), x0 + 46, BY - 32, 16, CHAR[p].light, 'left');
    txt(ctx, b.lines + '줄', x0 + BW * CS, BY - 32, 15, 'rgba(255,255,255,0.75)', 'right', false);
    if (b.dead) { ctx.fillStyle = 'rgba(10,14,30,0.6)'; ctx.fillRect(x0, BY, BW * CS, BH * CS); txt(ctx, '끝!', x0 + BW * CS / 2, BY + BH * CS / 2, 36, '#fff'); }
    if (b.msgT > 0) { ctx.globalAlpha = Math.min(1, b.msgT * 2); txtOutline(ctx, b.msg, x0 + BW * CS / 2, BY + BH * CS * 0.35 - (1.2 - b.msgT) * 20, 22, '#ffd24a'); ctx.globalAlpha = 1; }
    ctx.restore();
  }
  function render(ctx, s, view) {
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b2440'); g.addColorStop(1, '#2a1f45');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (var i = 0; i < 30; i++) { ctx.beginPath(); ctx.arc((i * 211) % W, (i * 97) % H, (i % 3) * 0.6 + 0.6, 0, 7); ctx.fill(); }
    var left = view.swap ? 1 : 0;
    drawBoard(ctx, s, left, BX[0], view);
    drawBoard(ctx, s, 1 - left, BX[1], view);
    txtOutline(ctx, 'VS', W / 2, BY + 150, 40, '#ffd24a');
    txt(ctx, '속도 ' + (Math.floor(s.t / 30) + 1), W / 2, BY + 200, 15, 'rgba(255,255,255,0.7)', 'center', false);
    txt(ctx, '두 줄 이상 지우면', W / 2, BY + 260, 12, 'rgba(255,255,255,0.55)', 'center', false);
    txt(ctx, '상대에게 방해 줄!', W / 2, BY + 278, 12, 'rgba(255,255,255,0.55)', 'center', false);
    if (s.start > 0 && s.over < -1) banner(ctx, '블록 대전', '줄을 지워서 상대를 꽉 채워요');
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  function evalGrid(g) {
    var heights = [], holes = 0, agg = 0, bump = 0;
    for (var x = 0; x < BW; x++) {
      var h = 0, seen = false;
      for (var y = 0; y < BH; y++) { if (g[y * BW + x]) { if (!seen) { h = BH - y; seen = true; } } else if (seen) holes++; }
      heights.push(h); agg += h;
    }
    for (var i = 0; i < BW - 1; i++) bump += Math.abs(heights[i] - heights[i + 1]);
    return { agg: agg, holes: holes, bump: bump, max: Math.max.apply(null, heights) };
  }
  // 놓을 수 있는 자리 모두 점수 매기기 (좋은 순)
  function plans(b) {
    var out = [], c = b.cur;
    for (var r = 0; r < 4; r++) {
      if (c.t === 3 && r) break;
      for (var x = -2; x < BW; x++) {
        var y = c.y; if (!fits(b, c.t, r, x, y)) continue;
        while (fits(b, c.t, r, x, y + 1)) y++;
        var g = b.grid.slice();
        cells(c.t, r).forEach(function (q) { var yy = y + q[1]; if (yy >= 0) g[yy * BW + x + q[0]] = 1; });
        var lines = 0;
        for (var yy = BH - 1; yy >= 0; yy--) { var f = true; for (var xx = 0; xx < BW; xx++) if (!g[yy * BW + xx]) { f = false; break; } if (f) { g.splice(yy * BW, BW); g.unshift.apply(g, new Array(BW).fill(0)); lines++; yy++; } }
        var e = evalGrid(g);
        var sc = -0.51 * e.agg + 0.76 * lines * (lines >= 2 ? 1.4 : 1) - 0.72 * e.holes - 0.18 * e.bump - (e.max > 14 ? 3 : 0);
        out.push({ sc: sc, r: r, x: x });
      }
    }
    out.sort(function (p1, p2) { return p2.sc - p1.sc; });
    return out;
  }
  // 단계별 컴퓨터: 생각하는 시간, 한 칸씩 옮기는 빠르기, 실수(덜 좋은 자리 고르기)
  function prof(lvl) {
    if (lvl < 0.85) return { think: 0.55, tap: 0.14, rot: 0.2, drop: 0.35, miss: 0.23, pool: 4, slip: 0.06 };
    if (lvl < 1.15) return { think: 0.4, tap: 0.1, rot: 0.14, drop: 0.25, miss: 0.13, pool: 4, slip: 0.03 };
    return { think: 0.28, tap: 0.075, rot: 0.1, drop: 0.15, miss: 0.06, pool: 3, slip: 0.01 };
  }
  function ai(s, p, mem) {
    var b = s.b[p], inp = emptyInput();
    mem.an = mem.an || 0; mem.bn = mem.bn || 0; inp.an = mem.an; inp.bn = mem.bn;
    if (b.dead || s.start > 0 || !b.cur) return inp;
    var pf = mem.pf || prof(mem.lvl || 1);
    if (mem.id !== b.count) {
      mem.id = b.count; mem.cd = 0; mem.tapOff = false; mem.ready = false;
      var all = plans(b), rs = { seed: (s.seed * 31 + b.count * 977 + p * 13) | 0 };
      var pick = all[0];
      if (all.length > 1 && rnd(rs) < pf.miss) pick = all[1 + Math.floor(rnd(rs) * Math.min(pf.pool, all.length - 1))];
      // 가끔 한 칸 빗나가게 놓기
      if (pick && rnd(rs) < pf.slip) { var alt = all.filter(function (q) { return q.r === pick.r && Math.abs(q.x - pick.x) === 1; })[0]; if (alt) pick = alt; }
      var spd = Math.min(1, Math.max(0.4, 0.8 * Math.pow(0.8, Math.floor(s.t / 30)) / 0.5));
      mem.target = pick; mem.wait = pf.think * spd * (0.8 + rnd(rs) * 0.5); mem.spd = spd;
    }
    if (!mem.target) return inp;
    mem.wait -= DT; mem.cd -= DT;
    if (mem.wait > 0) return inp;
    var c = b.cur;
    if (mem.cd > 0) return inp;
    if (c.r !== mem.target.r) { mem.an++; mem.cd = pf.rot; }
    else if (c.x !== mem.target.x) {
      // 한 칸씩 톡톡 (누름과 뗌을 번갈아)
      if (mem.tapOff) { mem.tapOff = false; }
      else { inp.dx = sign(mem.target.x - c.x); mem.tapOff = true; mem.cd = pf.tap * (mem.spd || 1); }
    } else if (!mem.ready) { mem.ready = true; mem.cd = pf.drop; } else { mem.bn++; mem.cd = 1; }
    inp.an = mem.an; inp.bn = mem.bn;
    return inp;
  }

  GAMES.push({
    id: 'blocks', music: 'puzzle', name: '블록 대전', sub: '줄 지우고 방해 줄 보내기', color: '#9b6bff',
    controls: 'blocks', mirror: false, swap: true, aiNoDelay: true,
    bands: ['#1b2440', '#2a1f45'], // 남는 화면 칸 색
    local: { bg: '#1f2242', crop: [BX[0] - 104, BY - 52, BW * CS + 130, BH * CS + 62], ctrl: 96 }, // 한 폰 둘이서: 반쪽마다 내 판만 크게 labels: { a: '▲', b: '뚝' },
    help: '◀ ▶로 옮기고 ▲로 돌려요. ▼를 누르고 있으면 빨리 내려오고, 뚝을 누르면 한 번에 떨어져요. 두 줄을 한꺼번에 지우면 1줄, 세 줄은 2줄, 네 줄은 4줄을 상대에게 보내고, 연달아 지우면 더 보내요. 받을 줄이 쌓였을 때 줄을 지우면 먼저 막아요. 먼저 꼭대기까지 차면 져요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
