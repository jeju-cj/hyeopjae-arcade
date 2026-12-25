'use strict';
// 1. 배구 대결 — 협재 해변 배구
(function () {
  var GROUND = 468, NETX = W / 2, NETTOP = 318, NETW = 10;
  var PR = 40, BR = 24, GOAL = 7;
  var GRAV_P = 2000, GRAV_B = 820, JUMP = 760, SPEED = 340;

  function newPlayer(p) {
    return { x: p ? W * 0.75 : W * 0.25, y: GROUND - PR, vx: 0, vy: 0, air: false, dive: 0, diveDir: 0, cd: 0, spike: 0, face: p ? -1 : 1 };
  }
  function serve(s, who) {
    s.ball = { x: who ? W * 0.75 : W * 0.25, y: 140, vx: 0, vy: 0, spin: 0 };
    s.wait = 1.0; s.server = who;
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, sc: [0, 0], pl: [newPlayer(0), newPlayer(1)], trail: [], flash: 0, over: -2, msg: '' };
    serve(s, rnd(s) < 0.5 ? 0 : 1);
    s.wait = 1.6;
    return s;
  }
  function stepPlayer(s, p, inp) {
    var o = s.pl[p], minX = p ? NETX + NETW / 2 + PR * 0.7 : PR * 0.7, maxX = p ? W - PR * 0.7 : NETX - NETW / 2 - PR * 0.7;
    var jumpP = pressed(s, p, inp, 'a'), hitP = pressed(s, p, inp, 'b');
    o.cd = Math.max(0, o.cd - DT); o.spike = Math.max(0, o.spike - DT);
    if (o.dive > 0) {
      o.dive -= DT; o.vx = o.diveDir * 620 * (o.dive / 0.4 + 0.3);
    } else {
      var mx = Math.abs(inp.dx) > 0.25 ? sign(inp.dx) : 0;
      o.vx = mx * SPEED;
      if (mx) o.face = mx;
      if (jumpP && !o.air) { o.vy = -JUMP; o.air = true; ev(s, 'jump'); }
      if (hitP) {
        if (o.air) { o.spike = 0.22; }
        else if (mx) { o.dive = 0.4; o.diveDir = mx; ev(s, 'jump'); }
        else { o.spike = 0.15; }
      }
    }
    o.vy += GRAV_P * DT;
    o.x += o.vx * DT; o.y += o.vy * DT;
    if (o.y >= GROUND - PR) { o.y = GROUND - PR; o.vy = 0; o.air = false; }
    o.x = clamp(o.x, minX, maxX);
  }
  function hitBall(s, p) {
    var o = s.pl[p], b = s.ball;
    if (o.cd > 0) return;
    var low = o.dive > 0;
    var cx = o.x, cy = low ? o.y + PR * 0.4 : o.y - PR * 0.15, rr = low ? PR * 0.9 : PR;
    var dx = b.x - cx, dy = b.y - cy, d = Math.sqrt(dx * dx + dy * dy);
    if (d > rr + BR || d === 0) return;
    var nx = dx / d, ny = dy / d, fwd = p ? -1 : 1;
    b.x = cx + nx * (rr + BR + 1); b.y = cy + ny * (rr + BR + 1);
    o.cd = 0.12;
    if (o.spike > 0 && o.air) {
      // 강타: 상대 코트로 아래쪽 대각선
      var dyIn = s._inp[p].dy;
      b.vx = fwd * 980; b.vy = dyIn < -0.3 ? -260 : dyIn > 0.3 ? 620 : 260;
      if (s._inp[p].dx * fwd < -0.3) b.vx = fwd * 640;
      s.flash = 0.18; o.spike = 0; ev(s, 'spike');
      s.trail = [];
    } else {
      var sp = Math.max(560, Math.sqrt(b.vx * b.vx + b.vy * b.vy) * 0.85);
      b.vx = nx * sp + o.vx * 0.35; b.vy = Math.min(ny * sp + o.vy * 0.3, -420);
      if (low) { b.vy = -720; b.vx = fwd * 120 + nx * 160; }
      // 항상 너무 옆으로만 가지 않게
      b.vx = clamp(b.vx, -760, 760);
      ev(s, 'hit');
    }
  }
  function step(s, inp) {
    s._inp = inp;
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    stepPlayer(s, 0, inp[0]); stepPlayer(s, 1, inp[1]);
    s.flash = Math.max(0, s.flash - DT);
    if (s.wait > 0) { s.wait -= DT; s.ball.x = s.server ? W * 0.75 : W * 0.25; s.ball.y = 140; return; }
    var b = s.ball;
    b.vy += GRAV_B * DT;
    b.x += b.vx * DT; b.y += b.vy * DT;
    b.spin += b.vx * DT * 0.02;
    // 벽
    if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.9; ev(s, 'wall'); }
    if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * 0.9; ev(s, 'wall'); }
    if (b.y < -300) { b.y = -300; b.vy = Math.abs(b.vy); }
    // 네트
    var nl = NETX - NETW / 2, nr = NETX + NETW / 2;
    if (b.y + BR > NETTOP && b.x + BR > nl && b.x - BR < nr) {
      if (b.y < NETTOP && Math.abs(b.x - NETX) < NETW / 2 + BR * 0.5) { b.y = NETTOP - BR; b.vy = -Math.abs(b.vy) * 0.7; }
      else if (b.x < NETX) { b.x = nl - BR; b.vx = -Math.abs(b.vx) * 0.7; }
      else { b.x = nr + BR; b.vx = Math.abs(b.vx) * 0.7; }
      ev(s, 'wall');
    }
    hitBall(s, 0); hitBall(s, 1);
    s.trail.push([b.x, b.y]); if (s.trail.length > 10) s.trail.shift();
    // 바닥
    if (b.y + BR >= GROUND) {
      var winner = b.x < NETX ? 1 : 0;
      s.sc[winner]++;
      s.landX = b.x; s.landT = 0.6;
      ev(s, 'score');
      if (s.sc[winner] >= GOAL) { s.over = winner; s.msg = CHAR[winner].name + ' 승리!'; ev(s, 'win'); }
      else serve(s, winner);
      s.pl = [newPlayer(0), newPlayer(1)].map(function (n, i) { n.cd = 0; n.face = s.pl[i].face; return n; });
    }
    if (s.landT > 0) s.landT -= DT;
  }
  function result(s) { return s.over > -2 && s.overT > 1.2 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function drawWorld(ctx, s) {
    // 하늘·바다·비양도
    var g = ctx.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, '#7ec8f2'); g.addColorStop(0.55, '#c8ecff'); g.addColorStop(0.56, '#2bb3c9'); g.addColorStop(1, '#5fd6d8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, GROUND);
    ctx.fillStyle = '#3e8a74';
    ctx.beginPath(); ctx.moveTo(620, 298); ctx.quadraticCurveTo(700, 240, 760, 262); ctx.quadraticCurveTo(800, 250, 860, 298); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    [[120, 80, 1], [430, 50, 0.8], [800, 110, 1.2]].forEach(function (c) {
      ctx.beginPath(); ctx.ellipse(c[0], c[1], 50 * c[2], 16 * c[2], 0, 0, 7); ctx.ellipse(c[0] + 30 * c[2], c[1] - 8, 30 * c[2], 14 * c[2], 0, 0, 7); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    for (var i = 0; i < 5; i++) { var yy = 320 + i * 30, off = (s.t * 30 + i * 70) % 120; ctx.beginPath(); for (var x = -120 + off; x < W; x += 120) { ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 30, yy - 6, x + 60, yy); } ctx.stroke(); }
    // 모래
    var sg = ctx.createLinearGradient(0, GROUND - 20, 0, H);
    sg.addColorStop(0, '#f6e3b4'); sg.addColorStop(1, '#e9c98a');
    ctx.fillStyle = sg; ctx.fillRect(0, GROUND - 6, W, H - GROUND + 6);
    ctx.fillStyle = 'rgba(180,140,80,0.25)';
    for (var k = 0; k < 40; k++) { ctx.fillRect((k * 97) % W, GROUND + 10 + (k * 37) % 60, 3, 2); }
    // 네트
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(NETX - 4, NETTOP - 8, 8, GROUND - NETTOP + 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(NETX - NETW / 2, NETTOP - 8, NETW, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    for (var y = NETTOP + 8; y < GROUND; y += 12) { ctx.beginPath(); ctx.moveTo(NETX - NETW / 2, y); ctx.lineTo(NETX + NETW / 2, y); ctx.stroke(); }
    // 공 착지 표시
    if (s.landT > 0) { ctx.fillStyle = 'rgba(255,80,60,' + s.landT + ')'; ctx.beginPath(); ctx.ellipse(s.landX, GROUND + 4, 40 * (1.6 - s.landT), 10, 0, 0, 7); ctx.fill(); }
    // 공 그림자
    var b = s.ball;
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(b.x, GROUND + 4, BR * clamp(1 - (GROUND - b.y) / 600, 0.3, 1), 6, 0, 0, 7); ctx.fill();
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p];
      var sq = o.air ? -0.15 : 0, rot = 0;
      if (o.dive > 0) { ctx.save(); ctx.translate(o.x, o.y + PR * 0.35); ctx.rotate(o.diveDir * 1.1); drawChar(ctx, p, 0, 0, PR * 0.95, { face: o.diveDir, noShadow: true }); ctx.restore(); }
      else drawChar(ctx, p, o.x, o.y, PR, { face: o.face, squash: sq, mouth: o.spike > 0 ? 'o' : null });
      if (o.spike > 0 && o.air) { ctx.strokeStyle = 'rgba(255,240,120,0.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(o.x, o.y, PR + 12, 0, 7); ctx.stroke(); }
      void rot;
    }
    // 공 꼬리
    if (s.flash > 0 || Math.abs(b.vx) > 800) {
      for (var t = 0; t < s.trail.length; t++) { ctx.fillStyle = 'rgba(255,200,60,' + (t / s.trail.length * 0.5) + ')'; ctx.beginPath(); ctx.arc(s.trail[t][0], s.trail[t][1], BR * t / s.trail.length, 0, 7); ctx.fill(); }
    }
    // 공 (귤 무늬 비치볼)
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin);
    var cols = ['#ffffff', '#ff8a1a', '#ffffff', '#3cb4e6', '#ffffff', '#ffd23f'];
    for (var c = 0; c < 6; c++) { ctx.fillStyle = cols[c]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, BR, c * Math.PI / 3, (c + 1) * Math.PI / 3); ctx.fill(); }
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, BR, 0, 7); ctx.stroke();
    ctx.restore();
    if (s.wait > 0 && s.over < -1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x, b.y + BR + 4); ctx.lineTo(b.x, GROUND - 2 * PR - 10); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  function render(ctx, s, view) {
    ctx.save();
    if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    drawWorld(ctx, s);
    ctx.restore();
    scoreHud(ctx, view, s.sc[0], s.sc[1], GOAL + '점 먼저');
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  function predictLand(s, side) {
    var b = s.ball, x = b.x, y = b.y, vx = b.vx, vy = b.vy;
    for (var i = 0; i < 240; i++) {
      vy += GRAV_B * DT; x += vx * DT; y += vy * DT;
      if (x < BR) { x = BR; vx = Math.abs(vx); } if (x > W - BR) { x = W - BR; vx = -Math.abs(vx); }
      if (y > GROUND - 2 * PR - 10 && (side ? x > NETX : x < NETX)) return { x: x, t: i * DT };
      if (y > GROUND - BR) return { x: x, t: i * DT };
    }
    return { x: x, t: 4 };
  }
  function ai(s, p, mem) {
    var o = s.pl[p], b = s.ball, fwd = p ? -1 : 1, inp = emptyInput();
    mem.an = mem.an || 0; mem.bn = mem.bn || 0;
    mem.react = (mem.react || 0) - DT;
    var mySide = p ? b.x > NETX : b.x < NETX;
    var target;
    if (s.wait > 0) target = (p ? W * 0.75 : W * 0.25) - fwd * 25;
    else {
      var land = predictLand(s, p);
      var onMine = p ? land.x > NETX : land.x < NETX;
      target = onMine ? land.x - fwd * 18 : (p ? W * 0.72 : W * 0.28);
      if (mem.err === undefined || mem.react < 0) { mem.err = (rnd({ seed: (s.t * 1000) | 0 }) - 0.5) * 40; mem.react = 0.5; }
      target += mem.err;
    }
    var d = target - o.x;
    inp.dx = Math.abs(d) > 10 ? sign(d) : 0;
    var bx = b.x - o.x, by = o.y - b.y;
    if (mySide && s.wait <= 0 && Math.abs(bx) < 90 && by > 40 && by < 260 && b.vy > -200 && !o.air) { mem.an++; }
    if (o.air && Math.abs(bx) < 70 && Math.abs(b.y - o.y) < 90) { mem.bn++; inp.dy = rnd({ seed: (s.t * 777) | 0 }) < 0.5 ? 1 : 0; }
    // 멀리 낮게 떨어지면 다이빙
    if (mySide && !o.air && Math.abs(bx) > 120 && Math.abs(bx) < 220 && b.y > GROUND - 150 && b.vy > 0 && o.dive <= 0) { mem.bn++; inp.dx = sign(bx); }
    inp.an = mem.an; inp.bn = mem.bn;
    return inp;
  }

  GAMES.push({
    id: 'volley', name: '배구 대결', sub: '협재 해변에서 한 판', color: '#2bb3c9',
    controls: 'stick', mirror: true, labels: { a: '점프', b: '강타' },
    help: '좌우로 움직이고 점프! 공중에서 강타를 누르면 스파이크, 땅에서 방향과 함께 누르면 몸을 날려 받아요. 7점 먼저 내면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
