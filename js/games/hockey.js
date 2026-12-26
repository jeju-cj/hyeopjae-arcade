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
        s.sc[scorer]++; s.flash = 0.6; s.shake = 0.3; s.lastGoal = scorer; ev(s, 'goal'); impact(s, k.x, k.y, 2.2, '#ff7a5a');
        if (s.sc[scorer] >= GOAL) { s.over = scorer; s.msg = CHAR[scorer].name + ' 승리!'; ev(s, 'win'); return; }
        reset(s, scorer); return;
      }
      for (var q = 0; q < 2; q++) {
        var d2 = s.pd[q], dx = k.x - d2.x, dy = k.y - d2.y, dd2 = Math.sqrt(dx * dx + dy * dy);
        if (dd2 < PR + KR && dd2 > 0) {
          var ux2 = dx / dd2, uy2 = dy / dd2;
          k.x = d2.x + ux2 * (PR + KR); k.y = d2.y + uy2 * (PR + KR);
          var rvx = k.vx - d2.vx, rvy = k.vy - d2.vy, vn = rvx * ux2 + rvy * uy2;
          if (vn < 0) { k.vx -= 1.9 * vn * ux2; k.vy -= 1.9 * vn * uy2; ev(s, -vn > 500 ? 'hit' : 'puck'); impact(s, d2.x + ux2 * PR, d2.y + uy2 * PR, -vn > 500 ? 1.1 : 0.5); if (-vn > 500) { s.hitT = 0.18; s.hitX = d2.x + ux2 * PR; s.hitY = d2.y + uy2 * PR; } }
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

  var U = 4, HS = {};
  function hs(key, w, h, fn) { if (!HS[key]) { var g = new PIX.Grid(w, h); fn(g); HS[key] = g.toCanvas(); } return HS[key]; }
  function rinkPainter(c, w, h) { // 에어하키 판 (1/4 크기)
    var l = Math.round(L / U), t = Math.round(T / U), r = Math.round(R / U), b = Math.round(B / U), cx = Math.round(W / 2 / U), cy = Math.round(CY / U);
    c.fillStyle = '#1d2b4f'; c.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 2) for (var x = (y / 2) % 2; x < w; x += 2) { c.fillStyle = '#22325a'; c.fillRect(x, y, 1, 1); }
    c.fillStyle = '#c86a10'; c.fillRect(l - 4, t - 4, r - l + 8, b - t + 8); c.fillStyle = '#ff9a1f'; c.fillRect(l - 4, t - 4, r - l + 8, 2); c.fillRect(l - 4, t - 4, 2, b - t + 8);
    c.fillStyle = '#e8432f'; c.fillRect(l - 3, t - 3, 1, 1); c.fillRect(r + 2, b + 2, 1, 1);
    for (var y2 = t; y2 < b; y2++) { c.fillStyle = y2 < t + (b - t) * 0.5 ? '#eaf6ff' : '#dcf0fb'; c.fillRect(l, y2, r - l, 1); }
    for (var y3 = t + 3; y3 < b; y3 += 6) for (var x3 = l + 4; x3 < r; x3 += 7) { c.fillStyle = '#b9d9ee'; c.fillRect(x3, y3, 1, 1); }
    c.fillStyle = '#ef7a72'; c.fillRect(cx, t, 1, b - t);
    for (var a = 0; a < 64; a++) { var an = a / 64 * Math.PI * 2; c.fillRect(Math.round(cx + Math.cos(an) * 17), Math.round(cy + Math.sin(an) * 17), 1, 1); }
    c.fillStyle = '#7f9fe0';
    for (var a2 = 0; a2 < 48; a2++) { var an2 = -Math.PI / 2 + a2 / 47 * Math.PI; c.fillRect(Math.round(l + Math.cos(an2) * 27), Math.round(cy + Math.sin(an2) * 27), 1, 1); c.fillRect(Math.round(r - Math.cos(an2) * 27), Math.round(cy + Math.sin(an2) * 27), 1, 1); }
    c.fillStyle = '#0f1630'; var gh = Math.round(GH / U); c.fillRect(l - 4, cy - gh / 2, 4, gh); c.fillRect(r, cy - gh / 2, 4, gh);
  }
  function puckSpr() { return hs('puck', 12, 12, function (g) { g.ell(6, 6, 5.6, 5.6, function (x, y, nx, ny) { var d = nx * nx + ny * ny; if (d > 0.62) return '#ff8a1a'; var an = Math.atan2(ny, nx), k = Math.floor((an + Math.PI) / (Math.PI / 4)); return d < 0.05 ? '#fff3cf' : k % 2 ? '#ffd39a' : '#ffbe6a'; }); g.outline('#7a3a08'); }); }
  function malletSpr(p) { var C = CHAR[p]; return hs('m' + C.id + p, 18, 18, function (g) { g.ell(9, 9, 8.6, 8.6, function (x, y, nx, ny) { var d = nx * nx + ny * ny; return d > 0.7 ? C.dark : d > 0.5 ? PIX.hex(C.dark, -0.2) : nx < -0.2 && ny < -0.2 ? C.light : C.color; }); g.outline('#151a28'); }); }
  function drawWorld(ctx, s, view) {
    ctx.save(); if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 8 * s.shake / 0.3, Math.cos(s.t * 70) * 5 * s.shake / 0.3);
    PIX.blit(ctx, PIX.lowres('rink', W, H, U, rinkPainter), 0, 0, W, H);
    if (s.flash > 0) {
      ctx.fillStyle = 'rgba(255,220,80,' + s.flash + ')';
      if (s.lastGoal === 1) ctx.fillRect(L - 16, CY - GH / 2, 32, GH); else ctx.fillRect(R - 16, CY - GH / 2, 32, GH);
    }
    // 퍽 꼬리
    for (var t = 0; t < s.trail.length; t++) { var tk = t / s.trail.length, ts = Math.round(KR * tk * 1.4 / U) * U; ctx.fillStyle = 'rgba(255,150,40,' + (tk * 0.4) + ')'; ctx.fillRect(Math.round(s.trail[t][0] / U) * U - ts / 2, Math.round(s.trail[t][1] / U) * U - ts / 2, ts, ts); }
    // 퍽 (귤 단면)
    var k = s.pk;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.arc(k.x + 4, k.y + 6, KR, 0, 7); ctx.fill();
    PIX.blit(ctx, puckSpr(), Math.round(k.x - KR - 2), Math.round(k.y - KR - 2), KR * 2 + 4, KR * 2 + 4);
    // 채
    for (var p = 0; p < 2; p++) {
      var d = s.pd[p], c = CHAR[p];
      void c; ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(d.x + 5, d.y + 7, PR, 0, 7); ctx.fill();
      PIX.blit(ctx, malletSpr(p), Math.round(d.x - PR - 2), Math.round(d.y - PR - 2), PR * 2 + 4, PR * 2 + 4);
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(upr(view, p)); drawChar(ctx, p, 0, 2, PR * 0.55, { noShadow: true, face: p ? -1 : 1, anim: s.over > -2 ? (s.over === p ? 'win' : 'hurt') : s.flash > 0.2 ? (s.lastGoal === p ? 'win' : 'hurt') : 'idle', t: s.t }); ctx.restore();
    }
    if (s.hitT > 0) { // 세게 맞으면 불꽃
      ctx.strokeStyle = 'rgba(255,230,120,' + s.hitT * 5 + ')'; ctx.lineWidth = 4;
      ctx.fillStyle = 'rgba(255,240,140,' + Math.min(1, s.hitT * 6) + ')';
      void 0;
      for (var sp = 0; sp < 8; sp++) { var an = sp * 0.785, rr = 16 + (0.18 - s.hitT) * 160; ctx.fillRect(Math.round((s.hitX + Math.cos(an) * rr) / U) * U, Math.round((s.hitY + Math.sin(an) * rr) / U) * U, U * 2, U * 2); }
    }
    drawImpacts(ctx, s);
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
