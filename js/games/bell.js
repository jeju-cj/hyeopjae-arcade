'use strict';
// 18. 과일 종치기 — 차례로 카드를 뒤집다가, 보이는 같은 과일이 딱 5개면 종을 땡!
// 원작에서 배운 점: 과일 4종(1~5개, 과일마다 14장, 모두 56장)을 똑같이 나눠 엎어 두고 차례로 한 장씩 뒤집음.
// 펼친 맨 위 카드들에서 한 과일이 정확히 5개면 먼저 종을 친 사람이 펼친 카드를 모두 가져감.
// 잘못 치면 상대에게 카드 1장. 내 차례에 뒤집을 카드가 없으면 짐.
// 오락실답게 바꾼 점: 2분 30초 제한(끝나면 카드 많은 쪽 승), 오래 안 뒤집으면 저절로 뒤집힘, 마지막 30초는 더 빨리.
(function () {
  var TIME = 150, RUSH = 30, FLIPDUR = 0.24, BX = W / 2, BY = H / 2 + 6, BR = 64;
  var FR = [ // 귤, 딸기, 키위, 포도
    { name: '귤', c: '#ff9a1a', d: '#d8650a', l: '#ffd08a' },
    { name: '딸기', c: '#ee3a4a', d: '#b01e2e', l: '#ff9aa4' },
    { name: '키위', c: '#8cc63a', d: '#4f7a1e', l: '#d8f09a' },
    { name: '포도', c: '#8a4ad0', d: '#56288c', l: '#c8a0ff' }
  ];
  var NCOUNT = [0, 5, 3, 3, 2, 1]; // 과일 n개짜리 카드 장수 (과일마다 14장)
  var CW = 132, CH = 184;
  function deckPos(p) { return { x: p ? W - 96 : 96, y: BY }; }
  function pilePos(p) { return { x: p ? BX + 170 : BX - 170, y: BY }; }

  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, start: 2.4, time: TIME, deck: [[], []], pile: [[], []], turn: 0, flipT: 0, anim: null, lock: 0, res: null, pen: [0, 0], ringT: 0, fly: [], fx: [], late: [0, 0], best: [0, 0] };
    var all = [];
    for (var f = 0; f < 4; f++) for (var n = 1; n <= 5; n++) for (var k = 0; k < NCOUNT[n]; k++) all.push(f * 10 + n);
    for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(rnd(s) * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
    all.forEach(function (c, i2) { s.deck[i2 % 2].push(c); });
    s.turn = rnd(s) < 0.5 ? 0 : 1;
    return s;
  }
  function tops(s) { return [s.pile[0][s.pile[0].length - 1], s.pile[1][s.pile[1].length - 1]]; }
  function counts(s) { var c = [0, 0, 0, 0]; tops(s).forEach(function (k) { if (k != null) c[Math.floor(k / 10)] += k % 10; }); return c; }
  function fiveOf(s) { var c = counts(s); for (var f = 0; f < 4; f++) if (c[f] === 5) return f; return -1; }
  function total(s, p) { return s.deck[p].length + s.pile[p].length; }
  function onMyDeck(p, x, y) { var d = deckPos(p); return Math.abs(x - d.x) < 120 && Math.abs(y - d.y) < 170; }
  function onBell(x, y) { return dist(x, y, BX, BY) < BR * 1.35; }

  function flip(s, p) {
    if (!s.deck[p].length) { finish(s, 1 - p, CHAR[p].name + ' 카드가 다 떨어졌어요'); return; }
    s.anim = { p: p, c: s.deck[p].shift(), t: 0 }; s.flipT = 0; ev(s, 'throw');
  }
  function finish(s, w, why) {
    if (s.over > -2) return;
    s.over = w; s.why = why || '';
    s.msg = w < 0 ? '무승부!' : CHAR[w].name + ' 승리!'; ev(s, 'win');
  }
  function ring(s, p) {
    if (s.pen[p] > 0) return;
    if (s.lock > 0) { if (s.res && s.res.ok && s.res.p !== p) { s.late[p] = 0.7; ev(s, 'wall'); } return; }
    s.ringT = 0.45; s.ringer = p; s.hand = [0.35, p];
    var f = fiveOf(s);
    impact(s, BX + (p ? 30 : -30), BY - 40, f >= 0 ? 1.6 : 1, f >= 0 ? '#ffe08a' : '#ff8a6a');
    ev(s, 'bell');
    if (f >= 0) {
      s.res = { p: p, ok: true, f: f, n: s.pile[0].length + s.pile[1].length }; s.lock = 0.85; ev(s, 'goal');
      s.best[p] = Math.max(s.best[p], s.res.n);
      s.fx.push({ k: 'five', f: f, t: 1.1 });
    } else {
      s.res = { p: p, ok: false }; s.pen[p] = 0.5; s.lock = 0.35; ev(s, 'lose');
      if (s.deck[p].length) {
        var c = s.deck[p].shift(); s.deck[1 - p].push(c);
        var a = deckPos(p), b = deckPos(1 - p); s.fly.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: 0, d: 0.45, c: -1 });
      }
      s.fx.push({ k: 'oops', p: p, t: 0.9 });
    }
  }
  function collect(s) {
    var r = s.res, p = r.p, d = deckPos(p);
    for (var q = 0; q < 2; q++) {
      var pp = pilePos(q);
      s.pile[q].forEach(function (c, i) { if (i >= s.pile[q].length - 4) s.fly.push({ x0: pp.x, y0: pp.y, x1: d.x, y1: d.y, t: -i * 0.02 + (s.pile[q].length - 4) * 0.02, d: 0.4, c: -1 }); });
      Array.prototype.push.apply(s.deck[p], s.pile[q]); s.pile[q] = [];
    }
    s.turn = p; s.flipT = 0; ev(s, 'coin');
  }

  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    s.fly.forEach(function (f) { f.t += DT; }); s.fly = s.fly.filter(function (f) { return f.t < f.d; });
    s.ringT = Math.max(0, s.ringT - DT); if (s.hand) { s.hand[0] -= DT; if (s.hand[0] <= 0) s.hand = null; }
    for (var p0 = 0; p0 < 2; p0++) { s.pen[p0] = Math.max(0, s.pen[p0] - DT); s.late[p0] = Math.max(0, s.late[p0] - DT); }
    var pr = [pressed(s, 0, inp[0], 'a'), pressed(s, 1, inp[1], 'a')];
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.start > 0) { s.start -= DT; return; }
    s.time -= DT;
    if (s.time <= 0) { s.time = 0; var a = total(s, 0), b = total(s, 1); finish(s, a === b ? -1 : a > b ? 0 : 1, '시간 끝! 카드 ' + a + ' : ' + b); return; }
    if (s.anim) { s.anim.t += DT; if (s.anim.t >= FLIPDUR) { s.pile[s.anim.p].push(s.anim.c); s.turn = 1 - s.anim.p; s.anim = null; s.flipT = 0; ev(s, 'pop'); } }
    if (s.lock > 0) {
      s.lock -= DT;
      if (s.lock <= 0) { if (s.res && s.res.ok) collect(s); s.res = null; }
    }
    // 같은 순간에 둘 다 치면 순서를 공정하게 섞음
    var order = rnd(s) < 0.5 ? [0, 1] : [1, 0];
    order.forEach(function (p) {
      if (!pr[p]) return;
      var x = inp[p].tx, y = inp[p].ty;
      if (onBell(x, y)) ring(s, p);
      else if (s.turn === p && !s.anim && s.lock <= 0 && (onMyDeck(p, x, y) || (p ? x > BX + BR : x < BX - BR))) flip(s, p);
    });
    if (s.over > -2) return;
    if (!s.anim && s.lock <= 0) {
      s.flipT += DT;
      if (s.flipT > (s.time <= RUSH ? 1.5 : 2.6)) flip(s, s.turn);
    }
    for (var q = 0; q < 2; q++) if (!s.anim && s.lock <= 0 && total(s, q) === 0) finish(s, 1 - q, CHAR[q].name + ' 카드가 다 떨어졌어요');
  }
  function result(s) { return s.over > -2 && s.overT > 2.2 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  function fruitPix(c, f, cx, cy) {
    var F = FR[f], x, y;
    function px(xx, yy, col) { c.fillStyle = col; c.fillRect(cx + xx, cy + yy, 1, 1); }
    function disc(r, ox, oy, col, hi) { for (y = -r; y <= r; y++) for (x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) px(x + ox, y + oy, (hi && x < -r * 0.2 && y < -r * 0.2 && x * x + y * y > r * r * 0.15) ? hi : col); }
    if (f === 0) { // 귤
      disc(4, 0, 1, F.c, F.l); for (x = -3; x <= 3; x++) px(x, 5, F.d); px(0, -4, '#6a4a2a'); px(1, -5, '#3e9a3a'); px(2, -5, '#3e9a3a'); px(2, -4, '#5cc85c');
    } else if (f === 1) { // 딸기
      for (y = -2; y <= 5; y++) { var hw = y < 1 ? 4 : 4 - (y - 1); for (x = -hw; x <= hw; x++) px(x, y, x < -1 && y < 2 ? F.l : F.c); }
      [[-2, 0], [1, 1], [-1, 3], [2, -1], [0, -1], [1, 3]].forEach(function (q) { px(q[0], q[1], '#ffe08a'); });
      for (x = -3; x <= 3; x++) px(x, -3, '#3e9a3a'); px(-1, -4, '#3e9a3a'); px(1, -4, '#3e9a3a'); px(0, -5, '#2f7a2c');
    } else if (f === 2) { // 키위 (자른 단면)
      disc(5, 0, 0, '#7a5530'); disc(4, 0, 0, F.c); disc(2, 0, 0, F.l); px(0, 0, '#fff7d8');
      [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [2, -2], [-2, 2]].forEach(function (q) { px(q[0], q[1], '#1e1e1e'); });
    } else { // 포도
      [[-2, -1], [1, -1], [3, -1], [-1, 1], [2, 1], [0, 3], [-3, 1], [1, 4]].forEach(function (q) { disc(1, q[0], q[1], F.c); px(q[0] - 1, q[1] - 1, F.l); });
      px(0, -4, '#6a4a2a'); px(1, -5, '#6a4a2a'); px(-1, -4, '#3e9a3a'); px(-2, -4, '#3e9a3a');
    }
  }
  var PIPS = { 1: [[0, 0]], 2: [[0, -1], [0, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] };
  function cardFace(card) {
    return PIX.lowres('bellcard' + card, CW, CH, 4, function (c, w, h) {
      c.fillStyle = '#3a2a1e'; c.fillRect(1, 0, w - 2, h); c.fillRect(0, 1, w, h - 2);
      c.fillStyle = '#fffaf0'; c.fillRect(2, 1, w - 4, h - 2); c.fillRect(1, 2, w - 2, h - 4);
      c.fillStyle = '#f2e6cc'; c.fillRect(2, h - 4, w - 4, 2);
      var f = Math.floor(card / 10), n = card % 10, gx = 10, gy = 13;
      PIPS[n].forEach(function (q) { fruitPix(c, f, Math.round(w / 2 + q[0] * gx), Math.round(h / 2 + q[1] * gy)); });
    });
  }
  function cardBack() {
    return PIX.lowres('bellback', CW, CH, 4, function (c, w, h) {
      c.fillStyle = '#1e2440'; c.fillRect(1, 0, w - 2, h); c.fillRect(0, 1, w, h - 2);
      c.fillStyle = '#ff8a1a'; c.fillRect(2, 1, w - 4, h - 2); c.fillRect(1, 2, w - 2, h - 4);
      c.fillStyle = '#2c3a78'; c.fillRect(4, 4, w - 8, h - 8);
      for (var y = 6; y < h - 6; y += 6) for (var x = 6 + ((y / 6) % 2) * 3; x < w - 6; x += 6) { c.fillStyle = '#3e52a0'; c.fillRect(x, y, 2, 2); }
      fruitPix(c, 0, Math.round(w / 2), Math.round(h / 2));
    });
  }
  function bg(c, w, h) {
    for (var y = 0; y < h; y++) { c.fillStyle = y % 12 < 6 ? '#2f7a4a' : '#2c7246'; c.fillRect(0, y, w, 1); }
    for (var n = 0; n < 260; n++) { c.fillStyle = n % 3 ? '#348452' : '#286a40'; c.fillRect((n * 53) % w, (n * 29) % h, 1, 1); }
    c.fillStyle = '#7a4a26'; c.fillRect(0, 0, w, 4); c.fillRect(0, h - 4, w, 4); c.fillStyle = '#9a6234'; c.fillRect(0, 1, w, 1); c.fillRect(0, h - 3, w, 1);
    // 가운데 종 받침 자국
    c.fillStyle = '#286a40'; for (var yy = -22; yy <= 22; yy++) for (var xx = -22; xx <= 22; xx++) if (xx * xx + yy * yy < 22 * 22 && xx * xx + yy * yy > 19 * 19) c.fillRect(w / 2 + xx, h / 2 + 1 + yy, 1, 1);
  }
  function drawCard(ctx, img, x, y, sx, rot, lift) {
    ctx.save(); ctx.translate(x, y - (lift || 0)); if (rot) ctx.rotate(rot); ctx.scale(sx, 1);
    if (lift) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-CW / 2 + 6, -CH / 2 + 10 + lift, CW, CH); }
    PIX.blit(ctx, img, -CW / 2, -CH / 2, CW, CH); ctx.restore();
  }
  function drawBell(ctx, s) {
    var sh = s.ringT > 0 ? Math.sin(s.ringT * 70) * s.ringT * 10 : 0, pressY = s.ringT > 0.3 ? 6 : 0;
    PIX.pixelate(ctx, BX - 90, BY - 90, 180, 170, 4, function (c) {
      c.save(); c.translate(BX, BY); c.rotate(sh * 0.01);
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(4, 54, 70, 16, 0, 0, 7); c.fill();
      c.fillStyle = '#8a6a1e'; c.beginPath(); c.ellipse(0, 44, 66, 16, 0, 0, 7); c.fill();
      c.fillStyle = '#e8b83a'; c.beginPath(); c.moveTo(-62, 40); c.quadraticCurveTo(-58, -40, 0, -46); c.quadraticCurveTo(58, -40, 62, 40); c.closePath(); c.fill();
      c.fillStyle = '#ffe07a'; c.beginPath(); c.moveTo(-40, 30); c.quadraticCurveTo(-38, -24, -6, -36); c.quadraticCurveTo(-26, -10, -24, 30); c.closePath(); c.fill();
      c.fillStyle = '#b8861e'; c.fillRect(-62, 34, 124, 8);
      c.fillStyle = '#c0c6cf'; c.fillRect(-8, -58 + pressY, 16, 14); c.fillStyle = '#eef2f6'; c.fillRect(-14, -64 + pressY, 28, 8);
      c.restore();
    });
    if (s.ringT > 0) { // 소리 물결
      var k = 1 - s.ringT / 0.45; ctx.strokeStyle = 'rgba(255,240,170,' + (1 - k) + ')'; ctx.lineWidth = 5;
      for (var i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(BX, BY - 4, BR + 10 + k * 70 + i * 22, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    }
  }
  function render(ctx, s, view) {
    ctx.save(); if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    PIX.blit(ctx, PIX.lowres('bellbg', W, H, 4, bg), 0, 0, W, H);
    var five = s.res && s.res.ok && s.lock > 0;
    for (var p = 0; p < 2; p++) {
      var d = deckPos(p), pp = pilePos(p), my = s.turn === p && !s.anim && s.lock <= 0 && s.over < -1 && s.start <= 0;
      // 캐릭터 (내 쪽 끝)
      var an = s.over > -2 ? (s.over === p ? 'win' : 'hurt') : (s.res && s.lock > 0 ? (s.res.p === p ? (s.res.ok ? 'win' : 'hurt') : 'idle') : 'idle');
      drawChar(ctx, p, p ? W - 28 : 28, 70, 22, { face: p ? -1 : 1, anim: an, t: s.t, phase: p });
      // 엎은 카드 더미 (두께)
      var nd = s.deck[p].length;
      if (my) { var gl = 0.45 + 0.35 * Math.sin(s.t * 8); ctx.fillStyle = 'rgba(255,220,90,' + gl + ')'; rrect(ctx, d.x - CW / 2 - 10, d.y - CH / 2 - 14, CW + 20, CH + 24, 14); ctx.fill(); }
      for (var k = Math.min(6, Math.ceil(nd / 5)) - 1; k >= 0; k--) drawCard(ctx, cardBack(), d.x - k * 1.5, d.y - k * 2.5, 1, 0, 0);
      if (!nd) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.strokeRect(d.x - CW / 2, d.y - CH / 2, CW, CH); ctx.setLineDash([]); }
      // 내 차례 시간 고리
      if (my) { var lim = s.time <= RUSH ? 1.5 : 2.6, fr = Math.max(0, 1 - s.flipT / lim); ctx.strokeStyle = fr < 0.35 ? '#ff6a4a' : '#ffe07a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(d.x, d.y + CH / 2 + 26, 14, -Math.PI / 2, -Math.PI / 2 + fr * Math.PI * 2); ctx.stroke(); }
      // 펼친 카드 더미 (밑에 깔린 카드가 살짝 보이게)
      var pl = s.pile[p];
      for (var j = Math.max(0, pl.length - 3); j < pl.length; j++) {
        var off = (j - pl.length + 1), rot = ((pl[j] * 37 + j * 11) % 9 - 4) * 0.012;
        var top = j === pl.length - 1, pop = top && five ? Math.sin(Math.min(1, (0.85 - s.lock) * 6) * Math.PI) * 10 : 0;
        drawCard(ctx, cardFace(pl[j]), pp.x + off * 6 * (p ? 1 : -1), pp.y + off * 4, 1 + pop * 0.004, rot, pop);
      }
      if (pl.length && five && Math.floor(pl[pl.length - 1] / 10) === s.res.f) { ctx.strokeStyle = 'rgba(255,240,120,' + (0.6 + 0.4 * Math.sin(s.t * 30)) + ')'; ctx.lineWidth = 6; rrect(ctx, pp.x - CW / 2 - 6, pp.y - CH / 2 - 6, CW + 12, CH + 12, 12); ctx.stroke(); }
    }
    // 뒤집는 중인 카드: 더미에서 들어 올려 반 바퀴
    if (s.anim) {
      var A = s.anim, kk = Math.min(1, A.t / FLIPDUR), a0 = deckPos(A.p), b0 = pilePos(A.p), sx = Math.cos(kk * Math.PI);
      drawCard(ctx, sx > 0 ? cardBack() : cardFace(A.c), lerp(a0.x, b0.x, kk), lerp(a0.y, b0.y, kk), Math.max(0.05, Math.abs(sx)), 0, Math.sin(kk * Math.PI) * 30);
    }
    s.fly.forEach(function (f) { if (f.t < 0) return; var k2 = f.t / f.d; drawCard(ctx, cardBack(), lerp(f.x0, f.x1, k2), lerp(f.y0, f.y1, k2), 0.8, k2 * 3, Math.sin(k2 * Math.PI) * 40); });
    drawBell(ctx, s);
    // 종 치는 손
    if (s.hand) {
      var hp = s.hand[1], hk = s.hand[0] / 0.35, hx = BX + (hp ? 1 : -1) * (26 + hk * 120), hy = BY - 70 - hk * 30;
      ctx.fillStyle = CHAR[hp].color || '#ffcf8a'; ctx.beginPath(); ctx.arc(hx, hy, 22, 0, 7); ctx.fill();
      ctx.strokeStyle = CHAR[hp].dark || '#7a4a2a'; ctx.lineWidth = 4; ctx.stroke();
    }
    drawImpacts(ctx, s);
    ctx.restore();
    // 글자 (거울 반전 없이)
    for (var p2 = 0; p2 < 2; p2++) {
      var sideP = view.mirror ? 1 - p2 : p2, dx = sideP ? W - 96 : 96;
      txtOutline(ctx, '' + s.deck[p2].length, dx, BY + CH / 2 + 26 + (s.turn === p2 ? 26 : 0), 18, '#fff', '#1e2440');
      if (s.late[p2] > 0) txtOutline(ctx, '늦었어요!', dx + (sideP ? -60 : 60), BY - CH / 2 - 26, 18, '#ffd0a0', '#3a1e10');
    }
    s.fx.forEach(function (f) {
      if (f.k === 'five') { var k3 = 1 - f.t / 1.1, sc = 1 + Math.max(0, 0.25 - k3) * 3; ctx.save(); ctx.translate(BX, BY - 120); ctx.scale(sc, sc); txtOutline(ctx, FR[f.f].name + ' 다섯! 땡!', 0, 0, 30, '#fff3a0', '#5a2a0a'); ctx.restore(); }
      if (f.k === 'oops') { var sp = view.mirror ? 1 - f.p : f.p; txtOutline(ctx, '앗, 아니에요! 카드 1장', sp ? W - 240 : 240, BY - CH / 2 - 40, 18, '#ffb0a0', '#3a1010'); }
    });
    txtOutline(ctx, Math.ceil(s.time) + '초', BX, BY + 108, 20, s.time <= RUSH ? '#ff9a7a' : '#fff', '#1e2440');
    var sv = view.mirror ? [total(s, 1), total(s, 0)] : [total(s, 0), total(s, 1)];
    void sv;
    scoreHud(ctx, view, total(s, 0), total(s, 1), '카드 수');
    if (s.start > 0 && s.over < -1) banner(ctx, '과일 종치기', '같은 과일이 딱 5개 보이면 종을 쳐요!');
    if (s.over > -2) banner(ctx, s.msg, s.why);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(); mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.over > -2) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    var key = s.pile[0].length + ':' + s.pile[1].length + ':' + (s.lock > 0 ? 1 : 0);
    if (mem.key !== key) { // 보이는 카드가 바뀌면 다시 판단
      mem.key = key; mem.ringAt = -1;
      var r1 = rnd({ seed: (s.pile[0].length * 131 + s.pile[1].length * 71 + p * 17 + s.seed) | 0 }), r2 = rnd({ seed: (s.pile[0].length * 53 + s.pile[1].length * 97 + p * 7 + s.seed) | 0 });
      if (s.lock <= 0 && !s.anim) {
        var f = fiveOf(s), c = counts(s), near = c.some(function (v) { return v === 4 || v === 6; });
        if (f >= 0 && r1 > [0.22, 0.07, 0.015][L]) mem.ringAt = s.t + [0.82, 0.54, 0.36][L] + (r2 - 0.5) * [0.4, 0.2, 0.1][L];
        else if (f < 0 && r1 < (near ? [0.09, 0.03, 0.008] : [0.02, 0.006, 0.001])[L]) mem.ringAt = s.t + [0.9, 0.6, 0.45][L] + r2 * 0.3;
      }
    }
    if (mem.ringAt > 0 && s.t >= mem.ringAt) { mem.ringAt = -1; mem.an++; inp.an = mem.an; inp.tx = BX; inp.ty = BY; return inp; }
    if (s.turn === p && !s.anim && s.lock <= 0) {
      if (mem.flipFor !== s.pile[0].length + s.pile[1].length) { mem.flipFor = s.pile[0].length + s.pile[1].length; mem.flipAt = s.t + [1.0, 0.75, 0.6][L] + rnd({ seed: (mem.flipFor * 29 + s.seed) | 0 }) * 0.5; }
      if (s.t >= mem.flipAt) { mem.flipAt = 1e9; var d = deckPos(p); mem.an++; inp.an = mem.an; inp.tx = d.x; inp.ty = d.y; }
    }
    return inp;
  }

  GAMES.push({
    id: 'bell', music: 'puzzle', name: '과일 종치기', sub: '같은 과일 다섯 개면 땡!', color: '#e8b83a',
    controls: 'tap', mirror: true, labels: {},
    bands: ['#2f7a4a', '#2f7a4a'],
    local: { bg: '#2f7a4a', shared: true, crop: [0, 0, W, H] },
    calm: ['pop', 'coin'],
    help: '내 차례면 내 카드 더미(빛나는 쪽)를 눌러 한 장 뒤집어요. 펼쳐진 맨 위 카드 두 장에서 한 과일이 딱 5개가 되면 가운데 종을 먼저 쳐요. 맞으면 펼친 카드를 모두 가져오고, 틀리면 상대에게 카드 1장을 줘요. 내 차례에 뒤집을 카드가 없으면 져요. 2분 30초가 지나면 카드가 많은 쪽이 이겨요(마지막 30초는 더 빨리 뒤집혀요).',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
