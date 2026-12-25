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
      ev(s, 'spike');
    } else {
      // 몸에 맞으면: 맞은 자리가 가운데에서 멀수록 옆으로 세게
      var ax = Math.floor(Math.abs(dx) / 3);
      if (ax === 0) ax = Math.floor(rnd(s) * 3) - 1; else ax = dx < 0 ? -ax : ax;
      b.vx = ax;
      b.vy = Math.min(-Math.abs(b.vy), -15);
      b.pw = 0; ev(s, 'hit');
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
  function drawWorld(ctx, s) {
    var a = clamp(s.acc / TICK, 0, 1);
    var g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, '#6ec3f0'); g.addColorStop(0.5, '#c8ecff'); g.addColorStop(0.51, '#25aec6'); g.addColorStop(1, '#63d7d9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, GROUND_Y);
    var hz = GROUND_Y * 0.5;
    ctx.fillStyle = '#3e8a74';
    ctx.beginPath(); ctx.moveTo(560, hz + 2); ctx.quadraticCurveTo(660, hz - 60, 730, hz - 36); ctx.quadraticCurveTo(790, hz - 48, 870, hz + 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    [[120, 60, 1], [430, 38, 0.8], [790, 90, 1.2]].forEach(function (c) {
      var x = (c[0] + s.t * 6 * c[2]) % (W + 200) - 100;
      ctx.beginPath(); ctx.ellipse(x, c[1], 50 * c[2], 16 * c[2], 0, 0, 7); ctx.ellipse(x + 30 * c[2], c[1] - 8, 30 * c[2], 14 * c[2], 0, 0, 7); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    for (var i = 0; i < 5; i++) { var yy = hz + 14 + i * 34, off = (s.t * 30 + i * 70) % 120; ctx.beginPath(); for (var x2 = -120 + off; x2 < W; x2 += 120) { ctx.moveTo(x2, yy); ctx.quadraticCurveTo(x2 + 30, yy - 6, x2 + 60, yy); } ctx.stroke(); }
    var sg = ctx.createLinearGradient(0, GROUND_Y - 10, 0, H);
    sg.addColorStop(0, '#f6e3b4'); sg.addColorStop(1, '#e6c584');
    ctx.fillStyle = sg; ctx.fillRect(0, GROUND_Y - 2, W, H - GROUND_Y + 2);
    ctx.fillStyle = 'rgba(180,140,80,0.25)';
    for (var k = 0; k < 40; k++) ctx.fillRect((k * 97) % W, GROUND_Y + 8 + (k * 37) % 40, 3, 2);
    // 코트 끝(공이 튕기는 벽) 표시: 야자수
    [sx(0), sx(CW)].forEach(function (xx, i) {
      var tx = xx + (i ? 30 : -30);
      ctx.strokeStyle = '#8a6136'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(tx + (i ? 6 : -6), GROUND_Y + 6); ctx.quadraticCurveTo(tx - (i ? 10 : -10), GROUND_Y - 120, tx, GROUND_Y - 236); ctx.stroke();
      ctx.fillStyle = '#3f9b5b';
      for (var l = 0; l < 6; l++) { var an = -Math.PI / 2 + (l - 2.5) * 0.55; ctx.beginPath(); ctx.ellipse(tx + Math.cos(an) * 30, GROUND_Y - 236 + Math.sin(an) * 18 + 8, 36, 9, an, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(xx - 2, GROUND_Y - 2, 4, 12);
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx(0), GROUND_Y + 3); ctx.lineTo(sx(CW), GROUND_Y + 3); ctx.stroke();
    // 네트
    var nx = sx(NETX), nt = sy(NETTOP);
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(nx - 4, nt, 8, GROUND_Y - nt + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(nx - 10, nt + 8, 20, 92);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1;
    for (var y = nt + 14; y < nt + 100; y += 10) { ctx.beginPath(); ctx.moveTo(nx - 10, y); ctx.lineTo(nx + 10, y); ctx.stroke(); }
    ctx.fillStyle = '#fff'; rrect(ctx, nx - 12, nt - 5, 24, 13, 5); ctx.fill();
    if (s.pointT > 0) { ctx.fillStyle = 'rgba(255,80,60,' + Math.min(1, s.pointT) * 0.7 + ')'; ctx.beginPath(); ctx.ellipse(sx(s.landX), GROUND_Y + 3, 30 + (1.3 - s.pointT) * 50, 9, 0, 0, 7); ctx.fill(); }
    var b = s.ball, bx = sx(lerp(b.px, b.x, a)), by = sy(lerp(b.py, b.y, a)), br = BR * K;
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(bx, GROUND_Y + 4, br * clamp(1 - (GROUND_Y - by) / 600, 0.35, 1), 7, 0, 0, 7); ctx.fill();
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], ox = sx(lerp(o.px, o.x, a)), oy = sy(lerp(o.py, o.y, a)), r = PHALF * K * 0.9;
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(ox, GROUND_Y + 4, r * clamp(1 - (GROUND_Y - oy - r) / 400, 0.4, 1), 8, 0, 0, 7); ctx.fill();
      if (o.st === 3 || o.st === 4) {
        ctx.save(); ctx.translate(ox, oy + r * 0.45); ctx.rotate(o.dd * (o.st === 4 ? 1.5 : 1.15));
        drawChar(ctx, p, 0, 0, r * 0.95, { face: o.dd, noShadow: true, mouth: 'o' }); ctx.restore();
      } else {
        var sq = o.st ? (o.vy < 0 ? -0.18 : 0.06) : (o.win > 0 ? Math.abs(Math.sin(s.t * 14)) * 0.2 : 0);
        drawChar(ctx, p, ox, oy, r, { face: o.face, squash: sq, noShadow: true, mouth: o.st === 2 ? 'o' : null, happy: o.win > 0 });
        if (o.st === 2) {
          var fa = p ? Math.PI : 0;
          ctx.strokeStyle = 'rgba(255,230,90,0.95)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(ox, oy, r + 16, fa - 1.2, fa + 0.6); ctx.stroke(); ctx.lineCap = 'butt';
        }
      }
    }
    // 모래 먼지
    s.dust.forEach(function (q) { ctx.fillStyle = 'rgba(230,200,140,' + clamp(q.t * 2, 0, 0.9) + ')'; ctx.beginPath(); ctx.arc(sx(q.x), sy(q.y), 5 + (0.7 - q.t) * 6, 0, 7); ctx.fill(); });
    if (b.pw) {
      for (var t = 0; t < s.trail.length; t++) { ctx.fillStyle = 'rgba(255,120,40,' + (t / s.trail.length * 0.5) + ')'; ctx.beginPath(); ctx.arc(sx(s.trail[t][0]), sy(s.trail[t][1]), br * (0.4 + 0.6 * t / s.trail.length), 0, 7); ctx.fill(); }
    }
    ctx.save(); ctx.translate(bx, by); ctx.rotate(b.rot);
    var cols = ['#ffffff', '#ff8a1a', '#ffffff', '#3cb4e6', '#ffffff', '#ffd23f'];
    for (var c = 0; c < 6; c++) { ctx.fillStyle = cols[c]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, br, c * Math.PI / 3, (c + 1) * Math.PI / 3); ctx.fill(); }
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, br, 0, 7); ctx.stroke();
    ctx.restore();
    if (s.hitFx) {
      var hf = s.hitFx, hx = sx(hf.x), hy = sy(hf.y), rr = (0.3 - hf.t) * 260 + 24;
      ctx.strokeStyle = 'rgba(255,240,120,' + hf.t * 3 + ')'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(hx, hy, rr, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,' + hf.t * 3 + ')';
      for (var sp = 0; sp < 8; sp++) { var an2 = sp * Math.PI / 4; ctx.beginPath(); ctx.moveTo(hx + Math.cos(an2) * rr * 0.6, hy + Math.sin(an2) * rr * 0.6); ctx.lineTo(hx + Math.cos(an2 + 0.12) * rr * 1.1, hy + Math.sin(an2 + 0.12) * rr * 1.1); ctx.lineTo(hx + Math.cos(an2 - 0.12) * rr * 1.1, hy + Math.sin(an2 - 0.12) * rr * 1.1); ctx.fill(); }
    }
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
    id: 'volley', name: '배구 대결', sub: '협재 해변에서 한 판', color: '#2bb3c9',
    controls: 'stick', mirror: true, labels: { a: '점프', b: '강타' },
    bands: ['#6ec3f0', '#e6c584'], // 남는 화면 칸 색
    local: { side: true }, // 한 폰 둘이서: 가로 폰 한 화면에 나란히
    help: '좌우로 움직이고 점프(또는 위로 밀기)! 공은 몸에 맞은 자리에 따라 옆으로 튀어요. 공중에서 강타를 누르면 스파이크예요. 강타와 함께 앞·뒤로 밀면 멀리 세게, 아래로 밀면 내리꽂고, 위로 밀면 높이 띄워요. 땅에서 좌우로 밀며 강타를 누르면 몸을 날려 받는데, 그 뒤엔 잠깐 엎드려 있어요. 15점 먼저 내면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
