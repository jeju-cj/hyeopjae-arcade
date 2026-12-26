'use strict';
// 12. 땅따먹기 뱀 — 내 땅 밖으로 나가 꼬리를 그리고, 돌아오면 감싼 만큼 내 땅이 됨.
// 원작 감각: 영역 게임(꼬리를 끊으면 쓰러짐), 빛줄기 오토바이(머리끼리 부딪치면 둘 다).
(function () {
  var CS = 20, GW = 48, GH = 24, OY = 60, TIME = 90, LIVES = 3, SPD = 7.5; // 칸/초
  var DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], KILLWIN = true;
  function idx(x, y) { return y * GW + x; }
  function startPos(p) { return p ? { x: GW - 7, y: GH - 7, d: 2 } : { x: 6, y: 6, d: 0 }; }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, time: TIME, over: -2, msg: '', start: 1.6, own: new Array(GW * GH).fill(-1), tr: new Array(GW * GH).fill(-1), fx: [] };
    s.pl = [0, 1].map(function (p) {
      var st = startPos(p);
      for (var y = -2; y <= 2; y++) for (var x = -2; x <= 2; x++) s.own[idx(st.x + x, st.y + y)] = p;
      return { x: st.x, y: st.y, d: st.d, nd: st.d, prog: 0, alive: true, dead: 0, lives: LIVES, trail: [], area: 25, inv: 0, gain: 0, gainT: 0 };
    });
    return s;
  }
  function count(s, p) { var n = 0; for (var i = 0; i < s.own.length; i++) if (s.own[i] === p) n++; return n; }
  // 꼬리로 감싼 곳 채우기: 바깥에서 닿을 수 있는 칸을 찾고, 닿지 않는 칸을 내 땅으로
  function capture(s, p) {
    var o = s.pl[p], wall = new Uint8Array(GW * GH), seen = new Uint8Array(GW * GH), q = [];
    for (var i = 0; i < wall.length; i++) if (s.own[i] === p || s.tr[i] === p) wall[i] = 1;
    for (var x = 0; x < GW; x++) { [0, GH - 1].forEach(function (y) { var k = idx(x, y); if (!wall[k] && !seen[k]) { seen[k] = 1; q.push(k); } }); }
    for (var y = 0; y < GH; y++) { [0, GW - 1].forEach(function (x2) { var k = idx(x2, y); if (!wall[k] && !seen[k]) { seen[k] = 1; q.push(k); } }); }
    while (q.length) { var c = q.pop(), cx = c % GW, cy = (c / GW) | 0; for (var d = 0; d < 4; d++) { var nx = cx + DIR[d][0], ny = cy + DIR[d][1]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; var nk = idx(nx, ny); if (!wall[nk] && !seen[nk]) { seen[nk] = 1; q.push(nk); } } }
    var before = count(s, p), stole = 0;
    for (var j = 0; j < wall.length; j++) if (!seen[j] || s.tr[j] === p) { if (s.own[j] === 1 - p) stole++; s.own[j] = p; if (s.tr[j] === p) s.tr[j] = -1; }
    o.trail = [];
    var got = count(s, p) - before; o.gain = got; o.gainT = 1.2;
    // 감싼 곳 안에 상대 머리가 갇히면 상대가 쓰러짐
    var op = s.pl[1 - p];
    if (op.alive && op.inv <= 0 && !seen[idx(op.x, op.y)] && s.own[idx(op.x, op.y)] === p && s.tr[idx(op.x, op.y)] !== 1 - p && got > 0 && opTrailInside(s, 1 - p, seen)) die(s, 1 - p, p, '갇혔어요!');
    if (got > 0) ev(s, got > 40 ? 'tetra' : 'score');
    if (stole) s.fx.push({ x: o.x, y: o.y, t: 1, txt: '빼앗음 ' + stole, c: 1 });
  }
  function opTrailInside(s, q, seen) { return s.pl[q].trail.length > 0 && s.pl[q].trail.every(function (k) { return !seen[k]; }); }
  function clearTrail(s, p) { s.pl[p].trail.forEach(function (k) { if (s.tr[k] === p) s.tr[k] = -1; }); s.pl[p].trail = []; }
  function die(s, p, by, why) {
    var o = s.pl[p]; if (!o.alive) return;
    o.alive = false; o.dead = 1.6; o.lives--; clearTrail(s, p); ev(s, 'lose');
    s.fx.push({ x: o.x, y: o.y, t: 1.2, txt: why || '쓰러짐!', c: 2 });
    if (o.lives <= 0) { s.over = 1 - p; s.msg = CHAR[1 - p].name + ' 승리! (목숨 끝)'; ev(s, 'win'); }
  }
  function respawn(s, p) {
    var o = s.pl[p], best = null, bd = 1e9, st = startPos(p);
    for (var i = 0; i < s.own.length; i++) if (s.own[i] === p) { var x = i % GW, y = (i / GW) | 0, d = Math.abs(x - st.x) + Math.abs(y - st.y); if (d < bd) { bd = d; best = [x, y]; } }
    if (!best) { // 땅이 하나도 없으면 처음 자리에 다시 3×3
      for (var yy = -1; yy <= 1; yy++) for (var xx = -1; xx <= 1; xx++) s.own[idx(st.x + xx, st.y + yy)] = p;
      best = [st.x, st.y];
    }
    o.x = best[0]; o.y = best[1]; o.alive = true; o.inv = 1.2; o.prog = 0; o.d = o.nd = st.d;
  }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.start > 0) { s.start -= DT; return; }
    s.time -= DT;
    if (s.time <= 0) {
      s.time = 0; var a = count(s, 0), b = count(s, 1);
      s.over = a === b ? -1 : a > b ? 0 : 1; s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 승리!'; ev(s, 'win'); return;
    }
    var moved = [false, false];
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p];
      o.inv = Math.max(0, o.inv - DT); if (o.gainT > 0) o.gainT -= DT;
      if (!o.alive) { o.dead -= DT; if (o.dead <= 0 && s.over < -1) respawn(s, p); continue; }
      // 방향: 스틱이 가리키는 쪽 (뒤로는 못 감)
      if (Math.abs(i.dx) > 0.35 || Math.abs(i.dy) > 0.35) {
        var nd = Math.abs(i.dx) > Math.abs(i.dy) ? (i.dx > 0 ? 0 : 2) : (i.dy > 0 ? 1 : 3);
        if (nd !== (o.d + 2) % 4 || (o.trail.length === 0 && s.own[idx(o.x, o.y)] === p)) o.nd = nd;
      }
      o.prog += SPD * DT * (s.time < 20 ? 1.15 : 1);
      if (o.prog >= 1) { o.prog -= 1; o.d = o.nd; var nx = o.x + DIR[o.d][0], ny = o.y + DIR[o.d][1]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) { o.prog = 0; continue; } o.px = o.x; o.py = o.y; o.x = nx; o.y = ny; moved[p] = true; }
    }
    // 머리끼리
    var A = s.pl[0], B = s.pl[1];
    if (A.alive && B.alive && A.x === B.x && A.y === B.y) {
      var ia = s.own[idx(A.x, A.y)];
      if (ia === 0 && A.trail.length === 0) die(s, 1, 0, '부딪힘!'); else if (ia === 1 && B.trail.length === 0) die(s, 0, 1, '부딪힘!'); else { die(s, 0, 1, '부딪힘!'); die(s, 1, 0, '부딪힘!'); }
    }
    for (var q = 0; q < 2; q++) {
      var o2 = s.pl[q]; if (!o2.alive || !moved[q]) continue;
      var k = idx(o2.x, o2.y), t = s.tr[k];
      if (t === q) { die(s, q, -1, '내 꼬리!'); continue; }
      if (t === 1 - q) { die(s, 1 - q, q, '꼬리 끊김!'); s.fx.push({ x: o2.x, y: o2.y, t: 1, txt: '꼬리 끊었다!', c: 0 }); }
      if (s.own[k] === q) { if (o2.trail.length) capture(s, q); }
      else { s.tr[k] = q; o2.trail.push(k); }
    }
    s.pl[0].area = count(s, 0); s.pl[1].area = count(s, 1);
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 그리기 (도트) ----------
  var TL = {};
  function tileOf(c, kind) {
    var key = c + kind; if (TL[key]) return TL[key];
    var g = new PIX.Grid(5, 5);
    if (kind === 'own') { g.rect(0, 0, 5, 5, PIX.hex(c, 0.45)); g.set(0, 0, PIX.hex(c, 0.6)); g.set(4, 4, PIX.hex(c, 0.3)); }
    else if (kind === 'tr') { g.rect(0, 0, 5, 5, PIX.hex(c, 0.15)); g.rect(1, 1, 3, 3, c); g.set(1, 1, PIX.hex(c, 0.5)); }
    else { g.rect(0, 0, 5, 5, '#2a3350'); g.set(2, 2, '#323c5c'); }
    TL[key] = g.toCanvas(); return TL[key];
  }
  function render(ctx, s, view) {
    ctx.fillStyle = '#1b2236'; ctx.fillRect(0, 0, W, H);
    var c0 = CHAR[0].color, c1 = CHAR[1].color === CHAR[0].color ? '#5a8de0' : CHAR[1].color;
    var cols = [c0, c1];
    for (var y = 0; y < GH; y++) for (var x = 0; x < GW; x++) {
      var k = idx(x, y), px = x * CS, py = OY + y * CS, t;
      if (s.tr[k] >= 0) t = tileOf(cols[s.tr[k]], 'tr');
      else if (s.own[k] >= 0) t = tileOf(cols[s.own[k]], 'own');
      else t = tileOf('#000', 'n');
      PIX.blit(ctx, t, px, py, CS, CS);
    }
    // 땅 가장자리 진하게
    for (var y2 = 0; y2 < GH; y2++) for (var x2 = 0; x2 < GW; x2++) {
      var o = s.own[idx(x2, y2)]; if (o < 0) continue;
      ctx.fillStyle = PIX.hex(cols[o], -0.25);
      if (y2 === 0 || s.own[idx(x2, y2 - 1)] !== o) ctx.fillRect(x2 * CS, OY + y2 * CS, CS, 4);
      if (y2 === GH - 1 || s.own[idx(x2, y2 + 1)] !== o) ctx.fillRect(x2 * CS, OY + y2 * CS + CS - 4, CS, 4);
      if (x2 === 0 || s.own[idx(x2 - 1, y2)] !== o) ctx.fillRect(x2 * CS, OY + y2 * CS, 4, CS);
      if (x2 === GW - 1 || s.own[idx(x2 + 1, y2)] !== o) ctx.fillRect(x2 * CS + CS - 4, OY + y2 * CS, 4, CS);
    }
    for (var p = 0; p < 2; p++) {
      var pl = s.pl[p]; if (!pl.alive) continue;
      var f = Math.min(1, pl.prog), hx = (pl.x + DIR[pl.nd][0] * 0) * CS + CS / 2, hy = OY + pl.y * CS + CS / 2;
      void f;
      if (pl.inv > 0 && Math.floor(s.t * 14) % 2) ctx.globalAlpha = 0.5;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(upr(view, p));
      drawChar(ctx, p, 0, -2, 13, { noShadow: true, anim: 'run', t: s.t, face: DIR[pl.d][0] < 0 ? -1 : 1 });
      ctx.restore(); ctx.globalAlpha = 1;
    }
    s.fx.forEach(function (f2) { ctx.save(); ctx.translate(f2.x * CS + CS / 2, OY + f2.y * CS - 10 - (1.2 - f2.t) * 20); ctx.rotate(upr(view, 0)); txtOutline(ctx, f2.txt, 0, 0, 16, f2.c === 2 ? '#ff8a7a' : '#ffe08a'); ctx.restore(); });
    if (!view.field) {
      // 위쪽 정보
      for (var q = 0; q < 2; q++) {
        var x0 = q ? W - 20 : 20, al = q ? 'right' : 'left', pl2 = s.pl[q];
        txt(ctx, CHAR[q].name + (view.me === q ? ' (나)' : '') + '  ' + Math.round(pl2.area / (GW * GH) * 100) + '%', x0, 20, 17, CHAR[q].light, al);
        txt(ctx, '♥'.repeat(Math.max(0, pl2.lives)), x0, 44, 14, '#ff6b7a', al, false);
        if (pl2.gainT > 0 && pl2.gain > 0) txt(ctx, '+' + pl2.gain + '칸', q ? W - 140 : 140, 44, 14, '#b8ffb0', 'center', false);
      }
      txt(ctx, Math.ceil(s.time) + '초', W / 2, 28, 22, s.time < 15 ? '#ff7a6a' : '#fff');
    } else scoreHud(ctx, view, Math.round(s.pl[0].area / (GW * GH) * 100), Math.round(s.pl[1].area / (GW * GH) * 100), Math.ceil(s.time) + '초 · 숫자는 내 땅 넓이 %');
    if (s.start > 0 && s.over < -1) banner(ctx, '땅따먹기 뱀', '내 땅 밖으로 나가 꼬리를 그리고 돌아오면 감싼 곳이 내 땅!');
    if (s.over > -2) banner(ctx, s.msg, Math.round(s.pl[0].area / (GW * GH) * 100) + '% : ' + Math.round(s.pl[1].area / (GW * GH) * 100) + '%');
  }

  // ---------- 컴퓨터 ----------
  // 땅에서 나가 네모를 그리고 돌아옴. 상대 머리가 내 꼬리에 가까우면 바로 집으로.
  function pockets(s, q) { // 가장자리에서 상대(q) 땅·꼬리를 지나지 않고는 닿을 수 없는 칸
    var seen = new Uint8Array(GW * GH), st = [];
    for (var x = 0; x < GW; x++) for (var y = 0; y < GH; y++) if (x === 0 || y === 0 || x === GW - 1 || y === GH - 1) { var k = idx(x, y); if (s.own[k] !== q && s.tr[k] !== q) { seen[k] = 1; st.push(k); } }
    while (st.length) { var c = st.pop(), cx = c % GW, cy = (c / GW) | 0; for (var d = 0; d < 4; d++) { var nx = cx + DIR[d][0], ny = cy + DIR[d][1]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; var nk = idx(nx, ny); if (seen[nk] || s.own[nk] === q || s.tr[nk] === q) continue; seen[nk] = 1; st.push(nk); } }
    var out = new Uint8Array(GW * GH); for (var i = 0; i < out.length; i++) out[i] = !seen[i] && s.own[i] !== q && s.tr[i] !== q ? 1 : 0; return out;
  }
  function bfsHome(s, p, sx, sy) {
    var prev = new Int32Array(GW * GH).fill(-2), q = [idx(sx, sy)]; prev[q[0]] = -1;
    while (q.length) {
      var c = q.shift(), cx = c % GW, cy = (c / GW) | 0;
      if (s.own[c] === p && c !== idx(sx, sy)) { var path = [c]; while (prev[path[0]] >= 0) path.unshift(prev[path[0]]); return path; }
      for (var d = 0; d < 4; d++) { var nx = cx + DIR[d][0], ny = cy + DIR[d][1]; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; var nk = idx(nx, ny); if (prev[nk] !== -2 || s.tr[nk] === p) continue; prev[nk] = c; q.push(nk); }
    }
    return null;
  }
  function ai(s, p, mem) {
    var o = s.pl[p], op = s.pl[1 - p], inp = emptyInput();
    if (!o.alive || s.start > 0) { mem.plan = null; return inp; }
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    var r = rnd({ seed: (s.t * 733 + p * 17 + s.seed) | 0 });
    var home = s.own[idx(o.x, o.y)] === p;
    function go(d) { inp.dx = DIR[d][0]; inp.dy = DIR[d][1]; }
    // 위험: 상대 머리와 내 꼬리 사이 거리
    var danger = 99;
    o.trail.forEach(function (k) { var d = Math.abs(k % GW - op.x) + Math.abs(((k / GW) | 0) - op.y); if (d < danger) danger = d; });
    var homePath = home ? null : bfsHome(s, p, o.x, o.y);
    var homeLen = homePath ? homePath.length : 99;
    var careful = [2, 3, 5][L];
    if (!home && op.alive && danger <= homeLen + careful - 2) mem.plan = null; // 집으로
    // 어려움: 상대가 밖에서 크게 돌고 있으면 그 고리 안에 갇히지 않게 집 가까이에 있음
    var opNear = op.alive && op.trail.length > 5 && Math.abs(op.x - o.x) + Math.abs(op.y - o.y) < op.trail.length + 8;
    if (L === 2 && !home && opNear) mem.plan = null;
    // 어려움: 상대가 집에 닿기 전에 내가 먼저 닿을 수 있는 꼬리 칸이 있으면 끊으러 감
    if (L === 2 && KILLWIN && op.alive && op.trail.length > 2) {
      var opPath = bfsHome(s, 1 - p, op.x, op.y), opLen = opPath ? opPath.length : 99, kt = null, kd = 99;
      op.trail.forEach(function (k) { var d = Math.abs(k % GW - o.x) + Math.abs(((k / GW) | 0) - o.y); if (d < kd && d < opLen - 1 && s.tr[k] === 1 - p) { kd = d; kt = k; } });
      if (kt != null && kd < homeLen + 6) {
        var kx = kt % GW, ky = (kt / GW) | 0, ex = kx - o.x, ey = ky - o.y, cand = [];
        if (ex) cand.push(ex > 0 ? 0 : 2); if (ey) cand.push(ey > 0 ? 1 : 3);
        cand = cand.filter(function (d) { var nx = o.x + DIR[d][0], ny = o.y + DIR[d][1]; return d !== (o.d + 2) % 4 && s.tr[idx(nx, ny)] !== p; });
        if (cand.length) { go(Math.abs(ex) >= Math.abs(ey) ? cand[0] : cand[cand.length - 1]); return inp; }
      }
    }
    // 공격: 상대 꼬리가 가까우면 끊으러 감 (보통·어려움)
    if (L > 0 && op.alive && op.trail.length > 3) {
      var tgt = null, td = 99;
      op.trail.forEach(function (k) { var d = Math.abs(k % GW - o.x) + Math.abs(((k / GW) | 0) - o.y); if (d < td) { td = d; tgt = k; } });
      if (tgt != null && td <= [0, 4, 10][L] && td < homeLen + 3) {
        var tx = tgt % GW, ty = (tgt / GW) | 0, ddx = tx - o.x, ddy = ty - o.y;
        var d1 = Math.abs(ddx) >= Math.abs(ddy) ? (ddx > 0 ? 0 : 2) : (ddy > 0 ? 1 : 3);
        if (d1 === (o.d + 2) % 4) d1 = Math.abs(ddx) >= Math.abs(ddy) ? (ddy >= 0 ? 1 : 3) : (ddx >= 0 ? 0 : 2);
        go(d1); return inp;
      }
    }
    if (!home && !mem.plan) { // 집으로 가는 길
      if (homePath && homePath.length > 1) { var nk = homePath[1], d2 = DIR.findIndex(function (dd) { return o.x + dd[0] === nk % GW && o.y + dd[1] === ((nk / GW) | 0); }); if (d2 >= 0 && d2 !== (o.d + 2) % 4) go(d2); }
      return inp;
    }
    if (L === 2) {
      var pk = pockets(s, 1 - p), inPk = pk[idx(o.x, o.y)];
      // 상대 땅에 둘러싸인 곳에 있으면, 상대가 꼬리를 그리는 동안은 나가지 않고 밖이면 바로 집으로
      if (inPk && op.alive && op.trail.length > 0) { if (home) { mem.plan = null; return inp; } mem.plan = null; }
      if (home && opNear) { mem.plan = null; return inp; }
    }
    if (home && (!mem.plan || mem.planDone)) {
      // 새 네모 계획: 밖으로 a칸, 옆으로 b칸, 돌아오기
      // 여러 네모를 그려 보고 얻는 땅과 위험을 따져 고름 (쉬움 1개, 보통 5개, 어려움 14개)
      var size = [[3, 5], [3, 7], [5, 10]][L], tries = [1, 2, 6][L], bestSc = -1e9, a, b, od, sd;
      // 어려움: 상대 땅에 둘러싸인 구멍(상대가 아무 데서나 땅을 먹으면 같이 먹히는 곳)은 피함
      var pocket = L === 2 ? pockets(s, 1 - p) : null;
      for (var tq = 0; tq < tries; tq++) {
        var rr = rnd({ seed: (s.t * 997 + tq * 131 + p * 7 + s.seed) | 0 }), r2 = rnd({ seed: (s.t * 571 + tq * 37 + p + s.seed) | 0 }), r3 = rnd({ seed: (s.t * 313 + tq * 59 + s.seed) | 0 });
        var ca = size[0] + Math.floor(rr * (size[1] - size[0] + 1)), cb = size[0] + Math.floor(r2 * (size[1] - size[0] + 1));
        var cod = Math.floor(r3 * 4), csd = (cod + (r3 * 10 % 1 > 0.5 ? 1 : 3)) % 4;
        var ex = o.x + DIR[cod][0] * ca + DIR[csd][0] * cb, ey = o.y + DIR[cod][1] * ca + DIR[csd][1] * cb;
        if (ex < 0 || ey < 0 || ex >= GW || ey >= GH) continue;
        var x0 = Math.min(o.x, ex), x1 = Math.max(o.x, ex), y0 = Math.min(o.y, ey), y1 = Math.max(o.y, ey), gain = 0;
        for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) { var ow = s.own[idx(xx, yy)]; if (ow !== p) gain += ow === 1 - p ? 1.6 : 1; }
        if (pocket) { var bad = false; for (var yq = y0; yq <= y1 && !bad; yq++) for (var xq = x0; xq <= x1; xq++) if (pocket[idx(xq, yq)] && s.own[idx(xq, yq)] !== p) { bad = true; break; } if (bad) continue; }
        var len = 2 * ca + cb, cx2 = (x0 + x1) / 2, cy2 = (y0 + y1) / 2, opd = op.alive ? Math.abs(op.x - cx2) + Math.abs(op.y - cy2) : 99;
        var sc = gain / len - (opd < len * 0.7 ? (len * 0.7 - opd) * 0.6 : 0) + (L === 0 ? 0 : 0);
        if (sc > bestSc) { bestSc = sc; a = ca; b = cb; od = cod; sd = csd; }
      }
      if (a == null) { a = size[0]; b = size[0]; var outs = [0, 1, 2, 3].filter(function (d) { var nx = o.x + DIR[d][0] * (a + 1), ny = o.y + DIR[d][1] * (a + 1); return nx >= 0 && ny >= 0 && nx < GW && ny < GH; }); od = outs.length ? outs[Math.floor(r * outs.length)] : 0; sd = (od + 1) % 4; }
      mem.plan = [[od, a], [sd, b], [(od + 2) % 4, a + 2]]; mem.pi = 0; mem.pn = 0; mem.planDone = false; mem.lx = o.x; mem.ly = o.y;
    }
    if (mem.plan) {
      if (o.x !== mem.lx || o.y !== mem.ly) { mem.pn++; mem.lx = o.x; mem.ly = o.y; }
      var seg = mem.plan[mem.pi];
      if (!seg) { mem.planDone = true; mem.plan = null; return inp; }
      if (mem.pn >= seg[1]) { mem.pi++; mem.pn = 0; seg = mem.plan[mem.pi]; if (!seg) { mem.plan = null; return inp; } }
      if (home && mem.pi === 0 && mem.pn === 0) { go(seg[0]); return inp; }
      if (home && mem.pi > 0) { mem.plan = null; return inp; }
      go(seg[0]);
    }
    return inp;
  }

  GAMES.push({
    id: 'land', music: 'puzzle', name: '땅따먹기 뱀', sub: '꼬리로 감싸서 내 땅 넓히기', color: '#7bd14a',
    controls: 'stick', mirror: false, labels: { a: '', b: '' },
    bands: ['#1b2236', '#1b2236'],
    local: { bg: '#1b2236', shared: true, crop: [0, OY - 10, W, GH * CS + 20], edge: W - 10 },
    shakeOn: { lose: 6, tetra: 4 },
    help: '스틱으로 방향을 바꿔요. 내 땅 밖으로 나가면 꼬리가 생기고, 내 땅으로 돌아오면 꼬리로 감싼 곳이 전부 내 땅이 돼요. 밖에 있을 때 상대가 내 꼬리를 밟으면 쓰러지고(목숨 3개), 내 꼬리를 내가 밟아도 쓰러져요. 90초 뒤 땅이 넓은 쪽이 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
