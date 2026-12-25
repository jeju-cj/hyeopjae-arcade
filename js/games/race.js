'use strict';
// 10. 귤 레이싱 — 화면을 나눠 같은 길을 달리며 피하고, 아이템으로 앞질러요
(function () {
  var VW = 470, RW = 340, LEN = 24000, VMAX = 430, VBOOST = 660, VGRASS = 230, CARW = 32, CARH = 54, CARY = 470;
  var VX = [0, W - VW];
  function course(s) {
    var ob = [], it = [];
    var LN = [-0.667, 0, 0.667];
    for (var y = 1100; y < LEN - 500; y += 300 + rnd(s) * 220) {
      var r = rnd(s), x = LN[Math.floor(rnd(s) * 3)] + (rnd(s) - 0.5) * 0.2;
      if (r < 0.35) ob.push({ y: y, x: x, k: 'cone' });
      else if (r < 0.55) ob.push({ y: y, x: x, k: 'rock' });
      else if (r < 0.75) ob.push({ y: y, x: x, k: 'car', v: 120 + rnd(s) * 90, hue: Math.floor(rnd(s) * 360) });
      else if (r < 0.85) { var gap = Math.floor(rnd(s) * 3); LN.forEach(function (lx, li) { if (li !== gap) ob.push({ y: y, x: lx, k: 'cone' }); }); }
      else ob.push({ y: y, x: x, k: 'puddle' });
      if (rnd(s) < 0.5) it.push({ y: y + 150, x: LN[Math.floor(rnd(s) * 3)], k: rnd(s) < 0.4 ? 'box' : 'coin' });
    }
    return { ob: ob, it: it };
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', start: 3.2 };
    var c = course(s); s.ob = c.ob; s.it = c.it;
    s.pl = [0, 1].map(function () { return { y: 0, x: 0, v: 0, spin: 0, inv: 0, boost: 0, shield: 0, item: null, got: {}, coins: 0, fin: 0, peels: [], steer: 0, msg: '', msgT: 0, roll: 0 }; });
    return s;
  }
  function obY(o, s) { return o.k === 'car' ? o.y + o.v * Math.max(0, s.t - 3.2) : o.y; }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; }
    var going = s.start <= 0 && s.over < -1;
    if (s.start > 0) { var before = Math.ceil(s.start); s.start -= DT; if (Math.ceil(s.start) !== before && s.start > 0) ev(s, 'count'); if (s.start <= 0) ev(s, 'go'); }
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p], useP = pressed(s, p, i, 'a'); pressed(s, p, i, 'b');
      o.msgT = Math.max(0, o.msgT - DT);
      if (!going || o.fin) { if (o.fin) { o.v = Math.max(0, o.v - 500 * DT); o.y += o.v * DT; } continue; }
      o.inv = Math.max(0, o.inv - DT); o.boost = Math.max(0, o.boost - DT);
      if (o.spin > 0) { o.spin -= DT; o.v = Math.max(120, o.v - 900 * DT); o.roll += DT * 14; }
      else {
        var st = Math.abs(i.dx) > 0.15 ? i.dx : 0;
        o.steer = lerp(o.steer, st, 0.25);
        o.x += o.steer * 2.6 * DT;
        var grass = Math.abs(o.x) > 1;
        var target = o.boost > 0 ? VBOOST : grass ? VGRASS : VMAX;
        o.v += (o.v < target ? 380 : -700) * DT; if (Math.abs(o.v - target) < 10) o.v = target;
        o.roll = 0;
      }
      o.x = clamp(o.x, -1.35, 1.35);
      o.y += o.v * DT;
      if (useP && o.item && o.spin <= 0) {
        if (o.item === 'boost') { o.boost = 2.2; ev(s, 'spike'); say(o, '부스터!'); }
        else if (o.item === 'shield') { o.shield = 1; ev(s, 'item'); say(o, '방패!'); }
        else if (o.item === 'peel') { var op = s.pl[1 - p]; op.peels.push({ y: op.y + 420 + rnd(s) * 120, x: (rnd(s) * 2 - 1) * 0.6 }); ev(s, 'throw'); say(o, '귤껍질 던짐!'); say(op, '앞에 귤껍질!'); }
        o.item = null;
      }
      // 부딪힘
      var hitR = 0.16;
      var crash = function (what) {
        if (o.inv > 0) return;
        if (o.shield) { o.shield = 0; o.inv = 0.8; ev(s, 'pop'); say(o, '방패로 막았어요'); return; }
        o.spin = what === 'puddle' || what === 'peel' ? 0.7 : 0.9; o.inv = 1.4; o.boost = 0; ev(s, 'lose');
      };
      s.ob.forEach(function (ob, k) {
        var dy = obY(ob, s) - o.y, w = ob.k === 'car' ? 0.17 : ob.k === 'puddle' ? 0.2 : 0.14, h = ob.k === 'car' ? 46 : 28;
        if (Math.abs(dy) < h && Math.abs(ob.x - o.x) < w + hitR * 0.4) crash(ob.k);
        void k;
      });
      for (var q = o.peels.length - 1; q >= 0; q--) { var pe = o.peels[q]; if (Math.abs(pe.y - o.y) < 22 && Math.abs(pe.x - o.x) < 0.17) { crash('peel'); o.peels.splice(q, 1); } else if (pe.y < o.y - 300) o.peels.splice(q, 1); }
      s.it.forEach(function (it, k) {
        if (o.got[k]) return;
        if (Math.abs(it.y - o.y) < 28 && Math.abs(it.x - o.x) < 0.2) {
          o.got[k] = 1;
          if (it.k === 'coin') { o.coins++; o.v = Math.min(o.v + 40, VBOOST); ev(s, 'item'); }
          else if (!o.item) {
            // 뒤처진 쪽은 부스터·귤껍질이 잘 나옴 (따라잡을 기회), 앞선 쪽은 방패가 잘 나옴
            var gap = s.pl[1 - p].y - o.y, r = rnd(s);
            if (gap > 300) o.item = r < 0.55 ? 'boost' : r < 0.7 ? 'shield' : 'peel';
            else if (gap < -300) o.item = r < 0.3 ? 'boost' : r < 0.75 ? 'shield' : 'peel';
            else o.item = r < 0.42 ? 'boost' : r < 0.7 ? 'shield' : 'peel';
            ev(s, 'score');
          }
        }
      });
      if (o.y >= LEN && !o.fin) {
        o.fin = s.t; ev(s, 'goal');
        if (s.over < -1) { s.over = p; s.msg = CHAR[p].name + ' 1등!'; ev(s, 'win'); }
      }
    }
  }
  function say(o, t) { o.msg = t; o.msgT = 1.2; }
  function result(s) { return s.over > -2 && s.overT > 2.2 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function car(ctx, p, x, y, o, s) {
    var c = CHAR[p];
    ctx.save(); ctx.translate(x, y); ctx.rotate(o.spin > 0 ? o.roll : o.steer * 0.25);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rrect(ctx, -CARW / 2 + 3, -CARH / 2 + 5, CARW, CARH, 10); ctx.fill();
    ctx.fillStyle = '#222'; [[-CARW / 2 - 2, -CARH / 2 + 8], [CARW / 2 - 4, -CARH / 2 + 8], [-CARW / 2 - 2, CARH / 2 - 18], [CARW / 2 - 4, CARH / 2 - 18]].forEach(function (w) { rrect(ctx, w[0], w[1], 6, 12, 2); ctx.fill(); });
    var g = ctx.createLinearGradient(-CARW / 2, 0, CARW / 2, 0); g.addColorStop(0, c.dark); g.addColorStop(0.5, c.light); g.addColorStop(1, c.dark);
    ctx.fillStyle = g; rrect(ctx, -CARW / 2, -CARH / 2, CARW, CARH, 11); ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.8)'; rrect(ctx, -CARW / 2 + 5, -CARH / 2 + 7, CARW - 10, 9, 4); ctx.fill();
    ctx.fillStyle = '#fff6b0'; ctx.fillRect(-CARW / 2 + 3, -CARH / 2 + 1, 6, 3); ctx.fillRect(CARW / 2 - 9, -CARH / 2 + 1, 6, 3);
    ctx.rotate(-(o.spin > 0 ? o.roll : o.steer * 0.25) * 0.6);
    drawChar(ctx, p, 0, 6, 12, { noShadow: true, hurt: o.spin > 0 });
    ctx.restore();
    if (o.shield) { ctx.strokeStyle = 'rgba(120,200,255,' + (0.6 + Math.sin(s.t * 10) * 0.3) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 38, 0, 7); ctx.stroke(); }
    if (o.boost > 0) { for (var f = 0; f < 3; f++) { ctx.fillStyle = 'rgba(255,' + (150 + f * 40) + ',40,' + (0.8 - f * 0.25) + ')'; ctx.beginPath(); ctx.ellipse(x, y + CARH / 2 + 8 + f * 9 + Math.random() * 4, 7 - f * 1.5, 10 - f * 2, 0, 0, 7); ctx.fill(); } }
  }
  function drawView(ctx, s, p, view) {
    var vx = VX[p], o = s.pl[p], cx = vx + VW / 2, carY = CARY, camY = o.y;
    ctx.save(); ctx.beginPath(); ctx.rect(vx, 0, VW, H); ctx.clip();
    var warn = [];
    PIX.pixelate(ctx, vx, 0, VW, H, 3, function (ctx) { // 길·풍경·차는 도트로
    // 풀밭·돌담·귤나무
    ctx.fillStyle = '#6dbb4f'; ctx.fillRect(vx, 0, VW, H);
    var tile = 120, off = camY % tile;
    for (var yy = -tile; yy < H + tile; yy += tile) {
      var wy = yy + off, k = Math.floor((camY - (yy - carY)) / tile);
      ctx.fillStyle = 'rgba(80,150,60,0.6)'; ctx.fillRect(vx, wy, VW, 2);
      [-1, 1].forEach(function (sd) {
        var tx = cx + sd * (RW / 2 + 48 + ((k * 37) % 30)), ty = wy + ((k * 53) % 60);
        if ((k + (sd > 0 ? 1 : 0)) % 3 === 0) { ctx.fillStyle = '#2f7a35'; ctx.beginPath(); ctx.arc(tx, ty, 22, 0, 7); ctx.fill(); ctx.fillStyle = '#ff9a1f'; [[-8, -6], [7, -3], [0, 8], [-10, 6], [10, 7]].forEach(function (d) { ctx.beginPath(); ctx.arc(tx + d[0], ty + d[1], 3.5, 0, 7); ctx.fill(); }); }
        else if ((k + (sd > 0 ? 1 : 0)) % 3 === 1) { ctx.fillStyle = '#3b3f46'; for (var b = 0; b < 4; b++) { ctx.beginPath(); ctx.ellipse(tx - 20 + b * 14, ty, 8, 6, b, 0, 7); ctx.fill(); } }
      });
    }
    // 도로
    ctx.fillStyle = '#e9e2d0'; ctx.fillRect(cx - RW / 2 - 10, 0, RW + 20, H);
    ctx.fillStyle = '#4b4f58'; ctx.fillRect(cx - RW / 2, 0, RW, H);
    ctx.fillStyle = '#e8433a'; for (var yy2 = -40; yy2 < H + 40; yy2 += 40) { var w2 = yy2 + (camY % 80); ctx.fillRect(cx - RW / 2 - 10, w2, 10, 20); ctx.fillRect(cx + RW / 2, w2, 10, 20); }
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (var yy3 = -60; yy3 < H + 60; yy3 += 60) { var w3 = yy3 + (camY % 60); ctx.fillRect(cx - RW / 6 - 2, w3, 4, 30); ctx.fillRect(cx + RW / 6 - 2, w3, 4, 30); }
    function sx(x) { return cx + x * RW / 2; }
    function sy(y) { return carY - (y - camY); }
    // 결승선
    var fy = sy(LEN);
    if (fy > -40 && fy < H + 40) { for (var c2 = 0; c2 < 10; c2++) for (var r2 = 0; r2 < 2; r2++) { ctx.fillStyle = (c2 + r2) % 2 ? '#fff' : '#222'; ctx.fillRect(cx - RW / 2 + c2 * RW / 10, fy - r2 * 15, RW / 10, 15); } }
    // 아이템
    s.it.forEach(function (it, k) {
      if (o.got[k]) return; var y = sy(it.y); if (y < -30 || y > H + 30) return;
      var x = sx(it.x), b = Math.sin(s.t * 5 + k) * 3;
      if (it.k === 'coin') { ctx.save(); ctx.translate(x, y + b); ctx.scale(Math.cos(s.t * 4 + k), 1); ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
      else { ctx.fillStyle = 'hsl(' + ((s.t * 120 + k * 40) % 360) + ',80%,60%)'; rrect(ctx, x - 15, y - 15 + b, 30, 30, 8); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); txt(ctx, '?', x, y + b + 1, 18, '#fff'); }
    });
    // 장애물
    s.ob.forEach(function (ob) {
      var y = sy(obY(ob, s)), x = sx(ob.x);
      // 화면 위쪽 바로 너머에 있는 장애물은 미리 경고
      if (y < 20 && y > -420) { warn.push(x); return; }
      if (y < -70 || y > H + 70) return;
      ctx.lineJoin = 'round';
      if (ob.k === 'cone') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 16, 22, 9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ff6a00'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x + 20, y + 14); ctx.lineTo(x - 20, y + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillRect(x - 11, y - 4, 22, 6); ctx.fillStyle = '#222'; rrect(ctx, x - 24, y + 12, 48, 7, 3); ctx.fill();
      } else if (ob.k === 'rock') {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 4, y + 10, 28, 14, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#c9a26b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, y, 28, 21, 0.2, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a67c48'; ctx.beginPath(); ctx.ellipse(x + 6, y + 5, 14, 9, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#e3c48f'; ctx.beginPath(); ctx.ellipse(x - 8, y - 7, 9, 6, 0, 0, 7); ctx.fill();
      } else if (ob.k === 'puddle') {
        ctx.fillStyle = 'rgba(40,140,255,0.85)'; ctx.strokeStyle = '#bfe4ff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, y, 36, 20, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - 8, y - 4, 14, 6, 0, 0, 7); ctx.stroke();
      } else {
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(ctx, -14, -22, 34, 54, 10); ctx.fill();
        ctx.fillStyle = 'hsl(' + ob.hue + ',85%,55%)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; rrect(ctx, -18, -28, 36, 56, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(20,30,50,0.75)'; rrect(ctx, -12, -20, 24, 10, 3); ctx.fill(); rrect(ctx, -12, 10, 24, 9, 3); ctx.fill();
        ctx.fillStyle = '#ff2020'; ctx.fillRect(-15, 24, 7, 4); ctx.fillRect(8, 24, 7, 4);
        ctx.restore();
      }
    });
    o.peels.forEach(function (pe) { var y = sy(pe.y); if (y < -30 || y > H + 30) return; var x = sx(pe.x); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(x + 3, y + 5, 20, 0, 7); ctx.fill(); ctx.fillStyle = '#ff9a1f'; for (var a = 0; a < 4; a++) { ctx.save(); ctx.translate(x, y); ctx.rotate(a * 1.57 + 0.4); ctx.beginPath(); ctx.ellipse(10, 0, 11, 6, 0, 0, 7); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); });
    // 상대 차 (같은 길 위 유령)
    var op = s.pl[1 - p], oy = sy(op.y);
    if (oy > -60 && oy < H + 60) { ctx.globalAlpha = 0.35; car(ctx, 1 - p, sx(op.x), oy, op, s); ctx.globalAlpha = 1; }
    car(ctx, p, sx(o.x), carY, o, s);
    });
    // 속도 줄
    if (o.boost > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; for (var l = 0; l < 6; l++) { var lx = vx + 30 + ((l * 79 + Math.floor(s.t * 30) * 13) % (VW - 60)), ly = (l * 97 + s.t * 900) % H; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 40); ctx.stroke(); } }
    // 정보
    ctx.fillStyle = 'rgba(15,20,40,0.6)'; rrect(ctx, vx + 10, 10, 150, 64, 12); ctx.fill();
    drawChar(ctx, p, vx + 32, 34, 14, { noShadow: true });
    txt(ctx, CHAR[p].name + (view.me === p ? ' (나)' : ''), vx + 52, 32, 14, CHAR[p].light, 'left');
    txt(ctx, Math.round(o.v / 3) + ' km/h · 코인 ' + o.coins, vx + 20, 58, 12, '#fff', 'left', false);
    ctx.fillStyle = 'rgba(15,20,40,0.6)'; rrect(ctx, vx + VW - 74, 10, 64, 64, 14); ctx.fill();
    if (o.item) {
      var ix = vx + VW - 42, iy = 42;
      if (o.item === 'boost') { ctx.fillStyle = '#ff6b3d'; ctx.beginPath(); ctx.moveTo(ix - 12, iy + 12); ctx.lineTo(ix, iy - 16); ctx.lineTo(ix + 12, iy + 12); ctx.lineTo(ix, iy + 4); ctx.fill(); }
      else if (o.item === 'shield') { ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(ix, iy, 15, 0, 7); ctx.stroke(); }
      else { ctx.fillStyle = '#ff9a1f'; for (var a2 = 0; a2 < 4; a2++) { ctx.save(); ctx.translate(ix, iy); ctx.rotate(a2 * 1.57); ctx.beginPath(); ctx.ellipse(9, 0, 9, 5, 0, 0, 7); ctx.fill(); ctx.restore(); } }
      txt(ctx, o.item === 'boost' ? '부스터' : o.item === 'shield' ? '방패' : '귤껍질', ix, 84, 11, '#fff');
    } else txt(ctx, '아이템', vx + VW - 42, 42, 11, 'rgba(255,255,255,0.4)', 'center', false);
    warn.forEach(function (x) { var a = 0.5 + 0.5 * Math.sin(s.t * 12); ctx.fillStyle = 'rgba(255,50,50,' + (0.6 + a * 0.4) + ')'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 84); ctx.lineTo(x - 15, 110); ctx.lineTo(x + 15, 110); ctx.closePath(); ctx.fill(); ctx.stroke(); txt(ctx, '!', x, 101, 15, '#fff'); });
    if (o.msgT > 0) { ctx.globalAlpha = Math.min(1, o.msgT * 3); txtOutline(ctx, o.msg, cx, 140, 22, '#ffe08a'); ctx.globalAlpha = 1; }
    if (o.fin) txtOutline(ctx, (s.over === p ? '1등!' : '도착!'), cx, 200, 40, '#ffd24a');
    ctx.restore();
  }
  function render(ctx, s, view) {
    drawView(ctx, s, 0, view); drawView(ctx, s, 1, view);
    // 가운데 진행 막대
    var mx = W / 2;
    ctx.fillStyle = '#1b2440'; ctx.fillRect(VW, 0, W - 2 * VW, H);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; rrect(ctx, mx - 4, 40, 8, H - 80, 4); ctx.fill();
    for (var p = 0; p < 2; p++) { var k = clamp(s.pl[p].y / LEN, 0, 1); drawChar(ctx, p, mx, H - 40 - k * (H - 80), 9, { noShadow: true }); }
    txt(ctx, '도착', mx, 24, 10, '#fff');
    if (s.start > 0) txtOutline(ctx, s.start > 2.2 ? '3' : s.start > 1.2 ? '2' : s.start > 0.2 ? '1' : '출발!', W / 2, H / 2 - 40, 80, '#ffd24a');
    if (s.start > 2.6) banner(ctx, '귤 레이싱', '좌우로 피하고 ?상자를 먹으면 아이템!');
    if (s.over > -2 && s.overT > 0.8) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var o = s.pl[p], inp = emptyInput();
    mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || o.fin) return inp;
    var lvl = mem.lvl || 1;
    var lanes = [-0.667, -0.33, 0, 0.33, 0.667], best = 0, bs = -1e9;
    lanes.forEach(function (lx) {
      var sc = -Math.abs(lx - o.x) * 40 - Math.abs(lx) * 10;
      s.ob.forEach(function (ob) { var dy = obY(ob, s) - o.y; if (dy > -30 && dy < 470 * lvl) { var dd = Math.abs(ob.x - lx); if (dd < 0.3) sc -= (0.3 - dd) * 3000 * (1 - dy / 600); } });
      o.peels.forEach(function (pe) { var dy = pe.y - o.y; if (dy > -20 && dy < 380) { var dd = Math.abs(pe.x - lx); if (dd < 0.3) sc -= (0.3 - dd) * 3000; } });
      s.it.forEach(function (it, k) { if (o.got[k]) return; var dy = it.y - o.y; if (dy > 0 && dy < 300 && Math.abs(it.x - lx) < 0.2) sc += it.k === 'box' && !o.item ? 260 : 90; });
      if (sc > bs) { bs = sc; best = lx; }
    });
    if (mem.err === undefined || (s.t * 2 | 0) !== mem.et) { mem.et = s.t * 2 | 0; mem.err = (rnd({ seed: (s.t * 337) | 0 }) - 0.5) * 0.25 / lvl; }
    var d = best + mem.err - o.x;
    inp.dx = Math.abs(d) > 0.04 ? clamp(d * 4, -1, 1) : 0;
    if (o.item) {
      var clear = !s.ob.some(function (ob) { var dy = obY(ob, s) - o.y; return dy > 0 && dy < 700 && Math.abs(ob.x - o.x) < 0.35; });
      if (o.item !== 'boost' || clear) { mem.an++; inp.an = mem.an; }
    }
    return inp;
  }

  GAMES.push({
    id: 'race', music: 'race', name: '귤 레이싱', sub: '피하고 먹고 먼저 도착', color: '#e8433a',
    controls: 'stick', mirror: false, labels: { a: '아이템', b: '' },
    bands: ['#4f9a3d', '#4f9a3d'], // 남는 화면 칸 색
    local: { bg: '#4f9a3d', crop: function (p) { return [VX[p], 0, VW, H]; } }, // 한 폰 둘이서: 반쪽마다 내 길만
    shakeOn: { lose: 8, spike: 4 }, // 이 일이 생기면 화면이 살짝 흔들림
    help: '차는 저절로 달려요. 위쪽에 빨간 ! 가 깜빡이면 그 줄에 장애물이 와요. 좌우로 움직여 콘·돌·차·물웅덩이를 피하고, ?상자를 먹으면 아이템이 생겨요. 부스터는 빨리, 방패는 한 번 막아 주고, 귤껍질은 상대 길 앞에 떨어져요. 먼저 도착하면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
