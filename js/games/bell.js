'use strict';
// 18. 과일 종치기 — 차례로 카드를 뒤집다가, 보이는 같은 과일이 딱 5개면 종을 땡!
// 원작에서 배운 점: 과일 4종(1~5개, 과일마다 14장, 모두 56장)을 똑같이 나눠 엎어 두고 차례로 한 장씩 뒤집음.
// 펼친 맨 위 카드들에서 한 과일이 정확히 5개면 먼저 종을 친 사람이 펼친 카드를 모두 가져감.
// 잘못 치면 상대에게 카드 1장. 내 차례에 뒤집을 카드가 없으면 짐.
// 늘 4명이 함께(원작처럼 여럿이): 혼자면 컴퓨터 3명, 둘이서면 사람 둘 + 컴퓨터 둘. 잘못 치면 다른 사람 모두에게 1장씩.
// 오락실답게 바꾼 점: 3분 제한(끝나면 카드 많은 쪽 승), 오래 안 뒤집으면 저절로 뒤집힘, 마지막 30초는 더 빨리.
(function () {
  var N = 4, TIME = 180, RUSH = 30, FLIPDUR = 0.24, BX = W / 2, BY = H / 2 + 10, BR = 64, K = 0.66;
  var FR = [ // 귤, 딸기, 키위, 포도
    { name: '귤', c: '#ff9a1a', d: '#d8650a', l: '#ffd08a' },
    { name: '딸기', c: '#ee3a4a', d: '#b01e2e', l: '#ff9aa4' },
    { name: '키위', c: '#8cc63a', d: '#4f7a1e', l: '#d8f09a' },
    { name: '포도', c: '#8a4ad0', d: '#56288c', l: '#c8a0ff' }
  ];
  var NCOUNT = [0, 5, 3, 3, 2, 1]; // 과일 n개짜리 카드 장수 (과일마다 14장)
  var CW = 132, CH = 184, cw = CW * K, ch = CH * K;
  // 자리: 0 왼쪽, 1 오른쪽 (사람 자리), 2 위, 3 아래 (컴퓨터). 차례는 시계 방향 0 → 2 → 1 → 3
  var SEAT = [
    { dx: 88, dy: BY, px: 236, py: BY, cx: 40, cy: 118, tx: 88, ty: BY + ch / 2 + 22 },
    { dx: W - 88, dy: BY, px: W - 236, py: BY, cx: W - 40, cy: 118, tx: W - 88, ty: BY + ch / 2 + 22 },
    { dx: 330, dy: 118, px: BX, py: 120, cx: 214, cy: 84, tx: 330, ty: 118 + ch / 2 + 18 },
    { dx: W - 330, dy: H - 92, px: BX, py: H - 96, cx: W - 214, cy: H - 74, tx: W - 330 - cw / 2 - 26, ty: H - 92 }
  ];
  var ORDER = [0, 2, 1, 3];
  function deckPos(p) { return { x: SEAT[p].dx, y: SEAT[p].dy }; }
  function pilePos(p) { return { x: SEAT[p].px, y: SEAT[p].py }; }

  function create(seed, opts) {
    opts = opts || {};
    var s = { seed: seed | 0, t: 0, over: -2, start: 2.4, time: TIME, deck: [], pile: [], out: [], pen: [], late: [], turn: 0, flipT: 0, anim: null, lock: 0, res: null, ringT: 0, fly: [], fx: [], aan: [0, 0, 0, 0],
      humans: opts.local || opts.online ? [0, 1] : [0], lvl: opts.lvl || 1, aim: [null, null, {}, {}] };
    for (var p = 0; p < N; p++) { s.deck.push([]); s.pile.push([]); s.out.push(false); s.pen.push(0); s.late.push(0); }
    // 컴퓨터 둘은 두 사람과 겹치지 않는 캐릭터
    var used = [CHARS.indexOf(CHAR[0]), CHARS.indexOf(CHAR[1])];
    s.ch = used.slice();
    for (var i = 0; i < CHARS.length && s.ch.length < N; i++) if (used.indexOf(i) < 0) s.ch.push(i);
    var all = [];
    for (var f = 0; f < 4; f++) for (var n = 1; n <= 5; n++) for (var k = 0; k < NCOUNT[n]; k++) all.push(f * 10 + n);
    for (var a = all.length - 1; a > 0; a--) { var j = Math.floor(rnd(s) * (a + 1)), t = all[a]; all[a] = all[j]; all[j] = t; }
    all.forEach(function (c, i2) { s.deck[ORDER[i2 % N]].push(c); });
    s.turn = ORDER[Math.floor(rnd(s) * N)];
    return s;
  }
  function pname(s, p) { return CHARS[s.ch[p]].name; }
  function tops(s) { return s.pile.map(function (pl) { return pl[pl.length - 1]; }); }
  function counts(s) { var c = [0, 0, 0, 0]; tops(s).forEach(function (k) { if (k != null) c[Math.floor(k / 10)] += k % 10; }); return c; }
  function fiveOf(s) { var c = counts(s); for (var f = 0; f < 4; f++) if (c[f] === 5) return f; return -1; }
  function total(s, p) { return s.deck[p].length + s.pile[p].length; }
  function alive(s) { var a = []; for (var p = 0; p < N; p++) if (!s.out[p]) a.push(p); return a; }
  function onMyDeck(p, x, y) { var d = deckPos(p); return Math.abs(x - d.x) < cw / 2 + 50 && Math.abs(y - d.y) < ch / 2 + 50; }
  function onBell(x, y) { return dist(x, y, BX, BY) < BR * 1.4; }
  function nextTurn(s, from) {
    var i = ORDER.indexOf(from);
    for (var k = 1; k <= N; k++) { var q = ORDER[(i + k) % N]; if (!s.out[q]) return q; }
    return from;
  }
  function knockOut(s, p) {
    if (s.out[p]) return;
    s.out[p] = true; s.fx.push({ k: 'out', p: p, t: 1.6 }); ev(s, 'lose');
    if (s.turn === p) { s.turn = nextTurn(s, p); s.flipT = 0; }
    checkEnd(s);
  }
  function checkEnd(s) {
    if (s.over > -2) return;
    var al = alive(s), humAlive = s.humans.filter(function (h) { return !s.out[h]; });
    if (al.length <= 1) { finish(s, al.length ? al[0] : -1, '마지막까지 남았어요'); return; }
    if (!humAlive.length) { // 사람이 모두 떨어지면 카드 많은 컴퓨터가 승리
      var best = -1, bv = -1; al.forEach(function (q) { var v = total(s, q); if (v > bv) { bv = v; best = q; } });
      finish(s, best, s.humans.length > 1 ? '두 사람 모두 떨어졌어요' : '카드가 다 떨어졌어요');
    }
  }
  function finish(s, w, why) {
    if (s.over > -2) return;
    s.over = w; s.why = why || '';
    s.msg = w < 0 ? '무승부!' : pname(s, w) + ' 승리!'; ev(s, 'win');
  }
  function flip(s, p) {
    if (!s.deck[p].length) { knockOut(s, p); return; }
    s.anim = { p: p, c: s.deck[p].shift(), t: 0 }; s.flipT = 0; ev(s, 'throw');
  }
  function ring(s, p) {
    if (s.out[p] || s.pen[p] > 0) return;
    if (s.lock > 0) { if (s.res && s.res.ok && s.res.p !== p) { s.late[p] = 0.7; ev(s, 'wall'); } return; }
    s.ringT = 0.45; s.hand = [0.35, p];
    var f = fiveOf(s), sp = SEAT[p], dx = sp.cx - BX, dy = sp.cy - BY, dl = Math.sqrt(dx * dx + dy * dy) || 1;
    impact(s, BX + dx / dl * 30, BY - 30 + dy / dl * 20, f >= 0 ? 1.6 : 1, f >= 0 ? '#ffe08a' : '#ff8a6a');
    ev(s, 'bell');
    if (f >= 0) {
      var n = 0; s.pile.forEach(function (pl) { n += pl.length; });
      s.res = { p: p, ok: true, f: f, n: n }; s.lock = 0.85; ev(s, 'goal');
      s.fx.push({ k: 'five', f: f, p: p, t: 1.1 });
    } else {
      s.res = { p: p, ok: false }; s.pen[p] = 0.5; s.lock = 0.35; ev(s, 'lose');
      alive(s).forEach(function (q) { // 다른 사람 모두에게 1장씩
        if (q === p || !s.deck[p].length) return;
        s.deck[q].push(s.deck[p].shift());
        var a = deckPos(p), b = deckPos(q); s.fly.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: 0, d: 0.45 });
      });
      s.fx.push({ k: 'oops', p: p, t: 0.9 });
      if (!total(s, p)) knockOut(s, p);
    }
  }
  function collect(s) {
    var p = s.res.p, d = deckPos(p);
    for (var q = 0; q < N; q++) {
      var pp = pilePos(q), L = s.pile[q].length;
      for (var i = Math.max(0, L - 3); i < L; i++) s.fly.push({ x0: pp.x, y0: pp.y, x1: d.x, y1: d.y, t: -(L - 1 - i) * 0.03, d: 0.4 });
      Array.prototype.push.apply(s.deck[p], s.pile[q]); s.pile[q] = [];
    }
    s.turn = p; s.flipT = 0; ev(s, 'coin');
    for (var r = 0; r < N; r++) if (!s.out[r] && !total(s, r)) knockOut(s, r);
  }

  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    s.fly.forEach(function (f) { f.t += DT; }); s.fly = s.fly.filter(function (f) { return f.t < f.d; });
    s.ringT = Math.max(0, s.ringT - DT); if (s.hand) { s.hand[0] -= DT; if (s.hand[0] <= 0) s.hand = null; }
    for (var p0 = 0; p0 < N; p0++) { s.pen[p0] = Math.max(0, s.pen[p0] - DT); s.late[p0] = Math.max(0, s.late[p0] - DT); }
    var all = [inp[0], inp[1], ai(s, 2, s.aim[2]), ai(s, 3, s.aim[3])];
    var pr = [pressed(s, 0, inp[0], 'a'), pressed(s, 1, inp[1], 'a'), all[2].an !== s.aan[2], all[3].an !== s.aan[3]];
    s.aan[2] = all[2].an; s.aan[3] = all[3].an;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.start > 0) { s.start -= DT; return; }
    s.time -= DT;
    if (s.time <= 0) {
      s.time = 0; var best = -1, bv = -1, tie = false;
      alive(s).forEach(function (q) { var v = total(s, q); if (v > bv) { bv = v; best = q; tie = false; } else if (v === bv) tie = true; });
      finish(s, tie ? -1 : best, '시간 끝! 카드가 가장 많아요'); return;
    }
    if (s.anim) { s.anim.t += DT; if (s.anim.t >= FLIPDUR) { s.pile[s.anim.p].push(s.anim.c); s.turn = nextTurn(s, s.anim.p); s.anim = null; s.flipT = 0; ev(s, 'pop'); } }
    if (s.lock > 0) {
      s.lock -= DT;
      if (s.lock <= 0) { if (s.res && s.res.ok) collect(s); s.res = null; }
    }
    if (s.over > -2) return;
    // 같은 순간에 여럿이 치면 순서를 공정하게 섞음
    var order = [0, 1, 2, 3];
    for (var a = 3; a > 0; a--) { var j = Math.floor(rnd(s) * (a + 1)), t = order[a]; order[a] = order[j]; order[j] = t; }
    order.forEach(function (p) {
      if (!pr[p] || s.out[p] || s.over > -2) return;
      var x = all[p].tx, y = all[p].ty;
      if (onBell(x, y)) ring(s, p);
      else if (s.turn === p && !s.anim && s.lock <= 0 && (onMyDeck(p, x, y) || (p === 0 && x < BX - BR - 80) || (p === 1 && x > BX + BR + 80))) flip(s, p);
    });
    if (s.over > -2) return;
    if (!s.anim && s.lock <= 0) {
      s.flipT += DT;
      if (s.flipT > (s.time <= RUSH ? 1.5 : 2.6)) flip(s, s.turn);
    }
  }
  function result(s) {
    if (!(s.over > -2 && s.overT > 2.2)) return null;
    if (s.over >= 2) return { winner: -1, label: pname(s, s.over) + '(컴퓨터) 승리!' };
    return { winner: s.over };
  }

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
    if (lift) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-cw / 2 + 5, -ch / 2 + 8 + lift, cw, ch); }
    PIX.blit(ctx, img, -cw / 2, -ch / 2, cw, ch); ctx.restore();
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
    for (var p = 0; p < N; p++) {
      var d = deckPos(p), pp = pilePos(p), sp = SEAT[p], my = s.turn === p && !s.anim && s.lock <= 0 && s.over < -1 && s.start <= 0;
      var an = s.over > -2 ? (s.over === p ? 'win' : 'hurt') : s.out[p] ? 'hurt' : (s.res && s.lock > 0 && s.res.p === p ? (s.res.ok ? 'win' : 'hurt') : 'idle');
      drawChar(ctx, p, sp.cx, sp.cy, 20, { char: s.ch[p], face: sp.cx < BX ? 1 : -1, anim: an, t: s.t, phase: p, alpha: s.out[p] ? 0.45 : 1 });
      var nd = s.deck[p].length;
      if (my) { var gl = 0.45 + 0.35 * Math.sin(s.t * 8); ctx.fillStyle = 'rgba(255,220,90,' + gl + ')'; rrect(ctx, d.x - cw / 2 - 9, d.y - ch / 2 - 11, cw + 18, ch + 20, 12); ctx.fill(); }
      for (var k = Math.min(5, Math.ceil(nd / 5)) - 1; k >= 0; k--) drawCard(ctx, cardBack(), d.x - k * 1.2, d.y - k * 2, 1, 0, 0);
      if (!nd) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]); ctx.strokeRect(d.x - cw / 2, d.y - ch / 2, cw, ch); ctx.setLineDash([]); }
      if (my) { var lim = s.time <= RUSH ? 1.5 : 2.6, fr = Math.max(0, 1 - s.flipT / lim); ctx.strokeStyle = fr < 0.35 ? '#ff6a4a' : '#ffe07a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(d.x + cw / 2 + 16, d.y - ch / 2 + 6, 11, -Math.PI / 2, -Math.PI / 2 + fr * Math.PI * 2); ctx.stroke(); }
      var pl = s.pile[p];
      for (var j = Math.max(0, pl.length - 3); j < pl.length; j++) {
        var off = (j - pl.length + 1), rot = ((pl[j] * 37 + j * 11) % 9 - 4) * 0.012;
        var top = j === pl.length - 1, pop = top && five ? Math.sin(Math.min(1, (0.85 - s.lock) * 6) * Math.PI) * 9 : 0;
        drawCard(ctx, cardFace(pl[j]), pp.x + off * 4, pp.y + off * 3, 1 + pop * 0.004, rot, pop);
      }
      if (pl.length && five && Math.floor(pl[pl.length - 1] / 10) === s.res.f) { ctx.strokeStyle = 'rgba(255,240,120,' + (0.6 + 0.4 * Math.sin(s.t * 30)) + ')'; ctx.lineWidth = 5; rrect(ctx, pp.x - cw / 2 - 5, pp.y - ch / 2 - 5, cw + 10, ch + 10, 10); ctx.stroke(); }
    }
    if (s.anim) {
      var A = s.anim, kk = Math.min(1, A.t / FLIPDUR), a0 = deckPos(A.p), b0 = pilePos(A.p), sx = Math.cos(kk * Math.PI);
      drawCard(ctx, sx > 0 ? cardBack() : cardFace(A.c), lerp(a0.x, b0.x, kk), lerp(a0.y, b0.y, kk), Math.max(0.05, Math.abs(sx)), 0, Math.sin(kk * Math.PI) * 26);
    }
    s.fly.forEach(function (f) { if (f.t < 0) return; var k2 = f.t / f.d; drawCard(ctx, cardBack(), lerp(f.x0, f.x1, k2), lerp(f.y0, f.y1, k2), 0.8, k2 * 3, Math.sin(k2 * Math.PI) * 36); });
    drawBell(ctx, s);
    if (s.hand) { // 종 치는 손 (자리 쪽에서 날아옴)
      var hp = s.hand[1], hk = s.hand[0] / 0.35, sp2 = SEAT[hp], vx = sp2.cx - BX, vy = sp2.cy - BY, vl = Math.sqrt(vx * vx + vy * vy) || 1;
      var hx = BX + vx / vl * (24 + hk * 120), hy = BY - 64 + vy / vl * (10 + hk * 60), C = CHARS[s.ch[hp]];
      ctx.fillStyle = C.color; ctx.beginPath(); ctx.arc(hx, hy, 20, 0, 7); ctx.fill(); ctx.strokeStyle = C.dark; ctx.lineWidth = 4; ctx.stroke();
    }
    drawImpacts(ctx, s);
    ctx.restore();
    // 글자 (거울 반전 없이)
    function X(x) { return view.mirror ? W - x : x; }
    for (var p2 = 0; p2 < N; p2++) {
      var S = SEAT[p2], lbl = s.out[p2] ? '탈락' : '' + total(s, p2);
      txtOutline(ctx, lbl, X(S.tx), S.ty, s.out[p2] ? 15 : 17, s.out[p2] ? '#ffb0a0' : '#fff', '#1e2440');
      txt(ctx, pname(s, p2) + (p2 >= 2 || (p2 === 1 && s.humans.length < 2) ? '·컴' : ''), X(S.cx), S.cy + 30, 11, 'rgba(255,255,255,0.85)');
      if (s.late[p2] > 0) txtOutline(ctx, '늦었어요!', X(S.px), S.py - ch / 2 - 14, 16, '#ffd0a0', '#3a1e10');
    }
    s.fx.forEach(function (f) {
      if (f.k === 'five') { var k3 = 1 - f.t / 1.1, sc = 1 + Math.max(0, 0.25 - k3) * 3; ctx.save(); ctx.translate(BX, BY - 92); ctx.scale(sc, sc); txtOutline(ctx, FR[f.f].name + ' 다섯! ' + pname(s, f.p) + ' 땡!', 0, 0, 24, '#fff3a0', '#5a2a0a'); ctx.restore(); }
      if (f.k === 'oops') { var S2 = SEAT[f.p]; txtOutline(ctx, '앗! 모두에게 1장씩', X(S2.px), S2.py + ch / 2 + 14, 15, '#ffb0a0', '#3a1010'); }
      if (f.k === 'out') { var S3 = SEAT[f.p]; txtOutline(ctx, pname(s, f.p) + ' 탈락!', X(S3.px), S3.py, 22, '#ffb0a0', '#3a1010'); }
    });
    txtOutline(ctx, Math.ceil(s.time) + '초', W - 60, 28, 18, s.time <= RUSH ? '#ff9a7a' : '#fff', '#1e2440');
    if (s.start > 0 && s.over < -1) banner(ctx, '과일 종치기', '4명이 차례로 뒤집다가 같은 과일이 딱 5개면 종을 쳐요!');
    if (s.over > -2) banner(ctx, s.msg, s.why);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(); mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.over > -2 || s.out[p]) return inp;
    var lv = p >= 2 ? s.lvl : (mem.lvl || 1), L = lv < 0.85 ? 0 : lv < 1.15 ? 1 : 2;
    var ex = p >= 2 ? [0.17, 0.05, 0][L] : 0; // 사람 자리 컴퓨터는 입력 지연을 앱이 따로 줌
    var key = s.pile.map(function (pl) { return pl.length; }).join(':') + ':' + (s.lock > 0 ? 1 : 0), nsum = 0;
    s.pile.forEach(function (pl, i) { nsum += pl.length * (i + 3); });
    if (mem.key !== key) { // 보이는 카드가 바뀌면 다시 판단
      mem.key = key; mem.ringAt = -1;
      var r1 = rnd({ seed: (nsum * 131 + p * 17 + s.seed) | 0 }), r2 = rnd({ seed: (nsum * 53 + p * 7 + s.seed) | 0 });
      if (s.lock <= 0 && !s.anim) {
        var f = fiveOf(s), c = counts(s), near = c.some(function (v) { return v === 4 || v === 6; });
        if (f >= 0 && r1 > [0.22, 0.07, 0.015][L]) mem.ringAt = s.t + ex + [0.82, 0.54, 0.36][L] + (r2 - 0.5) * [0.4, 0.2, 0.1][L];
        else if (f < 0 && r1 < (near ? [0.09, 0.03, 0.008] : [0.02, 0.006, 0.001])[L]) mem.ringAt = s.t + ex + [0.9, 0.6, 0.45][L] + r2 * 0.3;
      }
    }
    if (mem.ringAt > 0 && s.t >= mem.ringAt) { mem.ringAt = -1; mem.an++; inp.an = mem.an; inp.tx = BX; inp.ty = BY; return inp; }
    if (s.turn === p && !s.anim && s.lock <= 0) {
      var fk = nsum + s.deck[p].length * 1000;
      if (mem.flipFor !== fk) { mem.flipFor = fk; mem.flipAt = s.t + [1.0, 0.75, 0.6][L] + rnd({ seed: (fk * 29 + p + s.seed) | 0 }) * 0.5; }
      if (s.t >= mem.flipAt) { mem.flipAt = 1e9; var d = deckPos(p); mem.an++; inp.an = mem.an; inp.tx = d.x; inp.ty = d.y; }
    }
    return inp;
  }

  GAMES.push({
    id: 'bell', music: 'puzzle', name: '과일 종치기', sub: '4명이서, 같은 과일 다섯 개면 땡!', color: '#e8b83a',
    controls: 'tap', mirror: true, labels: {},
    bands: ['#2f7a4a', '#2f7a4a'],
    local: { bg: '#2f7a4a', shared: true, crop: [0, 0, W, H] },
    calm: ['pop', 'coin', 'throw'],
    help: '늘 4명이 해요(혼자면 컴퓨터 3명, 둘이서면 컴퓨터 2명이 함께). 내 차례면 내 카드 더미(빛나는 쪽)를 눌러 한 장 뒤집어요. 펼쳐진 맨 위 카드들에서 한 과일이 딱 5개가 되면 가운데 종을 먼저 쳐요. 맞으면 펼친 카드를 모두 가져오고, 틀리면 다른 사람 모두에게 1장씩 줘요. 카드가 다 떨어지면 탈락, 마지막까지 남거나 3분 뒤 카드가 가장 많으면 승리.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
