'use strict';
// 11. 팽이 대결 — 접시 경기장에서 부딪쳐 밖으로 밀어내거나, 상대 팽이를 먼저 멈추게
(function () {
  var CX = W / 2, CY = 306, AR = 214, TR = 30, ROUNDS = 3; // 3점 먼저 (밀어내기 2점, 오래 돌기 1점)
  var SPIN0 = 100, PULL = 380, FR = 0.3, NUDGE = 300, DASH = 380, DASH_COST = 3;
  function newRound(s) {
    s.tp = [0, 1].map(function (p) {
      var a = p ? 0 : Math.PI, d = AR * 0.62;
      return { x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d * 0.9, vx: (p ? -1 : 1) * 60, vy: (p ? 1 : -1) * 150, spin: SPIN0, ang: 0, cd: 0, out: 0, dead: 0, hit: 0 };
    });
    s.start = 1.6; s.roundOver = 0; s.sparks = [];
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', wins: [0, 0], round: 1, shake: 0 };
    newRound(s);
    return s;
  }
  function step(s, inp) {
    s.t += DT;
    s.shake = Math.max(0, s.shake - DT);
    for (var i = s.sparks.length - 1; i >= 0; i--) { var q = s.sparks[i]; q.x += q.vx * DT; q.y += q.vy * DT; q.vx *= 0.92; q.vy *= 0.92; q.t -= DT; if (q.t <= 0) s.sparks.splice(i, 1); }
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    for (var p = 0; p < 2; p++) pressed(s, p, inp[p], 'a') && (s.tp[p].wantDash = true);
    if (s.roundOver > 0) {
      s.roundOver -= DT; s.tp.forEach(function (t) { t.ang += t.spin * 0.004; });
      if (s.roundOver <= 0) { s.round++; newRound(s); }
      return;
    }
    if (s.start > 0) { s.start -= DT; s.tp.forEach(function (t) { t.ang += 0.4; t.wantDash = false; }); return; }
    for (var k = 0; k < 2; k++) {
      var t = s.tp[k], i2 = inp[k];
      if (t.out || t.dead) continue;
      t.cd = Math.max(0, t.cd - DT); t.hit = Math.max(0, t.hit - DT);
      var dx = t.x - CX, dy = t.y - CY, d = Math.sqrt(dx * dx + dy * dy) || 1;
      // 접시 비탈: 가운데로 끌림
      t.vx -= dx / d * PULL * (d / AR) * DT; t.vy -= dy / d * PULL * (d / AR) * DT;
      // 가장자리 턱: 밖으로 나가는 힘을 조금 잡아 줌 (아슬아슬 버티기)
      var vo = (t.vx * dx + t.vy * dy) / d;
      if (d > AR - 30 && vo > 0) { var k2 = vo * (1 - Math.pow(0.04, DT)); t.vx -= dx / d * k2; t.vy -= dy / d * k2; }
      // 접시 턱: 세게 밀려야만 넘어감. 약하면 튕겨 돌아옴 (회전이 많을수록 잘 버팀)
      var lip = 80 + t.spin * 0.9;
      if (d > AR - 4 && vo > 0 && vo < lip) { t.vx -= dx / d * vo * 1.5; t.vy -= dy / d * vo * 1.5; t.x = CX + dx / d * (AR - 4); t.y = CY + dy / d * (AR - 4); ev(s, 'wall'); }
      // 조작: 살짝 밀기 (돌수록 잘 움직임)
      var len = Math.sqrt(i2.dx * i2.dx + i2.dy * i2.dy);
      if (len > 0.2) { var ux = i2.dx / Math.max(1, len), uy = i2.dy / Math.max(1, len); t.vx += ux * NUDGE * DT * (0.5 + t.spin / SPIN0 * 0.5); t.vy += uy * NUDGE * DT * (0.5 + t.spin / SPIN0 * 0.5); }
      // 돌진: 미는 방향(없으면 상대 쪽)으로 확 튀어 나감, 회전 조금 씀
      if (t.wantDash && t.cd <= 0 && t.spin > DASH_COST + 5) {
        var o = s.tp[1 - k], ddx = len > 0.2 ? i2.dx : o.x - t.x, ddy = len > 0.2 ? i2.dy : o.y - t.y, dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        t.vx += ddx / dl * DASH; t.vy += ddy / dl * DASH; t.spin -= DASH_COST; t.cd = 1.3; ev(s, 'jump');
      }
      t.wantDash = false;
      t.vx *= Math.pow(FR, DT); t.vy *= Math.pow(FR, DT);
      var sp = Math.sqrt(t.vx * t.vx + t.vy * t.vy); if (sp > 620) { t.vx *= 620 / sp; t.vy *= 620 / sp; }
      t.x += t.vx * DT; t.y += t.vy * DT;
      t.spin -= DT * 2.2; // 저절로 조금씩 느려짐
      t.ang += t.spin * 0.006;
      // 밖으로 나감
      var nd = Math.sqrt((t.x - CX) * (t.x - CX) + (t.y - CY) * (t.y - CY));
      if (nd > AR + TR * 0.4) { t.out = 1; ev(s, 'lose'); s.shake = 0.3; }
      if (t.spin <= 0) { t.spin = 0; t.dead = 1; ev(s, 'lose'); }
    }
    // 부딪힘
    var a = s.tp[0], b = s.tp[1];
    if (!a.out && !b.out && !a.dead && !b.dead) {
      var cx = b.x - a.x, cy = b.y - a.y, cd = Math.sqrt(cx * cx + cy * cy);
      if (cd < TR * 2 && cd > 0) {
        var nx = cx / cd, ny = cy / cd, ov = TR * 2 - cd;
        a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
        var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) {
          // 더 빨리 도는 쪽, 그리고 들이받은 쪽이 덜 밀리고 회전도 덜 잃음
          var ra = a.spin / (a.spin + b.spin), imp = -rv * 1.45 + 60;
          var ap = Math.max(0, a.vx * nx + a.vy * ny), bp = Math.max(0, -(b.vx * nx + b.vy * ny)), att = (ap + 20) / (ap + bp + 40);
          var wa = clamp((1 - ra) * 0.5 + (1 - att) * 0.5, 0.15, 0.85);
          a.vx -= nx * imp * wa; a.vy -= ny * imp * wa;
          b.vx += nx * imp * (1 - wa); b.vy += ny * imp * (1 - wa);
          var loss = Math.min(8, -rv * 0.009 + 0.5);
          a.spin -= loss * (0.2 + 1.6 * (1 - att)) * (1.3 - ra * 0.6); b.spin -= loss * (0.2 + 1.6 * att) * (0.7 + ra * 0.6);
          a.hit = b.hit = 0.15; s.shake = Math.min(0.25, 0.06 + -rv / 4000);
          var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          for (var n = 0; n < 10; n++) { var an = rnd(s) * 6.28, v = 120 + rnd(s) * 260; s.sparks.push({ x: mx, y: my, vx: Math.cos(an) * v, vy: Math.sin(an) * v, t: 0.25 + rnd(s) * 0.2 }); }
          ev(s, -rv > 350 ? 'spike' : 'puck'); impact(s, mx, my, -rv > 350 ? 1.4 : 0.7, '#ffd24a');
        }
      }
    }
    // 판 끝
    var l0 = a.out || a.dead, l1 = b.out || b.dead;
    if (l0 || l1) {
      var w = l0 && l1 ? -1 : l0 ? 1 : 0;
      var ko = w >= 0 && (w ? a.out : b.out);
      if (w >= 0) s.wins[w] = Math.min(ROUNDS, s.wins[w] + (ko ? 2 : 1));
      if (w >= 0 && s.wins[w] >= ROUNDS) { s.over = w; s.msg = CHAR[w].name + ' 승리!'; ev(s, 'win'); }
      else { s.roundOver = 1.8; s.rmsg = w < 0 ? '둘 다 멈췄어요! 다시' : CHAR[w].name + (ko ? ' 밀어내기! +2점' : ' 오래 돌기 +1점'); ev(s, 'score'); }
    }
  }
  function result(s) { return s.over > -2 && s.overT > 1.4 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function drawTop(ctx, s, p, view) {
    var t = s.tp[p], c = CHAR[p];
    if (t.out && s.roundOver <= 0 && s.over < -1) return;
    var sc = t.out ? Math.max(0.2, 1 - (1.8 - s.roundOver) * 0.6) : 1;
    var wob = t.dead ? Math.sin(s.t * 20) * 0.3 : t.spin < 25 ? Math.sin(s.t * 14) * (25 - t.spin) / 60 : 0;
    ctx.save(); ctx.translate(t.x, t.y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(5, 9, TR, TR * 0.7, 0, 0, 7); ctx.fill();
    ctx.rotate(wob);
    // 몸통 (돌아가는 무늬)
    ctx.save(); ctx.rotate(t.ang);
    var g = ctx.createRadialGradient(0, 0, 4, 0, 0, TR); g.addColorStop(0, '#fff'); g.addColorStop(0.5, c.light); g.addColorStop(1, c.dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, TR, 0, 7); ctx.fill();
    for (var k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? c.color : 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, TR - 3, k * 1.57, k * 1.57 + 0.6); ctx.fill(); }
    ctx.strokeStyle = t.hit > 0 ? '#fff' : 'rgba(0,0,0,0.3)'; ctx.lineWidth = t.hit > 0 ? 4 : 2; ctx.beginPath(); ctx.arc(0, 0, TR, 0, 7); ctx.stroke();
    ctx.restore();
    // 위에 탄 캐릭터
    ctx.rotate(upr(view, p) - wob);
    drawChar(ctx, p, 0, -2, TR * 0.55, { noShadow: true, vector: true, hurt: t.dead || t.spin < 20, happy: s.over === p });
    ctx.restore();
    // 회전 고리 (얼마나 돌고 있는지) + 돌진 준비 표시
    if (!t.out && !t.dead) {
      var f = Math.max(0, t.spin) / SPIN0;
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(t.x, t.y, TR + 8, 0, 7); ctx.stroke();
      ctx.strokeStyle = f > 0.4 ? '#7bd14a' : f > 0.2 ? '#ffd23f' : '#ff5d5d'; ctx.beginPath(); ctx.arc(t.x, t.y, TR + 8, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
      if (t.cd <= 0 && s.start <= 0) { ctx.strokeStyle = 'rgba(255,240,170,' + (0.5 + Math.sin(s.t * 10) * 0.3) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, TR + 14, 0, 7); ctx.stroke(); }
    }
  }
  function render(ctx, s, view) {
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#22304f'); g.addColorStop(1, '#141c33');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 7 * s.shake / 0.25, Math.cos(s.t * 70) * 4 * s.shake / 0.25);
    PIX.pixelate(ctx, 0, 0, W, H, 3, function (ctx) { // 접시·팽이는 도트로
    // 접시
    ctx.fillStyle = '#0d1426'; ctx.beginPath(); ctx.arc(CX, CY + 8, AR + 18, 0, 7); ctx.fill();
    var dg = ctx.createRadialGradient(CX, CY, 20, CX, CY, AR + 10);
    dg.addColorStop(0, '#f3d9a4'); dg.addColorStop(0.75, '#d9a65c'); dg.addColorStop(1, '#9a6a32');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(CX, CY, AR + 10, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,20,0.35)'; ctx.lineWidth = 2;
    [0.33, 0.66].forEach(function (k) { ctx.beginPath(); ctx.arc(CX, CY, AR * k, 0, 7); ctx.stroke(); });
    ctx.strokeStyle = '#ff9a1f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(CX, CY, AR + 10, 0, 7); ctx.stroke();
    drawTop(ctx, s, 0, view); drawTop(ctx, s, 1, view);
    s.sparks.forEach(function (q) { ctx.fillStyle = 'rgba(255,' + (200 + (q.t * 100 | 0)) + ',90,' + Math.min(1, q.t * 3) + ')'; ctx.fillRect(q.x - 3, q.y - 3, 6, 6); });
    });
    drawImpacts(ctx, s);
    ctx.restore();
    // 회전 막대 (얼마나 돌고 있는지)
    if (!view.field) {
      for (var p = 0; p < 2; p++) {
        var x0 = p ? W - 150 : 30, t = s.tp[p];
        drawChar(ctx, p, x0 + 60, 110, 26, { noShadow: true, face: p ? -1 : 1, anim: s.over === p ? 'win' : s.over === 1 - p ? 'hurt' : 'idle', t: s.t });
        txt(ctx, CHAR[p].name + (view.me === p ? ' (나)' : ''), x0 + 60, 152, 15, CHAR[p].light);
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; rrect(ctx, x0, 172, 120, 14, 7); ctx.fill();
        ctx.fillStyle = t.spin > 40 ? '#7bd14a' : t.spin > 20 ? '#ffd23f' : '#ff5d5d'; rrect(ctx, x0, 172, 120 * Math.max(0, t.spin) / SPIN0, 14, 7); ctx.fill();
        txt(ctx, '회전', x0 + 60, 200, 12, 'rgba(255,255,255,0.6)', 'center', false);
        txt(ctx, '★★★'.slice(0, s.wins[p]) + '☆☆☆'.slice(s.wins[p]), x0 + 60, 226, 18, '#ffd24a');
      }
    }
    scoreHud(ctx, view, s.wins[0], s.wins[1], '3점 먼저 · 밀어내기 2점');
    if (s.start > 0 && s.over < -1) banner(ctx, s.round === 1 ? '팽이 대결' : s.round + '판', '스틱으로 밀고 돌진! 밖으로 밀어내거나 오래 버티면 이겨요');
    else if (s.roundOver > 0 && s.over < -1) banner(ctx, s.rmsg, s.wins[0] + ' : ' + s.wins[1]);
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var t = s.tp[p], o = s.tp[1 - p], inp = emptyInput();
    mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.roundOver > 0 || s.over > -2 || t.out || t.dead) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    var r = rnd({ seed: (s.t * 977 + p * 31 + s.seed) | 0 });
    var dx = t.x - CX, dy = t.y - CY, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var ox = o.x - CX, oy = o.y - CY, od = Math.sqrt(ox * ox + oy * oy) || 1;
    var vx = o.x - t.x, vy = o.y - t.y, cd = Math.sqrt(vx * vx + vy * vy) || 1;
    // 어려움: 상대가 돌진해 오면 맞받아 돌진(정면이면 덜 잃음), 상대가 돌진을 막 써서 못 쓸 때 들이받음
    var aimOk = [0.0, 0.35, 0.55][L], noise = [0.5, 0.25, 0.08][L];
    var hardDodge = L === 2;
    if (L === 2 && cd - TR * 2 < 20) { inp.dx = vx / cd; inp.dy = vy / cd; return inp; } // 붙어 있을 땐 밀어붙임 (밀리는 쪽이 회전을 더 잃음)
    if (L === 2) L = 1; // 어려움: 움직임은 보통과 같고, 돌진을 더 잘 피함 (아래)
    // 돌진: 상대를 바깥쪽으로 밀 수 있는 각도일 때
    var outward = (vx * ox + vy * oy) / (cd * od); // 1이면 상대 뒤(가운데 쪽)에 있음
    if (t.cd <= 0 && cd < [200, 230, 260][L] && cd > TR * 2.3 && outward > aimOk && t.spin > 12 && r < [0.04, 0.08, 0.15][L]) {
      mem.an++; inp.an = mem.an;
      var j = (r * 7 % 1 - 0.5) * noise; inp.dx = vx / cd - vy / cd * j; inp.dy = vy / cd + vx / cd * j;
      return inp;
    }
    var tx, ty;
    if (d > AR * [0.82, 0.72, 0.66][L]) { tx = -dx / d; ty = -dy / d; } // 가장자리면 가운데로
    else {
      // 상대보다 가운데 쪽, 상대 반대편 조금 옆 자리를 잡음
      var side = p ? 1 : -1, ang = Math.atan2(oy, ox) + Math.PI + side * 0.5 + Math.sin(s.t * 0.7 + p) * 0.4;
      var rr = AR * (L === 2 ? 0.22 : 0.3);
      var gx = CX + Math.cos(ang) * rr - t.x, gy = CY + Math.sin(ang) * rr - t.y, gl = Math.sqrt(gx * gx + gy * gy) || 1;
      tx = gx / gl * Math.min(1, gl / 60); ty = gy / gl * Math.min(1, gl / 60);
      // 너무 붙으면 떨어짐
      if (cd < TR * 2.6) { tx -= vx / cd * 0.9; ty -= vy / cd * 0.9; }
      // 상대가 나한테 돌진해 오면 옆으로 피함 (어려울수록 잘 피함)
      var ovr = -((o.vx - t.vx) * vx + (o.vy - t.vy) * vy) / cd;
      if (hardDodge && ovr > 180 && cd < 260) { var sd2 = (vx * o.vy - vy * o.vx) > 0 ? 1 : -1; tx += -vy / cd * sd2 * 1.6; ty += vx / cd * sd2 * 1.6; }
      else if (L > 0 && ovr > 260 && cd < 220 && r < [0, 0.5, 0.85][L]) { tx += -vy / cd * side * 1.2; ty += vx / cd * side * 1.2; }
    }
    inp.dx = tx; inp.dy = ty;
    return inp;
  }

  GAMES.push({
    id: 'spin', music: 'maze', name: '팽이 대결', sub: '부딪쳐서 밖으로 밀어내기', color: '#e08a2b',
    controls: 'stick', mirror: false, labels: { a: '돌진', b: '' },
    bands: ['#22304f', '#141c33'],
    local: { bg: '#141c33', shared: true, crop: [CX - AR - 140, CY - AR - 30, AR * 2 + 280, AR * 2 + 60], edge: CX + AR + 26 },
    shakeOn: { lose: 6 },
    help: '스틱으로 내 팽이를 밀고, 돌진을 누르면 확 튀어 나가요(회전을 조금 써요). 상대를 접시 밖으로 밀어내면 2점, 상대보다 오래 돌면 1점이에요. 접시 턱이 있어서 세게 들이받아야 넘어가고, 회전이 많을수록 잘 버티고 잘 밀어요. 3점 먼저 내면 승리.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
