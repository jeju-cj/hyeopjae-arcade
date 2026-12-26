'use strict';
// 14. 탁구 — 위에서 내려다본 탁구대. 공이 내 쪽에 한 번 튄 뒤 휘둘러 받아 넘겨요.
// 원작 규칙: 11점 먼저(10:10부터 2점 차), 서브는 2번씩 번갈아(10:10부터 1번씩), 내 쪽에 튀기 전에 치면 안 됨,
// 한쪽에 두 번 튀거나 밖으로 나가면 점수. 휘두르는 순간이 맞을수록 세게, 공이 높을 때 강타.
(function () {
  var TX0 = 150, TX1 = W - 150, TY0 = 150, TY1 = 450, NX = W / 2, NETH = 16, G = 650, REACH = 52, SWING = 0.24, WIN = 11;
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', sc: [0, 0], server: 0, serves: 0, pt: 0, rally: 0, start: 1.6, fx: [], shake: 0 };
    s.pl = [0, 1].map(function (p) { return { x: p ? TX1 + 60 : TX0 - 60, y: (TY0 + TY1) / 2, sw: 0, swDir: 0, cd: 0, face: p ? -1 : 1, aimY: 0 }; });
    newPoint(s);
    return s;
  }
  function newPoint(s) {
    var sv = s.server, o = s.pl[sv];
    s.ball = { x: o.x + (sv ? -30 : 30), y: o.y, z: 30, vx: 0, vy: 0, vz: 0, last: sv, bounce: -1, bn: 0, live: false, serve: true, pw: 0 };
    s.wait = 0.9; s.trail = [];
  }
  function sideOf(x) { return x < NX ? 0 : 1; }
  // 목표 지점에 떨어지도록 속도 계산 (네트 넘게)
  function shoot(s, p, tx, ty, speed) {
    var b = s.ball, dx = tx - b.x, dy = ty - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1, T = d / speed;
    b.vx = dx / T; b.vy = dy / T; b.vz = (0 - b.z + 0.5 * G * T * T) / T;
    // 네트를 넘는지 확인하고 모자라면 띄움
    var tn = (NX - b.x) / b.vx;
    if (tn > 0 && tn < T) { var zn = b.z + b.vz * tn - 0.5 * G * tn * tn; if (zn < NETH + 8) b.vz += (NETH + 10 - zn) / tn; }
    b.last = p; b.bounce = -1; b.bn = 0; b.live = true;
  }
  function point(s, winner, why) {
    if (s.pt > 0) return;
    s.sc[winner]++; s.pt = 1.4; s.ptMsg = why; s.lastWin = winner; s.rally = 0; ev(s, 'score');
    var a = s.sc[0], c = s.sc[1];
    if ((a >= WIN || c >= WIN) && Math.abs(a - c) >= 2) { s.over = a > c ? 0 : 1; s.msg = CHAR[s.over].name + ' 승리!'; ev(s, 'win'); }
  }
  function step(s, inp) {
    s.t += DT; s.shake = Math.max(0, s.shake - DT);
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.start > 0) { s.start -= DT; pressed(s, 0, inp[0], 'a'); pressed(s, 1, inp[1], 'a'); return; }
    var b = s.ball;
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p], len = Math.sqrt(i.dx * i.dx + i.dy * i.dy), ux = len > 1 ? i.dx / len : i.dx, uy = len > 1 ? i.dy / len : i.dy;
      var spd = o.sw > 0 ? 200 : 380;
      o.x = clamp(o.x + ux * spd * DT, p ? NX + 120 : 30, p ? W - 30 : NX - 120); o.y = clamp(o.y + uy * spd * DT, 80, H - 30);
      o.cd = Math.max(0, o.cd - DT);
      if (pressed(s, p, i, 'a') && o.cd <= 0) { o.sw = SWING; o.cd = 0.38; o.aimY = uy; o.aimX = ux * (p ? -1 : 1); ev(s, 'throw'); }
      if (o.sw > 0) o.sw -= DT;
    }
    if (s.pt > 0) { s.pt -= DT; b.x += b.vx * DT * 0.4; b.y += b.vy * DT * 0.4; if (s.pt <= 0 && s.over < -1) { s.serves++; var deuce = s.sc[0] >= 10 && s.sc[1] >= 10; if (deuce || s.serves >= 2) { s.serves = 0; s.server = 1 - s.server; } newPoint(s); } return; }
    if (s.wait > 0) { // 서브 준비: 서버 옆에 공
      var sv = s.pl[s.server]; b.x = sv.x + (s.server ? -30 : 30); b.y = sv.y; b.z = 30 + Math.abs(Math.sin(s.t * 5)) * 20;
      s.wait -= DT; if (s.wait > 0) return;
    }
    if (b.serve && !b.live) { // 서브: 내 쪽에 한 번 튀고 상대 쪽으로 (휘두르면 바로, 아니면 잠시 뒤 자동)
      var svp = s.pl[s.server];
      if (svp.sw > SWING - 0.02 || (s.server === s.server && (s.serveT = (s.serveT || 0) + DT) > 2.2)) {
        s.serveT = 0;
        var aim = clamp(b.y + (svp.aimY || 0) * 110, TY0 + 30, TY1 - 30);
        // 내 쪽 반에 떨어뜨리고 튀어서 넘어가게: 짧게 내 쪽 목표
        var tx = s.server ? NX + 110 : NX - 110;
        shoot(s, s.server, tx, (b.y + aim) / 2, 360); b.serve = true; b.serveStage = 0;
        ev(s, 'hit');
      } else return;
    }
    // 공 움직임
    var sub = 3;
    for (var n = 0; n < sub; n++) {
      var h = DT / sub;
      var px = b.x;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h; b.vz -= G * h;
      // 네트
      if ((px - NX) * (b.x - NX) <= 0 && b.z < NETH && b.y > TY0 - 6 && b.y < TY1 + 6) { b.vx *= -0.2; b.vy *= 0.3; b.x = NX + (px < NX ? -4 : 4); point(s, 1 - b.last, '네트!'); ev(s, 'wall'); return; }
      if (b.z <= 0) {
        var on = b.x >= TX0 && b.x <= TX1 && b.y >= TY0 && b.y <= TY1;
        if (!on) { // 바닥
          if (b.bounce === 1 - b.last && b.bn >= 1) point(s, b.last, '못 받았어요'); else point(s, 1 - b.last, '밖으로!');
          b.z = 0; b.vz = 0; return;
        }
        b.z = 0; b.vz = -b.vz * 0.82; var sd = sideOf(b.x);
        s.fx.push({ k: 'bn', x: b.x, y: b.y, t: 0.3 }); ev(s, 'puck');
        if (b.serve && b.serveStage === 0) { // 서브 첫 튐은 내 쪽이어야
          if (sd !== b.last) { point(s, 1 - b.last, '서브 실수'); return; }
          b.serveStage = 1;
          // 튀고 나서 상대 쪽 깊은 곳으로
          var tgt = clamp(b.y + b.vy * 0.4, TY0 + 25, TY1 - 25), oth = b.last ? TX0 + 90 : TX1 - 90, keepZ = b.z;
          shoot(s, b.last, oth, tgt, 430); b.z = keepZ; b.bounce = -1; b.bn = 0; b.serve = true; b.serveStage = 1;
          continue;
        }
        if (sd === b.last) { point(s, 1 - b.last, '내 쪽에 튐'); return; }
        if (b.bounce === sd) b.bn++; else { b.bounce = sd; b.bn = 1; }
        if (b.bn >= 2) { point(s, b.last, '두 번 튐'); return; }
        if (b.serve) b.serve = false;
      }
    }
    // 휘두르기: 공이 내 쪽에 한 번 튄 뒤, 닿을 거리에서
    var rcv = 1 - b.last, o2 = s.pl[rcv];
    if (b.live && b.bounce === rcv && b.bn === 1 && o2.sw > 0) {
      var dd = Math.sqrt((b.x - o2.x) * (b.x - o2.x) + (b.y - o2.y) * (b.y - o2.y));
      var reach = REACH + 8 - (b.pw ? 14 : 0) - Math.min(10, Math.max(0, Math.abs(b.vx) - 560) * 0.05); // 빠른 공·강타는 받기 어려움
      if (dd < reach && b.z < 90) {
        var tm = Math.abs(o2.sw - SWING * 0.55) / (SWING * 0.55); // 0이면 딱 맞음
        var good = tm < 0.35, high = b.z > 38;
        var speed = (good ? 560 : 440) + (high && good ? 260 : 0) + Math.min(120, s.rally * 8);
        var depth = o2.aimX > 0.4 ? 0.45 : o2.aimX < -0.4 ? 0.92 : 0.75; // 앞으로 밀면 짧게, 뒤로 당기면 깊게
        var rr = rnd(s);
        if (!good) depth += (rr - 0.35) * 0.5 * tm; // 타이밍이 어긋나면 길게 나가거나 짧아짐
        if (depth > 0.97 && good) depth = 0.95;
        var tx2 = rcv ? NX - (NX - TX0) * depth : NX + (TX1 - NX) * depth;
        var ty2 = clamp((TY0 + TY1) / 2 + o2.aimY * 130 + (b.y - (TY0 + TY1) / 2) * 0.3, TY0 + 18, TY1 - 18) + (good ? 0 : (tm - 0.35) * 110 * (rr > 0.5 ? 1 : -1));
        b.z = Math.max(b.z, 18);
        shoot(s, rcv, tx2, ty2, speed); b.pw = high && good ? 1 : 0; s.rally++; o2.sw = 0;
        if (b.pw) { s.shake = 0.15; s.fx.push({ k: 'smash', x: b.x, y: b.y - b.z * 0.6, t: 0.3 }); ev(s, 'spike'); impact(s, b.x, b.y - b.z * 0.6, 1.3, '#ff9a2a'); } else { ev(s, good ? 'hit' : 'puck'); impact(s, b.x, b.y - b.z * 0.6, good ? 0.8 : 0.5); }
        if (good) s.fx.push({ k: 'txt', x: o2.x, y: o2.y - 60, t: 0.6, txt: b.pw ? '강타!' : '좋아요' });
      }
    }
    s.trail.push([b.x, b.y - b.z * 0.6]); if (s.trail.length > 6) s.trail.shift();
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var U = 4;
  function bg(c, w, h) {
    c.fillStyle = '#3b2f4a'; c.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 4) for (var x = (y / 4) % 2 * 4; x < w; x += 8) { c.fillStyle = '#433653'; c.fillRect(x, y, 4, 4); }
    var x0 = TX0 / U, x1 = TX1 / U, y0 = TY0 / U, y1 = TY1 / U;
    c.fillStyle = '#1d2433'; c.fillRect(x0 + 2, y1, x1 - x0, 4); // 그림자
    c.fillStyle = '#2c7fb8'; c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.fillStyle = '#3990cc'; c.fillRect(x0, y0, x1 - x0, 2);
    c.fillStyle = '#ffffff'; c.fillRect(x0, y0, x1 - x0, 1); c.fillRect(x0, y1 - 1, x1 - x0, 1); c.fillRect(x0, y0, 1, y1 - y0); c.fillRect(x1 - 1, y0, 1, y1 - y0);
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x0, (y0 + y1) / 2, x1 - x0, 1);
    c.fillStyle = '#5a4a3a'; c.fillRect(x0 + 6, y1, 2, 6); c.fillRect(x1 - 8, y1, 2, 6);
  }
  var BALLC = null;
  function ballSpr() { if (!BALLC) { var g = new PIX.Grid(6, 6); g.ell(3, 3, 2.8, 2.8, function (x, y, nx, ny) { return nx > 0.2 && ny > 0.2 ? '#ffd29a' : '#ffffff'; }); g.outline('#c26a1a'); BALLC = g.toCanvas(); } return BALLC; }
  function render(ctx, s, view) {
    ctx.save(); if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 5, 0);
    if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    PIX.blit(ctx, PIX.lowres('pongbg', W, H, U, bg), 0, 0, W, H);
    // 선수 (위에 있는 사람부터)
    [0, 1].sort(function (a, c) { return s.pl[a].y - s.pl[c].y; }).forEach(function (p) {
      var o = s.pl[p];
      var an = s.pt > 0 ? (s.lastWin === p ? 'win' : 'hurt') : o.sw > 0 ? 'swing' : 'idle';
      drawChar(ctx, p, o.x, o.y - 10, 24, { face: p ? -1 : 1, anim: an, frame: an === 'swing' ? (o.sw > SWING * 0.55 ? 0 : 1) : null, t: s.t, phase: p * 0.5 });
      // 라켓
      var rx = o.x + (p ? -1 : 1) * (o.sw > 0 ? 30 : 22), ry = o.y - (o.sw > SWING * 0.55 ? 26 : 6);
      ctx.fillStyle = '#c8a066'; ctx.fillRect(Math.round(rx - 2), Math.round(ry + 6), 4, 12);
      ctx.fillStyle = p ? '#2f6fd8' : '#e8433a'; ctx.fillRect(Math.round(rx - 9), Math.round(ry - 9), 18, 16); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(Math.round(rx - 9), Math.round(ry - 9), 18, 4);
      if (o.sw > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, o.y - 10, REACH, 0, 7); ctx.stroke(); }
    });
    // 네트
    ctx.fillStyle = '#e8eef6'; ctx.fillRect(NX - 3, TY0 - 18, 6, TY1 - TY0 + 30);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (var y = TY0 - 18; y < TY1 + 12; y += 8) ctx.fillRect(NX - 8, y, 16, 2);
    ctx.fillStyle = '#9aa8b8'; ctx.fillRect(NX - 5, TY0 - 26, 10, 8); ctx.fillRect(NX - 5, TY1 + 10, 10, 8);
    // 공
    var b = s.ball;
    s.fx.forEach(function (f) { if (f.k === 'bn') { ctx.fillStyle = 'rgba(255,255,255,' + f.t * 2 + ')'; var r = (0.3 - f.t) * 60 + 6; ctx.fillRect(Math.round(f.x - r), Math.round(f.y), r * 2, 2); } });
    var shw = Math.max(4, 10 - b.z * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(b.x - shw / 2), Math.round(b.y - 2), shw, 4);
    if (b.pw) s.trail.forEach(function (tq, i) { ctx.fillStyle = 'rgba(255,140,40,' + (i / s.trail.length * 0.6) + ')'; ctx.fillRect(Math.round(tq[0] - 4), Math.round(tq[1] - 4), 8, 8); });
    var bs2 = 18 + Math.min(10, b.z * 0.08);
    PIX.blit(ctx, ballSpr(), Math.round(b.x - bs2 / 2), Math.round(b.y - b.z * 0.6 - bs2 / 2), bs2, bs2);
    s.fx.forEach(function (f) { if (f.k === 'smash') { ctx.fillStyle = 'rgba(255,230,120,' + f.t * 3 + ')'; for (var k = 0; k < 8; k++) { var a = k * 0.785, r = (0.3 - f.t) * 200 + 10; ctx.fillRect(Math.round(f.x + Math.cos(a) * r), Math.round(f.y + Math.sin(a) * r), 8, 8); } } });
    drawImpacts(ctx, s);
    ctx.restore();
    s.fx.forEach(function (f) { if (f.k === 'txt') { var x = view.mirror ? W - f.x : f.x; txtOutline(ctx, f.txt, x, f.y - (0.6 - f.t) * 30, 18, '#ffe08a'); } });
    scoreHud(ctx, view, s.sc[0], s.sc[1], (s.sc[0] >= 10 && s.sc[1] >= 10 ? '듀스 · 2점 차' : WIN + '점 먼저') + ' · 서브 ' + CHAR[s.server].name);
    if (s.pt > 0 && s.over < -1) txtOutline(ctx, s.ptMsg, W / 2, H - 50, 26, '#ffe08a');
    if (s.start > 0 && s.over < -1) banner(ctx, '탁구', '내 쪽에 한 번 튄 공을 휘둘러 받아요. 공이 높을 때 맞추면 강타!');
    if (s.over > -2) banner(ctx, s.msg, s.sc[0] + ' : ' + s.sc[1]);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var o = s.pl[p], b = s.ball, inp = emptyInput(); mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.over > -2) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    var tx = p ? TX1 + 60 : TX0 - 60, ty = (TY0 + TY1) / 2;
    var seed = (s.rally * 37 + s.sc[0] * 11 + s.sc[1] * 7 + p * 3 + s.seed) | 0;
    if (b.live && b.last !== p) {
      // 공이 내 쪽으로: 한 번 튄 뒤 지나갈 곳 예측
      var sim = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }, bounced = b.bounce === p, best = null;
      for (var k = 0; k < 120; k++) {
        sim.x += sim.vx / 60; sim.y += sim.vy / 60; sim.z += sim.vz / 60; sim.vz -= G / 60;
        if (sim.z <= 0) { if (bounced) break; bounced = true; sim.z = 0; sim.vz = -sim.vz * 0.82; }
        if (bounced && sim.z < 70 && ((p && sim.x > TX1 - 40) || (!p && sim.x < TX0 + 40))) { best = { x: sim.x, y: sim.y, k: k }; if (sim.z > 20) break; }
      }
      var err = (rnd({ seed: seed }) - 0.5) * [70, 36, 14][L];
      if (best) { tx = best.x + (p ? 18 : -18); ty = best.y + err; mem.hitK = best.k; }
      var d = Math.sqrt((b.x - o.x) * (b.x - o.x) + (b.y - o.y) * (b.y - o.y));
      var lead = [0.06, 0.1, 0.12][L] + (rnd({ seed: seed + 1 }) - 0.5) * [0.34, 0.2, 0.1][L];
      if (b.bounce === p && b.bn === 1 && d < REACH + Math.abs(b.vx) * lead && o.cd <= 0 && b.z < 90) {
        mem.an++; inp.an = mem.an;
        // 상대가 없는 쪽으로 겨누기
        var op = s.pl[1 - p];
        inp.dy = L === 0 ? (rnd({ seed: seed + 2 }) - 0.5) * 2 : (op.y < (TY0 + TY1) / 2 ? 0.9 : -0.9) * (rnd({ seed: seed + 3 }) < [0.3, 0.6, 0.85][L] ? 1 : 0);
        inp.dx = rnd({ seed: seed + 4 }) < 0.2 ? (p ? -0.8 : 0.8) : 0;
        return inp;
      }
    } else if (s.wait <= 0 && b.serve && !b.live && s.server === p) {
      mem.an++; inp.an = mem.an; inp.dy = (rnd({ seed: seed + 9 }) - 0.5) * 2; return inp;
    }
    var dx = tx - o.x, dy = ty - o.y, dd = Math.sqrt(dx * dx + dy * dy);
    var spdK = [0.75, 0.9, 1][L];
    if (dd > 6) { inp.dx = dx / dd * spdK; inp.dy = dy / dd * spdK; }
    return inp;
  }

  GAMES.push({
    id: 'pong', music: 'beach', name: '탁구', sub: '튄 공을 휘둘러 받아넘기기', color: '#2c7fb8',
    controls: 'stick', mirror: true, labels: { a: '휘두르기', b: '' },
    bands: ['#3b2f4a', '#3b2f4a'],
    local: { side: true },
    shakeOn: { spike: 4 },
    help: '스틱으로 움직이고, 공이 내 쪽 탁구대에 한 번 튄 뒤 가까이 오면 휘두르기! 휘두를 때 스틱을 위·아래로 밀면 그쪽으로, 앞으로 밀면 짧게, 뒤로 당기면 깊게 보내요. 딱 맞는 순간에 치면 세게, 공이 높이 떴을 때 맞추면 강타. 내 쪽에 튀기 전에 치거나, 한쪽에 두 번 튀거나, 밖으로 나가면 점수를 잃어요. 서브는 휘두르기로(2번씩 번갈아). 11점 먼저, 10:10부터는 2점 차로 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
