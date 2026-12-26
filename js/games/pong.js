'use strict';
// 14. 탁구 — 옆에서 보는 탁구대. 드라이브(빠르고 낮게, 튀면 쭉 뻗음)와 커트(느리게 떠서, 튀면 멈칫)를 섞어 랠리.
// 원작에서 배운 점(실제 탁구 + 잘 만든 탁구 게임): 내 쪽에 한 번 튄 공을 쳐서 상대 쪽에 한 번 튀게.
// 11점 먼저(10:10부터 2점 차), 서브는 2번씩 번갈아(10:10부터 1번씩), 서브는 내 쪽에 한 번 튀고 넘어가야 함.
// 회전 상성: 드라이브를 커트로 받으면 공이 떠서 상대가 스매시할 기회, 커트를 드라이브로 받다 타이밍이 어긋나면 네트에 걸림.
// 높이 뜬 공은 드라이브 버튼으로 스매시. 휘두르는 순간이 딱 맞으면 빠르고 정확하게(나이스!), 어긋나면 길게 나가거나 짧아짐.
// 랠리가 길어질수록 공이 빨라짐. 움직임은 앞뒤(왼쪽·오른쪽)만, 라켓 높이는 저절로 맞춰 줌.
(function () {
  var TL = 190, TR = W - 190, NX = W / 2, TY = 352, TH = 110, NETH = 26, G = 980, WIN = 11, SW = 0.26, REACH = 64;
  var DRIVE = 1, CUT = -1;
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', sc: [0, 0], server: 0, serves: 0, pt: 0, rally: 0, start: 1.8, fx: [], best: 0 };
    s.pl = [0, 1].map(function (p) { return { x: p ? TR + 70 : TL - 70, sw: 0, kind: DRIVE, hit: false, cd: 0, lean: 0 }; });
    newPoint(s);
    return s;
  }
  function dirOf(p) { return p ? -1 : 1; } // 상대 쪽으로 향하는 방향
  function newPoint(s) {
    s.ball = { x: 0, z: 40, vx: 0, vz: 0, spin: 0, last: s.server, bounce: -1, bn: 0, live: false, stage: 0, smash: 0, floor: false };
    s.wait = 0.8; s.serveT = 0; s.trail = []; s.rally = 0;
    s.pl.forEach(function (o, p) { o.x = p ? TR + 70 : TL - 70; o.sw = 0; o.cd = 0; });
  }
  function sideOf(x) { return x < NX ? 0 : 1; }
  // 목표 지점(탁구대 위 x)에 떨어지도록 속도를 정함. 네트는 넘게.
  function shoot(s, p, tx, speed, margin) {
    var b = s.ball, d = Math.abs(tx - b.x) || 1, T = d / speed, f = (NX - b.x) / (tx - b.x);
    // 네트를 넘으면서도 목표에 떨어지게: 필요하면 더 높이·천천히 (그래서 늘 목표 지점에 떨어짐)
    if (f > 0.02 && f < 0.98) { var need = (NETH + margin - b.z * (1 - f)) / (0.5 * G * f * (1 - f)); if (need > T * T) T = Math.sqrt(need); }
    b.vx = (tx - b.x) / T; b.vz = (0 - b.z + 0.5 * G * T * T) / T;
    b.last = p; b.bounce = -1; b.bn = 0; b.live = true;
  }
  function point(s, winner, why) {
    if (s.pt > 0) return;
    s.sc[winner]++; s.pt = 1.5; s.ptMsg = why; s.lastWin = winner; ev(s, 'score');
    s.best = Math.max(s.best, s.rally);
    var a = s.sc[0], c = s.sc[1];
    if ((a >= WIN || c >= WIN) && Math.abs(a - c) >= 2) { s.over = a > c ? 0 : 1; s.msg = CHAR[s.over].name + ' 승리!'; ev(s, 'win'); }
  }
  // 라켓 면: 몸 앞 PLANE. 휘두르는 동안 공이 이 면을 지나가면 맞음 (높이는 바닥 근처부터 머리 위까지)
  var PLANE = 30;
  function crossed(o, p, px, b) {
    var fx = o.x + dirOf(p) * PLANE, d0 = (px - fx) * dirOf(p), d1 = (b.x - fx) * dirOf(p);
    return d0 >= -4 && d1 <= 6 && b.z > -TH + 14 && b.z < 190;
  }
  function hitBall(s, p, o, i) {
    var b = s.ball, dir = dirOf(p), prog = 1 - o.sw / SW, q = Math.max(0.05, 1 - Math.abs(prog - 0.5) * 1.8), rr = rnd(s);
    var high = b.z > 118, kind = o.kind, smash = kind === DRIVE && high;
    // 앞뒤로 기울인 방향: 네트 쪽 = 짧게, 뒤쪽 = 깊게
    var lean = (i.dx || 0) * dir, depth = lean > 0.4 ? 0.36 : lean < -0.4 ? 0.88 : 0.66;
    var half = dir > 0 ? TR - NX : NX - TL, speed, margin = 8, vzAdd = 0;
    var rallyK = Math.min(120, s.rally * 7);
    if (smash) { speed = 860 + rallyK; depth = Math.max(depth, 0.6); margin = 4; }
    else if (kind === DRIVE) { speed = 520 + rallyK + q * 90; margin = 6; }
    else { speed = 380 + rallyK * 0.4 + q * 30; margin = 18; depth = Math.min(depth, 0.8); }
    // 회전 상성
    if (!smash && kind === CUT && b.spin === DRIVE && q < 0.8) vzAdd = 150 + (0.8 - q) * 200; // 떠 버림 → 상대 스매시 기회
    var intoNet = kind === DRIVE && !smash && b.spin === CUT && q < 0.45; // 커트를 어설프게 드라이브 → 네트
    // 타이밍이 어긋나면 길거나 짧게
    var err = (1 - q) * (1 - q) * 170 * (rr < 0.5 ? -1 : 1);
    if (q < 0.2) { speed *= 0.8; s.fx.push({ k: 'txt', p: p, t: 0.6, txt: '빗맞음' }); }
    var tx = NX + dir * (half * depth) + dir * err;
    b.z = Math.max(b.z, 6);
    shoot(s, p, tx, speed, margin);
    b.vz += vzAdd; if (intoNet) b.vz -= 120 + (0.45 - q) * 200;
    b.spin = smash ? DRIVE : kind; b.smash = smash ? 1 : 0;
    s.rally++; o.hit = true; o.cd = 0.15;
    var ix = b.x, iz = TY - b.z;
    if (smash) { ev(s, 'spike'); impact(s, ix, iz, 1.8, '#ff9a2a'); s.fx.push({ k: 'smash', x: ix, y: iz, t: 0.35 }); s.fx.push({ k: 'txt', p: p, t: 0.7, txt: '스매시!' }); }
    else if (q > 0.78) { ev(s, 'hit'); impact(s, ix, iz, 1.1, kind === DRIVE ? '#ffb04a' : '#8ad0ff'); s.fx.push({ k: 'txt', p: p, t: 0.6, txt: kind === DRIVE ? '나이스 드라이브!' : '나이스 커트!' }); }
    else { ev(s, 'puck'); impact(s, ix, iz, 0.6, kind === DRIVE ? '#ffd08a' : '#bfe6ff'); }
  }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    var pa = [pressed(s, 0, inp[0], 'a'), pressed(s, 1, inp[1], 'a')], pb = [pressed(s, 0, inp[0], 'b'), pressed(s, 1, inp[1], 'b')];
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.start > 0) { s.start -= DT; return; }
    var b = s.ball;
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p], dx = clamp(i.dx || 0, -1, 1);
      o.lean = dx * dirOf(p);
      var spd = o.sw > 0 ? 130 : 330;
      o.x = clamp(o.x + dx * spd * DT, p ? TR - 50 : 24, p ? W - 24 : TL + 50);
      o.cd = Math.max(0, o.cd - DT);
      if ((pa[p] || pb[p]) && o.sw <= 0 && o.cd <= 0) { o.sw = SW; o.kind = pa[p] ? DRIVE : CUT; o.hit = false; ev(s, 'throw'); }
      if (o.sw > 0) { o.sw -= DT; if (o.sw <= 0) { o.sw = 0; o.cd = o.hit ? 0.05 : 0.18; } }
    }
    if (s.pt > 0) { // 점수 뒤: 공은 바닥에 굴러감
      s.pt -= DT; b.x += b.vx * DT * 0.3; b.z = Math.max(-TH + 4, b.z + b.vz * DT); b.vz -= G * DT;
      if (s.pt <= 0 && s.over < -1) { s.serves++; var deuce = s.sc[0] >= 10 && s.sc[1] >= 10; if (deuce || s.serves >= 2) { s.serves = 0; s.server = 1 - s.server; } newPoint(s); }
      return;
    }
    var sv = s.pl[s.server];
    if (!b.live) { // 서브 준비: 공을 띄웠다 받았다
      b.x = sv.x + dirOf(s.server) * 34; b.z = 30 + Math.abs(Math.sin(s.t * 4)) * 34; b.vx = 0; b.vz = 0;
      if (s.wait > 0) { s.wait -= DT; sv.sw = 0; return; }
      s.serveT += DT;
      var go = sv.sw > SW - DT * 1.5 || s.serveT > 3;
      if (!go) return;
      if (!(sv.sw > SW - DT * 1.5)) sv.kind = DRIVE;
      var lean = (inp[s.server].dx || 0) * dirOf(s.server);
      b.spin = sv.kind; b.stage = 0; b.smash = 0;
      shoot(s, s.server, NX - dirOf(s.server) * (sv.kind === CUT ? 70 : 150), sv.kind === CUT ? 300 : 420, 0);
      b.serveDepth = lean > 0.4 ? 0.35 : lean < -0.4 ? 0.85 : (sv.kind === CUT ? 0.4 : 0.75);
      b.bounce = -1; ev(s, 'hit'); sv.hit = true;
      return;
    }
    // 공 움직임 (잘게 나눠서)
    var sub = 4;
    for (var n = 0; n < sub; n++) {
      var h = DT / sub, px = b.x;
      b.x += b.vx * h; b.z += b.vz * h; b.vz -= G * h;
      // 네트
      if ((px - NX) * (b.x - NX) <= 0 && b.z < NETH && b.z > -4) {
        b.x = NX + (px < NX ? -5 : 5); b.vx *= -0.15; b.vz = Math.min(b.vz, 0);
        ev(s, 'wall'); point(s, 1 - b.last, '네트!'); return;
      }
      var over = b.x >= TL && b.x <= TR;
      if (b.z <= 0 && over && b.vz < 0 && !b.floor) {
        b.z = 0; var sd = sideOf(b.x);
        b.vz = -b.vz * 0.86;
        if (b.spin === DRIVE) { b.vx *= 1.1; b.vz *= 0.8; } else if (b.spin === CUT) { b.vx *= 0.7; b.vz *= 0.98; }
        s.fx.push({ k: 'bn', x: b.x, t: 0.3 }); ev(s, 'puck');
        if (b.stage === 0 && b.bounce === -1 && s.rally === 0) { // 서브 첫 튐: 내 쪽이어야
          if (sd !== b.last) { point(s, 1 - b.last, '서브 실수'); return; }
          b.stage = 1;
          var dd = dirOf(b.last), tgt = NX + dd * (dd > 0 ? TR - NX : NX - TL) * b.serveDepth;
          shoot(s, b.last, tgt, b.spin === CUT ? 300 : 470, b.spin === CUT ? 16 : 8);
          b.bounce = -2; // 서브 넘어가는 중
          continue;
        }
        if (sd === b.last) { point(s, 1 - b.last, '내 쪽에 튐'); return; }
        if (b.bounce === sd) b.bn++; else { b.bounce = sd; b.bn = 1; }
        if (b.bn >= 2) { point(s, b.last, '두 번 튐'); return; }
      }
      if (b.z <= -TH + 4) { // 바닥
        b.z = -TH + 4; b.floor = true;
        if (b.bounce === 1 - b.last && b.bn >= 1) point(s, b.last, '못 받았어요'); else point(s, 1 - b.last, '밖으로!');
        b.vz = Math.abs(b.vz) * 0.4; return;
      }
      if (b.x < -40 || b.x > W + 40) { if (b.bounce === 1 - b.last && b.bn >= 1) point(s, b.last, '못 받았어요'); else point(s, 1 - b.last, '밖으로!'); return; }
      // 받기
      var rcv = 1 - b.last, o2 = s.pl[rcv];
      if (o2.sw > 0 && !o2.hit && crossed(o2, rcv, px, b)) {
        if (b.bounce !== rcv) { // 내 쪽에 튀기 전에 침
          if (b.bounce === -2 || b.bounce === -1) { o2.hit = true; point(s, b.last, '튀기 전에 쳤어요'); return; }
        } else { hitBall(s, rcv, o2, inp[rcv]); }
      }
    }
    s.trail.push([b.x, TY - b.z, b.spin, b.smash]); if (s.trail.length > 8) s.trail.shift();
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var U = 4;
  function bg(c, w, h) {
    // 체육관: 벽, 현수막, 조명, 나무 바닥
    for (var y = 0; y < 92; y++) { c.fillStyle = y % 16 < 8 ? '#2a3456' : '#283252'; c.fillRect(0, y, w, 1); }
    c.fillStyle = '#1e2642'; c.fillRect(0, 88, w, 4);
    [[16, 30, '#e8433a'], [70, 26, '#ffd24a'], [130, 30, '#3a8fe8'], [186, 26, '#5cc85c']].forEach(function (bn) { c.fillStyle = bn[2]; c.fillRect(bn[0], 22, bn[1], 10); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(bn[0] + 2, 25, bn[1] - 4, 2); });
    for (var k = 0; k < 4; k++) { c.fillStyle = '#fff6c8'; c.fillRect(24 + k * 62, 4, 10, 3); c.fillStyle = 'rgba(255,246,200,0.08)'; c.fillRect(18 + k * 62, 7, 22, 80); }
    for (var y2 = 92; y2 < h; y2++) { c.fillStyle = y2 % 6 < 3 ? '#c8864a' : '#bf7e44'; c.fillRect(0, y2, w, 1); }
    for (var x = 0; x < w; x += 22) { c.fillStyle = '#a86a36'; c.fillRect(x, 92, 1, h - 92); }
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 118, w, 1);
  }
  function table(ctx) {
    PIX.pixelate(ctx, TL - 12, TY - 12, TR - TL + 24, TH + 24, 3, function (c) {
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(TL + 10, TY + TH - 4, TR - TL - 20, 10);
      c.fillStyle = '#3a3e48'; c.fillRect(TL + 24, TY + 10, 10, TH - 8); c.fillRect(TR - 34, TY + 10, 10, TH - 8); c.fillRect(NX - 5, TY + 10, 10, TH - 8);
      c.fillStyle = '#1e5a8a'; c.fillRect(TL, TY, TR - TL, 14);
      c.fillStyle = '#2c7fb8'; c.fillRect(TL, TY - 4, TR - TL, 6);
      c.fillStyle = '#ffffff'; c.fillRect(TL, TY - 4, TR - TL, 2); c.fillRect(TL, TY - 4, 4, 18); c.fillRect(TR - 4, TY - 4, 4, 18);
    });
    ctx.fillStyle = '#e8eef6'; ctx.fillRect(NX - 2, TY - NETH - 4, 4, NETH + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; for (var y = TY - NETH; y < TY - 2; y += 5) ctx.fillRect(NX - 7, y, 14, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(NX - 8, TY - NETH - 6, 16, 3);
  }
  var BALLC = null;
  function ballSpr() { if (!BALLC) { var g = new PIX.Grid(6, 6); g.ell(3, 3, 2.8, 2.8, function (x, y, nx, ny) { return nx > 0.2 && ny > 0.2 ? '#ffd29a' : '#ffffff'; }); g.outline('#c26a1a'); BALLC = g.toCanvas(); } return BALLC; }
  function render(ctx, s, view) {
    var b = s.ball;
    ctx.save(); if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    PIX.blit(ctx, PIX.lowres('pongbg2', W, H, U, bg), 0, 0, W, H);
    table(ctx);
    // 공 그림자 (탁구대 위면 탁구대에, 아니면 바닥에)
    var overT = b.x >= TL && b.x <= TR && b.z > -2, sy = overT ? TY - 2 : TY + TH - 2, sw = Math.max(4, 14 - Math.abs(b.z) * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(b.x - sw / 2), Math.round(sy), sw, 3);
    // 선수 + 라켓
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], dir = dirOf(p), cy = TY + 4; // 탁구대 뒤에 서 있어서 발이 탁구대 다리보다 위에 보임
      var an = s.pt > 0 ? (s.lastWin === p ? 'win' : 'hurt') : o.sw > 0 ? 'swing' : (Math.abs(o.lean) > 0.2 ? 'run' : 'idle');
      drawChar(ctx, p, o.x, cy, 42, { face: dir, anim: an, frame: an === 'swing' ? (o.sw > SW * 0.5 ? 0 : 1) : null, t: s.t, phase: p * 0.5 });
      // 라켓: 공 높이에 맞춰 저절로 올라가고, 휘두르면 앞으로 크게
      var near = Math.abs(b.x - o.x) < 260 && b.live, ry = near ? clamp(TY - b.z, cy - 120, cy + 34) : cy + 6, prog = o.sw > 0 ? 1 - o.sw / SW : 0;
      var ang = o.sw > 0 ? (-1.2 + prog * 2.4) : -0.3, rx = o.x + dir * (26 + Math.sin(prog * Math.PI) * 22);
      ctx.save(); ctx.translate(rx, ry); ctx.scale(dir, 1); ctx.rotate(ang);
      ctx.fillStyle = '#c8a066'; ctx.fillRect(-2, 6, 5, 16);
      ctx.fillStyle = o.kind === CUT && o.sw > 0 ? '#2f6fd8' : '#e8433a'; ctx.beginPath(); ctx.ellipse(0, -4, 12, 14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(-3, -8, 5, 5, 0, 0, 7); ctx.fill();
      ctx.restore();
      if (o.sw > 0) { ctx.strokeStyle = o.kind === DRIVE ? 'rgba(255,170,80,0.55)' : 'rgba(120,190,255,0.55)'; ctx.lineWidth = 4; var a0 = dir > 0 ? -1.2 : Math.PI + 1.2, a1 = dir > 0 ? -1.2 + prog * 2.4 : Math.PI + 1.2 - prog * 2.4; ctx.beginPath(); ctx.arc(o.x + dir * 20, ry, 40, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke(); }
    }
    // 튄 자리 물결
    s.fx.forEach(function (f) { if (f.k === 'bn') { ctx.fillStyle = 'rgba(255,255,255,' + f.t * 2.5 + ')'; var r = (0.3 - f.t) * 70 + 6; ctx.fillRect(Math.round(f.x - r), TY - 3, r * 2, 2); } });
    // 공 꼬리: 드라이브 주황, 커트 파랑, 스매시 불꽃
    s.trail.forEach(function (tq, i) { var a = i / s.trail.length; ctx.fillStyle = tq[3] ? 'rgba(255,90,40,' + a * 0.8 + ')' : tq[2] === CUT ? 'rgba(110,180,255,' + a * 0.5 + ')' : 'rgba(255,170,70,' + a * 0.5 + ')'; var r2 = tq[3] ? 7 : 4; ctx.fillRect(Math.round(tq[0] - r2), Math.round(tq[1] - r2), r2 * 2, r2 * 2); });
    PIX.blit(ctx, ballSpr(), Math.round(b.x - 8), Math.round(TY - b.z - 8), 16, 16);
    s.fx.forEach(function (f) { if (f.k === 'smash') { ctx.fillStyle = 'rgba(255,230,120,' + f.t * 3 + ')'; for (var k = 0; k < 10; k++) { var a = k * 0.628, r = (0.35 - f.t) * 240 + 10; ctx.fillRect(Math.round(f.x + Math.cos(a) * r), Math.round(f.y + Math.sin(a) * r), 8, 8); } } });
    drawImpacts(ctx, s);
    ctx.restore();
    s.fx.forEach(function (f) { if (f.k === 'txt') { var sp = view.mirror ? 1 - f.p : f.p, x = sp ? W - 190 : 190; txtOutline(ctx, f.txt, x, 180 - (0.6 - f.t) * 40, f.txt === '스매시!' ? 30 : 20, f.txt === '빗맞음' ? '#ccc' : '#ffe08a', '#3a1a0a'); } });
    if (s.rally >= 4 && s.pt <= 0) txtOutline(ctx, s.rally + ' 랠리', W / 2, 150, 16 + Math.min(10, s.rally - 4), s.rally >= 12 ? '#ff9a5a' : '#fff', '#1e2642');
    scoreHud(ctx, view, s.sc[0], s.sc[1], (s.sc[0] >= 10 && s.sc[1] >= 10 ? '듀스 · 2점 차' : WIN + '점 먼저') + ' · 서브 ' + CHAR[s.server].name);
    if (!b.live && s.pt <= 0 && s.wait <= 0 && s.over < -1) txt(ctx, '드라이브·커트로 서브', W / 2, H - 22, 14, 'rgba(255,255,255,0.75)');
    if (s.pt > 0 && s.over < -1) txtOutline(ctx, s.ptMsg, W / 2, 210, 26, '#ffe08a', '#1e2642');
    if (s.start > 0 && s.over < -1) banner(ctx, '탁구', '튄 공을 드라이브(빠르게)·커트(느리게 떠서)로! 높은 공은 드라이브로 스매시');
    if (s.over > -2) banner(ctx, s.msg, s.sc[0] + ' : ' + s.sc[1] + (s.best >= 6 ? ' · 최고 ' + s.best + ' 랠리' : ''));
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var o = s.pl[p], b = s.ball, inp = emptyInput(), dir = dirOf(p); mem.an = mem.an || 0; mem.bn = mem.bn || 0; inp.an = mem.an; inp.bn = mem.bn;
    if (s.start > 0 || s.over > -2 || s.pt > 0) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    var seed = (s.rally * 37 + s.sc[0] * 11 + s.sc[1] * 7 + p * 3 + s.seed) | 0, home = p ? TR + 60 : TL - 60, tx = home;
    function pressKind(kind) { if (kind === DRIVE) { mem.an++; inp.an = mem.an; } else { mem.bn++; inp.bn = mem.bn; } }
    if (!b.live) {
      if (s.server === p && s.wait <= 0 && s.serveT > [1.2, 0.8, 0.5][L]) { pressKind(rnd({ seed: seed + 5 }) < 0.5 ? DRIVE : CUT); inp.dx = (rnd({ seed: seed + 6 }) - 0.5) * 2; }
      return inp;
    }
    if (b.last !== p) {
      // 공이 올 길을 미리 그려 보고, 치기 좋은 높이에서 만날 자리로
      var sim = { x: b.x, z: b.z, vx: b.vx, vz: b.vz }, bounced = b.bounce === p, best = null, k;
      for (k = 0; k < 150; k++) {
        sim.x += sim.vx / 60; sim.z += sim.vz / 60; sim.vz -= G / 60;
        if (sim.z <= 0 && sim.x >= TL && sim.x <= TR && sim.vz < 0) {
          if (b.bounce === -1 && s.rally === 0) break; // 서브 첫 튐 전: 아직 모름
          if (sideOf(sim.x) === p) { if (bounced) break; bounced = true; } sim.z = 0; sim.vz = -sim.vz * 0.86;
          if (b.spin === DRIVE) { sim.vx *= 1.1; sim.vz *= 0.8; } else if (b.spin === CUT) { sim.vx *= 0.7; sim.vz *= 0.98; }
        }
        if (bounced && sim.z > 8 && sim.z < 165) {
          var standX = sim.x - dir * PLANE, okx = p ? standX >= TR - 50 && standX <= W - 24 : standX <= TL + 50 && standX >= 24;
          var reach = Math.abs(standX - o.x) / 330 <= k / 60 + 0.02;
          if (okx && reach) {
            var score = L === 0 ? -k : L === 1 ? -Math.abs(sim.z - 80) : sim.z; // 쉬움: 가장 먼저 / 보통: 치기 편한 높이 / 어려움: 가장 높은 공(스매시)
            if (!best || score > best.score) best = { x: sim.x, z: sim.z, k: k, stand: standX, score: score };
          }
        }
        if (p ? sim.x > W : sim.x < 0) break;
        if (sim.z < -TH) break;
      }
      if (best) {
        var err = (rnd({ seed: seed }) - 0.5) * [60, 26, 10][L];
        tx = best.stand + err;
        var lead = SW * 0.5 + (rnd({ seed: seed + 1 }) - 0.5) * [0.16, 0.08, 0.035][L];
        if (bounced && best.k / 60 <= lead && o.sw <= 0 && o.cd <= 0 && Math.abs(o.x - best.stand) < 40) {
          var high = best.z > 118, op = s.pl[1 - p], opFar = Math.abs(op.x - (p ? TL : TR)) > 70;
          var kind = high && L > 0 ? DRIVE : b.spin === DRIVE ? (rnd({ seed: seed + 2 }) < [0.5, 0.75, 0.9][L] ? DRIVE : CUT) : (rnd({ seed: seed + 3 }) < [0.5, 0.35, 0.25][L] ? DRIVE : CUT);
          pressKind(kind);
          var r4 = rnd({ seed: seed + 4 });
          inp.dx = L === 0 ? (r4 - 0.5) * 2 : (opFar ? 0.9 : -0.9) * dir * (r4 < [0.3, 0.55, 0.8][L] ? 1 : 0);
          return inp;
        }
      }
    }
    var dxm = tx - o.x;
    if (Math.abs(dxm) > 5) inp.dx = clamp(dxm / 40, -1, 1) * [0.8, 0.92, 1][L];
    return inp;
  }

  GAMES.push({
    id: 'pong', music: 'beach', name: '탁구', sub: '드라이브·커트로 랠리, 높으면 스매시', color: '#2c7fb8',
    controls: 'stick', mirror: true, labels: { a: '드라이브', b: '커트' },
    bands: ['#2a3456', '#bf7e44'],
    local: { side: true },
    shakeOn: { spike: 5 },
    help: '스틱 왼쪽·오른쪽으로 앞뒤로 움직이고(라켓 높이는 저절로), 공이 내 쪽에 한 번 튄 뒤 라켓 앞에 오면 쳐요. 드라이브는 빠르고 낮게 가서 튀면 쭉 뻗고, 커트는 느리게 떠서 튀면 멈칫해요. 드라이브를 커트로 받으면 공이 떠서 상대가 스매시할 수 있고, 커트를 드라이브로 받다 타이밍이 어긋나면 네트에 걸려요. 높이 뜬 공은 드라이브로 스매시! 칠 때 스틱을 네트 쪽으로 밀면 짧게, 뒤로 당기면 깊게. 서브는 드라이브나 커트로(2번씩 번갈아). 11점 먼저, 10:10부터는 2점 차.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
