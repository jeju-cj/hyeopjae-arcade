'use strict';
// 17. 방구차 — 미로 골목을 달리며 깃발 모으기. 빨간 차가 쫓아오면 방구(연기)를 뀌어 멈춰 세워요.
// 원작(미로 자동차 추격) 규칙에서 배운 것: 깃발 10개, 쫓아오는 빨간 차, 연기를 뿌리면 연료가 줄고 닿은 차는 잠시 멈춤,
// 연료가 시간에 따라 줄어듦, 바위에 부딪히면 사고, 특별 깃발. 1대1로 바꿔 화면 한 장 미로에서 깃발을 더 많이 모으면 승리.
(function () {
  var MAP = [
    '...............................',
    '.##.###.#.#.###.###.#.#.###.##.',
    '.##.###.#.#.###.###.#.#.###.##.',
    '.##.........................##.',
    '.##.#.#.###.###.###.###.#.#.##.',
    '.##.#.#.....###.###.....#.#.##.',
    '.##.#.#.###.###.###.###.#.#.##.',
    '............#######............',
    '.##.###.###.###.###.###.###.##.',
    '....###.###.........###.###....',
    '.##.###.###.###.###.###.###.##.',
    '...............................',
    '.##.###.###.#.#.#.#.###.###.##.',
    '.##.###.###.#.#.#.#.###.###.##.',
    '...............................'
  ];
  var GW = 31, GH = 15, CS = 28, OX = (W - GW * CS) / 2, OY = 88, TIME = 100, SP = 4.4, CSP = 3.7;
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var FLAGS = [[0, 5], [11, 8]]; // [r,c] 왼쪽 절반만, 오른쪽은 거울
  var ROCKS = [[5, 5], [12, 13], [9, 2]];
  function road(c, r) { return r >= 0 && r < GH && c >= 0 && c < GW && MAP[r][c] === '.'; }
  function mir(c) { return GW - 1 - c; }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, time: TIME, over: -2, msg: '', start: 2.2, fx: [], puffs: [], items: [], king: null, kingT: 40, fuelT: 14 };
    s.cars = [0, 1].map(function (p) { var c = p ? GW - 1 : 0; return { p: p, x: c, y: 7, d: [p ? -1 : 1, 0], want: null, fl: 0, fuel: 100, spin: 0, dead: 0, inv: 1.5, cd: 0, home: [c, 7], face: p ? -1 : 1, honk: 0 }; });
    s.flags = [];
    FLAGS.forEach(function (f) { s.flags.push({ x: f[1], y: f[0] }); s.flags.push({ x: mir(f[1]), y: f[0] }); });
    s.rocks = [];
    ROCKS.forEach(function (q) { s.rocks.push({ x: q[1], y: q[0] }); s.rocks.push({ x: mir(q[1]), y: q[0] }); });
    s.reds = [13, 17].map(function (c, i) { return { x: c, y: 9, d: [i ? 1 : -1, 0], stun: 0, wait: 1.2 + i * 1.5, k: i, sp: CSP }; });
    return s;
  }
  function center(o) { return Math.abs(o.x - Math.round(o.x)) < 1e-4 && Math.abs(o.y - Math.round(o.y)) < 1e-4; }
  // 길 위를 칸 단위로 달림. want 방향은 갈림길에서 꺾음, 반대 방향은 언제든
  function drive(o, sp, pick) {
    var rem = sp * DT, guard = 0;
    while (rem > 1e-6 && guard++ < 6) {
      if (center(o)) {
        o.x = Math.round(o.x); o.y = Math.round(o.y);
        var nd = pick ? pick(o) : o.want;
        if (nd && road(o.x + nd[0], o.y + nd[1])) o.d = nd;
        if (!road(o.x + o.d[0], o.y + o.d[1])) { o.stop = true; return; }
      } else if (!pick && o.want && o.want[0] === -o.d[0] && o.want[1] === -o.d[1]) o.d = o.want;
      o.stop = false;
      var tx = o.d[0] ? (o.d[0] > 0 ? Math.floor(o.x + 1e-4) + 1 : Math.ceil(o.x - 1e-4) - 1) : o.x;
      var ty = o.d[1] ? (o.d[1] > 0 ? Math.floor(o.y + 1e-4) + 1 : Math.ceil(o.y - 1e-4) - 1) : o.y;
      var dist = Math.abs(tx - o.x) + Math.abs(ty - o.y);
      if (dist <= rem) { o.x = tx; o.y = ty; rem -= dist; } else { o.x += o.d[0] * rem; o.y += o.d[1] * rem; rem = 0; }
    }
  }
  // 길찾기: 목표에서 거꾸로 한 칸씩 거리
  function bfs(tx, ty, block) {
    var D = new Array(GW * GH).fill(1e9), q = [], h = 0;
    if (!road(tx, ty)) return D;
    D[ty * GW + tx] = 0; q.push(tx, ty);
    while (h < q.length) {
      var x = q[h++], y = q[h++], dd = D[y * GW + x];
      for (var k = 0; k < 4; k++) {
        var nx = x + DIRS[k][0], ny = y + DIRS[k][1];
        if (!road(nx, ny) || D[ny * GW + nx] <= dd + 1) continue;
        if (block && block[ny * GW + nx]) continue;
        D[ny * GW + nx] = dd + 1; q.push(nx, ny);
      }
    }
    return D;
  }
  function crash(s, o, why) {
    if (o.dead > 0 || o.inv > 0) return;
    o.dead = 1.6; ev(s, 'splat'); s.shake = 0.25; impact(s, wx(o.x), wy(o.y), 1.3, '#ff7a5a');
    s.fx.push({ k: 'boom', x: o.x, y: o.y, t: 0.6 });
    if (o.fl > 0) { // 깃발 하나를 떨어뜨림: 먼 곳에 다시 생김
      o.fl--; var spot = farSpot(s, o.x, o.y); s.flags.push({ x: spot[0], y: spot[1], drop: 1 });
      s.fx.push({ k: 'txt', x: o.x, y: o.y, t: 1.2, txt: why + ' 깃발 -1' });
    } else s.fx.push({ k: 'txt', x: o.x, y: o.y, t: 1.2, txt: why });
  }
  function farSpot(s, x, y) {
    var best = null, bd = -1;
    for (var n = 0; n < 40; n++) {
      var c = Math.floor(rnd(s) * GW), r = Math.floor(rnd(s) * GH);
      if (!road(c, r) || s.flags.some(function (f) { return f.x === c && f.y === r; }) || s.rocks.some(function (q) { return q.x === c && q.y === r; })) continue;
      var d = Math.abs(c - x) + Math.abs(r - y); if (d > bd) { bd = d; best = [c, r]; }
    }
    return best || [15, 3];
  }
  // 깃발을 먹으면 두 차 모두에게서 먼 곳에 새 깃발
  function newFlag(s) {
    var best = null, bv = -1;
    for (var n = 0; n < 50; n++) {
      var c = Math.floor(rnd(s) * GW), r = Math.floor(rnd(s) * GH);
      if (!road(c, r) || s.flags.some(function (f) { return Math.abs(f.x - c) + Math.abs(f.y - r) < 3; }) || s.rocks.some(function (q) { return q.x === c && q.y === r; }) || (r === 5 && c === 15)) continue;
      var d = Math.min.apply(null, s.cars.map(function (o) { return Math.abs(o.x - c) + Math.abs(o.y - r); }));
      var bal = Math.abs((Math.abs(s.cars[0].x - c) + Math.abs(s.cars[0].y - r)) - (Math.abs(s.cars[1].x - c) + Math.abs(s.cars[1].y - r)));
      var v = Math.min(d, 9) - bal * 0.5; if (v > bv) { bv = v; best = [c, r]; }
    }
    if (best) s.flags.push({ x: best[0], y: best[1], fresh: 0.6 });
  }
  function puff(s, o) {
    var bx = Math.round(o.x - o.d[0] * 0.6), by = Math.round(o.y - o.d[1] * 0.6);
    if (!road(bx, by)) { bx = Math.round(o.x); by = Math.round(o.y); }
    s.puffs.push({ x: bx, y: by, t: 3.2, p: o.p, fx: o.x - o.d[0] * 0.5, fy: o.y - o.d[1] * 0.5 });
    o.fuel = Math.max(0, o.fuel - 5); o.cd = 0.4; ev(s, 'pop');
    s.fx.push({ k: 'bbung', x: o.x - o.d[0] * 0.7, y: o.y - o.d[1] * 0.7, t: 0.6 });
  }
  function step(s, inp) {
    s.t += DT; s.shake = Math.max(0, (s.shake || 0) - DT);
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    var pr = [pressed(s, 0, inp[0], 'a'), pressed(s, 1, inp[1], 'a')];
    if (s.start > 0) { s.start -= DT; return; }
    s.time -= DT;
    s.puffs.forEach(function (q) { q.t -= DT; }); s.puffs = s.puffs.filter(function (q) { return q.t > 0; });
    // 내 차
    s.cars.forEach(function (o) {
      var i = inp[o.p];
      o.inv = Math.max(0, o.inv - DT); o.cd = Math.max(0, o.cd - DT); o.honk = Math.max(0, o.honk - DT);
      if (o.dead > 0) { o.dead -= DT; if (o.dead <= 0) { o.x = o.home[0]; o.y = o.home[1]; o.d = [o.p ? -1 : 1, 0]; o.inv = 2; } return; }
      o.fuel = Math.max(0, o.fuel - DT * 0.9);
      if (Math.abs(i.dx) > 0.35 || Math.abs(i.dy) > 0.35) o.want = Math.abs(i.dx) > Math.abs(i.dy) ? [i.dx > 0 ? 1 : -1, 0] : [0, i.dy > 0 ? 1 : -1];
      if (o.d[0]) o.face = o.d[0];
      if (pr[o.p] && o.cd <= 0 && o.fuel >= 5) puff(s, o);
      if (o.spin > 0) { o.spin -= DT; return; }
      drive(o, o.fuel > 0 ? SP : SP * 0.55);
    });
    // 차끼리 부딪히면 튕김
    var a = s.cars[0], b = s.cars[1];
    if (a.dead <= 0 && b.dead <= 0 && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 0.8) {
      [a, b].forEach(function (o) { o.d = [-o.d[0], -o.d[1]]; o.want = o.d; o.honk = 0.4; });
      var sep = 0.8 - (Math.abs(a.x - b.x) + Math.abs(a.y - b.y));
      drive(a, sep * 30); drive(b, sep * 30); ev(s, 'wall');
    }
    // 빨간 차
    var nRed = s.t > 50 && s.reds.length < 3 ? 1 : 0;
    if (nRed) { s.reds.push({ x: 15, y: 9, d: [0, 1], stun: 0, wait: 0.5, k: 2, sp: CSP }); s.fx.push({ k: 'txt', x: 15, y: 9, t: 1.5, txt: '빨간 차 하나 더!' }); ev(s, 'go'); }
    if (!s.bt || s.t - s.bt > 0.25) { // 길 지도 다시 계산
      s.bt = s.t; s.maps = s.cars.map(function (o) { var tx = Math.round(o.x), ty = Math.round(o.y); return bfs(tx, ty); });
      s.ambush = s.cars.map(function (o) { var tx = Math.round(o.x + o.d[0] * 4), ty = Math.round(o.y + o.d[1] * 4); return road(tx, ty) ? bfs(tx, ty) : null; });
    }
    s.reds.forEach(function (e) {
      if (e.wait > 0) { e.wait -= DT; return; }
      if (e.stun > 0) { e.stun -= DT; return; }
      e.sp = Math.min(SP * 0.98, CSP + s.t * 0.006);
      drive(e, e.sp, function (o) {
        var tgt = s.cars.map(function (c, ci) { return c.dead > 0 ? 1e9 : s.maps[ci][o.y * GW + o.x]; });
        var who = tgt[0] <= tgt[1] ? 0 : 1, M = (e.k === 1 && s.ambush[who]) ? s.ambush[who] : s.maps[who];
        if (tgt[who] >= 1e9) M = null;
        var best = null, bv = 1e9, opts = [];
        DIRS.forEach(function (dd) {
          if (!road(o.x + dd[0], o.y + dd[1])) return;
          var rev = dd[0] === -o.d[0] && dd[1] === -o.d[1];
          var v = M ? M[(o.y + dd[1]) * GW + o.x + dd[0]] : 0;
          if (rev) v += 3; opts.push(dd);
          if (e.k === 2) v += rnd(s) * 5; // 셋째 차는 조금 제멋대로
          if (v < bv) { bv = v; best = dd; }
        });
        return best || opts[0];
      });
      // 연기에 닿으면 멈춤
      var ex = Math.round(e.x), ey = Math.round(e.y);
      if (s.puffs.some(function (q) { return q.x === ex && q.y === ey; })) { e.stun = 3; s.fx.push({ k: 'txt', x: e.x, y: e.y, t: 1, txt: '콜록!' }); ev(s, 'hit'); impact(s, wx(e.x), wy(e.y), 0.9, '#cfe4a2'); }
      s.cars.forEach(function (o) { if (o.dead <= 0 && e.stun <= 0 && Math.abs(o.x - e.x) + Math.abs(o.y - e.y) < 0.75) crash(s, o, '쾅!'); });
    });
    // 상대 연기에 닿으면 빙글
    s.cars.forEach(function (o) {
      if (o.dead > 0 || o.spin > 0 || o.inv > 0) return;
      var ox = Math.round(o.x), oy = Math.round(o.y);
      if (s.puffs.some(function (q) { return q.p !== o.p && q.x === ox && q.y === oy; })) { o.spin = 1.1; o.inv = 1.4; s.fx.push({ k: 'txt', x: o.x, y: o.y, t: 1, txt: '으악 냄새!' }); ev(s, 'drop'); }
      if (s.rocks.some(function (q) { return Math.abs(q.x - o.x) + Math.abs(q.y - o.y) < 0.6; })) crash(s, o, '바위!');
      // 깃발, 기름통, 왕깃발
      for (var k = s.flags.length - 1; k >= 0; k--) { var f = s.flags[k]; if (Math.abs(f.x - o.x) + Math.abs(f.y - o.y) < 0.55) { s.flags.splice(k, 1); o.fl++; s.pend = (s.pend || []).concat([3]); ev(s, 'coin'); s.fx.push({ k: 'pick', x: f.x, y: f.y, t: 0.5, txt: '+1' }); } }
      for (var k2 = s.items.length - 1; k2 >= 0; k2--) { var it = s.items[k2]; if (Math.abs(it.x - o.x) + Math.abs(it.y - o.y) < 0.55) { s.items.splice(k2, 1); o.fuel = Math.min(100, o.fuel + 45); ev(s, 'power'); s.fx.push({ k: 'pick', x: it.x, y: it.y, t: 0.6, txt: '기름 가득!' }); } }
      if (s.king && Math.abs(s.king.x - o.x) + Math.abs(s.king.y - o.y) < 0.55) { s.king = null; s.kingT = s.time > 40 ? 35 : 999; o.fl += 3; ev(s, 'win'); s.fx.push({ k: 'pick', x: o.x, y: o.y, t: 1, txt: '왕깃발 +3!' }); }
    });
    if (s.pend) { s.pend = s.pend.map(function (v) { return v - DT; }); while (s.pend.length && s.pend[0] <= 0) { s.pend.shift(); newFlag(s); } }
    // 왕깃발·기름통
    s.kingT -= DT; if (!s.king && s.kingT <= 0) { s.king = { x: 15, y: 5 }; s.fx.push({ k: 'txt', x: 15, y: 5, t: 1.6, txt: '왕깃발 등장!' }); ev(s, 'go'); }
    s.fuelT -= DT; if (s.fuelT <= 0 && s.items.length < 2) { s.fuelT = 16; var sp0 = farSpot(s, 15, 14); s.items.push({ x: sp0[0], y: sp0[1] }); if (road(mir(sp0[0]), sp0[1]) && mir(sp0[0]) !== sp0[0]) s.items.push({ x: mir(sp0[0]), y: sp0[1] }); }
    // 끝
    if (s.time <= 0) {
      var f0 = s.cars[0].fl, f1 = s.cars[1].fl;
      s.over = f0 > f1 ? 0 : f1 > f0 ? 1 : -1; s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 승리!'; ev(s, 'win');
    }
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var U = 4;
  function bg(c, w, h) {
    c.fillStyle = '#2b3a2a'; c.fillRect(0, 0, w, h);
    var t = CS / U;
    for (var r = 0; r < GH; r++) for (var q = 0; q < GW; q++) {
      var x0 = (OX + q * CS) / U, y0 = (OY + r * CS) / U;
      if (MAP[r][q] === '.') {
        c.fillStyle = '#585e66'; c.fillRect(x0, y0, t, t);
        c.fillStyle = '#62686f'; if ((q + r) % 3 === 0) c.fillRect(x0 + 2, y0 + 3, 1, 1);
        // 가운데 점선
        var hz = road(q - 1, r) && road(q + 1, r), vt = road(q, r - 1) && road(q, r + 1);
        c.fillStyle = 'rgba(232,208,112,0.7)';
        if (hz && !vt && q % 2) c.fillRect(x0 + 2, y0 + 3, 3, 1);
        if (vt && !hz && r % 2) c.fillRect(x0 + 3, y0 + 2, 1, 3);
      } else {
        // 돌담 + 감귤밭
        c.fillStyle = '#4f8a3e'; c.fillRect(x0, y0, t, t);
        var up = r > 0 && MAP[r - 1][q] === '#', dn = r < GH - 1 && MAP[r + 1][q] === '#', lf = q > 0 && MAP[r][q - 1] === '#', rt = q < GW - 1 && MAP[r][q + 1] === '#';
        c.fillStyle = '#2e3136';
        if (!up) c.fillRect(x0, y0, t, 1); if (!dn) c.fillRect(x0, y0 + t - 1, t, 1); if (!lf) c.fillRect(x0, y0, 1, t); if (!rt) c.fillRect(x0 + t - 1, y0, 1, t);
        c.fillStyle = '#44484f'; if (!up) for (var k = 0; k < t; k += 2) c.fillRect(x0 + k, y0, 1, 1);
        if ((q + r) % 2 === 0 && (q * 7 + r * 3) % 5 !== 0) { // 귤나무
          c.fillStyle = '#2f6a2a'; c.fillRect(x0 + 2, y0 + 2, 3, 3); c.fillStyle = '#3d7d32'; c.fillRect(x0 + 2, y0 + 2, 2, 1);
          c.fillStyle = '#ff9a2a'; c.fillRect(x0 + 2 + (q % 2), y0 + 3, 1, 1); c.fillRect(x0 + 4, y0 + 2 + (r % 2), 1, 1);
        } else if ((q * 7 + r * 3) % 5 === 0) { c.fillStyle = '#e8eef0'; c.fillRect(x0 + 2, y0 + 3, 3, 2); c.fillStyle = '#d05a3a'; c.fillRect(x0 + 1, y0 + 2, 5, 1); } // 작은 집
      }
    }
  }
  var SPR = {};
  function carSpr(col, red, k) {
    var key = col + (red ? 'r' : '') + k;
    if (SPR[key]) return SPR[key];
    var g = new PIX.Grid(14, 14), dk = PIX.hex(col, -0.3), lt = PIX.hex(col, 0.3);
    g.rect(3, 1, 8, 12, col); g.rect(2, 3, 10, 8, col); g.rect(3, 1, 8, 1, lt);
    g.rect(4, 3, 6, 3, red ? '#2a1a1a' : '#bfe4ff'); g.rect(4, 9, 6, 2, red ? '#2a1a1a' : '#9cc8e8');
    g.rect(1, 3, 1, 3, '#222'); g.rect(12, 3, 1, 3, '#222'); g.rect(1, 9, 1, 3, '#222'); g.rect(12, 9, 1, 3, '#222');
    g.rect(4, 0, 2, 1, '#fff7b0'); g.rect(8, 0, 2, 1, '#fff7b0');
    if (red) { g.set(5, 4, '#ffd24a'); g.set(8, 4, '#ffd24a'); g.rect(5, 7, 4, 1, dk); }
    g.outline(PIX.hex(col, -0.55));
    var c0 = g.toCanvas(), cv = PIX.mk(14, 14), cx = cv.getContext('2d');
    cx.translate(7, 7); cx.rotate(k * Math.PI / 2); cx.drawImage(c0, -7, -7);
    SPR[key] = cv; return cv;
  }
  function dirK(d) { return d[1] < 0 ? 0 : d[0] > 0 ? 1 : d[1] > 0 ? 2 : 3; }
  function wx(x) { return OX + x * CS + CS / 2; }
  function wy(y) { return OY + y * CS + CS / 2; }
  function drawFlag(ctx, f, t, king) {
    var x = Math.round(wx(f.x)), y = Math.round(wy(f.y)), bob = Math.round(Math.sin(t * 4 + f.x) * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 6, y + 8, 12, 3);
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x - 5, y - 12 + bob, 2, 20);
    ctx.fillStyle = king ? '#ffd24a' : '#ffe14a'; ctx.fillRect(x - 3, y - 12 + bob, 12, 8); ctx.fillStyle = king ? '#e89a1a' : '#f0b020'; ctx.fillRect(x - 3, y - 6 + bob, 12, 2);
    if (king) { ctx.fillStyle = '#e8433a'; ctx.fillRect(x, y - 10 + bob, 2, 2); ctx.fillRect(x + 4, y - 10 + bob, 2, 2); ctx.fillStyle = 'rgba(255,230,120,' + (0.35 + 0.25 * Math.sin(t * 6)) + ')'; ctx.fillRect(x - 12, y - 18, 24, 30); }
  }
  function drawWorld(ctx, s, view) {
    ctx.save(); if (s.shake > 0) ctx.translate(Math.sin(s.t * 80) * 4, 0);
    PIX.blit(ctx, PIX.lowres('fartbg', W, H, U, bg), 0, 0, W, H);
    // 바위
    s.rocks.forEach(function (q) { var x = wx(q.x), y = wy(q.y); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 10, y + 4, 22, 6); ctx.fillStyle = '#3a3d44'; ctx.fillRect(x - 10, y - 8, 20, 16); ctx.fillRect(x - 6, y - 11, 12, 22); ctx.fillStyle = '#585c66'; ctx.fillRect(x - 6, y - 8, 8, 5); ctx.fillStyle = '#26282d'; ctx.fillRect(x + 2, y + 2, 3, 3); ctx.fillRect(x - 5, y + 3, 2, 2); });
    s.flags.forEach(function (f) { drawFlag(ctx, f, s.t, false); });
    if (s.king) drawFlag(ctx, s.king, s.t, true);
    s.items.forEach(function (it) { var x = Math.round(wx(it.x)), y = Math.round(wy(it.y)) + Math.round(Math.sin(s.t * 5) * 2); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 7, y + 8, 14, 3); ctx.fillStyle = '#d83a2a'; ctx.fillRect(x - 7, y - 8, 14, 16); ctx.fillStyle = '#ff6a4a'; ctx.fillRect(x - 7, y - 8, 14, 3); ctx.fillStyle = '#ffd24a'; ctx.fillRect(x - 4, y - 3, 8, 6); ctx.fillStyle = '#555'; ctx.fillRect(x + 2, y - 12, 4, 4); });
    // 방구 연기
    s.puffs.forEach(function (q, i) {
      var x = wx(q.fx), y = wy(q.fy), life = q.t / 3.2, sz = 10 + (1 - life) * 10;
      ctx.globalAlpha = Math.min(1, life * 2) * 0.85;
      var cols = ['#b8d48a', '#cfe4a2', '#a4c47a'];
      for (var k = 0; k < 5; k++) { var a = k * 1.3 + i, rr = sz * 0.6; ctx.fillStyle = cols[k % 3]; var px = Math.round(x + Math.cos(a + s.t) * rr * 0.6 - sz / 2), py = Math.round(y + Math.sin(a + s.t * 0.7) * rr * 0.5 - sz / 2); ctx.fillRect(px, py, Math.round(sz), Math.round(sz)); }
      ctx.globalAlpha = 1;
    });
    // 빨간 차
    s.reds.forEach(function (e) {
      if (e.wait > 0 && Math.floor(s.t * 6) % 2) return;
      var x = wx(e.x), y = wy(e.y), k = dirK(e.d);
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (e.stun > 0) ctx.rotate(s.t * 9);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-12, 10, 26, 6);
      PIX.blit(ctx, carSpr('#e8433a', true, k), -14, -14, 28, 28); ctx.restore();
      if (e.stun > 0) for (var q = 0; q < 3; q++) { var a = s.t * 5 + q * 2.1; ctx.fillStyle = '#ffe14a'; ctx.fillRect(Math.round(x + Math.cos(a) * 14 - 2), Math.round(y - 16 + Math.sin(a) * 4), 4, 4); }
    });
    // 내 차 (차 위에 캐릭터 얼굴)
    s.cars.forEach(function (o) {
      if (o.dead > 0) return;
      if (o.inv > 0 && Math.floor(s.t * 10) % 2) return;
      var x = wx(o.x), y = wy(o.y), k = dirK(o.d);
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (o.spin > 0) ctx.rotate(o.spin * 12);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-12, 10, 26, 6);
      PIX.blit(ctx, carSpr(CHAR[o.p].color, false, k), -17, -17, 34, 34);
      ctx.restore();
      drawChar(ctx, o.p, x + (k === 1 ? -3 : k === 3 ? 3 : 0), y + (k === 0 ? 3 : k === 2 ? -3 : 0) - 2, 7, { face: o.face, anim: o.spin > 0 ? 'hurt' : 'idle', t: s.t, noShadow: true });
      if (o.honk > 0) txtOutline(ctx, '빵!', x, y - 24, 12, '#fff');
    });
    s.fx.forEach(function (f) {
      if (f.k === 'boom') { var e = 0.6 - f.t; ctx.fillStyle = 'rgba(255,170,60,' + f.t * 1.6 + ')'; for (var q = 0; q < 8; q++) { var a = q * 0.785; ctx.fillRect(Math.round(wx(f.x) + Math.cos(a) * e * 60 - 4), Math.round(wy(f.y) + Math.sin(a) * e * 60 - 4), 8, 8); } }
      if (f.k === 'bbung') { ctx.fillStyle = 'rgba(180,212,138,' + f.t + ')'; ctx.fillRect(Math.round(wx(f.x) - 6), Math.round(wy(f.y) - 6), 12, 12); }
    });
    drawImpacts(ctx, s);
    ctx.restore();
  }
  function render(ctx, s, view) {
    drawWorld(ctx, s, view);
    s.fx.forEach(function (f) {
      if (f.k === 'txt' || f.k === 'pick') txtOutline(ctx, f.txt, wx(f.x), wy(f.y) - 18 - (1 - f.t) * 16, f.k === 'pick' ? 15 : 14, f.k === 'pick' ? '#ffe14a' : '#ffffff');
      if (f.k === 'bbung') txtOutline(ctx, '뿡!', wx(f.x), wy(f.y) - 10 - (0.6 - f.t) * 30, 14, '#cfe4a2');
    });
    // 연료
    s.cars.forEach(function (o) {
      var mx = view.mirror ? 1 - o.p : o.p, bx = mx ? W - 196 : 16;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(bx, 516, 180, 14);
      ctx.fillStyle = o.fuel < 15 ? '#ff5a4a' : o.fuel < 40 ? '#ffb43a' : '#5cc85c'; ctx.fillRect(bx + 2, 518, Math.round(176 * o.fuel / 100), 10);
      txt(ctx, '연료', mx ? bx - 22 : bx + 202, 523, 12, '#cfd8e8', 'center', false);
    });
    scoreHud(ctx, view, s.cars[0].fl, s.cars[1].fl, Math.max(0, Math.ceil(s.time)) + '초 · 깃발을 더 많이 모으면 승리');
    if (s.start > 0 && s.over < -1) banner(ctx, '방구차', '깃발을 더 많이 모아요! 빨간 차가 쫓아오면 방구로 멈춰 세우기');
    if (s.over > -2) banner(ctx, s.msg, s.cars[0].fl + ' : ' + s.cars[1].fl);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(), o = s.cars[p];
    mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.over > -2 || o.dead > 0) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    mem.rt = (mem.rt || 0) - DT;
    var cx = Math.round(o.x), cy = Math.round(o.y);
    if (mem.rt <= 0 || !mem.d) {
      mem.rt = [0.32, 0.16, 0.08][L];
      // 빨간 차 근처는 피해서 길찾기
      var block = new Array(GW * GH).fill(0), rad = [0, 1, 1][L];
      s.reds.forEach(function (e) { if (e.stun > 0.5 || e.wait > 0) return; for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) if (Math.abs(dx) + Math.abs(dy) <= rad) { var bx = Math.round(e.x) + dx, by = Math.round(e.y) + dy; if (bx >= 0 && by >= 0 && bx < GW && by < GH && !(bx === cx && by === cy)) block[by * GW + bx] = 1; } });
      s.rocks.forEach(function (q) { block[q.y * GW + q.x] = 1; });
      s.puffs.forEach(function (q) { if (q.p !== p) block[q.y * GW + q.x] = 1; });
      var D = bfs(cx, cy, block);
      var goals = s.flags.map(function (f) { return { x: f.x, y: f.y, v: 1 }; });
      if (s.king) goals.push({ x: s.king.x, y: s.king.y, v: 3 });
      if (o.fuel < 45) s.items.forEach(function (it) { goals.push({ x: it.x, y: it.y, v: o.fuel < 20 ? 3 : 1.2 }); });
      var op = s.cars[1 - p], Dop = s.maps ? s.maps[1 - p] : null;
      var best = null, bv = 1e9;
      goals.forEach(function (g) {
        var d = D[g.y * GW + g.x]; if (d >= 1e9) return;
        var v = d / g.v;
        if (L >= 1 && Dop) { var od = Dop[g.y * GW + g.x]; if (od < d - 2) v += 6; } // 상대가 훨씬 가까우면 다른 깃발
        if (v < bv) { bv = v; best = g; }
      });
      mem.d = null;
      if (best) {
        var G2 = bfs(best.x, best.y, block), cur = G2[cy * GW + cx], pick = null, pv = 1e9;
        DIRS.forEach(function (dd) { var nx = cx + dd[0], ny = cy + dd[1]; if (!road(nx, ny) || block[ny * GW + nx]) return; var v2 = G2[ny * GW + nx]; if (v2 < pv) { pv = v2; pick = dd; } });
        if (pick && (pv < cur || cur >= 1e9)) mem.d = pick;
      }
      if (!mem.d) { // 갈 데가 막히면 빨간 차에서 먼 쪽으로
        var far = null, fv = -1;
        DIRS.forEach(function (dd) { var nx = cx + dd[0], ny = cy + dd[1]; if (!road(nx, ny)) return; var md = 99; s.reds.forEach(function (e) { md = Math.min(md, Math.abs(e.x - nx) + Math.abs(e.y - ny)); }); if (md > fv) { fv = md; far = dd; } });
        mem.d = far;
      }
      // 방구: 뒤에 빨간 차가 바짝 붙었을 때
      var behind = s.reds.some(function (e) { if (e.stun > 0 || e.wait > 0) return false; var rx = e.x - o.x, ry = e.y - o.y, dd2 = Math.abs(rx) + Math.abs(ry); return dd2 < [1.6, 2.4, 3][L] && (rx * o.d[0] + ry * o.d[1]) < 0.2; });
      var opBehind = L === 2 && o.fuel > 30 && rnd(s) < 0.3 && op.dead <= 0 && Math.abs(op.x - o.x) + Math.abs(op.y - o.y) < 2.2 && ((op.x - o.x) * o.d[0] + (op.y - o.y) * o.d[1]) < -0.3;
      if ((behind && rnd(s) < [0.35, 0.75, 0.95][L]) || opBehind) { mem.an++; inp.an = mem.an; }
    }
    if (mem.d) { inp.dx = mem.d[0]; inp.dy = mem.d[1]; }
    return inp;
  }

  GAMES.push({
    id: 'fart', music: 'race', name: '방구차', sub: '깃발 모으고 방구로 따돌리기', color: '#e8433a',
    controls: 'stick', mirror: false, labels: { a: '방구', b: '' },
    bands: ['#2b3a2a', '#2b3a2a'],
    local: { bg: '#2b3a2a', shared: true, crop: [OX - 150, OY - 8, GW * CS + 300, GH * CS + 16], edge: OX + GW * CS + 6 },
    shakeOn: { splat: 5 },
    help: '스틱으로 골목을 달려 노란 깃발을 모아요. 빨간 차에 부딪히거나 바위에 박으면 깃발 하나를 떨어뜨리고 집에서 다시 출발. 방구 버튼을 누르면 뒤로 연기가 나와 닿은 빨간 차는 3초 멈추고, 상대 차는 빙글 돌아요. 방구는 연료를 쓰고, 연료는 시간이 지나면 줄어요. 빨간 기름통으로 채우세요. 깃발을 먹으면 다른 곳에 새 깃발이 생겨요. 가운데에 가끔 왕깃발(+3)이 나오고, 50초부터 빨간 차가 하나 더! 100초 뒤 깃발이 많은 쪽이 승리.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
