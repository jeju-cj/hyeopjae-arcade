'use strict';
// 5. 폭탄 대전 — 돌담 미로
(function () {
  var CW = 15, CH = 11, CS = 44, OX = (W - CW * CS) / 2, OY = 40, ROUNDS = 3, HS = 0.38;
  var EMPTY = 0, WALL = 1, CRATE = 2;
  function idx(x, y) { return y * CW + x; }
  function newRound(s) {
    var m = [];
    for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) {
      var v = EMPTY;
      if (x % 2 === 1 && y % 2 === 1) v = WALL;
      else if (rnd(s) < 0.62) v = CRATE;
      m.push(v);
    }
    // 시작 자리 둘레는 넉넉히 비워 둠 (처음부터 움직일 수 있게)
    [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [0, 2], [0, 3], [2, 1], [1, 2]].forEach(function (c) {
      m[idx(c[0], c[1])] = EMPTY; m[idx(CW - 1 - c[0], CH - 1 - c[1])] = EMPTY;
    });
    s.map = m; s.items = {}; s.bombs = []; s.flames = []; s.rt = 0; s.shrinkI = 0; s.shrinkT = 0;
    s.pl = [0, 1].map(function (p) { return { x: p ? CW - 1 : 0, y: p ? CH - 1 : 0, alive: true, range: 2, max: 1, spd: 3.6, face: p ? -1 : 1, fd: [p ? -1 : 1, 0], kick: false, glove: false, walk: 0, deadT: 0 }; });
    s.roundOver = 0; s.start = 1.5; s.rmsg = '';
  }
  function spiral() {
    var out = [], x0 = 0, y0 = 0, x1 = CW - 1, y1 = CH - 1;
    while (x0 <= x1 && y0 <= y1) {
      for (var x = x0; x <= x1; x++) out.push([x, y0]);
      for (var y = y0 + 1; y <= y1; y++) out.push([x1, y]);
      for (x = x1 - 1; x >= x0; x--) out.push([x, y1]);
      for (y = y1 - 1; y > y0; y--) out.push([x0, y]);
      x0++; y0++; x1--; y1--;
    }
    return out;
  }
  var SPIRAL = spiral();
  function create(seed) {
    var s = { seed: seed | 0, t: 0, wins: [0, 0], over: -2, msg: '', round: 1 };
    newRound(s);
    return s;
  }
  function bombAt(s, x, y) { for (var i = 0; i < s.bombs.length; i++) if (s.bombs[i].x === x && s.bombs[i].y === y) return s.bombs[i]; return null; }
  function solidFor(s, p, cx, cy) {
    if (cx < 0 || cy < 0 || cx >= CW || cy >= CH) return true;
    var v = s.map[idx(cx, cy)];
    if (v !== EMPTY) return true;
    var b = bombAt(s, cx, cy);
    if (b && !b.pass[p]) return true;
    return false;
  }
  function overlaps(s, p, x, y) {
    var x0 = Math.floor(x - HS + 0.5), x1 = Math.floor(x + HS + 0.5), y0 = Math.floor(y - HS + 0.5), y1 = Math.floor(y + HS + 0.5);
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) if (solidFor(s, p, xx, yy)) return true;
    return false;
  }
  function movePlayer(s, p, i) {
    var o = s.pl[p], ax = Math.abs(i.dx), ay = Math.abs(i.dy);
    if (Math.max(ax, ay) < 0.25) { o.walk = 0; return; }
    o.walk += DT;
    var x0 = o.x, y0 = o.y;
    // 많이 민 쪽으로 먼저, 막혀 있으면 덜 민 쪽으로 (대각선으로 밀어도 길을 찾아감)
    if (ax > ay) moveAxis(s, p, sign(i.dx), 0); else moveAxis(s, p, 0, sign(i.dy));
    if (Math.abs(o.x - x0) + Math.abs(o.y - y0) < 1e-4) {
      if (ax > ay && ay > 0.2) moveAxis(s, p, 0, sign(i.dy));
      else if (ay >= ax && ax > 0.2) moveAxis(s, p, sign(i.dx), 0);
    }
  }
  function moveAxis(s, p, sx, sy) {
    var o = s.pl[p];
    var step = o.spd * DT;
    o.fd = [sx, sy];
    tryKick(s, p, sx, sy);
    if (sx) {
      o.face = sx;
      var nx = o.x + sx * step;
      if (!overlaps(s, p, nx, o.y)) { o.x = nx; o.y += clamp(Math.round(o.y) - o.y, -step, step) * 0.6; }
      else {
        var row = Math.round(o.y), off = o.y - row;
        // 모서리 미끄러지기
        var col = Math.round(o.x) + sx;
        if (Math.abs(off) > 0.02 && !solidFor(s, p, col, row)) o.y -= clamp(off, -step, step);
        else if (Math.abs(off) > 0.2) { var r2 = row + sign(off); if (!solidFor(s, p, col, r2) && !solidFor(s, p, Math.round(o.x), r2)) o.y += clamp(r2 - o.y, -step, step); }
        else o.x = clamp(Math.round(o.x), o.x - step, o.x + step);
      }
    } else {
      var ny = o.y + sy * step;
      if (!overlaps(s, p, o.x, ny)) { o.y = ny; o.x += clamp(Math.round(o.x) - o.x, -step, step) * 0.6; }
      else {
        var cl = Math.round(o.x), of2 = o.x - cl, rw = Math.round(o.y) + sy;
        if (Math.abs(of2) > 0.02 && !solidFor(s, p, cl, rw)) o.x -= clamp(of2, -step, step);
        else if (Math.abs(of2) > 0.2) { var c2 = cl + sign(of2); if (!solidFor(s, p, c2, rw) && !solidFor(s, p, c2, Math.round(o.y))) o.x += clamp(c2 - o.x, -step, step); }
        else o.y = clamp(Math.round(o.y), o.y - step, o.y + step);
      }
    }
  }
  // 킥: 신발을 가진 채 폭탄 쪽으로 걸어가면 폭탄이 미끄러져 감 (원작의 킥)
  function tryKick(s, p, sx, sy) {
    var o = s.pl[p]; if (!o.kick) return;
    var cx = Math.round(o.x), cy = Math.round(o.y);
    if (sx && Math.abs(o.y - cy) > 0.3) return; if (sy && Math.abs(o.x - cx) > 0.3) return;
    var near = sx ? Math.abs(o.x - cx) < 0.25 || sign(o.x - cx) === sx : Math.abs(o.y - cy) < 0.25 || sign(o.y - cy) === sy;
    if (!near) return;
    var b = bombAt(s, cx + sx, cy + sy);
    if (!b || b.mv || b.fly || b.pass[p]) return;
    if (blockedFor(s, b, b.x + sx, b.y + sy)) return;
    b.mv = [sx, sy]; b.rx = b.x; b.ry = b.y; ev(s, 'move');
    if (!s.pops) s.pops = []; s.pops.push({ x: o.x + 0.5, y: o.y + 0.2, t: 0.4, it: 'k', p: p, txt: '뻥!' });
  }
  function blockedFor(s, b, x, y) {
    if (x < 0 || y < 0 || x >= CW || y >= CH || s.map[idx(x, y)] !== EMPTY) return true;
    var ob = bombAt(s, x, y); if (ob && ob !== b) return true;
    return s.pl.some(function (q) { return q.alive && Math.round(q.x) === x && Math.round(q.y) === y; });
  }
  // 글러브: 폭탄 위에서 한 번 더 누르면 앞쪽 3칸 너머로 던짐
  function throwBomb(s, p, b) {
    var o = s.pl[p], d = o.fd || [o.face, 0], land = null;
    for (var r = 3; r <= 6; r++) {
      var x = b.x + d[0] * r, y = b.y + d[1] * r;
      if (x < 0 || y < 0 || x >= CW || y >= CH) break;
      if (!blockedFor(s, b, x, y) && !bombAt(s, x, y)) { land = [x, y]; break; }
    }
    if (!land) return false;
    b.fly = { x0: b.x, y0: b.y, t: 0 }; b.x = land[0]; b.y = land[1]; b.mv = null; b.pass = [false, false]; b.t = Math.max(b.t, 1.0);
    ev(s, 'throw'); return true;
  }
  function explode(s, b) {
    ev(s, 'boom'); s.shake = 0.16;
    var cells = [[b.x, b.y]];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      for (var r = 1; r <= b.range; r++) {
        var x = b.x + d[0] * r, y = b.y + d[1] * r;
        if (x < 0 || y < 0 || x >= CW || y >= CH) break;
        var v = s.map[idx(x, y)];
        if (v === WALL) break;
        cells.push([x, y]);
        if (v === CRATE) {
          s.map[idx(x, y)] = EMPTY;
          // 상자 조각
          if (!s.bits) s.bits = [];
          for (var bi = 0; bi < 6; bi++) s.bits.push({ x: x + 0.5, y: y + 0.5, vx: (rnd(s) - 0.5) * 6, vy: (rnd(s) - 0.5) * 6, t: 0.5 });
          var roll = rnd(s);
          if (roll < 0.14) s.items[idx(x, y)] = 'f'; else if (roll < 0.26) s.items[idx(x, y)] = 'b'; else if (roll < 0.34) s.items[idx(x, y)] = 's'; else if (roll < 0.39) s.items[idx(x, y)] = 'k'; else if (roll < 0.43) s.items[idx(x, y)] = 'g';
          s.items['n' + idx(x, y)] = 1; // 이번 폭발로 막 나온 아이템은 남김
          break;
        }
      }
    });
    cells.forEach(function (c) {
      var k = idx(c[0], c[1]);
      if (s.items[k] && !s.items['n' + k]) delete s.items[k];
      s.flames.push({ x: c[0], y: c[1], t: 0.55, cx: b.x, cy: b.y, own: b.owner });
      var other = bombAt(s, c[0], c[1]);
      if (other && other !== b) other.t = Math.min(other.t, 0.06);
    });
    Object.keys(s.items).forEach(function (k) { if (k[0] === 'n') delete s.items[k]; });
  }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; tickFx(s); return; }
    if (s.start > 0) { s.start -= DT; return; }
    if (s.roundOver > 0) {
      s.roundOver -= DT; tickFx(s);
      if (s.roundOver <= 0) { s.round++; newRound(s); }
      return;
    }
    s.rt += DT;
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p];
      var put = pressed(s, p, i, 'a'); pressed(s, p, i, 'b');
      if (!o.alive) continue;
      if (!(o.stun > 0)) movePlayer(s, p, i); else o.walk = 0;
      var cx = Math.round(o.x), cy = Math.round(o.y);
      if (put) {
        var mine = s.bombs.filter(function (b) { return b.owner === p; }).length, under = bombAt(s, cx, cy);
        if (under && o.glove && !under.fly && !under.mv) throwBomb(s, p, under);
        else if (mine < o.max && !under) {
          var nb = { x: cx, y: cy, t: 2.4, range: o.range, owner: p, pass: [false, false] };
          for (var q = 0; q < 2; q++) { var oq = s.pl[q]; nb.pass[q] = oq.alive && Math.abs(oq.x - cx) < 0.5 + HS && Math.abs(oq.y - cy) < 0.5 + HS; }
          s.bombs.push(nb); ev(s, 'drop');
        }
      }
      var it = s.items[idx(cx, cy)];
      if (it) {
        if (it === 'f') o.range = Math.min(8, o.range + 1); else if (it === 'b') o.max = Math.min(6, o.max + 1); else if (it === 'k') o.kick = true; else if (it === 'g') o.glove = true; else o.spd = Math.min(6, o.spd + 0.6);
        delete s.items[idx(cx, cy)]; ev(s, 'item');
        if (!s.pops) s.pops = [];
        s.pops.push({ x: o.x + 0.5, y: o.y + 0.2, t: 0, it: it, p: p });
      }
    }
    // 폭탄
    s.bombs.forEach(function (b) {
      for (var q = 0; q < 2; q++) if (b.pass[q]) { var o = s.pl[q]; if (!(Math.abs(o.x - b.x) < 0.5 + HS && Math.abs(o.y - b.y) < 0.5 + HS)) b.pass[q] = false; }
    });
    s.bombs.forEach(function (b) {
      if (b.fly) { b.fly.t += DT; if (b.fly.t >= 0.45) { b.fly = null; ev(s, 'wall'); } return; } // 나는 동안은 안 터짐
      b.t -= DT;
      if (b.mv) { // 미끄러지는 폭탄
        var sp = 9 * DT;
        b.rx += b.mv[0] * sp; b.ry += b.mv[1] * sp;
        var nx = Math.round(b.rx), ny = Math.round(b.ry);
        if (nx !== b.x || ny !== b.y) { b.x = nx; b.y = ny; }
        var atC = Math.abs(b.rx - b.x) < sp && Math.abs(b.ry - b.y) < sp;
        if (atC && blockedFor(s, b, b.x + b.mv[0], b.y + b.mv[1])) { b.mv = null; b.rx = b.x; b.ry = b.y; ev(s, 'wall'); }
      }
    });
    var guard = 0;
    while (guard++ < 50) {
      var boom = null;
      for (var k = 0; k < s.bombs.length; k++) { if (s.bombs[k].t <= 0) { boom = k; break; } }
      if (boom === null) break;
      var b = s.bombs.splice(boom, 1)[0]; explode(s, b);
    }
    tickFx(s);
    // 불에 닿음
    for (var p2 = 0; p2 < 2; p2++) {
      var o3 = s.pl[p2];
      if (!o3.alive) continue;
      var cx2 = Math.round(o3.x), cy2 = Math.round(o3.y);
      o3.stun = Math.max(0, (o3.stun || 0) - DT); o3.inv = Math.max(0, (o3.inv || 0) - DT);
      for (var f = 0; f < s.flames.length; f++) if (s.flames[f].x === cx2 && s.flames[f].y === cy2) {
        o3.alive = false; o3.deadT = 0; o3.self = s.flames[f].own === p2; ev(s, 'lose'); break; // 원작처럼 내 불꽃에도 쓰러짐
      }
    }
    var a0 = s.pl[0].alive, a1 = s.pl[1].alive;
    if (!a0 || !a1) {
      if (a0 !== a1) { var w = a0 ? 0 : 1; s.wins[w]++; s.rmsg = CHAR[w].name + ' 라운드 승!'; ev(s, 'score'); }
      else s.rmsg = '무승부!';
      if (s.wins[0] >= ROUNDS || s.wins[1] >= ROUNDS) { s.over = s.wins[0] >= ROUNDS ? 0 : 1; s.msg = CHAR[s.over].name + ' 승리!'; ev(s, 'win'); }
      else s.roundOver = 2.2;
    }
  }
  function tickFx(s) {
    for (var i = s.flames.length - 1; i >= 0; i--) { s.flames[i].t -= DT; if (s.flames[i].t <= 0) s.flames.splice(i, 1); }
    s.shake = Math.max(0, (s.shake || 0) - DT);
    if (s.pops) for (var pi = s.pops.length - 1; pi >= 0; pi--) { s.pops[pi].t += DT; if (s.pops[pi].t > 1) s.pops.splice(pi, 1); }
    if (s.bits) for (var j = s.bits.length - 1; j >= 0; j--) { var q = s.bits[j]; q.x += q.vx * DT; q.y += q.vy * DT; q.vx *= 0.9; q.vy *= 0.9; q.t -= DT; if (q.t <= 0) s.bits.splice(j, 1); }
    s.pl.forEach(function (o) { if (!o.alive) o.deadT += DT; });
  }
  function result(s) { return s.over > -2 && s.overT > 1.5 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  // ---------- 도트 타일 (직접 찍은 그림, 한 칸 11도트 × 4px) ----------
  var TS = {};
  function tile(key, fn) { if (!TS[key]) { var g = new PIX.Grid(11, 11); fn(g); TS[key] = g.toCanvas(); } return TS[key]; }
  function grassT(v) { return tile('gr' + v, function (g) { g.rect(0, 0, 11, 11, v ? '#7cc05a' : '#72b652'); [[2, 3], [7, 1], [5, 7], [9, 8], [1, 9]].forEach(function (d, i) { g.set((d[0] + v * 3) % 11, d[1], i % 2 ? '#8fd068' : '#62a446'); g.set((d[0] + v * 3) % 11, d[1] - 1, i % 2 ? '#8fd068' : '#62a446'); }); }); }
  function stoneT() { return tile('st', function (g) {
    g.rect(0, 0, 11, 11, '#2c3036');
    [[1, 1, 4, 3], [6, 1, 4, 4], [1, 5, 5, 4], [7, 6, 3, 4]].forEach(function (r) { g.rect(r[0], r[1], r[2], r[3], '#4c535d'); g.rect(r[0], r[1], r[2], 1, '#68707b'); g.set(r[0] + 1, r[1] + 1, '#2c3036'); });
    g.set(3, 7, '#22262b'); g.set(8, 3, '#22262b');
  }); }
  function crateT() { return tile('cr', function (g) {
    g.rect(0, 1, 11, 10, '#b8742e'); g.rect(1, 2, 9, 2, '#e0a458'); g.rect(1, 5, 9, 2, '#e0a458'); g.rect(1, 8, 9, 2, '#d8964a');
    g.rect(0, 1, 1, 10, '#8a5520'); g.rect(10, 1, 1, 10, '#8a5520'); g.rect(0, 10, 11, 1, '#6e4218');
    g.rect(3, 0, 3, 2, '#ff8a1a'); g.rect(6, 0, 2, 2, '#ffa53c'); g.set(5, 0, '#4fae3c');
  }); }
  function bombT(fr) { return tile('bm' + fr, function (g) {
    var body = fr ? '#c0392b' : '#24272e';
    g.ell(5, 6.2, 4.2, 4.2, function (x, y, nx, ny) { return nx < -0.2 && ny < -0.2 ? (fr ? '#ff6b5a' : '#4a4f5a') : body; });
    g.set(3, 4, '#ffffff'); g.rect(7, 1, 1, 2, '#c8a066'); g.set(8, 0, '#ffd24a');
  }); }
  function stone(ctx, x, y) { PIX.blit(ctx, stoneT(), x, y, CS, CS); }
  function crate(ctx, x, y) { PIX.blit(ctx, crateT(), x, y, CS, CS); }
  // 아이템 그림: 불꽃(빨강) · 폭탄 하나 더(파랑) · 신발(초록)
  var ITEM = { f: { bg: '#e8433a', bd: '#ffb08a', name: '불꽃 +1' }, b: { bg: '#3a6fd8', bd: '#a9c6ff', name: '폭탄 +1' }, s: { bg: '#2fa85a', bd: '#a6f0bf', name: '속도 업' }, k: { bg: '#f08a1a', bd: '#ffd08a', name: '킥 (폭탄 차기)' }, g: { bg: '#8a4ad8', bd: '#d6b8ff', name: '글러브 (폭탄 던지기)' } };
  function drawItem(ctx, it, cx, cy, sz, t) {
    var I = ITEM[it], h = sz / 2;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rrect(ctx, -h + 2, -h + 4, sz, sz, sz * 0.2); ctx.fill();
    var g = ctx.createLinearGradient(0, -h, 0, h); g.addColorStop(0, I.bd); g.addColorStop(0.35, I.bg); g.addColorStop(1, I.bg);
    ctx.fillStyle = g; rrect(ctx, -h, -h, sz, sz, sz * 0.2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, sz * 0.06); rrect(ctx, -h, -h, sz, sz, sz * 0.2); ctx.stroke();
    var k = sz / 36;
    ctx.scale(k, k);
    if (it === 'f') { // 불꽃
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.bezierCurveTo(9, -4, 12, 2, 10, 7); ctx.bezierCurveTo(8, 13, -8, 13, -10, 7); ctx.bezierCurveTo(-12, 0, -4, -3, 0, -14); ctx.fill();
      ctx.fillStyle = '#ff7a1f'; ctx.beginPath(); ctx.moveTo(0, -5); ctx.bezierCurveTo(6, 1, 6, 5, 5, 8); ctx.bezierCurveTo(3, 11, -3, 11, -5, 8); ctx.bezierCurveTo(-6, 4, -2, 1, 0, -5); ctx.fill();
      ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.ellipse(0, 7, 2.5, 3.5, 0, 0, 7); ctx.fill();
    } else if (it === 'b') { // 폭탄 + 플러스
      ctx.fillStyle = '#1d2129'; ctx.beginPath(); ctx.arc(-2, 3, 10, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(-6, -1, 3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#c8a066'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(3, -6); ctx.quadraticCurveTo(7, -12, 4, -15); ctx.stroke();
      ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(4, -15, 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(8, -13, 8, 3); ctx.fillRect(10.5, -15.5, 3, 8);
    } else if (it === 'k') { // 차는 발 + 폭탄
      ctx.fillStyle = '#1d2129'; ctx.beginPath(); ctx.arc(7, 2, 7, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(5, -1, 2, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(-7, -10); ctx.lineTo(-6, 2); ctx.lineTo(0, 4); ctx.lineTo(0, 9); ctx.lineTo(-14, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8433a'; ctx.fillRect(-14, 6, 14, 3);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(15, -6); ctx.lineTo(18, -9); ctx.moveTo(16, 2); ctx.lineTo(20, 2); ctx.stroke();
    } else if (it === 'g') { // 장갑
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-9, 12); ctx.lineTo(-10, -2); ctx.lineTo(-12, -8); ctx.lineTo(-8, -9); ctx.lineTo(-6, -4); ctx.lineTo(-6, -13); ctx.lineTo(-2, -13); ctx.lineTo(-2, -5); ctx.lineTo(0, -14); ctx.lineTo(4, -13); ctx.lineTo(3, -4); ctx.lineTo(6, -12); ctx.lineTo(9, -10); ctx.lineTo(7, 0); ctx.lineTo(8, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(-9, 8, 17, 4);
    } else { // 신발 + 속도 줄
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-1, -8); ctx.lineTo(1, -2); ctx.quadraticCurveTo(12, 0, 13, 6); ctx.lineTo(13, 9); ctx.lineTo(-9, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff5a3c'; ctx.fillRect(-9, 6, 22, 3);
      ctx.strokeStyle = '#2fa85a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(1, -4); ctx.moveTo(-3, -1); ctx.lineTo(3, -1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-12, -4); ctx.moveTo(-17, 1); ctx.lineTo(-12, 1); ctx.moveTo(-16, 6); ctx.lineTo(-12, 6); ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.restore();
    // 반짝임
    var sp = (t * 0.8 + cx * 0.013) % 1.6;
    if (sp < 0.5) { var a = Math.sin(sp / 0.5 * Math.PI); ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; var sx = cx + h * 0.55, sy = cy - h * 0.55, r = sz * 0.16 * a; ctx.beginPath(); ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.3, sy - r * 0.3); ctx.lineTo(sx + r, sy); ctx.lineTo(sx + r * 0.3, sy + r * 0.3); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.3, sy + r * 0.3); ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.3, sy - r * 0.3); ctx.fill(); }
  }
  function render(ctx, s, view) {
    ctx.fillStyle = '#26303f'; ctx.fillRect(0, 0, W, H);
    ctx.save(); if (s.shake > 0) ctx.translate(Math.sin(s.t * 95) * 6 * s.shake / 0.16, Math.cos(s.t * 77) * 4 * s.shake / 0.16);
    ctx.fillStyle = '#2f3b2a'; rrect(ctx, OX - 10, OY - 10, CW * CS + 20, CH * CS + 20, 14); ctx.fill();
    for (var y = 0; y < CH; y++) for (var x = 0; x < CW; x++) {
      var px = OX + x * CS, py = OY + y * CS, v = s.map[idx(x, y)];
      PIX.blit(ctx, grassT((x + y) % 2), px, py, CS, CS);
      if (v === WALL) stone(ctx, px, py);
      else if (v === CRATE) crate(ctx, px, py);
      var it = s.items[idx(x, y)];
      if (it && v === EMPTY) {
        var bob = Math.sin(s.t * 5 + x) * 1.5;
        drawItem(ctx, it, px + CS / 2, py + CS / 2 + bob, CS - 6, s.t);
      }
    }
    // 폭탄
    s.bombs.forEach(function (b) {
      var bxr = b.mv ? b.rx : b.x, byr = b.mv ? b.ry : b.y, lift = 0;
      if (b.fly) { var fk = b.fly.t / 0.45; bxr = b.fly.x0 + (b.x - b.fly.x0) * fk; byr = b.fly.y0 + (b.y - b.fly.y0) * fk; lift = Math.sin(fk * Math.PI) * 1.4; }
      var px = OX + bxr * CS, py = OY + byr * CS - lift * CS, fr = b.t < 0.8 ? Math.floor(s.t * 12) % 2 : Math.floor(s.t * 4) % 2 && b.t < 1.6 ? 1 : 0;
      var pul = 1 + Math.sin(s.t * (b.t < 0.8 ? 30 : 10)) * 0.06;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(px + 8, py + lift * CS + CS - 8, CS - 16, 4);
      ctx.save(); ctx.translate(px + CS / 2, py + CS / 2); ctx.scale(pul, pul); PIX.blit(ctx, bombT(fr), -CS / 2, -CS / 2, CS, CS); ctx.restore();
      if (Math.floor(s.t * 16) % 2) { ctx.fillStyle = '#fff3a0'; ctx.fillRect(px + 32, py, 4, 4); }
    });
    // 불꽃
    var fset = {}; s.flames.forEach(function (f) { fset[f.x + ',' + f.y] = 1; });
    s.flames.forEach(function (f) {
      var px = OX + f.x * CS, py = OY + f.y * CS, a = clamp(f.t / 0.55, 0, 1), q = 4;
      var L = fset[(f.x - 1) + ',' + f.y], R = fset[(f.x + 1) + ',' + f.y], U2 = fset[f.x + ',' + (f.y - 1)], D = fset[f.x + ',' + (f.y + 1)];
      var w = Math.round((3 + a * 2)) * q, cx = px + CS / 2, cy = py + CS / 2;
      [[w + q * 2, '#ff5a1f'], [w, '#ffb02e'], [Math.max(q, w - q * 3), '#fff4b0']].forEach(function (L2) {
        var ww = L2[0]; ctx.fillStyle = L2[1]; ctx.globalAlpha = 0.4 + a * 0.6;
        ctx.fillRect(L ? px : cx - ww / 2, cy - ww / 2, (L ? CS / 2 : ww / 2) + (R ? CS / 2 : ww / 2), ww);
        ctx.fillRect(cx - ww / 2, U2 ? py : cy - ww / 2, ww, (U2 ? CS / 2 : ww / 2) + (D ? CS / 2 : ww / 2));
      });
      ctx.globalAlpha = 1;
      if (Math.floor(s.t * 20 + f.x) % 3 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(cx - q / 2 + ((f.x * 7) % 3 - 1) * q * 2, cy - q / 2, q, q); }
    });
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], px2 = OX + o.x * CS + CS / 2, py2 = OY + o.y * CS + CS / 2;
      ctx.save(); ctx.translate(px2, py2); ctx.rotate(upr(view, p));
      if (!o.alive) { if (o.deadT < 1.2) drawChar(ctx, p, 0, -o.deadT * 30, 17, { anim: 'hurt', alpha: 1 - o.deadT / 1.2 }); ctx.restore(); continue; }
      var hop = o.walk > 0 ? Math.abs(Math.sin(o.walk * 14)) * 3 : 0;
      drawChar(ctx, p, 0, -4, 17, { face: o.face, anim: s.roundOver > 0 && s.pl[1 - p] && !s.pl[1 - p].alive ? 'win' : o.walk > 0 ? 'run' : 'idle', t: s.t, phase: p * 0.5, alpha: o.inv > 0 && Math.floor(s.t * 14) % 2 ? 0.5 : 1 });
      ctx.restore();
      if (o.stun > 0) for (var st = 0; st < 3; st++) { var an = s.t * 6 + st * 2.1; txt(ctx, '★', px2 + Math.cos(an) * 16, py2 - 26 + Math.sin(an) * 5, 11, '#ffe08a'); }
      if (view.me === p) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(px2 - 6, py2 - 34); ctx.lineTo(px2 + 6, py2 - 34); ctx.lineTo(px2, py2 - 27); ctx.fill(); }
    }
    if (s.pops) s.pops.forEach(function (q) {
      var px2 = OX + q.x * CS, py2 = OY + q.y * CS;
      ctx.save(); ctx.translate(px2, py2); ctx.rotate(upr(view, q.p)); ctx.globalAlpha = Math.min(1, (1 - q.t) * 3);
      var up = -24 - q.t * 26;
      drawItem(ctx, q.it, -34, up, 22, 0);
      txtOutline(ctx, q.txt || ITEM[q.it].name, 8, up, 16, '#fff');
      ctx.restore();
    });
    if (s.bits) s.bits.forEach(function (q) { ctx.fillStyle = 'rgba(214,150,70,' + q.t * 2 + ')'; ctx.fillRect(OX + q.x * CS - 4, OY + q.y * CS - 4, 8, 8); });
    ctx.restore();
    if (view.field) { // 한 폰 둘이서: 지도만, 점수는 따로
      scoreHud(ctx, view, s.wins[0], s.wins[1], s.round + '라운드 · ' + ROUNDS + '승 먼저');
      if (s.start > 0 && s.over < -1) banner(ctx, s.round + '라운드', '상자는 폭탄으로 부숴요. 상대 불꽃에 닿으면 쓰러져요');
      if (s.roundOver > 0 && s.over < -1) banner(ctx, s.rmsg);
      if (s.over > -2) banner(ctx, s.msg);
      return;
    }
    // 양옆 정보판
    for (var q = 0; q < 2; q++) {
      var x0 = q ? W - OX + 18 : 18, oo = s.pl[q], w = OX - 36;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; rrect(ctx, x0, OY, w, 240, 14); ctx.fill();
      drawChar(ctx, q, x0 + w / 2, OY + 40, 22, { noShadow: true, face: q ? -1 : 1 });
      txt(ctx, CHAR[q].name + (view.me === q ? ' (나)' : ''), x0 + w / 2, OY + 80, 15, CHAR[q].light);
      for (var r = 0; r < ROUNDS; r++) { ctx.fillStyle = r < s.wins[q] ? '#ffd24a' : 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.arc(x0 + w / 2 - 14 + r * 28, OY + 106, 9, 0, 7); ctx.fill(); }
      drawItem(ctx, 'f', x0 + 22, OY + 140, 20, 0); txt(ctx, '불꽃 ' + oo.range, x0 + w / 2 + 10, OY + 140, 14, '#ffb08a', 'center', false);
      drawItem(ctx, 'b', x0 + 22, OY + 166, 20, 0); txt(ctx, '폭탄 ' + oo.max, x0 + w / 2 + 10, OY + 166, 14, '#cfd6e6', 'center', false);
      drawItem(ctx, 's', x0 + 22, OY + 192, 20, 0); txt(ctx, '속도 ' + Math.round((oo.spd - 3.6) / 0.6 + 1), x0 + w / 2 + 10, OY + 192, 14, '#9ad8f2', 'center', false);
      var gx0 = x0 + 22; if (oo.kick) { drawItem(ctx, 'k', gx0, OY + 218, 20, 0); txt(ctx, '킥', gx0 + 20, OY + 218, 11, '#ffd08a', 'center', false); gx0 += 44; } if (oo.glove) { drawItem(ctx, 'g', gx0, OY + 218, 20, 0); txt(ctx, '던지기', gx0 + 27, OY + 218, 11, '#d6b8ff', 'center', false); }
    }
    txt(ctx, s.round + '라운드 · 상대를 쓰러뜨리면 1승', W / 2, 20, 15, 'rgba(255,255,255,0.8)');
    txt(ctx, ROUNDS + '승 먼저', OX / 2, OY + 250, 13, 'rgba(255,255,255,0.5)', 'center', false);
    if (s.start > 0 && s.over < -1) banner(ctx, s.round + '라운드', '감귤 상자는 폭탄으로 부숴 길을 내요. 내 불꽃에도 쓰러지니 조심');
    if (s.roundOver > 0 && s.over < -1) banner(ctx, s.rmsg);
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  // 위험한 칸 (내 폭탄도 위험). 연쇄 폭발은 먼저 터지는 쪽 시간으로 맞춤
  function blastHits(s, b, x2, y2) {
    if (b.x === x2 && b.y === y2) return true;
    if (b.x !== x2 && b.y !== y2) return false;
    var dx = sign(x2 - b.x), dy = sign(y2 - b.y), n = Math.abs(x2 - b.x) + Math.abs(y2 - b.y);
    if (n > b.range) return false;
    for (var r = 1; r < n; r++) { var v = s.map[idx(b.x + dx * r, b.y + dy * r)]; if (v === WALL || v === CRATE) return false; }
    return s.map[idx(x2, y2)] !== WALL;
  }
  function dangerMap(s, extra, me) {
    var d = new Array(CW * CH).fill(99);
    var list = s.bombs.map(function (b) { return { x: b.x, y: b.y, t: b.t, range: b.range }; }); if (extra) list.push(extra);
    for (var it2 = 0; it2 < 3; it2++) list.forEach(function (a) { list.forEach(function (b) { if (a !== b && a.t < b.t && blastHits(s, a, b.x, b.y)) b.t = a.t; }); });
    list.forEach(function (b) {
      d[idx(b.x, b.y)] = Math.min(d[idx(b.x, b.y)], b.t);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dd) {
        for (var r = 1; r <= b.range; r++) {
          var x = b.x + dd[0] * r, y = b.y + dd[1] * r;
          if (x < 0 || y < 0 || x >= CW || y >= CH) break;
          var v = s.map[idx(x, y)]; if (v === WALL) break;
          d[idx(x, y)] = Math.min(d[idx(x, y)], b.t);
          if (v === CRATE) break;
        }
      });
    });
    s.flames.forEach(function (f) { d[idx(f.x, f.y)] = 0; });
    return d;
  }
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function walkable(s, x, y) { return x >= 0 && y >= 0 && x < CW && y < CH && s.map[idx(x, y)] === EMPTY && !bombAt(s, x, y); }
  // 너비 우선 탐색: 한 칸 가는 데 약 0.3초로 보고, 그때 터질 칸은 피함
  function bfs(s, sx, sy, goal, danger, avoidDanger, maxLen) {
    var prev = {}, dd = {}, q = [[sx, sy]], k0 = idx(sx, sy); dd[k0] = 0;
    while (q.length) {
      var c = q.shift(), ck = idx(c[0], c[1]);
      if (goal(c[0], c[1]) && (ck !== k0 || goal.self)) {
        var path = [c], k = ck; while (prev[k] !== undefined) { k = prev[k]; path.unshift([k % CW, Math.floor(k / CW)]); }
        return path;
      }
      if (maxLen && dd[ck] >= maxLen) continue;
      for (var i = 0; i < 4; i++) {
        var nx = c[0] + DIRS[i][0], ny = c[1] + DIRS[i][1], ni = idx(nx, ny);
        if (dd[ni] !== undefined || !walkable(s, nx, ny)) continue;
        var tArr = (dd[ck] + 1) * 0.3;
        if (danger[ni] < 99 && (avoidDanger || Math.abs(danger[ni] - tArr) < 0.45 || danger[ni] < 0.3)) continue;
        dd[ni] = dd[ck] + 1; prev[ni] = ck; q.push([nx, ny]);
      }
    }
    return null;
  }
  function ai(s, p, mem) {
    var o = s.pl[p], op = s.pl[1 - p], inp = emptyInput();
    mem.an = mem.an || 0; inp.an = mem.an;
    if (!o.alive || s.start > 0 || s.roundOver > 0) { mem.tg = null; return inp; }
    var cx = Math.round(o.x), cy = Math.round(o.y);
    var aligned = Math.abs(o.x - cx) < 0.1 && Math.abs(o.y - cy) < 0.1;
    // 다음 칸으로 가는 중
    if (mem.tg && !(aligned && mem.tg[0] === cx && mem.tg[1] === cy)) {
      if (!walkable(s, mem.tg[0], mem.tg[1]) && !(mem.tg[0] === cx && mem.tg[1] === cy)) mem.tg = [cx, cy];
      mem.stuck = (mem.lx === o.x && mem.ly === o.y) ? (mem.stuck || 0) + DT : 0; mem.lx = o.x; mem.ly = o.y;
      if (mem.stuck > 0.3) { mem.tg = [cx, cy]; mem.stuck = 0; }
      var dx = mem.tg[0] - o.x, dy = mem.tg[1] - o.y;
      if (Math.abs(dx) >= Math.abs(dy)) inp.dx = Math.abs(dx) > 0.03 ? sign(dx) : 0; else inp.dy = Math.abs(dy) > 0.03 ? sign(dy) : 0;
      if (!inp.dx && !inp.dy) mem.tg = null;
      return inp;
    }
    mem.tg = null;
    mem.wait = (mem.wait || 0) - DT;
    if (mem.wait > 0) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2, rr = rnd({ seed: (s.t * 613 + p * 71 + s.seed) | 0 });
    var danger = dangerMap(s, null, p), here = idx(cx, cy), path = null;
    if (danger[here] < 99) {
      if (L === 0 && !mem.late && rr < 0.5) { mem.late = 1; mem.wait = 0.18; return inp; } // 쉬움: 피하는 게 조금 늦음
      mem.late = 0;
      path = bfs(s, cx, cy, function (x, y) { return danger[idx(x, y)] >= 99; }, danger, false);
    } else {
      var mine = s.bombs.filter(function (b) { return b.owner === p; }).length;
      var nearCrate = DIRS.some(function (d) { var x = cx + d[0], y = cy + d[1]; return x >= 0 && y >= 0 && x < CW && y < CH && s.map[idx(x, y)] === CRATE; });
      var ocx = Math.round(op.x), ocy = Math.round(op.y);
      var lineOpp = op.alive && ((ocx === cx && Math.abs(ocy - cy) <= o.range) || (ocy === cy && Math.abs(ocx - cx) <= o.range)) && clearLine(s, cx, cy, ocx, ocy);
      var close = op.alive && Math.abs(ocx - cx) + Math.abs(ocy - cy) <= o.range + 1;
      var trap = false;
      if (close && L > 0 && mine < o.max && !bombAt(s, cx, cy) && (L === 2 || rr < 0.35)) {
        // 여기 놓으면 상대가 피할 곳이 없는지 (가두기)
        var dT = dangerMap(s, { x: cx, y: cy, t: 2.4, range: o.range }, p);
        if (dT[idx(ocx, ocy)] < 99 && !bfs(s, ocx, ocy, function (x, y) { return dT[idx(x, y)] >= 99; }, dT, false, 7)) trap = true;
      }
      if (mine < o.max && !bombAt(s, cx, cy) && (nearCrate || (lineOpp && (L > 0 || rr < 0.4)) || trap)) {
        // 놓았다고 치고, 터지기 전에 안전한 곳까지 갈 수 있을 때만 놓음
        var d2 = dangerMap(s, { x: cx, y: cy, t: 2.4, range: o.range }, p);
        var esc = bfs(s, cx, cy, function (x, y) { return d2[idx(x, y)] >= 99; }, d2, false, 5);
        if (esc && esc.length > 1) { mem.an++; inp.an = mem.an; mem.tg = esc[1]; return inp; }
      }
      var items = s.items;
      if (L === 2 && op.alive && o.range >= 4 && o.max >= 3 && !mem.noChase) path = bfs(s, cx, cy, function (x, y) { return Math.abs(x - ocx) + Math.abs(y - ocy) <= 1; }, danger, true, 10);
      if (!path) path = bfs(s, cx, cy, function (x, y) { return !!items[idx(x, y)]; }, danger, true, L === 0 ? 4 : 8);
      if (!path) path = bfs(s, cx, cy, function (x, y) {
        return DIRS.some(function (d) { var xx = x + d[0], yy = y + d[1]; return xx >= 0 && yy >= 0 && xx < CW && yy < CH && s.map[idx(xx, yy)] === CRATE; });
      }, danger, true);
      if (!path && op.alive) path = bfs(s, cx, cy, function (x, y) { return Math.abs(x - ocx) + Math.abs(y - ocy) <= 1; }, danger, true);
      if (!path) mem.wait = 0.25; else mem.wait = [0.3, 0.06, 0.06][L]; // 단계별 생각 속도
    }
    if (path && path.length > 1) mem.tg = path[1];
    return inp;
  }
  function clearLine(s, ax, ay, bx, by) {
    var dx = sign(bx - ax), dy = sign(by - ay), x = ax, y = ay;
    while (x !== bx || y !== by) { x += dx; y += dy; if (s.map[idx(x, y)] !== EMPTY) return false; }
    return true;
  }

  GAMES.push({
    id: 'bomb', music: 'maze', name: '폭탄 대전', sub: '돌담 미로에서 쾅', color: '#e8433a',
    controls: 'stick', dirs: 4, mirror: false, labels: { a: '폭탄', b: '' },
    bands: ['#26303f', '#26303f'], // 남는 화면 칸 색
    local: { bg: '#26303f', shared: true, edge: OX + CW * CS + 14, crop: [OX - 120, OY - 12, CW * CS + 240, CH * CS + 24] },
    help: '폭탄으로 감귤 상자를 부수고 불꽃·폭탄·속도 아이템을 모아요. 주황 킥을 먹으면 폭탄 쪽으로 걸어가 폭탄을 차서 미끄러뜨리고, 보라 글러브를 먹으면 폭탄 위에서 한 번 더 눌러 앞쪽 3칸 너머로 던져요. 불꽃에 닿으면 쓰러져요. 내 폭탄 불꽃도 조심해요. 상대를 쓰러뜨려야 라운드가 끝나고, 3승 먼저 하면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
