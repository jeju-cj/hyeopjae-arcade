'use strict';
// 4. 에어하키 — 귤 하키
(function () {
  var L = 24, R = W - 24, T = 92, B = 524, CY = (T + B) / 2, GH = 170, PR = 38, KR = 22, GOAL = 7, MAXV = 1500;
  function create(seed) {
    var s = { seed: seed | 0, t: 0, sc: [0, 0], over: -2, msg: '', flash: 0, wait: 1.2 };
    s.pd = [0, 1].map(function (p) { return { x: p ? R - 110 : L + 110, y: CY, vx: 0, vy: 0 }; });
    s.pk = { x: rnd(s) < 0.5 ? W / 2 - 120 : W / 2 + 120, y: CY, vx: 0, vy: 0 };
    s.trail = [];
    return s;
  }
  function reset(s, toward) {
    s.pk = { x: toward ? W / 2 + 120 : W / 2 - 120, y: CY, vx: 0, vy: 0 };
    s.pd[0].x = L + 110; s.pd[0].y = CY; s.pd[1].x = R - 110; s.pd[1].y = CY;
    s.wait = 1.0;
  }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    s.flash = Math.max(0, s.flash - DT); s.shake = Math.max(0, (s.shake || 0) - DT); s.hitT = Math.max(0, (s.hitT || 0) - DT);
    for (var p = 0; p < 2; p++) {
      var d = s.pd[p], i = inp[p], minX = p ? W / 2 + PR : L + PR, maxX = p ? R - PR : W / 2 - PR;
      var ox = d.x, oy = d.y, nx, ny;
      if (i.tp) { // 손가락 위치로
        var tx = clamp(i.tx, minX, maxX), ty = clamp(i.ty, T + PR, B - PR);
        var ddx = tx - d.x, ddy = ty - d.y, dd = Math.sqrt(ddx * ddx + ddy * ddy), mv = 2400 * DT;
        if (dd > mv) { nx = d.x + ddx / dd * mv; ny = d.y + ddy / dd * mv; } else { nx = tx; ny = ty; }
      } else {
        var len = Math.sqrt(i.dx * i.dx + i.dy * i.dy);
        var ux = len > 1 ? i.dx / len : i.dx, uy = len > 1 ? i.dy / len : i.dy;
        nx = d.x + ux * 620 * DT; ny = d.y + uy * 620 * DT;
      }
      d.x = clamp(nx, minX, maxX); d.y = clamp(ny, T + PR, B - PR);
      d.vx = (d.x - ox) / DT; d.vy = (d.y - oy) / DT;
    }
    if (s.wait > 0) { s.wait -= DT; return; }
    var k = s.pk, sub = 4;
    for (var n = 0; n < sub; n++) {
      var h = DT / sub;
      k.x += k.vx * h; k.y += k.vy * h;
      // 벽 (골문 빼고)
      if (k.y < T + KR) { k.y = T + KR; k.vy = Math.abs(k.vy) * 0.92; ev(s, 'wall'); }
      if (k.y > B - KR) { k.y = B - KR; k.vy = -Math.abs(k.vy) * 0.92; ev(s, 'wall'); }
      var inGoal = Math.abs(k.y - CY) < GH / 2 - KR * 0.3;
      if (k.x < L + KR && !inGoal) { k.x = L + KR; k.vx = Math.abs(k.vx) * 0.92; ev(s, 'wall'); }
      if (k.x > R - KR && !inGoal) { k.x = R - KR; k.vx = -Math.abs(k.vx) * 0.92; ev(s, 'wall'); }
      if (k.x < L - KR || k.x > R + KR) {
        var scorer = k.x < W / 2 ? 1 : 0;
        s.sc[scorer]++; s.flash = 0.6; s.shake = 0.3; s.lastGoal = scorer; ev(s, 'goal');
        if (s.sc[scorer] >= GOAL) { s.over = scorer; s.msg = CHAR[scorer].name + ' 승리!'; ev(s, 'win'); return; }
        reset(s, scorer); return;
      }
      for (var q = 0; q < 2; q++) {
        var d2 = s.pd[q], dx = k.x - d2.x, dy = k.y - d2.y, dd2 = Math.sqrt(dx * dx + dy * dy);
        if (dd2 < PR + KR && dd2 > 0) {
          var ux2 = dx / dd2, uy2 = dy / dd2;
          k.x = d2.x + ux2 * (PR + KR); k.y = d2.y + uy2 * (PR + KR);
          var rvx = k.vx - d2.vx, rvy = k.vy - d2.vy, vn = rvx * ux2 + rvy * uy2;
          if (vn < 0) { k.vx -= 1.9 * vn * ux2; k.vy -= 1.9 * vn * uy2; ev(s, 'puck'); if (-vn > 500) { s.hitT = 0.18; s.hitX = d2.x + ux2 * PR; s.hitY = d2.y + uy2 * PR; } }
          // 채가 공을 벽에 끼우면 밀어냄
          if (k.y < T + KR) k.y = T + KR; if (k.y > B - KR) k.y = B - KR;
        }
      }
      var sp = Math.sqrt(k.vx * k.vx + k.vy * k.vy);
      if (sp > MAXV) { k.vx *= MAXV / sp; k.vy *= MAXV / sp; }
    }
    k.vx *= 0.996; k.vy *= 0.996;
    s.trail.push([k.x, k.y]); if (s.trail.length > 8) s.trail.shift();
  }
  function result(s) { return s.over > -2 && s.overT > 1.2 ? { winner: s.over } : null; }

  function drawWorld(ctx, s, view) {
    ctx.fillStyle = '#1d2b4f'; ctx.fillRect(0, 0, W, H);
    ctx.save(); if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 8 * s.shake / 0.3, Math.cos(s.t * 70) * 5 * s.shake / 0.3);
    // 테이블
    ctx.fillStyle = '#ff9a1f'; rrect(ctx, L - 14, T - 14, R - L + 28, B - T + 28, 30); ctx.fill();
    var g = ctx.createLinearGradient(0, T, 0, B); g.addColorStop(0, '#eaf7ff'); g.addColorStop(1, '#cfe9f8');
    ctx.fillStyle = g; rrect(ctx, L, T, R - L, B - T, 20); ctx.fill();
    ctx.fillStyle = 'rgba(80,140,200,0.12)';
    for (var x = L + 20; x < R; x += 30) for (var y = T + 15; y < B; y += 30) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(232,67,58,0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(W / 2, T); ctx.lineTo(W / 2, B); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, CY, 70, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(58,111,216,0.5)';
    ctx.beginPath(); ctx.arc(L, CY, 110, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(R, CY, 110, Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    // 골문
    ctx.fillStyle = '#16203d';
    ctx.fillRect(L - 14, CY - GH / 2, 16, GH); ctx.fillRect(R - 2, CY - GH / 2, 16, GH);
    if (s.flash > 0) {
      ctx.fillStyle = 'rgba(255,220,80,' + s.flash + ')';
      if (s.lastGoal === 1) ctx.fillRect(L - 14, CY - GH / 2, 30, GH); else ctx.fillRect(R - 16, CY - GH / 2, 30, GH);
    }
    // 퍽 꼬리
    for (var t = 0; t < s.trail.length; t++) { ctx.fillStyle = 'rgba(255,150,40,' + (t / s.trail.length * 0.3) + ')'; ctx.beginPath(); ctx.arc(s.trail[t][0], s.trail[t][1], KR * (t / s.trail.length), 0, 7); ctx.fill(); }
    // 퍽 (귤 단면)
    var k = s.pk;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(k.x + 3, k.y + 5, KR, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(k.x, k.y, KR, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd39a'; ctx.beginPath(); ctx.arc(k.x, k.y, KR - 4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 2;
    for (var a = 0; a < 8; a++) { ctx.beginPath(); ctx.moveTo(k.x, k.y); ctx.lineTo(k.x + Math.cos(a * 0.785) * (KR - 4), k.y + Math.sin(a * 0.785) * (KR - 4)); ctx.stroke(); }
    // 채
    for (var p = 0; p < 2; p++) {
      var d = s.pd[p], c = CHAR[p];
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(d.x + 4, d.y + 6, PR, 0, 7); ctx.fill();
      ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(d.x, d.y, PR, 0, 7); ctx.fill();
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(d.x, d.y, PR - 6, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(upr(view, p)); drawChar(ctx, p, 0, 2, PR * 0.55, { noShadow: true, face: p ? -1 : 1 }); ctx.restore();
    }
    if (s.hitT > 0) { // 세게 맞으면 불꽃
      ctx.strokeStyle = 'rgba(255,230,120,' + s.hitT * 5 + ')'; ctx.lineWidth = 4;
      for (var sp = 0; sp < 6; sp++) { var an = sp * 1.047 + s.hitX; ctx.beginPath(); ctx.moveTo(s.hitX + Math.cos(an) * 10, s.hitY + Math.sin(an) * 10); ctx.lineTo(s.hitX + Math.cos(an) * (16 + (0.18 - s.hitT) * 160), s.hitY + Math.sin(an) * (16 + (0.18 - s.hitT) * 160)); ctx.stroke(); }
    }
    ctx.restore();
  }
  function render(ctx, s, view) {
    if (view.field) { // 한 폰 둘이서: 경기장만, 글자는 따로
      drawWorld(ctx, s, view); scoreHud(ctx, view, s.sc[0], s.sc[1], GOAL + '골 먼저');
      if (s.flash > 0.2 && s.over < -1) banner(ctx, '골!');
      if (s.over > -2) banner(ctx, s.msg);
      return;
    }
    ctx.save();
    if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    drawWorld(ctx, s, view);
    ctx.restore();
    scoreHud(ctx, view, s.sc[0], s.sc[1], GOAL + '골 먼저');
    if (s.flash > 0.2 && s.over < -1) txtOutline(ctx, '골!', W / 2, H / 2, 70, '#ffd24a');
    if (s.over > -2) banner(ctx, s.msg);
  }
  function ai(s, p, mem) {
    var d = s.pd[p], k = s.pk, inp = emptyInput(), home = p ? R - 70 : L + 70, fwd = p ? -1 : 1;
    var slow = Math.abs(k.vx) + Math.abs(k.vy) < 200;
    var mine = p ? k.x > W / 2 - (slow ? 55 : 0) : k.x < W / 2 + (slow ? 55 : 0);
    var tx, ty;
    var comingSoon = (k.vx * fwd < 0);
    if (mine && (!comingSoon || Math.abs(k.vx) < 300)) {
      // 퍽 뒤로 돌아가서 상대 골문 쪽으로 치기
      var goalX = p ? L : R, gx = goalX - k.x, gy = CY + (mem.aimY || 0) - k.y, gl = Math.sqrt(gx * gx + gy * gy) || 1;
      gx /= gl; gy /= gl;
      var ax = k.x - gx * (PR + KR + 12), ay = k.y - gy * (PR + KR + 12);
      var rel = (d.x - k.x) * gx + (d.y - k.y) * gy;
      if (dist(d.x, d.y, ax, ay) < 22 || (rel < -(PR + KR) * 0.6 && dist(d.x, d.y, ax, ay) < 60)) {
        tx = k.x + gx * 70; ty = k.y + gy * 70; mem.strike = true;
      } else if (rel > -(PR + KR) * 0.3) {
        // 퍽 앞에 있으면 옆으로 돌아서
        var side = (d.y - k.y) * gx - (d.x - k.x) * gy >= 0 ? 1 : -1;
        tx = k.x - gx * (PR + KR + 20) - gy * side * (PR + KR + 15); ty = k.y - gy * (PR + KR + 20) + gx * side * (PR + KR + 15);
      } else { tx = ax; ty = ay; }
      if (!mem.aimT || s.t > mem.aimT) { mem.aimT = s.t + 1.5; mem.aimY = (rnd({ seed: (s.t * 911) | 0 }) - 0.5) * 120; }
    } else {
      // 막기: 골문과 퍽 사이
      var t = Math.abs((home - k.x) / (k.vx || 1));
      var py = clamp(k.y + k.vy * Math.min(t, 0.6), T + PR, B - PR);
      tx = home + fwd * 20; ty = lerp(CY, py, 0.75) + Math.sin(s.t * 1.7 + p * 2) * 38;
    }
    inp.tp = true; inp.tx = tx; inp.ty = ty;
    var strike = mem.strike; mem.strike = false;
    // 조금 느리게 (사람처럼)
    var mx = tx - d.x, my = ty - d.y, ml = Math.sqrt(mx * mx + my * my), lim = (mem.lvl || 1) * (strike ? 17 : 7.5);
    if (ml > lim) { inp.tx = d.x + mx / ml * lim; inp.ty = d.y + my / ml * lim; }
    return inp;
  }
  GAMES.push({
    id: 'hockey', music: 'race', name: '에어하키', sub: '귤 퍽을 골문으로', color: '#ff8a1a',
    controls: 'drag', mirror: true, labels: {},
    bands: ['#1d2b4f', '#1d2b4f'], // 남는 화면 칸 색
    local: { bg: '#1d2b4f', shared: true, crop: [L - 100, T - 20, R - L + 200, B - T + 40] },
    help: '손가락으로 내 채를 끌어서 귤 퍽을 쳐요. 상대 골문에 7골 먼저 넣으면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
