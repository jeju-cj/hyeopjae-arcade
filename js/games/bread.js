'use strict';
// 7. 붕어빵 가게 — 양쪽 가게에서 굽고, 가운데로 오는 손님을 먼저 잡는 쪽이 팔아요
(function () {
  var TIME = 90, RUSH = 20, MW = 104, MH = 70;
  var FILL = { r: { name: '팥', color: '#6b2a22', price: 1000 }, c: { name: '슈크림', color: '#f3cf55', price: 1200 } };
  var GOLD = 3.6, PERFECT_HI = 6.2, BURN = 8.5;
  // 왼쪽 가게 기준 위치, 오른쪽은 좌우 대칭
  function mx(p, x, w) { return p ? W - x - w : x; }
  function moldRect(p, i) { var c = i % 3, r = Math.floor(i / 3); return { x: mx(p, 22 + c * 122, MW), y: 272 + r * 92, w: MW, h: MH }; }
  function fillRect(p, k) { return { x: mx(p, k === 'r' ? 22 : 118, 88), y: 458, w: 88, h: 62 }; }
  function trayRect(p) { return { x: mx(p, 216, 172), y: 452, w: 172, h: 76 }; }
  function inR(r, x, y, pad) { pad = pad || 0; return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  var KINDS = ['diver', 'tourist', 'kid', 'student', 'granny', 'surfer'];
  var FRONT = { x: W / 2, y: 214 };

  function newShop(p) {
    var m = []; for (var i = 0; i < 6; i++) m.push({ st: 0, a: 0, b: 0, fill: 'r', t: 0 });
    return { molds: m, tray: [], money: 0, shown: 0, sel: 'r', msg: '', msgT: 0, served: 0, shake: 0 };
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, time: TIME, over: -2, msg: '', start: 2.0, cust: [], nextCust: 0.5, nid: 1, fx: [] };
    s.sh = [newShop(0), newShop(1)];
    return s;
  }
  function makeOrder(s) {
    var n = 1 + Math.floor(rnd(s) * (s.t > 40 ? 3 : 2.2)), o = { r: 0, c: 0 };
    for (var i = 0; i < n; i++) o[rnd(s) < 0.58 ? 'r' : 'c']++;
    return o;
  }
  function spawn(s) {
    var fromL = rnd(s) < 0.5;
    s.cust.push({ id: s.nid++, kind: KINDS[Math.floor(rnd(s) * KINDS.length)], x: fromL ? -40 : W + 40, y: 118 + rnd(s) * 20, st: 'walk', order: makeOrder(s), pat: 0, patMax: 13 + rnd(s) * 4, by: -1, t: 0, hue: Math.floor(rnd(s) * 360), face: fromL ? 1 : -1 });
  }
  function queueSpot(i) { return { x: FRONT.x + (i % 2 ? 1 : -1) * Math.min(i, 1) * 6, y: FRONT.y - i * 30, sc: Math.max(0.5, 1 - i * 0.13) }; }
  function waiting(s) { return s.cust.filter(function (c) { return c.st === 'walk' || c.st === 'wait'; }); }
  function frontCust(s) { var q = waiting(s); return q.length && q[0].st === 'wait' && q[0].qi === 0 ? q[0] : null; }
  function say(sh, t) { sh.msg = t; sh.msgT = 1.1; }
  function trayCount(sh, f) { var n = 0; sh.tray.forEach(function (b) { if (b.fill === f) n++; }); return n; }

  function tap(s, p, x, y) {
    var sh = s.sh[p];
    // 속 고르기
    ['r', 'c'].forEach(function (k) { if (inR(fillRect(p, k), x, y, 4)) { sh.sel = k; ev(s, 'move'); } });
    // 보관대 = 손님에게 건네기
    if (inR(trayRect(p), x, y, 6)) { serve(s, p); return; }
    for (var i = 0; i < 6; i++) {
      var r = moldRect(p, i), m = sh.molds[i];
      if (!inR(r, x, y, 8)) continue;
      if (m.t > 0) return; // 움직이는 중
      if (m.st === 0) { m.st = 1; m.t = 0.45; m.a = 0; m.b = 0; ev(s, 'drop'); }
      else if (m.st === 1) { m.st = 2; m.fill = sh.sel; m.t = 0.35; ev(s, 'pop'); }
      else if (m.st === 2) { if (m.a >= 2.2) { m.st = 3; m.t = 0.38; ev(s, 'jump'); } else say(sh, '아직 안 익었어요'); }
      else if (m.st === 3) {
        if (m.b >= GOLD - 0.3) {
          if (sh.tray.length >= 10) { say(sh, '보관대가 꽉 찼어요'); return; }
          var perfect = m.a >= GOLD && m.a <= PERFECT_HI && m.b >= GOLD && m.b <= PERFECT_HI;
          sh.tray.push({ fill: m.fill, perfect: perfect });
          s.fx.push({ k: 'fly', p: p, x: r.x + MW / 2, y: r.y + MH / 2, tx: trayRect(p).x + 20 + (sh.tray.length - 1) % 5 * 30, ty: trayRect(p).y + 30 + Math.floor((sh.tray.length - 1) / 5) * 26, t: 0, fill: m.fill, a: m.a });
          m.st = 0; m.a = 0; m.b = 0; ev(s, perfect ? 'item' : 'hit');
        } else say(sh, '조금만 더!');
      } else if (m.st === 4) { m.st = 0; m.a = 0; m.b = 0; ev(s, 'splat'); }
      return;
    }
  }
  function serve(s, p) {
    var sh = s.sh[p], c = frontCust(s);
    if (!c) { say(sh, '손님이 아직 안 왔어요'); return; }
    if (trayCount(sh, 'r') < c.order.r || trayCount(sh, 'c') < c.order.c) { say(sh, '주문이랑 달라요'); sh.shake = 0.3; ev(s, 'wall'); return; }
    var need = { r: c.order.r, c: c.order.c }, earn = 0, gold = 0;
    // 잘 구운 것부터 건넴
    sh.tray.sort(function (a, b) { return (b.perfect ? 1 : 0) - (a.perfect ? 1 : 0); });
    for (var i = sh.tray.length - 1; i >= 0; i--) { /* 뒤에서 지우되 순서는 앞쪽 우선 */ }
    var keep = [];
    sh.tray.forEach(function (b) { if (need[b.fill] > 0) { need[b.fill]--; earn += FILL[b.fill].price + (b.perfect ? 200 : 0); if (b.perfect) gold++; } else keep.push(b); });
    sh.tray = keep;
    var quick = c.pat < c.patMax * 0.4 ? 500 : 0;
    earn += quick;
    if (s.time <= RUSH) earn = Math.round(earn * 1.5 / 100) * 100; // 마지막 20초 손님 몰림: 1.5배
    sh.money += earn; sh.served++;
    c.st = 'happy'; c.by = p; c.t = 0;
    s.fx.push({ k: 'coin', p: p, x: c.x, y: c.y - 60, t: 0, txt: '+' + earn.toLocaleString('ko-KR') + '원', gold: gold, quick: quick > 0 });
    ev(s, 'score');
  }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t += DT; }); s.fx = s.fx.filter(function (f) { return f.t < (f.k === 'fly' ? 0.45 : 1.2); });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    for (var p = 0; p < 2; p++) {
      var sh = s.sh[p], i = inp[p];
      var tp = pressed(s, p, i, 'a'); pressed(s, p, i, 'b');
      sh.msgT = Math.max(0, sh.msgT - DT); sh.shake = Math.max(0, sh.shake - DT);
      if (sh.shown < sh.money) sh.shown = Math.min(sh.money, sh.shown + Math.max(20, (sh.money - sh.shown) * 6 * DT));
      if (s.start > 0) continue;
      if (tp) tap(s, p, i.tx, i.ty);
      sh.molds.forEach(function (m) {
        if (m.t > 0) m.t = Math.max(0, m.t - DT);
        if (m.st === 2 && m.t <= 0) { m.a += DT; if (m.a > BURN) { m.st = 4; ev(s, 'lose'); } }
        if (m.st === 3 && m.t <= 0) { m.b += DT; if (m.b > BURN) { m.st = 4; ev(s, 'lose'); } }
      });
    }
    if (s.start > 0) { s.start -= DT; return; }
    var wasR = s.time > RUSH;
    s.time -= DT;
    if (wasR && s.time <= RUSH) { s.rushMsg = 1.8; ev(s, 'go'); }
    if (s.rushMsg > 0) s.rushMsg -= DT;
    if (s.time <= 0) {
      s.time = 0;
      var a = s.sh[0].money, b = s.sh[1].money;
      s.over = a === b ? -1 : a > b ? 0 : 1;
      s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 가게 승리!'; ev(s, 'win'); return;
    }
    // 손님
    s.nextCust -= DT;
    if (s.nextCust <= 0 && waiting(s).length < 6) { spawn(s); s.nextCust = (1.6 + rnd(s) * 1.8 - Math.min(0.8, s.t / 120)) * (s.time <= RUSH ? 0.6 : 1); }
    var q = waiting(s);
    q.forEach(function (c, idx) {
      var spot = queueSpot(idx); c.qi = idx;
      var dx = spot.x - c.x, dy = spot.y - c.y, d = Math.sqrt(dx * dx + dy * dy), sp = 170;
      if (d > 3) { c.x += dx / d * Math.min(d, sp * DT); c.y += dy / d * Math.min(d, sp * DT); c.st = 'walk'; c.face = sign(dx) || c.face; c.t += DT; }
      else { c.st = 'wait'; c.x = spot.x; c.y = spot.y; }
      if (idx === 0 && c.st === 'wait') { c.pat += DT; if (c.pat > c.patMax) { c.st = 'angry'; c.t = 0; ev(s, 'lose'); } }
      else if (idx > 0) c.pat = Math.max(0, c.pat - DT * 0.2);
    });
    s.cust.forEach(function (c) {
      if (c.st === 'happy' || c.st === 'angry') {
        c.t += DT;
        if (c.t > 0.7) { var dir = c.st === 'happy' ? (c.by ? 1 : -1) : (c.x < W / 2 ? -1 : 1); c.face = dir; c.x += dir * 210 * DT; c.y -= 40 * DT; }
      }
    });
    s.cust = s.cust.filter(function (c) { return c.x > -80 && c.x < W + 80; });
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function cookColor(t) { // 익을수록: 반죽 → 노릇 → 갈색 → 탄 색
    var stops = [[0, [248, 232, 196]], [2, [240, 205, 130]], [GOLD, [222, 156, 60]], [PERFECT_HI, [190, 112, 38]], [BURN, [70, 40, 25]], [99, [40, 25, 18]]];
    for (var i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
      var a = stops[i - 1], b = stops[i], k = (t - a[0]) / (b[0] - a[0]);
      return 'rgb(' + [0, 1, 2].map(function (j) { return Math.round(lerp(a[1][j], b[1][j], k)); }).join(',') + ')';
    }
    return 'rgb(40,25,18)';
  }
  function fishPath(ctx, w, h) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, 0);
    ctx.bezierCurveTo(-w * 0.3, -h * 0.55, w * 0.2, -h * 0.5, w * 0.3, -h * 0.08);
    ctx.lineTo(w * 0.5, -h * 0.38); ctx.quadraticCurveTo(w * 0.44, 0, w * 0.5, h * 0.38); ctx.lineTo(w * 0.3, h * 0.08);
    ctx.bezierCurveTo(w * 0.2, h * 0.5, -w * 0.3, h * 0.55, -w * 0.42, 0);
    ctx.closePath();
  }
  function drawFish(ctx, x, y, w, h, color, opt) {
    opt = opt || {};
    ctx.save(); ctx.translate(x, y); if (opt.flip) ctx.scale(-1, 1); if (opt.sy != null) ctx.scale(1, opt.sy); if (opt.rot) ctx.rotate(opt.rot);
    fishPath(ctx, w, h);
    var g = ctx.createRadialGradient(-w * 0.1, -h * 0.2, 2, 0, 0, w * 0.55);
    g.addColorStop(0, opt.raw ? color : 'rgba(255,240,200,0.9)'); g.addColorStop(0.25, color); g.addColorStop(1, color);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(80,40,10,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (!opt.raw) {
      // 비늘·지느러미 무늬
      ctx.strokeStyle = 'rgba(90,45,10,0.35)'; ctx.lineWidth = 1.2;
      for (var i = 0; i < 3; i++) for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.arc(-w * 0.12 + i * w * 0.12, j * h * 0.16, w * 0.05, -1.2, 1.2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(w * 0.33, -h * 0.05); ctx.lineTo(w * 0.47, -h * 0.25); ctx.moveTo(w * 0.33, h * 0.05); ctx.lineTo(w * 0.47, h * 0.25); ctx.stroke();
      ctx.fillStyle = 'rgba(60,30,10,0.7)'; ctx.beginPath(); ctx.arc(-w * 0.28, -h * 0.08, w * 0.035, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-w * 0.36, h * 0.07, w * 0.04, 0.2, 2); ctx.stroke();
    }
    ctx.restore();
  }
  function steam(ctx, x, y, t, n, dark) {
    for (var i = 0; i < n; i++) {
      var ph = (t * 0.7 + i / n) % 1, xx = x + Math.sin(ph * 6 + i * 2) * 8 + (i - n / 2) * 10, yy = y - ph * 46;
      ctx.fillStyle = dark ? 'rgba(50,50,50,' + (0.45 * (1 - ph)) + ')' : 'rgba(255,255,255,' + (0.32 * (1 - ph) * ph * 3) + ')';
      ctx.beginPath(); ctx.arc(xx, yy, 3 + ph * 7, 0, 7); ctx.fill();
    }
  }
  function drawMold(ctx, s, p, i) {
    var mr = moldRect(p, i);
    var q = []; MQ = q;
    PIX.pixelate(ctx, Math.floor((mr.x - 12) / 3) * 3, Math.floor((mr.y - 56) / 3) * 3, mr.w + 24, mr.h + 72, 3, function (t) { drawMoldV(t, s, p, i); });
    MQ = null; q.forEach(function (a) { txt.apply(null, [ctx].concat(a)); });
  }
  var MQ = null;
  function mtxt(c) { var a = Array.prototype.slice.call(arguments, 1); if (MQ) MQ.push(a); else txt.apply(null, [c].concat(a)); }
  function drawMoldV(ctx, s, p, i) {
    var r = moldRect(p, i), m = s.sh[p].molds[i], cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    // 무쇠 틀
    ctx.fillStyle = '#2a2a2e'; rrect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 14); ctx.fill();
    ctx.save(); ctx.translate(cx, cy); fishPath(ctx, r.w * 0.94, r.h * 0.9); ctx.fillStyle = '#17171a'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    if (m.st >= 2 && m.st <= 3) { ctx.fillStyle = 'rgba(255,120,40,' + (0.08 + 0.05 * Math.sin(s.t * 6 + i)) + ')'; rrect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 14); ctx.fill(); }
    var fw = r.w * 0.86, fh = r.h * 0.8;
    if (m.st === 1) {
      // 반죽 붓기: 주전자 → 퍼지는 반죽
      var k = 1 - m.t / 0.45;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.min(1, k * 1.2), Math.min(1, k * 1.2));
      drawFish(ctx, 0, 0, fw, fh, '#f7e8c4', { raw: true }); ctx.restore();
      if (m.t > 0) {
        ctx.save(); ctx.translate(cx + 10, r.y - 34 + Math.sin(k * 3) * 2); ctx.rotate(-0.5 * Math.sin(k * Math.PI));
        ctx.fillStyle = '#c0c6cf'; rrect(ctx, -18, -14, 36, 26, 8); ctx.fill(); ctx.fillStyle = '#9aa2ad'; ctx.fillRect(-26, -6, 10, 5); ctx.restore();
        ctx.strokeStyle = '#f7e8c4'; ctx.lineWidth = 5 * Math.sin(k * Math.PI) + 1; ctx.beginPath(); ctx.moveTo(cx - 12, r.y - 30); ctx.quadraticCurveTo(cx - 6, cy - 10, cx, cy); ctx.stroke();
      } else {
        // 기포
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        for (var b = 0; b < 4; b++) { var ph = (s.t * 0.8 + b * 0.27) % 1; ctx.beginPath(); ctx.arc(cx - 20 + b * 13, cy - 4 + (b % 2) * 8, 2 + ph * 2, 0, 7); ctx.fill(); }
        mtxt(ctx, '속 넣기', cx, r.y + r.h + 14, 12, '#ffe7a8');
      }
    } else if (m.st === 2 || m.st === 3) {
      var top = m.st === 2 ? Math.min(m.a * 0.35, 1.6) : m.a, under = m.st === 2 ? m.a : m.b;
      if (m.st === 2 && m.t > 0) {
        // 속 넣기: 숟가락에서 떨어지는 속
        var k2 = 1 - m.t / 0.35;
        drawFish(ctx, cx, cy, fw, fh, cookColor(0), { raw: true });
        ctx.fillStyle = FILL[m.fill].color; ctx.beginPath(); ctx.ellipse(cx, lerp(r.y - 30, cy, k2), 10 + k2 * 6, 8 + k2 * 3, 0, 0, 7); ctx.fill();
      } else if (m.st === 3 && m.t > 0) {
        // 뒤집기: 위로 들렸다가 반바퀴
        var k3 = 1 - m.t / 0.38, lift = Math.sin(k3 * Math.PI) * 22, sy = Math.cos(k3 * Math.PI);
        drawFish(ctx, cx, cy - lift, fw, fh, sy > 0 ? cookColor(0.5) : cookColor(m.a), { sy: Math.max(0.06, Math.abs(sy)) * (sy >= 0 ? 1 : 1) });
      } else {
        drawFish(ctx, cx, cy, fw, fh, cookColor(top), { raw: m.st === 2 && top < 1 });
        if (m.st === 2) { ctx.fillStyle = FILL[m.fill].color; ctx.globalAlpha = Math.max(0.15, 0.6 - m.a * 0.12); ctx.beginPath(); ctx.ellipse(cx, cy, 13, 8, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      }
      // 아랫면 익는 정도 (초록 구간에서 뒤집기·꺼내기)
      var gx = r.x + 6, gy = r.y + r.h + 8, gw = r.w - 12;
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(ctx, gx, gy - 4, gw, 8, 4); ctx.fill();
      ctx.fillStyle = 'rgba(90,200,90,0.75)'; ctx.fillRect(gx + gw * GOLD / BURN, gy - 3, gw * (PERFECT_HI - GOLD) / BURN, 6);
      ctx.fillStyle = under > PERFECT_HI ? '#ff6a3d' : under >= GOLD ? '#7dff7a' : '#ffd36b';
      ctx.beginPath(); ctx.arc(gx + gw * Math.min(1, under / BURN), gy, 5, 0, 7); ctx.fill();
      if (m.t <= 0 && under > 1.2) steam(ctx, cx, r.y + 6, s.t + i * 0.37, under > PERFECT_HI ? 4 : 2, under > PERFECT_HI + 1);
      if (m.t <= 0 && under >= GOLD && under <= PERFECT_HI) mtxt(ctx, m.st === 2 ? '뒤집기!' : '꺼내기!', cx, r.y - 10, 13, '#b8ffb0');
      if (m.t <= 0 && under > PERFECT_HI) mtxt(ctx, '타요!', cx, r.y - 10, 13, '#ffb08a');
    } else if (m.st === 4) {
      drawFish(ctx, cx, cy, fw, fh, '#2b1d16');
      steam(ctx, cx, r.y + 4, s.t + i, 5, true);
      mtxt(ctx, '탔어요 · 눌러서 버리기', cx, r.y + r.h + 14, 11, '#ff9c80');
    } else {
      mtxt(ctx, '+', cx, cy, 26, 'rgba(255,255,255,0.18)');
    }
  }
  function drawCustomer(ctx, s, c, sc) {
    var R = 22 * sc;
    PIX.pixelate(ctx, Math.floor((c.x - R * 2.2) / 3) * 3, Math.floor((c.y - R * 2.4) / 3) * 3, R * 4.4, R * 5, 3, function (t) { drawCustomerV(t, s, c, sc); });
  }
  function drawCustomerV(ctx, s, c, sc) {
    var bob = c.st === 'walk' || (c.st !== 'wait' && c.t > 0.7) ? Math.abs(Math.sin(c.t * 10)) * 4 : Math.sin(s.t * 2 + c.id) * 1;
    var hop = c.st === 'happy' && c.t < 0.7 ? Math.sin(c.t / 0.7 * Math.PI) * 18 : 0;
    var x = c.x, y = c.y - bob * sc - hop, r = 22 * sc, legSw = c.st === 'walk' ? Math.sin(c.t * 10) * 6 : 0;
    var body = 'hsl(' + c.hue + ',55%,58%)';
    if (c.kind === 'kid') { r *= 0.82; }
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + r * 2.1, r * 0.9, r * 0.25, 0, 0, 7); ctx.fill();
    // 다리
    ctx.strokeStyle = '#3b3b4a'; ctx.lineWidth = 4 * sc; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.3, y + r * 1.4); ctx.lineTo(x - r * 0.3 + legSw * sc, y + r * 2.05); ctx.moveTo(x + r * 0.3, y + r * 1.4); ctx.lineTo(x + r * 0.3 - legSw * sc, y + r * 2.05); ctx.stroke();
    // 몸
    ctx.fillStyle = c.kind === 'diver' ? '#1f2a44' : body;
    rrect(ctx, x - r * 0.75, y + r * 0.55, r * 1.5, r * 1.0, r * 0.4); ctx.fill();
    // 머리
    ctx.fillStyle = '#ffd9b8'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,40,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    // 차림새
    if (c.kind === 'diver') { ctx.fillStyle = '#1f2a44'; ctx.beginPath(); ctx.arc(x, y - r * 0.1, r * 1.02, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 3 * sc; ctx.beginPath(); ctx.ellipse(x, y - r * 0.35, r * 0.6, r * 0.22, 0, 0, 7); ctx.stroke(); }
    else if (c.kind === 'tourist') { ctx.fillStyle = '#f2d36b'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.75, r * 1.3, r * 0.25, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - r * 0.75, r * 0.6, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(x - r * 0.6, y - r * 0.2, r * 0.5, r * 0.22); ctx.fillRect(x + r * 0.1, y - r * 0.2, r * 0.5, r * 0.22); }
    else if (c.kind === 'student') { ctx.fillStyle = body; ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 0.95, Math.PI, 0); ctx.fill(); ctx.fillRect(x + (c.face || 1) * r * 0.2 - r * 0.1, y - r * 0.42, (c.face || 1) * r * 0.9, r * 0.18); }
    else if (c.kind === 'granny') { ctx.fillStyle = '#e06b8a'; ctx.beginPath(); ctx.arc(x, y - r * 0.1, r * 1.08, Math.PI * 1.05, -0.05); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.2); ctx.lineTo(x - r * 1.2, y + r * 0.8); ctx.lineTo(x - r * 0.6, y + r * 0.5); ctx.fill(); }
    else if (c.kind === 'surfer') { ctx.fillStyle = '#ffcc33'; ctx.beginPath(); ctx.arc(x, y - r * 0.4, r * 0.9, Math.PI, 0); ctx.fill(); }
    else { ctx.fillStyle = '#5a3b22'; ctx.beginPath(); ctx.arc(x, y - r * 0.35, r * 0.85, Math.PI, 0); ctx.fill(); }
    // 얼굴
    var mood = c.st === 'happy' ? 2 : c.st === 'angry' ? -1 : (c.qi === 0 && c.pat > c.patMax * 0.65 ? 0 : 1);
    var ex = r * 0.32, ey = c.kind === 'tourist' ? -r * 0.09 : r * 0.02;
    ctx.fillStyle = '#2a1e18'; ctx.strokeStyle = '#2a1e18'; ctx.lineWidth = 2 * sc;
    if (c.kind !== 'tourist') {
      if (mood === 2) { ctx.beginPath(); ctx.arc(x - ex, y + ey + 2, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); ctx.arc(x + ex, y + ey + 2, r * 0.14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(x - ex, y + ey, r * 0.08, 0, 7); ctx.arc(x + ex, y + ey, r * 0.08, 0, 7); ctx.fill(); }
      if (mood === -1) { ctx.beginPath(); ctx.moveTo(x - ex - r * 0.15, y + ey - r * 0.25); ctx.lineTo(x - ex + r * 0.12, y + ey - r * 0.15); ctx.moveTo(x + ex + r * 0.15, y + ey - r * 0.25); ctx.lineTo(x + ex - r * 0.12, y + ey - r * 0.15); ctx.stroke(); }
    }
    ctx.beginPath();
    if (mood === 2) { ctx.arc(x, y + r * 0.32, r * 0.22, 0.1, Math.PI - 0.1); ctx.fillStyle = '#c0392b'; ctx.fill(); }
    else if (mood === 1) ctx.arc(x, y + r * 0.3, r * 0.16, 0.3, Math.PI - 0.3);
    else if (mood === 0) { ctx.moveTo(x - r * 0.15, y + r * 0.42); ctx.lineTo(x + r * 0.15, y + r * 0.42); }
    else ctx.arc(x, y + r * 0.55, r * 0.16, Math.PI + 0.3, -0.3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,110,110,0.35)'; ctx.beginPath(); ctx.arc(x - r * 0.55, y + r * 0.25, r * 0.13, 0, 7); ctx.arc(x + r * 0.55, y + r * 0.25, r * 0.13, 0, 7); ctx.fill();
    if (mood === 0) { ctx.fillStyle = '#7fd4ff'; ctx.beginPath(); ctx.ellipse(x + r * 0.85, y - r * 0.4, r * 0.1, r * 0.16, 0, 0, 7); ctx.fill(); }
    if (mood === -1 && c.t < 1) { ctx.strokeStyle = '#e8433a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + r * 0.8, y - r * 1.1); ctx.lineTo(x + r * 1.1, y - r * 0.9); ctx.moveTo(x + r * 1.1, y - r * 1.1); ctx.lineTo(x + r * 0.8, y - r * 0.9); ctx.stroke(); }
    if (c.st === 'happy') { // 받은 붕어빵 봉투
      ctx.fillStyle = '#f5e6c8'; rrect(ctx, x + (c.by ? 1 : -1) * r * 0.8 - r * 0.3, y + r * 0.7, r * 0.6, r * 0.75, 3); ctx.fill();
      if (c.t < 1) { ctx.fillStyle = '#ff5d73'; ctx.font = '700 ' + (16 * sc) + 'px ' + FONT; ctx.fillText('♥', x, y - r * 1.4 - c.t * 20); }
    }
    ctx.restore();
  }
  function bubble(ctx, s, c, big) {
    var w = big ? 150 : 104, h = big ? 50 : 34, x = c.x - w / 2, y = c.y - (big ? 108 : 76);
    ctx.save(); if (!big) ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#fffdf4'; rrect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(c.x - 8, y + h); ctx.lineTo(c.x, y + h + 10); ctx.lineTo(c.x + 8, y + h); ctx.fill();
    ctx.strokeStyle = '#e0cfa0'; ctx.lineWidth = 2; rrect(ctx, x, y, w, h, 14); ctx.stroke();
    var items = []; ['r', 'c'].forEach(function (k) { if (c.order[k]) items.push(k); });
    var cw = w / items.length;
    items.forEach(function (k, i) {
      var ix = x + cw * i + cw / 2 - (big ? 14 : 10);
      drawFish(ctx, ix, y + h / 2 - (big ? 4 : 2), big ? 40 : 28, big ? 26 : 18, cookColor(4.5));
      ctx.fillStyle = FILL[k].color; ctx.beginPath(); ctx.arc(ix - (big ? 4 : 3), y + h / 2 - (big ? 4 : 2), big ? 5 : 3.5, 0, 7); ctx.fill();
      txt(ctx, '×' + c.order[k], ix + (big ? 30 : 21), y + h / 2 - 3, big ? 18 : 13, '#5a3b22');
      if (big) txt(ctx, FILL[k].name, ix + 4, y + h - 9, 10, '#8a6a42', 'center', false);
    });
    if (big) { // 기다림 막대
      var k2 = 1 - c.pat / c.patMax;
      ctx.fillStyle = '#eee'; rrect(ctx, x + 10, y + h + 14, w - 20, 7, 3); ctx.fill();
      ctx.fillStyle = k2 > 0.5 ? '#5cc85c' : k2 > 0.25 ? '#ffb43a' : '#ff5a4a'; rrect(ctx, x + 10, y + h + 14, (w - 20) * Math.max(0, k2), 7, 3); ctx.fill();
    }
    ctx.restore();
  }
  function drawShop(ctx, s, p, view) {
    var sh = s.sh[p], x0 = p ? W / 2 + 84 : 0, w = W / 2 - 84, sk = sh.shake > 0 ? Math.sin(s.t * 70) * 5 : 0;
    // 포장마차 바닥과 지붕 줄무늬
    ctx.fillStyle = p ? '#3a4a66' : '#5a3a2a'; ctx.fillRect(x0, 236, w, H - 236);
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; for (var i = 0; i < 8; i++) ctx.fillRect(x0 + i * 50, 236, 25, H - 236);
    ctx.fillStyle = '#c98a3e'; ctx.fillRect(x0, 228, w, 12);
    var stripe = p ? ['#3a6fd8', '#fff'] : ['#ff8a1a', '#fff'];
    for (var j = 0; j < 10; j++) { ctx.fillStyle = stripe[j % 2]; ctx.beginPath(); ctx.moveTo(x0 + j * w / 10, 206); ctx.lineTo(x0 + (j + 1) * w / 10, 206); ctx.lineTo(x0 + (j + 1) * w / 10, 222); ctx.arc(x0 + (j + 0.5) * w / 10, 222, w / 20, 0, Math.PI); ctx.fill(); }
    // 간판
    var sx = p ? W - 170 : 20;
    ctx.fillStyle = '#fff7e0'; rrect(ctx, sx, 160, 150, 40, 10); ctx.fill(); ctx.strokeStyle = CHAR[p].dark; ctx.lineWidth = 3; ctx.stroke();
    drawChar(ctx, p, sx + 24, 180, 15, { noShadow: true, face: 1 });
    txt(ctx, CHAR[p].name + ' 붕어빵', sx + 90, 181, 15, '#5a3b22');
    // 틀 6개
    ctx.save(); ctx.translate(sk, 0);
    ctx.fillStyle = '#1a1a1e'; rrect(ctx, (p ? W - 392 : 8), 258, 384, 186, 16); ctx.fill();
    for (var m = 0; m < 6; m++) drawMold(ctx, s, p, m);
    ctx.restore();
    // 속 고르기
    ['r', 'c'].forEach(function (k) {
      var r = fillRect(p, k), on = sh.sel === k;
      ctx.fillStyle = on ? '#ffd24a' : 'rgba(255,255,255,0.12)'; rrect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.fillStyle = FILL[k].color; ctx.beginPath(); ctx.arc(r.x + 24, r.y + r.h / 2, 13, 0, 7); ctx.fill();
      txt(ctx, FILL[k].name, r.x + 58, r.y + r.h / 2, k === 'c' ? 14 : 18, on ? '#3a2400' : '#fff');
    });
    // 보관대
    var t = trayRect(p);
    ctx.save(); ctx.translate(sk, 0);
    ctx.fillStyle = '#e9d3a6'; rrect(ctx, t.x, t.y, t.w, t.h, 12); ctx.fill();
    ctx.strokeStyle = '#b8935a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(150,110,60,0.35)'; ctx.lineWidth = 1;
    for (var g = 1; g < 5; g++) { ctx.beginPath(); ctx.moveTo(t.x + g * t.w / 5, t.y + 6); ctx.lineTo(t.x + g * t.w / 5, t.y + t.h - 6); ctx.stroke(); }
    sh.tray.forEach(function (b, k) {
      var bx = t.x + 20 + k % 5 * 33, by = t.y + 22 + Math.floor(k / 5) * 32;
      drawFish(ctx, bx + 4, by, 34, 22, cookColor(b.perfect ? 4.8 : 6.6));
      ctx.fillStyle = FILL[b.fill].color; ctx.beginPath(); ctx.arc(bx - 2, by + 9, 3.5, 0, 7); ctx.fill();
      if (b.perfect) { ctx.fillStyle = '#fff7a0'; ctx.font = '700 10px ' + FONT; ctx.fillText('✦', bx + 12, by - 9); }
    });
    if (!sh.tray.length) txt(ctx, '보관대 · 눌러서 건네기', t.x + t.w / 2, t.y + t.h / 2, 12, '#9a7a4a', 'center', false);
    else txt(ctx, '눌러서 건네기', t.x + t.w / 2, t.y + t.h - 9, 11, '#7a5a2a', 'center', false);
    ctx.restore();
    // 말풍선 알림
    if (sh.msgT > 0) {
      var mxp = p ? W - 200 : 200;
      ctx.globalAlpha = Math.min(1, sh.msgT * 3);
      ctx.fillStyle = 'rgba(20,24,46,0.85)'; rrect(ctx, mxp - 95, 252 - 34, 190, 28, 14); ctx.fill();
      txt(ctx, sh.msg, mxp, 252 - 20, 14, '#fff'); ctx.globalAlpha = 1;
    }
    // 돈
    var mxx = p ? W - 12 : 12;
    txt(ctx, Math.floor(sh.shown).toLocaleString('ko-KR') + '원', mxx, 24, 24, '#ffe08a', p ? 'right' : 'left');
    txt(ctx, (view.me === p ? '나 · ' : '') + CHAR[p].name + ' · 손님 ' + sh.served + '명', mxx, 50, 13, 'rgba(255,255,255,0.8)', p ? 'right' : 'left', false);
  }
  function render(ctx, s, view) {
    PIX.pixelate(ctx, 0, 0, W, H, 4, function (c) { drawBack(c, s); });
    drawShop(ctx, s, 0, view); drawShop(ctx, s, 1, view);
    renderRest(ctx, s, view);
  }
  function drawBack(ctx, s) {
    // 바다·하늘·길
    var g = ctx.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, '#ffb98a'); g.addColorStop(0.35, '#ffd9a8'); g.addColorStop(0.36, '#3fb4c8'); g.addColorStop(0.62, '#7fd6d6'); g.addColorStop(0.63, '#f1dfb2'); g.addColorStop(1, '#e8cf98');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 240);
    ctx.fillStyle = '#fff2c0'; ctx.beginPath(); ctx.arc(W / 2, 84, 26, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#3e8a74'; ctx.beginPath(); ctx.moveTo(620, 86); ctx.quadraticCurveTo(690, 60, 740, 72); ctx.quadraticCurveTo(780, 64, 830, 86); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    for (var i = 0; i < 3; i++) { var yy = 96 + i * 14, off = (s.t * 25 + i * 50) % 90; ctx.beginPath(); for (var x = -90 + off; x < W; x += 90) { ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + 22, yy - 4, x + 45, yy); } ctx.stroke(); }
    // 가운데 길
    ctx.fillStyle = '#e1c48c'; ctx.beginPath(); ctx.moveTo(W / 2 - 40, 150); ctx.lineTo(W / 2 + 40, 150); ctx.lineTo(W / 2 + 84, H); ctx.lineTo(W / 2 - 84, H); ctx.fill();
    ctx.fillStyle = 'rgba(160,120,70,0.25)'; for (var k = 0; k < 12; k++) ctx.fillRect(W / 2 - 50 + (k * 37) % 100, 260 + (k * 53) % 260, 4, 3);
  }
  function renderRest(ctx, s, view) {
    // 손님: 뒤에서부터
    var list = s.cust.slice().sort(function (a, b) { return a.y - b.y; });
    list.forEach(function (c) { var sc = (c.st === 'walk' || c.st === 'wait') ? queueSpot(c.qi || 0).sc : 0.9; drawCustomer(ctx, s, c, c.st === 'walk' && c.qi > 0 ? Math.min(sc, 0.75) : sc); });
    var q = waiting(s);
    if (q[1] && q[1].st === 'wait') bubble(ctx, s, q[1], false);
    var fc = frontCust(s); if (fc) bubble(ctx, s, fc, true);
    // 날아가는 붕어빵·동전
    s.fx.forEach(function (f) {
      if (f.k === 'fly') { var k2 = f.t / 0.45, x = lerp(f.x, f.tx, k2), y = lerp(f.y, f.ty, k2) - Math.sin(k2 * Math.PI) * 60; drawFish(ctx, x, y, 44, 28, cookColor(f.a), { rot: k2 * 6.28 }); }
      else {
        var a = 1 - f.t / 1.2;
        ctx.globalAlpha = Math.max(0, a);
        txtOutline(ctx, f.txt, f.x, f.y - f.t * 50, 22, '#ffe08a', '#5a3b22');
        if (f.gold) txt(ctx, '잘 구웠어요 ✦' + f.gold, f.x, f.y - f.t * 50 + 24, 12, '#fff7a0');
        else if (f.quick) txt(ctx, '빨라요!', f.x, f.y - f.t * 50 + 24, 12, '#b8ffb0');
        for (var c2 = 0; c2 < 5; c2++) { var cx = lerp(f.x, f.p ? W - 120 : 120, Math.min(1, f.t * 1.4)) + Math.sin(c2 * 2 + f.t * 8) * 10, cy = lerp(f.y, 24, Math.min(1, f.t * 1.4)) + c2 * 6; ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#c99a00'; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
    });
    // 시간
    ctx.fillStyle = 'rgba(20,24,46,0.7)'; rrect(ctx, W / 2 - 46, 8, 92, 36, 18); ctx.fill();
    var rush = s.time <= RUSH && s.over < -1;
    txt(ctx, Math.ceil(s.time) + '초', W / 2, 27, 20, rush ? (Math.floor(s.t * 6) % 2 ? '#ffd24a' : '#ff7a6a') : '#fff');
    if (rush) txt(ctx, '손님 몰림! 1.5배', W / 2, 52, 13, '#ff7a3a');
    if (s.rushMsg > 0 && s.over < -1) banner(ctx, '손님이 몰려와요!', '마지막 20초는 받는 돈 1.5배');
    if (s.start > 0 && s.over < -1) banner(ctx, '붕어빵 가게', '빈 틀 → 반죽, 한 번 더 → 속, 초록에서 뒤집고 꺼내기!');
    if (s.over > -2) banner(ctx, s.msg, s.sh[0].money.toLocaleString('ko-KR') + '원 : ' + s.sh[1].money.toLocaleString('ko-KR') + '원');
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var sh = s.sh[p], inp = emptyInput();
    mem.an = mem.an || 0; inp.an = mem.an; inp.tx = mem.tx || 0; inp.ty = mem.ty || 0;
    if (s.start > 0 || s.over > -2) return inp;
    var lvl = mem.lvl || 1;
    mem.cd = (mem.cd || 0) - DT;
    if (mem.cd > 0) return inp;
    function tapAt(r) { mem.an++; mem.tx = r.x + r.w / 2; mem.ty = r.y + r.h / 2; inp.an = mem.an; inp.tx = mem.tx; inp.ty = mem.ty; mem.cd = (0.32 + rnd({ seed: (s.t * 997) | 0 }) * 0.25) / lvl; }
    var fc = frontCust(s);
    if (fc && trayCount(sh, 'r') >= fc.order.r && trayCount(sh, 'c') >= fc.order.c) { tapAt(trayRect(p)); return inp; }
    var i, m;
    for (i = 0; i < 6; i++) { m = sh.molds[i]; if (m.t <= 0 && (m.st === 4 || (m.st === 3 && m.b >= GOLD + 0.4))) { tapAt(moldRect(p, i)); return inp; } }
    for (i = 0; i < 6; i++) { m = sh.molds[i]; if (m.t <= 0 && m.st === 2 && m.a >= GOLD + 0.4) { tapAt(moldRect(p, i)); return inp; } }
    // 필요한 속: 줄 선 손님 주문 - (보관대 + 굽는 중)
    var need = { r: 0, c: 0 };
    waiting(s).slice(0, 3).forEach(function (c) { need.r += c.order.r; need.c += c.order.c; });
    ['r', 'c'].forEach(function (k) { need[k] -= trayCount(sh, k); sh.molds.forEach(function (mm) { if (mm.st >= 2 && mm.st <= 3 && mm.fill === k) need[k]--; }); });
    var want = need.c > need.r ? 'c' : 'r';
    for (i = 0; i < 6; i++) { m = sh.molds[i]; if (m.t <= 0 && m.st === 1) { if (sh.sel !== want) { tapAt(fillRect(p, want)); return inp; } tapAt(moldRect(p, i)); return inp; } }
    var busy = sh.molds.filter(function (mm) { return mm.st > 0; }).length;
    if (sh.tray.length + busy < 9) for (i = 0; i < 6; i++) { m = sh.molds[i]; if (m.st === 0) { tapAt(moldRect(p, i)); return inp; } }
    return inp;
  }

  GAMES.push({
    id: 'bread', music: 'shop', name: '붕어빵 가게', sub: '먼저 구워 먼저 파는 쪽이 이겨요', color: '#d9893a',
    controls: 'tap', mirror: false, labels: {},
    bands: ['#ffb98a', '#e8cf98'], // 남는 화면 칸 색
    local: { bg: '#e8cf98', crop: function (p) { return [p ? W - 620 : 0, 0, 620, H]; }, ctrl: 40 }, // 한 폰 둘이서: 반쪽마다 내 가게 쪽
    help: '빈 틀을 누르면 반죽, 한 번 더 누르면 속(팥·슈크림)이 들어가요. 아래 막대가 초록일 때 눌러서 뒤집고, 다시 초록일 때 꺼내요. 가운데 손님 주문만큼 보관대에 모이면 보관대를 눌러 건네요. 두 가게가 같은 손님을 두고 경쟁해요. 90초 동안 더 많이 번 쪽이 이겨요. 마지막 20초엔 손님이 몰리고 받는 돈이 1.5배예요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
