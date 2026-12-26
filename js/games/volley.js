'use strict';
// 1. 배구 대결 — 협재 해변 배구 (v3: 고전 배구 게임식 물리)
// 코트를 432×304 단위로 계산하고, 1초에 27번씩 물리를 굴린 뒤 화면 크기에 맞춰 그림.
(function () {
  var CW = 432, CH = 304, K = H / CH, X0 = (W - CW * K) / 2;
  var TICK = 1 / 27, GOAL = 15;
  var PGY = 244, PHALF = 32, BR = 20, BGY = 252, NETX = 216, NETTOP = 176;
  var P_SPEED = 6, P_JUMP = 16, DIVE_X = 8, DIVE_VY = 5, LIE_T = 7, SWING_T = 8;

  function newPlayer(p) { return { x: p ? 396 : 36, y: PGY, vy: 0, st: 0, sw: 0, dd: p ? -1 : 1, lie: 0, face: p ? -1 : 1, px: p ? 396 : 36, py: PGY, lock: 0, qj: 0, qh: 0, win: 0, hx: 0, hy: 0 }; }
  function serve(s, who) {
    s.ball = { x: who ? 376 : 56, y: 0, vx: 0, vy: 1, px: who ? 376 : 56, py: 0, rot: 0, pw: 0 };
    s.server = who; s.wait = 0.9; s.trail = []; s.hitFx = null; s.dust = [];
    s.pl = [newPlayer(0), newPlayer(1)];
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, acc: 0, sc: [0, 0], over: -2, msg: '', flash: 0, shake: 0, stop: 0, pointT: 0, landX: 0, rally: 0, tk: 0 };
    serve(s, rnd(s) < 0.5 ? 0 : 1);
    s.wait = 1.6;
    return s;
  }
  // 강타 방향 6가지: 중립(n) 앞(f) 뒤(b) 아래(d) 앞아래(df) 위(u)
  // 스틱을 위-앞 대각으로 민 채 점프한 경우는 '앞'으로 봄 (이동하며 점프해도 시원하게 꽂히게)
  function kindOf(dx, dy, f) {
    var fw = dx * f;
    if (dy > 0.45) return fw > 0.3 ? 'df' : 'd';
    if (dy < -0.7 && Math.abs(dx) < 0.55) return 'u';
    if (fw > 0.35) return 'f';
    if (fw < -0.35) return 'b';
    return 'n';
  }
  var PV = { n: [10, 0], f: [20, 0], b: [7, -9], d: [12, 25], df: [20, 40], u: [10, -20] };
  var KRAW = { n: [0, 0], f: [1, 0], b: [-1, 0], d: [0, 1], df: [1, 1], u: [0, -1] };
  function dirs(inp) {
    return { x: Math.abs(inp.dx) > 0.35 ? sign(inp.dx) : 0, y: inp.dy < -0.45 ? -1 : inp.dy > 0.45 ? 1 : 0 };
  }
  function dust(s, x, y, n, sp) {
    for (var i = 0; i < n; i++) s.dust.push({ x: x, y: y, vx: (rnd(s) - 0.5) * sp, vy: -rnd(s) * sp * 0.6, t: 0.4 + rnd(s) * 0.3 });
  }

  // ---------- 물리 (1틱) ----------
  function tickPlayer(s, p, d) {
    var o = s.pl[p];
    o.px = o.x; o.py = o.y;
    var jump = o.qj > 0, hit = o.qh > 0;
    o.qj = Math.max(0, o.qj - 1); o.qh = Math.max(0, o.qh - 1);
    if (o.st === 4) { if (--o.lie <= 0) o.st = 0; return; }
    if (o.st === 3) {
      o.x += o.dd * DIVE_X;
    } else {
      o.x += d.x * P_SPEED;
      if (d.x) o.face = d.x;
      if (o.st === 0) {
        if (d.y === -1 || jump || (hit && o.rdy < -0.3)) { o.vy = -P_JUMP; o.st = 1; o.qj = 0; o.dq = 0; ev(s, 'jump'); dust(s, o.x, PGY + PHALF, 4, 3); }
        else if (hit && d.x && !o.dq) { o.dq = 3; } // 다이빙은 잠깐 기다렸다가 (그 사이 점프하면 점프 강타로)
        if (o.st === 0 && o.dq > 0 && --o.dq === 0) { if (d.x) { o.st = 3; o.dd = d.x; o.vy = -DIVE_VY; o.qh = 0; ev(s, 'jump'); } }
      } else if (o.st === 1 && hit) { o.st = 2; o.sw = SWING_T; o.qh = 0; ev(s, 'throw'); }
      else if (o.st === 2 && --o.sw <= 0) o.st = 1;
    }
    o.hx = d.x; o.hy = d.y;
    if (o.st !== 0 && o.st !== 4) {
      o.y += o.vy; o.vy += 1;
      if (o.y >= PGY) {
        o.y = PGY; o.vy = 0;
        if (o.st === 3) { o.st = 4; o.lie = LIE_T; dust(s, o.x, PGY + PHALF, 8, 5); } else o.st = 0;
      }
    }
    var mn = p ? NETX + PHALF : PHALF, mx = p ? CW - PHALF : NETX - PHALF;
    o.x = clamp(o.x, mn, mx);
  }
  // 공 한 틱 (선수 빼고). 벽·천장·네트 반사. 바닥에 닿으면 true
  function moveBall(b, evf) {
    b.x += b.vx; b.y += b.vy; b.vy += 1;
    if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); evf && evf(); }
    if (b.x > CW - BR) { b.x = CW - BR; b.vx = -Math.abs(b.vx); evf && evf(); }
    if (b.y < 0) { b.y = 0; b.vy = 1; }
    if (Math.abs(b.x - NETX) < 25 && b.y > NETTOP) {
      if (b.y <= NETTOP + 16 && b.vy > 0) { b.y = NETTOP; b.vy = -Math.abs(b.vy); }
      else if (b.x < NETX) { b.x = NETX - 25; b.vx = -Math.abs(b.vx); }
      else { b.x = NETX + 25; b.vx = Math.abs(b.vx); }
      evf && evf();
    }
    return b.y > BGY;
  }
  function collide(s, p) {
    var o = s.pl[p], b = s.ball;
    var dx = b.x - o.x, dy = b.y - o.y;
    if (o.st === 4) dy = b.y - (o.y + 12); // 엎드리면 몸이 낮음
    var rr = o.st === 2 ? PHALF + 10 : PHALF; // 강타 중엔 판정을 조금 넉넉하게
    var touch = Math.abs(dx) <= rr && Math.abs(dy) <= rr;
    if (!touch) { o.lock = 0; return; }
    if (o.lock) return;
    o.lock = 1; s.rally++;
    if (o.st === 2) {
      // 강타: 방향키로 8가지 길. 좌우를 누르면 더 멀리·세게, 위·아래는 높이
      var v = PV[o.hk || 'n'];
      b.vx = b.x < NETX ? v[0] : -v[0];
      b.vy = v[1]; b.kind = o.hk || 'n';
      b.pw = 1; s.flash = 0.16; s.shake = 0.16; s.stop = 0.06; s.hitFx = { x: b.x, y: b.y, t: 0.3 };
      ev(s, 'spike'); impact(s, sx(b.x), sy(b.y), 1.4, '#ff9a2a');
    } else {
      // 몸에 맞으면: 맞은 자리가 가운데에서 멀수록 옆으로 세게
      var ax = Math.floor(Math.abs(dx) / 3);
      if (ax === 0) ax = Math.floor(rnd(s) * 3) - 1; else ax = dx < 0 ? -ax : ax;
      b.vx = ax;
      b.vy = Math.min(-Math.abs(b.vy), -15);
      b.pw = 0; ev(s, 'hit'); impact(s, sx(b.x), sy(b.y), 0.7);
    }
  }
  function tick(s, inp) {
    s.tk++;
    var b = s.ball;
    for (var p = 0; p < 2; p++) { var op = s.pl[p]; op.rdy = inp[p].dy; op.hk = kindOf(inp[p].dx, inp[p].dy, p ? -1 : 1); tickPlayer(s, p, dirs(inp[p])); }
    b.px = b.x; b.py = b.y;
    if (s.pointT > 0) { // 득점 뒤: 공은 통통 튀기만
      b.x += b.vx * 0.5; b.y += b.vy; b.vy += 1;
      if (b.y > BGY) { b.y = BGY; b.vy = -Math.abs(b.vy) * 0.45; }
      b.x = clamp(b.x, BR, CW - BR);
      return;
    }
    if (s.wait > 0) return;
    var ground = moveBall(b, function () { ev(s, 'wall'); });
    b.rot += b.vx * 0.06;
    if (!ground) { collide(s, 0); collide(s, 1); }
    s.trail.push([b.x, b.y]); if (s.trail.length > 6) s.trail.shift();
    if (ground) {
      b.y = BGY;
      var w = b.x < NETX ? 1 : 0;
      s.sc[w]++; s.lastWin = w; s.landX = b.x; s.pointT = 1.3; s.rally = 0;
      s.pl[w].win = 1.2; b.vy = -Math.abs(b.vy) * 0.5;
      s.shake = Math.max(s.shake, b.pw ? 0.2 : 0.08);
      dust(s, b.x, BGY + BR, b.pw ? 16 : 8, b.pw ? 9 : 5);
      ev(s, 'score');
    }
  }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    s.flash = Math.max(0, s.flash - DT); s.shake = Math.max(0, s.shake - DT);
    if (s.hitFx) { s.hitFx.t -= DT; if (s.hitFx.t <= 0) s.hitFx = null; }
    for (var i = s.dust.length - 1; i >= 0; i--) { var q = s.dust[i]; q.x += q.vx; q.y += q.vy; q.vy += 0.4; q.t -= DT; if (q.t <= 0) s.dust.splice(i, 1); }
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p];
      if (pressed(s, p, inp[p], 'a')) o.qj = 2;
      if (pressed(s, p, inp[p], 'b')) o.qh = 5; // 조금 일찍 눌러도 강타가 나가게
      if (o.win > 0) o.win -= DT;
    }
    if (s.stop > 0) { s.stop -= DT; return; } // 강타 순간 살짝 멈칫
    if (s.wait > 0) s.wait -= DT;
    if (s.pointT > 0) {
      s.pointT -= DT;
      if (s.pointT <= 0) {
        if (s.sc[0] >= GOAL || s.sc[1] >= GOAL) { s.over = s.sc[0] >= GOAL ? 0 : 1; s.msg = CHAR[s.over].name + ' 승리!'; ev(s, 'win'); return; }
        serve(s, s.lastWin); s.acc = 0; return;
      }
    }
    s.acc += DT;
    while (s.acc >= TICK) { s.acc -= TICK; tick(s, inp); }
  }
  function result(s) { return s.over > -2 && s.overT > 1.2 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function sx(x) { return X0 + x * K; }
  function sy(y) { return y * K; }
  var GROUND_Y = sy(PGY + PHALF);
  // ---------- 도트 그림 ----------
  var U = 4; // 도트 한 칸 = 4px
  function bgPainter(c, w, h) { // 1/4 크기로 찍는 바닷가 배경 (한 번만 그려 둠)
    var gy = Math.round(GROUND_Y / U), hz = Math.round(gy * 0.52);
    var sky = ['#5aa8e6', '#6db5ec', '#82c2f0', '#98cff3', '#b0dbf6', '#c8e7f8'];
    for (var y = 0; y < hz; y++) { var k = y / hz * (sky.length - 1), i = Math.floor(k), f = k - i; c.fillStyle = sky[Math.min(sky.length - 1, i + ((((y * 7) % 4) / 4) < f ? 1 : 0))]; c.fillRect(0, y, w, 1); }
    // 먼 섬과 오름
    c.fillStyle = '#4f8f7a'; for (var x = 0; x < w; x++) { var hh = Math.max(0, 10 - Math.abs(x - w * 0.72) * 0.22) + Math.max(0, 5 - Math.abs(x - w * 0.82) * 0.3); if (hh > 0) c.fillRect(x, hz - Math.round(hh), 1, Math.round(hh)); }
    c.fillStyle = '#3f7a66'; for (var x2 = 0; x2 < w; x2++) { var h2 = Math.max(0, 4 - Math.abs(x2 - w * 0.72) * 0.22); if (h2 > 0) c.fillRect(x2, hz - Math.round(h2), 1, Math.round(h2)); }
    // 바다
    var sea = ['#2f9fd0', '#2a93c4', '#2486b6', '#1f7aa8'];
    for (var y2 = hz; y2 < gy - 2; y2++) { c.fillStyle = sea[Math.min(3, Math.floor((y2 - hz) / (gy - hz) * 4))]; c.fillRect(0, y2, w, 1); }
    c.fillStyle = '#e9f7ff'; c.fillRect(0, hz, w, 1);
    // 젖은 모래 띠와 모래
    c.fillStyle = '#d9c08a'; c.fillRect(0, gy - 2, w, 2);
    var sand = ['#f4dea6', '#efd59a', '#e8cb8b', '#e0c07c'];
    for (var y3 = gy; y3 < h; y3++) { c.fillStyle = sand[Math.min(3, Math.floor((y3 - gy) / 4))]; c.fillRect(0, y3, w, 1); }
    for (var n = 0; n < 160; n++) { var sx2 = (n * 53) % w, sy2 = gy + 1 + (n * 29) % (h - gy - 1); c.fillStyle = n % 3 ? '#cfae6c' : '#fff3cf'; c.fillRect(sx2, sy2, 1, 1); }
    // 코트 선
    c.fillStyle = '#ffffff'; c.fillRect(Math.round(sx(0) / U), gy, Math.round((sx(CW) - sx(0)) / U), 1);
    // 야자수 (코트 양끝 벽 표시)
    [sx(0) / U - 8, sx(CW) / U + 8].forEach(function (tx, i) {
      tx = Math.round(tx); var top = gy - 58;
      for (var yy = gy; yy > top; yy--) { var bend = Math.round(Math.sin((gy - yy) / 58 * 1.4) * (i ? -5 : 5)); c.fillStyle = (yy % 4 < 2) ? '#8a6136' : '#6e4a28'; c.fillRect(tx + bend - 1, yy, 3, 1); }
      var cx = tx + (i ? -5 : 5), cy = top;
      c.fillStyle = '#2f8a4c';
      [[-1, 0], [1, 0], [-1, 0.6], [1, 0.6], [0, -1]].forEach(function (d) { for (var t = 0; t < 14; t++) { var px = cx + Math.round(d[0] * t), py = cy + Math.round(d[1] * t * 0.7 + (t * t) * 0.04 * (d[1] < 0 ? -0.5 : 1)); c.fillRect(px, py, 2, 2); } });
      c.fillStyle = '#47b064'; c.fillRect(cx - 2, cy - 1, 4, 2);
      c.fillStyle = '#7a4a1e'; c.fillRect(cx - 1, cy + 1, 2, 2); c.fillRect(cx + 1, cy + 2, 2, 2);
    });
  }
  var BALL = null;
  function ballSprites() {
    if (BALL) return BALL;
    BALL = [0, 1, 2, 3].map(function (r) {
      var g = new PIX.Grid(12, 12), cols = ['#ffffff', '#ff7a1a', '#ffffff', '#2fa8e0', '#ffffff', '#ffd23f'];
      g.ell(6, 6, 5.6, 5.6, function (x, y, nx, ny) {
        var a = Math.atan2(ny, nx) + r * Math.PI / 6, k = Math.floor(((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 3));
        if (nx * nx + ny * ny < 0.06) return '#ffffff';
        var col = cols[k];
        return (nx > 0.35 && ny > 0.35) ? PIX.hex(col, -0.2) : (nx < -0.3 && ny < -0.3 && nx * nx + ny * ny > 0.3) ? PIX.hex(col, 0.3) : col;
      });
      g.outline('#3a3a4a');
      return g.toCanvas();
    });
    return BALL;
  }
  function cloud(ctx, x, y, k) { // 도트 구름
    ctx.fillStyle = '#ffffff';
    var q = U * k; x = Math.round(x / U) * U; y = Math.round(y / U) * U;
    ctx.fillRect(x, y, q * 10, q * 2); ctx.fillRect(x + q * 2, y - q, q * 5, q); ctx.fillRect(x + q * 3, y - q * 2, q * 3, q); ctx.fillRect(x - q, y + q, q * 12, q);
    ctx.fillStyle = '#dceefa'; ctx.fillRect(x - q, y + q * 2, q * 12, q);
  }
  function drawWorld(ctx, s) {
    var a = clamp(s.acc / TICK, 0, 1);
    PIX.blit(ctx, PIX.lowres('volleybg', W, H, U, bgPainter), 0, 0, W, H);
    [[120, 56, 1], [430, 34, 0.7], [790, 86, 1.2]].forEach(function (c) { cloud(ctx, (c[0] + s.t * 6 * c[2]) % (W + 200) - 120, c[1], c[2]); });
    // 반짝이는 물결
    var gyp = GROUND_Y, hz = Math.round(GROUND_Y / U * 0.52) * U;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (var i = 0; i < 14; i++) { var wx = ((i * 137 + s.t * (18 + i % 3 * 6)) % (W + 40)) - 20, wy = hz + 8 + (i * 23) % (gyp - hz - 20); if (Math.sin(s.t * 3 + i) > 0) ctx.fillRect(Math.round(wx / U) * U, Math.round(wy / U) * U, U * 3, U); }
    // 네트 (도트)
    var nx = Math.round(sx(NETX) / U) * U, nt = Math.round(sy(NETTOP) / U) * U;
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(nx - U, nt, U * 2, GROUND_Y - nt + U);
    ctx.fillStyle = '#7a5530'; ctx.fillRect(nx - U, nt, U, GROUND_Y - nt + U);
    for (var y = nt + U * 3; y < nt + U * 26; y += U * 3) { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(nx - U * 3, y, U * 6, U / 2 + 1); }
    for (var xx = -3; xx <= 3; xx += 2) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(nx + xx * U, nt + U * 3, 1.5, U * 23); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(nx - U * 3, nt - U, U * 6, U * 2); ctx.fillStyle = '#d0d0d8'; ctx.fillRect(nx - U * 3, nt + U, U * 6, U / 2);
    if (s.pointT > 0) { // 공이 떨어진 자리 표시
      var lx = sx(s.landX), rr = 30 + (1.3 - s.pointT) * 60;
      ctx.fillStyle = 'rgba(255,80,60,' + Math.min(1, s.pointT) * 0.7 + ')';
      for (var k = -rr; k <= rr; k += U) { var hh = Math.round(Math.sqrt(Math.max(0, 1 - (k * k) / (rr * rr))) * 3) * U; ctx.fillRect(Math.round((lx + k) / U) * U, GROUND_Y + U - hh / 2, U, hh); }
    }
    var b = s.ball, bx = sx(lerp(b.px, b.x, a)), by = sy(lerp(b.py, b.y, a)), br = BR * K;
    var shk = clamp(1 - (GROUND_Y - by) / 600, 0.35, 1);
    ctx.fillStyle = 'rgba(60,40,10,0.22)'; ctx.fillRect(Math.round((bx - br * shk) / U) * U, GROUND_Y + U, Math.round(br * shk * 2 / U) * U, U * 1.5);
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], ox = sx(lerp(o.px, o.x, a)), oy = sy(lerp(o.py, o.y, a)), r = PHALF * K * 0.95;
      var sw = clamp(1 - (GROUND_Y - oy - r) / 400, 0.4, 1);
      ctx.fillStyle = 'rgba(60,40,10,0.22)'; ctx.fillRect(Math.round((ox - r * sw) / U) * U, GROUND_Y + U, Math.round(r * sw * 2 / U) * U, U * 1.5);
      var anim = 'idle', face = o.face, opt = { noShadow: true, t: s.t, phase: p * 0.5 };
      var moving = Math.abs(o.x - o.px) > 0.5;
      if (s.pointT > 0) anim = s.lastWin === p ? 'win' : 'hurt';
      else if (o.st === 3 || o.st === 4) { anim = 'dive'; face = o.dd; }
      else if (o.st === 2) { anim = 'swing'; opt.frame = o.sw > SWING_T / 2 ? 0 : 1; face = p ? -1 : 1; }
      else if (o.st === 1) anim = o.vy < 0 ? 'jump' : 'fall';
      else if (moving) anim = 'run';
      opt.anim = anim; opt.face = face;
      drawChar(ctx, p, ox, oy + (anim === 'dive' ? r * 0.2 : 0), r, opt);
      if (o.st === 2) { // 강타 순간 번쩍
        var fa = p ? Math.PI : 0; ctx.fillStyle = 'rgba(255,240,120,0.9)';
        for (var q = 0; q < 5; q++) { var an = fa - 1 + q * 0.4; ctx.fillRect(Math.round((ox + Math.cos(an) * (r + 18)) / U) * U, Math.round((oy + Math.sin(an) * (r + 18)) / U) * U, U * 2, U * 2); }
      }
    }
    // 모래 먼지 (도트)
    s.dust.forEach(function (q) { ctx.fillStyle = 'rgba(240,215,160,' + clamp(q.t * 2, 0, 0.95) + ')'; var d = (q.t > 0.4 ? 3 : 2) * U; ctx.fillRect(Math.round(sx(q.x) / U) * U, Math.round(sy(q.y) / U) * U, d, d); });
    if (b.pw) for (var t = 0; t < s.trail.length; t++) { var tr = s.trail[t], tk = t / s.trail.length; ctx.fillStyle = 'rgba(255,' + (120 + tk * 100 | 0) + ',40,' + (tk * 0.7) + ')'; var ts = Math.round(br * (0.5 + tk) / U) * U; ctx.fillRect(Math.round(sx(tr[0]) / U) * U - ts / 2, Math.round(sy(tr[1]) / U) * U - ts / 2, ts, ts); }
    var bs = ballSprites()[Math.floor(((b.rot % 6.283) + 6.283) % 6.283 / (Math.PI / 6)) % 4];
    PIX.blit(ctx, bs, Math.round((bx - br) / U) * U, Math.round((by - br) / U) * U, br * 2, br * 2);
    if (s.hitFx) { // 강타 별 터짐
      var hf = s.hitFx, hx = sx(hf.x), hy = sy(hf.y), rr2 = (0.3 - hf.t) * 220 + 20, al = hf.t * 3;
      for (var sp = 0; sp < 12; sp++) { var an2 = sp * Math.PI / 6, d2 = rr2 * (sp % 2 ? 0.7 : 1); ctx.fillStyle = sp % 2 ? 'rgba(255,255,255,' + al + ')' : 'rgba(255,220,80,' + al + ')'; ctx.fillRect(Math.round((hx + Math.cos(an2) * d2) / U) * U, Math.round((hy + Math.sin(an2) * d2) / U) * U, U * 2, U * 2); }
    }
    drawImpacts(ctx, s);
    if (s.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + s.flash * 1.4 + ')'; ctx.fillRect(0, 0, W, H); }
  }
  function render(ctx, s, view) {
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 7 * s.shake / 0.16, Math.cos(s.t * 70) * 3 * s.shake / 0.16);
    if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    drawWorld(ctx, s);
    ctx.restore();
    scoreHud(ctx, view, s.sc[0], s.sc[1], GOAL + '점 먼저');
    if (s.wait > 0 && s.sc[0] + s.sc[1] === 0 && s.over < -1) banner(ctx, '배구 대결', '점프하고 공중에서 강타! 방향을 같이 누르면 길이 바뀌어요');
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  function fwd(p) { return p ? -1 : 1; }
  function mine(p, x) { return p ? x > NETX : x < NETX; }
  function path(s, n) {
    var b = { x: s.ball.x, y: s.ball.y, vx: s.ball.vx, vy: s.ball.vy }, out = [];
    for (var i = 1; i <= n; i++) { var g = moveBall(b); out.push({ x: b.x, y: b.y, vy: b.vy, i: i, g: g }); if (g) break; }
    return out;
  }
  // 강타 6가지 길 중 상대에게서 가장 먼 곳에 떨어지는 길
  function aimAway(s, p) {
    var op = s.pl[1 - p], f = fwd(p), best = null, bd = -1;
    Object.keys(PV).forEach(function (k) {
      var v = PV[k], b = { x: s.ball.x, y: s.ball.y, vx: s.ball.x < NETX ? v[0] : -v[0], vy: v[1] };
      var n = 0; while (!moveBall(b) && n < 80) n++;
      if (mine(p, b.x)) return;
      var d = Math.abs(b.x - op.x) - (n > 30 ? 40 : 0) - (k === 'b' || k === 'u' ? 50 : 0); // 오래 떠 있으면 받기 쉬움
      if (d > bd) { bd = d; best = [KRAW[k][0] * f, KRAW[k][1]]; }
    });
    return best;
  }
  function jumpY(i) { return PGY - (P_JUMP * i - i * (i - 1) / 2); } // 점프 i틱 뒤 높이
  function ai(s, p, mem) {
    var o = s.pl[p], f = fwd(p), inp = emptyInput(), lvl = mem.lvl || 1;
    mem.an = mem.an || 0; mem.bn = mem.bn || 0;
    inp.an = mem.an; inp.bn = mem.bn;
    if (s.pointT > 0 || s.over > -2) return inp;
    if (mem.tk === s.tk) { inp.dx = mem.dx || 0; inp.dy = mem.dy || 0; return inp; } // 틱마다 한 번만 생각
    mem.tk = s.tk;
    var rs = { seed: (s.seed * 7 + s.tk * 131 + p * 17 + s.sc[0] * 3 + s.sc[1] * 5) | 0 };
    var key = s.rally + ':' + s.sc[0] + ':' + s.sc[1];
    if (mem.key !== key) {
      mem.key = key;
      var L = lvl < 0.85 ? 0 : lvl < 1.15 ? 1 : 2;
      mem.off = 4 + rnd(rs) * 18;            // 공보다 얼마나 뒤에서 받을지 (길이 조절)
      mem.att = rnd(rs) < [0.35, 0.6, 0.85][L];   // 이번엔 때리러 갈지
      mem.smart = rnd(rs) < [0.1, 0.5, 0.9][L];   // 상대가 없는 쪽으로 노릴지
      mem.err = (rnd(rs) - 0.5) * 2 * (s.ball.pw ? 14 : 7) * [1.7, 1.0, 0.45][L]; // 읽기 실수
      mem.kind = rnd(rs);
      mem.goal = false;
    }
    var pt = path(s, 60), dx = 0, dy = 0, jump = false, hit = false;
    var ballMine = mine(p, s.ball.x);
    var recv = null, land = pt[pt.length - 1];
    for (var i = 0; i < pt.length; i++) { var q = pt[i]; if (q.vy > 0 && q.y >= PGY - PHALF - 6 && mine(p, q.x)) { recv = q; break; } }
    if (!recv && land && mine(p, land.x)) recv = land;
    var tx = p ? 330 : 102;
    if (s.wait > 0 && s.server === p) tx = s.ball.x - f * (mem.kind < 0.5 ? 16 : 6);
    else if (recv) tx = recv.x - f * mem.off + mem.err;
    // 공격: 점프해서 공중에서 만날 수 있으면 뛴다
    if (mem.att && o.st === 0 && s.wait <= 0) {
      for (var j = 3; j < Math.min(pt.length, 24); j++) {
        var qj = pt[j], jy = jumpY(j);
        if (!mine(p, qj.x) || qj.y > PGY - 40) continue;
        var reach = Math.abs(qj.x - o.x) <= P_SPEED * j + 14;
        if (reach && Math.abs(qj.y - jy) < 24 && Math.abs(qj.x - NETX) < 200) { jump = true; mem.goal = true; break; }
      }
    }
    if (o.st === 1 || o.st === 2) {
      if (mem.goal && ballMine) tx = s.ball.x - f * 12;
      var n1 = pt[0] || s.ball, n2 = pt[1] || n1;
      var close = function (qq, k) { return Math.abs(qq.x - o.x) <= PHALF + 10 && Math.abs(qq.y - (o.y + o.vy * k)) <= PHALF + 12; };
      if (o.st === 1 && ballMine && (close(n1, 1) || close(n2, 2)) && rnd(rs) < 0.5 + 0.4 * lvl) {
        hit = true;
        var nearNet = Math.abs(o.x - NETX) < 110, r = mem.kind;
        dy = nearNet ? (r < 0.6 ? 1 : r < 0.9 ? 0 : -1) : (r < 0.4 ? 1 : r < 0.88 ? 0 : -1);
        dx = r > 0.25 ? f : 0;
        if (dy === -1) dx = 0; else if (nearNet && dy === 0 && r > 0.9) dx = -f; // 위로 띄우기 / 살짝 넘기기
        if (mem.smart) { var bestA = aimAway(s, p); if (bestA) { dx = bestA[0]; dy = bestA[1]; } }
      }
    }
    // 다이빙: 서서는 못 닿을 때
    if (o.st === 0 && recv && !jump && s.wait <= 0 && ballMine) {
      var need = Math.abs(recv.x - o.x) - PHALF, can = P_SPEED * recv.i;
      if (need > can && need < can + 90 && recv.i < 9 && recv.y > PGY - 50 && rnd(rs) < 0.45 + 0.35 * lvl) { hit = true; dx = sign(recv.x - o.x); }
    }
    if (!hit) { var d2 = tx - o.x; dx = Math.abs(d2) > 3 ? sign(d2) : 0; }
    if (jump) mem.an++;
    if (hit) mem.bn++;
    inp.an = mem.an; inp.bn = mem.bn; inp.dx = dx; inp.dy = hit ? dy : 0;
    mem.dx = inp.dx; mem.dy = inp.dy;
    return inp;
  }

  GAMES.push({
    id: 'volley', music: 'beach', name: '배구 대결', sub: '협재 해변에서 한 판', color: '#2bb3c9',
    controls: 'stick', mirror: true, labels: { a: '점프', b: '강타' },
    bands: ['#6ec3f0', '#e6c584'], // 남는 화면 칸 색
    local: { side: true }, // 한 폰 둘이서: 가로 폰 한 화면에 나란히
    help: '좌우로 움직이고 점프(또는 위로 밀기)! 공은 몸에 맞은 자리에 따라 옆으로 튀어요. 공중에서 강타를 누르면 스파이크예요. 강타와 함께 앞·뒤로 밀면 멀리 세게, 아래로 밀면 내리꽂고, 위로 밀면 높이 띄워요. 땅에서 좌우로 밀며 강타를 누르면 몸을 날려 받는데, 그 뒤엔 잠깐 엎드려 있어요. 15점 먼저 내면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
