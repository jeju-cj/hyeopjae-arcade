'use strict';
// 16. 미니 골프 — 6홀, 끌어서 당겼다 놓아 치기. 타수가 적은 사람이 이겨요.
// 원작 규칙(퍼터 골프·미니 골프): 홀마다 기준 타수(파), 물에 빠지면 1타 벌점 후 친 자리로, 홀에서 먼 사람이 먼저 침,
// 한 홀 최대 6타(넘으면 7타로 마무리), 풍차·범퍼·모래·비탈 같은 장애물. 공이 너무 빠르면 홀을 넘어가요.
(function () {
  var BR = 7, CR = 11, MAXV = 900, PULL = 170, MAXS = 6, SUB = 4;
  function R(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
  var HOLES = [
    { name: '첫 홀', par: 2, poly: R(100, 190, 760, 180), tee: [170, 280], cup: [790, 280], bump: [[480, 280, 20]] },
    { name: '모래 모퉁이', par: 3, poly: [[100, 100], [860, 100], [860, 500], [730, 500], [730, 230], [100, 230]], tee: [160, 165], cup: [795, 450], sand: [[740, 110, 110, 110], [560, 190, 120, 40]] },
    { name: '하르방 범퍼', par: 2, poly: R(120, 110, 720, 390), tee: [190, 305], cup: [770, 305], bump: [[380, 230, 24], [380, 380, 24], [520, 305, 24], [650, 200, 24], [650, 410, 24]] },
    { name: '바람개비', par: 3, poly: R(100, 225, 760, 150), tee: [160, 300], cup: [800, 300], mill: [480, 300, 66, 1.7] },
    { name: '연못 건너기', par: 3, poly: R(100, 90, 760, 420), tee: [170, 160], cup: [790, 160], water: [[330, 90, 300, 310]], sand: [[700, 240, 140, 46]], inner: [R(330, 400, 300, 14)] },
    { name: '오름 비탈', par: 3, poly: R(100, 90, 760, 420), tee: [170, 190], cup: [790, 190], slope: [[300, 90, 360, 420, 0, 175]], water: [[300, 466, 360, 44]], block: [700, 110, 26, 90, 110, 330, 3.2] }
  ];
  HOLES.forEach(function (h) {
    h.seg = [];
    var add = function (pl) { for (var i = 0; i < pl.length; i++) { var a = pl[i], b = pl[(i + 1) % pl.length]; h.seg.push([a[0], a[1], b[0], b[1]]); } };
    add(h.poly); (h.inner || []).forEach(add);
  });
  function inRect(r, x, y) { return x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]; }
  function blockRect(h, t) { var b = h.block; if (!b) return null; var ph = (Math.sin(t * Math.PI * 2 / b[6]) + 1) / 2; return { x: b[0], y: b[4] + (b[5] - b[4]) * ph, w: b[2], h: b[3], vy: (b[5] - b[4]) * 0.5 * Math.cos(t * Math.PI * 2 / b[6]) * Math.PI * 2 / b[6] }; }
  function hitSeg(b, x1, y1, x2, y2, vx, vy, e) {
    var dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy, t = L2 ? ((b.x - x1) * dx + (b.y - y1) * dy) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var cx = x1 + dx * t, cy = y1 + dy * t, ox = b.x - cx, oy = b.y - cy, d = Math.sqrt(ox * ox + oy * oy);
    if (d >= BR || d === 0) return false;
    var nx = ox / d, ny = oy / d; b.x = cx + nx * BR; b.y = cy + ny * BR;
    var rvx = b.vx - (vx || 0), rvy = b.vy - (vy || 0), vn = rvx * nx + rvy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
    return true;
  }
  // 공 하나를 h초 움직임. 돌려주는 값: 'water' | 'cup' | null
  function move(H0, b, t, h) {
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy), fr = 95 + sp * 0.32;
    var sand = (H0.sand || []).some(function (r) { return inRect(r, b.x, b.y); });
    if (sand) fr = 520 + sp * 1.2;
    (H0.slope || []).forEach(function (r) { if (inRect(r, b.x, b.y)) { b.vx += r[4] * h; b.vy += r[5] * h; } });
    sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (sp > 0) { var ns = Math.max(0, sp - fr * h); b.vx *= ns / sp; b.vy *= ns / sp; }
    b.x += b.vx * h; b.y += b.vy * h;
    var hit = false;
    for (var i = 0; i < H0.seg.length; i++) { var s = H0.seg[i]; if (hitSeg(b, s[0], s[1], s[2], s[3], 0, 0, 0.72)) hit = true; }
    (H0.bump || []).forEach(function (c) {
      var dx = b.x - c[0], dy = b.y - c[1], d = Math.sqrt(dx * dx + dy * dy);
      if (d < c[2] + BR && d > 0) { var nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = c[0] + nx * (c[2] + BR); b.y = c[1] + ny * (c[2] + BR); if (vn < 0) { b.vx -= 2.12 * vn * nx; b.vy -= 2.12 * vn * ny; } hit = 'bump'; }
    });
    if (H0.mill) {
      var m = H0.mill, a0 = t * m[3];
      for (var k = 0; k < 4; k++) {
        var a = a0 + k * Math.PI / 2, ex = m[0] + Math.cos(a) * m[2], ey = m[1] + Math.sin(a) * m[2];
        // 날개 위 가까운 점의 속도 = ω × r
        var px = b.x - m[0], py = b.y - m[1];
        if (hitSeg(b, m[0], m[1], ex, ey, -py * m[3], px * m[3], 0.6)) hit = true;
      }
      var hx = b.x - m[0], hy = b.y - m[1], hd = Math.sqrt(hx * hx + hy * hy);
      if (hd < 12 + BR && hd > 0) { var hn = (b.vx * hx + b.vy * hy) / hd; b.x = m[0] + hx / hd * (12 + BR); b.y = m[1] + hy / hd * (12 + BR); if (hn < 0) { b.vx -= 1.7 * hn * hx / hd; b.vy -= 1.7 * hn * hy / hd; } }
    }
    var br = blockRect(H0, t);
    if (br) {
      var bs = [[br.x, br.y, br.x + br.w, br.y], [br.x + br.w, br.y, br.x + br.w, br.y + br.h], [br.x + br.w, br.y + br.h, br.x, br.y + br.h], [br.x, br.y + br.h, br.x, br.y]];
      bs.forEach(function (q) { if (hitSeg(b, q[0], q[1], q[2], q[3], 0, br.vy, 0.7)) hit = true; });
    }
    // 홀
    var cx = b.x - H0.cup[0], cy = b.y - H0.cup[1], cd = Math.sqrt(cx * cx + cy * cy);
    sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (cd < CR - 2) {
      if (sp < 250) return 'cup';
      if (!b.lip) { b.lip = 1; b.vx *= 0.7; b.vy *= 0.7; var tx = -cy / (cd || 1), ty = cx / (cd || 1), sd = (b.vx * tx + b.vy * ty) >= 0 ? 1 : -1; b.vx += tx * sd * 40; b.vy += ty * sd * 40; }
    } else if (cd > CR + 4) b.lip = 0;
    if (sp < 120 && cd < CR + 6 && cd > 0) { b.vx -= cx / cd * 260 * h; b.vy -= cy / cd * 260 * h; } // 홀 가장자리 살짝 빨려 듦
    if ((H0.water || []).some(function (r) { return inRect(r, b.x, b.y); })) return 'water';
    return hit ? 'hit' : null;
  }
  // 친 공이 멈출 때까지 미리 굴려 봄 (컴퓨터용)
  function simulate(H0, x, y, vx, vy, t0) {
    var b = { x: x, y: y, vx: vx, vy: vy }, t = t0, h = DT / SUB, still = 0;
    for (var n = 0; n < 60 * SUB * 7; n++) {
      var r = move(H0, b, t, h); t += h;
      if (r === 'cup') return { cup: true, x: b.x, y: b.y, t: t - t0 };
      if (r === 'water') return { water: true, x: b.x, y: b.y };
      if (b.vx * b.vx + b.vy * b.vy < 36) { still += h; if (still > 0.3) break; } else still = 0;
    }
    return { x: b.x, y: b.y };
  }

  function create(seed, opts) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', hole: 0, card: [[], []], local: !!(opts && opts.local), fx: [], tpw: [false, false], aim: [null, null], shotN: 0 };
    startHole(s, 0);
    return s;
  }
  function startHole(s, n) {
    var H0 = HOLES[n]; s.hole = n; s.str = [0, 0]; s.done = [false, false]; s.ph = 'intro'; s.introT = 1.8;
    s.ball = [0, 1].map(function (p) { return { x: H0.tee[0], y: H0.tee[1] + (p ? 12 : -12), vx: 0, vy: 0, last: null, sink: 0, splash: 0 }; });
    // 첫 홀은 1번, 그 뒤로는 지난 홀 타수가 적은 사람이 먼저 (같으면 번갈아)
    if (n === 0) s.turn = 0; else { var a = s.card[0][n - 1], c = s.card[1][n - 1]; s.turn = a < c ? 0 : c < a ? 1 : n % 2; }
    s.aim = [null, null]; s.turnT = 0;
  }
  function dist2cup(s, p) { var H0 = HOLES[s.hole], b = s.ball[p]; return Math.hypot(b.x - H0.cup[0], b.y - H0.cup[1]); }
  function nextTurn(s) {
    var left = [0, 1].filter(function (p) { return !s.done[p]; });
    if (!left.length) { endHole(s); return; }
    s.turn = left.length === 1 ? left[0] : (dist2cup(s, 0) >= dist2cup(s, 1) ? 0 : 1);
    s.ph = 'aim'; s.turnT = 0; s.aim = [null, null];
  }
  function endHole(s) {
    var n = s.hole;
    for (var p = 0; p < 2; p++) s.card[p][n] = s.str[p];
    s.ph = 'card'; s.cardT = 2.6; ev(s, 'score');
    if (n === HOLES.length - 1) {
      var t0 = total(s, 0), t1 = total(s, 1);
      s.over = t0 < t1 ? 0 : t1 < t0 ? 1 : -1; s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 승리!'; ev(s, 'win');
    }
  }
  function total(s, p) { return s.card[p].reduce(function (a, b) { return a + (b || 0); }, 0); }
  function shoot(s, p, vx, vy) {
    var b = s.ball[p]; b.last = { x: b.x, y: b.y }; b.vx = vx; b.vy = vy; s.str[p]++; s.shotN++;
    s.ph = 'roll'; s.rollT = 0; s.hist = []; s.swing = { p: p, t: 0.35 };
    var pw = Math.sqrt(vx * vx + vy * vy) / MAXV; ev(s, pw > 0.75 ? 'spike' : 'hit'); impact(s, b.x, b.y, 0.4 + pw * 0.8);
  }
  function aimInput(s, p, inp) {
    var down = inp.tp && !s.tpw[p], up = !inp.tp && s.tpw[p];
    if (down) s.aim[p] = { sx: inp.tx, sy: inp.ty, x: inp.tx, y: inp.ty };
    if (inp.tp && s.aim[p]) { s.aim[p].x = inp.tx; s.aim[p].y = inp.ty; }
    if (up && s.aim[p]) {
      var a = s.aim[p]; s.aim[p] = null;
      var dx = a.sx - a.x, dy = a.sy - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 12) return; // 짧게 당기면 취소
      var pw = Math.min(1, d / PULL);
      shoot(s, p, dx / d * pw * MAXV, dy / d * pw * MAXV);
    }
  }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    if (s.swing) { s.swing.t -= DT; if (s.swing.t <= 0) s.swing = null; }
    var H0 = HOLES[s.hole];
    if (s.ph === 'card') {
      s.cardT -= DT;
      if (s.over > -2) { s.overT = (s.overT || 0) + DT; }
      else if (s.cardT <= 0) startHole(s, s.hole + 1);
    } else if (s.ph === 'intro') {
      s.introT -= DT; if (s.introT <= 0) { s.ph = 'aim'; s.turnT = 0; ev(s, 'go'); }
    } else if (s.ph === 'aim') {
      s.turnT += DT;
      var p = s.turn, use = inp[p];
      if (s.local) { use = inp[p].tp ? inp[p] : inp[1 - p].tp ? inp[1 - p] : inp[p]; s.tpw[p] = s.tpw[0] || s.tpw[1]; } // 한 폰 둘이서: 누가 눌러도 차례인 사람
      aimInput(s, p, use);
      if (s.ph === 'aim' && s.turnT > 40) { var b0 = s.ball[p], dx0 = H0.cup[0] - b0.x, dy0 = H0.cup[1] - b0.y, d0 = Math.hypot(dx0, dy0) || 1; shoot(s, p, dx0 / d0 * 320, dy0 / d0 * 320); }
    } else if (s.ph === 'roll') {
      s.rollT += DT;
      var q = s.turn, b = s.ball[q];
      if (b.splash > 0) {
        b.splash -= DT;
        if (b.splash <= 0) { b.x = b.last.x; b.y = b.last.y; b.vx = b.vy = 0; afterShot(s, q); }
      } else if (b.sink > 0) {
        b.sink -= DT; if (b.sink <= 0) afterShot(s, q);
      } else {
        var res = null, h = DT / SUB;
        for (var k = 0; k < SUB && !res; k++) { var r = move(H0, b, s.t - DT + k * h, h); if (r === 'cup' || r === 'water') res = r; else if (r) { if (r === 'bump') ev(s, 'wall'); } }
        if (res === 'cup') {
          b.vx = b.vy = 0; b.x = H0.cup[0]; b.y = H0.cup[1]; b.sink = 0.6; s.done[q] = true; impact(s, H0.cup[0], H0.cup[1], 1.4, '#ffd24a');
          var rel = s.str[q] - H0.par, word = s.str[q] === 1 ? '홀인원!' : rel <= -2 ? '이글!' : rel === -1 ? '버디!' : rel === 0 ? '파' : rel === 1 ? '보기' : '+' + rel;
          s.fx.push({ k: 'txt', x: H0.cup[0], y: H0.cup[1] - 30, t: 1.4, txt: word, big: rel < 0 });
          if (rel < 0) for (var c = 0; c < 18; c++) s.fx.push({ k: 'conf', x: H0.cup[0], y: H0.cup[1], vx: Math.cos(c) * (80 + c * 9), vy: -120 - (c % 5) * 40, col: ['#ffd24a', '#ff7a5a', '#7ad0ff', '#9be07a'][c % 4], t: 1.2 });
          ev(s, rel < 0 ? 'win' : 'score');
        } else if (res === 'water') {
          b.splash = 0.8; s.str[q]++; ev(s, 'splat');
          s.fx.push({ k: 'splash', x: b.x, y: b.y, t: 0.8 }); s.fx.push({ k: 'txt', x: b.x, y: b.y - 30, t: 1.2, txt: '퐁당! +1타' });
        } else {
          s.hist.push([b.x, b.y]); if (s.hist.length > 24) s.hist.shift();
          var h0 = s.hist[0], still = s.hist.length >= 24 && Math.hypot(b.x - h0[0], b.y - h0[1]) < 3;
          if (still || s.rollT > 14) { b.vx = b.vy = 0; afterShot(s, q); }
        }
      }
    }
    s.fx.forEach(function (f) { if (f.k === 'conf') { f.x += f.vx * DT; f.y += f.vy * DT; f.vy += 300 * DT; } });
    s.tpw[0] = !!inp[0].tp; s.tpw[1] = !!inp[1].tp;
    if (s.local && s.ph === 'aim') { s.tpw[0] = s.tpw[1] = !!(inp[0].tp || inp[1].tp); }
  }
  function afterShot(s, p) {
    if (!s.done[p] && s.str[p] >= MAXS) { s.done[p] = true; s.str[p] = MAXS + 1; s.fx.push({ k: 'txt', x: s.ball[p].x, y: s.ball[p].y - 30, t: 1.4, txt: (MAXS + 1) + '타로 마무리' }); }
    nextTurn(s);
  }
  function result(s) { return s.over > -2 && s.overT > 2.4 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var U = 4;
  function pip(pl, x, y) { var c = false; for (var i = 0, j = pl.length - 1; i < pl.length; j = i++) { var a = pl[i], b = pl[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function segD(x, y, s) { var dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy, t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / L2, 0, 1); return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t); }
  function paint(H0) {
    return function (c, w, h) {
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var wx = x * U + 2, wy = y * U + 2, col;
        var inC = pip(H0.poly, wx, wy) && !(H0.inner || []).some(function (pl) { return pip(pl, wx, wy); });
        var wd = 99; for (var i = 0; i < H0.seg.length; i++) { var d = segD(wx, wy, H0.seg[i]); if (d < wd) wd = d; }
        if (wd < 7) col = ((x + y) % 5 === 0) ? '#a0763e' : wd < 3 ? '#d6a864' : '#b98748';
        else if (!inC) { // 바깥: 현무암과 바다
          col = wd < 10 ? '#3a3f4a' : wd < 12 ? '#2f343e' : ((y % 8 === 3 && (x + (y >> 3) * 5) % 14 < 4) ? '#4a96c4' : (y >> 2) % 2 ? '#2a6e9a' : '#2c729f');
        } else if ((H0.water || []).some(function (r) { return inRect(r, wx, wy); })) col = (x + y * 3) % 13 === 0 ? '#bfe8ff' : (y % 4 === 0 && x % 6 < 3) ? '#4aa8dc' : '#3594cc';
        else if ((H0.sand || []).some(function (r) { return inRect(r, wx, wy); })) col = (x * 5 + y * 3) % 7 === 0 ? '#e0c078' : (x + y) % 9 === 0 ? '#fff0c0' : '#f0d898';
        else {
          var stripe = ((x + y) >> 3) % 2;
          col = stripe ? '#5cb85a' : '#68c464';
          if ((H0.slope || []).some(function (r) { return inRect(r, wx, wy); })) { col = stripe ? '#4fa852' : '#5ab45a'; }
          var hsh = (x * 374761 + y * 668265) % 1000; if (hsh < 4) col = '#ffe08a'; else if (hsh < 8) col = '#ffffff'; else if (hsh < 30) col = stripe ? '#54ae54' : '#60bc5e';
        }
        c.fillStyle = col; c.fillRect(x, y, 1, 1);
      }
    };
  }
  var BALL = {};
  function ballSpr(p) {
    if (!BALL[p]) { var g = new PIX.Grid(8, 8), cc = CHAR[p].color; g.ell(4, 4, 3.6, 3.6, function (x, y, nx, ny) { return nx < -0.2 && ny < -0.2 ? '#ffffff' : nx + ny > 0.9 ? '#d0d6e0' : '#f4f6fa'; }); g.outline(cc); BALL[p] = g.toCanvas(); }
    return BALL[p];
  }
  function drawMill(ctx, m, t) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(m[0] - 10, m[1] + 6, 24, 8);
    for (var k = 0; k < 4; k++) {
      var a = t * m[3] + k * Math.PI / 2;
      ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(a);
      ctx.fillStyle = '#7a4a2a'; ctx.fillRect(0, -3, m[2], 6);
      ctx.fillStyle = k % 2 ? '#ffffff' : '#e8433a'; ctx.fillRect(14, -11, m[2] - 16, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(14, -5, m[2] - 16, 2);
      ctx.restore();
    }
    ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(m[0], m[1], 12, 0, 7); ctx.fill(); ctx.fillStyle = '#c89a2a'; ctx.beginPath(); ctx.arc(m[0], m[1], 5, 0, 7); ctx.fill();
  }
  function drawBump(ctx, c) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(c[0] + 3, c[1] + 6, c[2], c[2] * 0.7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a5f6a'; ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill();
    ctx.fillStyle = '#767c88'; ctx.beginPath(); ctx.arc(c[0] - 4, c[1] - 5, c[2] * 0.6, 0, 7); ctx.fill();
    for (var k = 0; k < 6; k++) { ctx.fillStyle = '#3f434c'; ctx.fillRect(c[0] + Math.cos(k * 2.3) * c[2] * 0.5 - 2, c[1] + Math.sin(k * 1.7) * c[2] * 0.5 - 2, 4, 4); }
    ctx.fillStyle = '#2a2d34'; ctx.fillRect(c[0] - 7, c[1] - 3, 4, 4); ctx.fillRect(c[0] + 3, c[1] - 3, 4, 4); ctx.fillRect(c[0] - 4, c[1] + 6, 8, 3);
  }
  function drawWorld(ctx, s) {
    var H0 = HOLES[s.hole], t = s.t;
    PIX.blit(ctx, PIX.lowres('golf' + s.hole, W, H, U, paint(H0)), 0, 0, W, H);
    // 바다 반짝임
    for (var k = 0; k < 10; k++) { var sx = (k * 97 + t * 20) % W, sy = (k * 53) % H; if (!pip(H0.poly, sx, sy)) { ctx.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.3 * Math.sin(t * 3 + k)) + ')'; ctx.fillRect(Math.round(sx), sy, 8, 4); } }
    (H0.water || []).forEach(function (r) { for (var k2 = 0; k2 < 6; k2++) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(Math.round(r[0] + ((k2 * 61 + t * 25) % r[2])), Math.round(r[1] + (k2 * 47) % r[3]), 10, 3); } });
    // 홀과 깃발
    var cx = H0.cup[0], cy = H0.cup[1];
    ctx.fillStyle = '#1a2a1a'; ctx.fillRect(cx - CR, cy - CR + 4, CR * 2, CR * 2 - 8); ctx.fillRect(cx - CR + 4, cy - CR, CR * 2 - 8, CR * 2);
    ctx.fillStyle = '#0c140c'; ctx.fillRect(cx - CR + 4, cy - CR + 4, CR * 2 - 8, 6);
    var flagDown = s.ball.some(function (b) { return Math.hypot(b.x - cx, b.y - cy) < 120 && s.ph === 'roll'; });
    if (!flagDown) {
      ctx.fillStyle = '#e8e8e8'; ctx.fillRect(cx - 1, cy - 62, 3, 62);
      var wv = Math.round(Math.sin(t * 6) * 3);
      ctx.fillStyle = '#e8433a'; ctx.fillRect(cx + 2, cy - 62, 22, 8); ctx.fillRect(cx + 2, cy - 54 + 0, 18 + wv, 6); ctx.fillStyle = '#ff7a6a'; ctx.fillRect(cx + 2, cy - 62, 22, 3);
      txt(ctx, String(s.hole + 1), cx + 12, cy - 52, 9, '#fff', 'center', true);
    }
    (H0.slope || []).forEach(function (r) {
      var ang = Math.atan2(r[5], r[4]), off = (t * 30) % 60;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (var gx = r[0] + 30; gx < r[0] + r[2]; gx += 60) for (var gy = r[1] + off; gy < r[1] + r[3] - 10; gy += 60) {
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(ang - Math.PI / 2);
        for (var q = -3; q <= 3; q++) ctx.fillRect(q * 4 - 2, -Math.abs(q) * 4, 4, 4);
        ctx.restore();
      }
    });
    (H0.bump || []).forEach(function (c) { drawBump(ctx, c); });
    var br = blockRect(H0, t);
    if (br) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(br.x + 4, br.y + 6, br.w, br.h); ctx.fillStyle = '#8a6a4a'; ctx.fillRect(br.x, br.y, br.w, br.h); ctx.fillStyle = '#a8865e'; ctx.fillRect(br.x, br.y, br.w, 6); for (var y2 = br.y + 14; y2 < br.y + br.h; y2 += 14) { ctx.fillStyle = '#6e5238'; ctx.fillRect(br.x, y2, br.w, 2); } }
    if (H0.mill) drawMill(ctx, H0.mill, t);
  }
  function render(ctx, s, view) {
    PIX.pixelate(ctx, 0, 0, W, H, 2, function (c) { drawWorld(c, s); });
    var H0 = HOLES[s.hole];
    // 공과 선수
    [0, 1].forEach(function (p) {
      var b = s.ball[p], mine = s.turn === p && (s.ph === 'aim' || s.ph === 'roll');
      if (s.done[p] && b.sink <= 0) return;
      if (b.splash > 0) return;
      var sc = b.sink > 0 ? b.sink / 0.6 : 1, sz = 16 * sc;
      ctx.globalAlpha = mine || s.ph !== 'aim' ? 1 : 0.55;
      if (sc >= 1) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(b.x - 6), Math.round(b.y + 4), 14, 4); }
      PIX.blit(ctx, ballSpr(p), Math.round(b.x - sz / 2), Math.round(b.y - sz / 2), sz, sz);
      ctx.globalAlpha = 1;
    });
    if (s.ph === 'aim' || (s.swing && s.ph === 'roll')) {
      var p = s.swing ? s.swing.p : s.turn, b = s.ball[p], a = s.aim[p];
      var dirx = 1, diry = 0, pw = 0;
      if (a) { var dx = a.sx - a.x, dy = a.sy - a.y, d = Math.hypot(dx, dy); if (d > 0) { dirx = dx / d; diry = dy / d; } pw = Math.min(1, d / PULL); }
      else { var tx = H0.cup[0] - b.x, ty = H0.cup[1] - b.y, td = Math.hypot(tx, ty) || 1; dirx = tx / td; diry = ty / td; }
      var face = dirx >= 0 ? 1 : -1;
      var an = s.swing ? 'swing' : a ? 'swing' : 'idle';
      drawChar(ctx, p, b.x - dirx * 26 - diry * 20 * face, b.y - diry * 26 + dirx * 20 * face - 16, 19, { face: face, anim: an, frame: s.swing ? 1 : 0, t: s.t });
      if (a && pw > 0.05) {
        var col = pw < 0.4 ? '#9be07a' : pw < 0.75 ? '#ffd24a' : '#ff6a4a';
        for (var k = 1; k <= 12; k++) { var f = k / 12; if (f > pw) break; ctx.fillStyle = col; var rr = 6 - f * 2; ctx.fillRect(Math.round(b.x + dirx * (14 + f * 150) - rr / 2), Math.round(b.y + diry * (14 + f * 150) - rr / 2), rr, rr); }
        var by0 = Math.round(b.y - 30 + (diry < -0.5 ? 50 : 0)); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(Math.round(b.x - 30), by0, 60, 8); ctx.fillStyle = col; ctx.fillRect(Math.round(b.x - 29), by0 + 1, Math.round(58 * pw), 6);
      }
    }
    drawImpacts(ctx, s);
    // 효과
    s.fx.forEach(function (f) {
      if (f.k === 'splash') { var e = 0.8 - f.t; ctx.fillStyle = 'rgba(200,240,255,' + f.t + ')'; for (var k = 0; k < 8; k++) { var ang = k * 0.785; ctx.fillRect(Math.round(f.x + Math.cos(ang) * e * 50 - 3), Math.round(f.y + Math.sin(ang) * e * 30 - e * 40 * Math.sin(e * 4) - 3), 6, 6); } }
      if (f.k === 'conf') { ctx.fillStyle = f.col; ctx.fillRect(Math.round(f.x), Math.round(f.y), 6, 6); }
    });
    s.fx.forEach(function (f) { if (f.k === 'txt') txtOutline(ctx, f.txt, f.x, f.y - (1.4 - f.t) * 22, f.big ? 30 : 20, f.big ? '#ffd24a' : '#ffffff'); });
    // 점수판
    scoreHud(ctx, view, total(s, 0) + s.str[0], total(s, 1) + s.str[1], (s.hole + 1) + '번 홀 · 파 ' + H0.par + ' · 타수 적은 쪽이 이겨요');
    if (s.ph === 'aim') {
      var who = CHAR[s.turn].name;
      txtOutline(ctx, who + ' 차례 · 이번 홀 ' + (s.str[s.turn] + 1) + '타째', W / 2, H - 14, 16, CHAR[s.turn].color);
    }
    if (s.ph === 'intro') banner(ctx, (s.hole + 1) + '번 홀 · ' + H0.name, '파 ' + H0.par + (s.hole === 0 ? ' · 화면을 끌어 당겼다 놓으면 반대쪽으로 쳐요' : ''));
    if (s.ph === 'card') drawCard(ctx, s);
  }
  function drawCard(ctx, s) {
    var x0 = W / 2 - 300, y0 = 150, cw = 60;
    ctx.fillStyle = 'rgba(20,30,40,0.88)'; ctx.fillRect(x0 - 20, y0 - 50, 640, 260);
    txt(ctx, s.over > -2 ? s.msg : (s.hole + 1) + '번 홀 끝', W / 2, y0 - 18, 24, '#ffd24a', 'center', true);
    for (var h = 0; h < HOLES.length; h++) { txt(ctx, String(h + 1), x0 + 130 + h * cw, y0 + 20, 14, '#cfd8e8', 'center', true); txt(ctx, '파' + HOLES[h].par, x0 + 130 + h * cw, y0 + 42, 12, '#8fa0b8', 'center', false); }
    txt(ctx, '합계', x0 + 130 + HOLES.length * cw + 10, y0 + 20, 14, '#cfd8e8', 'center', true);
    for (var p = 0; p < 2; p++) {
      var yy = y0 + 86 + p * 52;
      drawChar(ctx, p, x0 + 22, yy - 6, 18, { anim: s.over === p ? 'win' : 'idle', t: s.t });
      txt(ctx, CHAR[p].name, x0 + 78, yy, 15, CHAR[p].color, 'center', true);
      for (var h2 = 0; h2 < HOLES.length; h2++) {
        var v = s.card[p][h2]; if (v == null) continue;
        var rel = v - HOLES[h2].par;
        txt(ctx, String(v), x0 + 130 + h2 * cw, yy, 18, rel < 0 ? '#ffd24a' : rel > 0 ? '#ff9a8a' : '#ffffff', 'center', true);
      }
      txt(ctx, String(total(s, p)), x0 + 130 + HOLES.length * cw + 10, yy, 20, '#ffffff', 'center', true);
    }
  }

  // ---------- 컴퓨터 ----------
  function score(H0, r) { return r.cup ? -1000 + r.t : r.water ? 2000 : Math.hypot(r.x - H0.cup[0], r.y - H0.cup[1]); }
  // 여러 프레임에 나눠 생각함 (폰에서 멈칫하지 않게)
  function think(s, p, mem, L) {
    var H0 = HOLES[s.hole], b = s.ball[p], t0 = mem.t0, budget = 6;
    if (!mem.cand) {
      mem.cand = []; mem.q = [];
      var base = Math.atan2(H0.cup[1] - b.y, H0.cup[0] - b.x);
      for (var i = 0; i < 36; i++) for (var j = 1; j <= 5; j++) mem.q.push([base + (i - 18) * Math.PI / 18, j / 5]);
      mem.stage = 0;
    }
    while (budget-- > 0 && mem.q.length) {
      var c = mem.q.shift(), r = simulate(H0, b.x, b.y, Math.cos(c[0]) * c[1] * MAXV, Math.sin(c[0]) * c[1] * MAXV, t0);
      mem.cand.push({ ang: c[0], pw: c[1], sc: score(H0, r) });
    }
    if (mem.q.length) return false;
    mem.cand.sort(function (a, c2) { return a.sc - c2.sc; });
    if (mem.stage < 2) { // 좋은 곳 둘레를 촘촘히 (두 번)
      var st = mem.stage === 0 ? [0.045, 0.07] : [0.015, 0.025];
      mem.cand.slice(0, 3).forEach(function (c0) { for (var di = -1; di <= 1; di++) for (var dj = -1; dj <= 1; dj++) if (di || dj) mem.q.push([c0.ang + di * st[0], clamp(c0.pw + dj * st[1], 0.04, 1)]); });
      mem.stage++; return false;
    }
    var best = mem.cand[Math.min(mem.cand.length - 1, Math.floor(rnd({ seed: s.shotN * 13 + p + s.seed }) * [5, 2, 1][L]))];
    var ea = [0.09, 0.05, 0.022][L], ep = [0.18, 0.1, 0.045][L];
    mem.pl = { ang: best.ang + (rnd({ seed: s.shotN * 7 + 3 + s.seed }) - 0.5) * 2 * ea, pw: clamp(best.pw * (1 + (rnd({ seed: s.shotN * 11 + 5 + s.seed }) - 0.5) * 2 * ep), 0.04, 1) };
    return true;
  }
  function ai(s, p, mem) {
    var inp = emptyInput();
    if (s.ph !== 'aim' || s.turn !== p || s.over > -2) { mem.st = 0; return inp; }
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2, b = s.ball[p];
    if (mem.key !== s.shotN) { mem.key = s.shotN; mem.pl = null; mem.cand = null; mem.st = 0; mem.k = 0; mem.t0 = s.t + 2.0; }
    if (!mem.pl) { think(s, p, mem, L); return inp; }
    mem.k += DT;
    // 풍차·막대가 생각한 때와 맞게 기다렸다가 당김
    var wait = mem.t0 - 0.85 - s.t;
    if (!mem.pl) return inp;
    if (wait > 0) return inp;
    var pl = mem.pl, d = pl.pw * PULL, prog = clamp((-wait) / 0.8, 0, 1);
    if (prog < 1) { inp.tp = true; inp.tx = b.x - Math.cos(pl.ang) * d * prog; inp.ty = b.y - Math.sin(pl.ang) * d * prog; return inp; }
    if (mem.st === 0) { mem.st = 1; inp.tp = true; inp.tx = b.x - Math.cos(pl.ang) * d; inp.ty = b.y - Math.sin(pl.ang) * d; return inp; }
    return inp; // 손 뗌 → 침
  }

  GAMES.push({
    id: 'golf', music: 'shop', name: '미니 골프', sub: '6홀 · 타수 적은 쪽이 승리', color: '#5cb85a',
    controls: 'drag', mirror: false, labels: {}, dragOffset: 0,
    bands: ['#2f343e', '#2f343e'],
    local: { side: true },
    help: '내 차례에 화면 아무 데나 눌러 뒤로 끌었다 놓으면, 끈 반대쪽으로 공을 쳐요. 길게 끌수록 세게. 6홀을 돌아 타수 합계가 적은 사람이 이겨요. 홀에서 먼 사람이 먼저 치고, 물에 빠지면 1타 벌점 후 친 자리에서 다시. 공이 너무 빠르면 홀을 넘어가니 마지막엔 살살! 한 홀에 6번 안에 못 넣으면 7타로 마무리해요. 모래는 공이 금방 서고, 비탈은 공이 아래로 흘러요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
