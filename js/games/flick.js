'use strict';
// 9. 알까기 — 내 알을 직접 놓고, 당겨서 튕겨 상대 알을 판 밖으로
(function () {
  var BX = 250, BY = 40, BS = 460, SR = 21, N = 5, FRIC = 420, MAXV = 1500, PULL = 150;
  var READY0 = [{ x: 30, y: 440, w: 190, h: 56 }, { x: W - 220, y: 440, w: 190, h: 56 }];
  // 한 폰 둘이서(세로로 돌린 판): 버튼은 각자 앞 끝 가운데
  var READYF = [{ x: 36, y: 170, w: 66, h: 200 }, { x: W - 102, y: 170, w: 66, h: 200 }];
  function RD(s, p) { return (s.local ? READYF : READY0)[p]; }
  function create(seed, opts) {
    var s = { seed: seed | 0, t: 0, ph: 'place', turn: 0, over: -2, msg: '', st: [], ready: [false, false], aim: [null, null], drag: [null, null], tpw: [false, false], local: !!(opts && opts.local), rollT: 0, turnN: 0, fx: [], wins: [0, 0], round: 1, roundEnd: 0, rmsg: '' };
    s.turn = rnd(s) < 0.5 ? 0 : 1;
    return s;
  }
  function mine(s, p) { return s.st.filter(function (o) { return o.p === p && !o.out; }); }
  function inHalf(p, x, y) { return y > BY + SR && y < BY + BS - SR && (p ? x > BX + BS / 2 + SR && x < BX + BS - SR : x > BX + SR && x < BX + BS / 2 - SR); }
  function free(s, x, y, skip) { return s.st.every(function (o) { return o === skip || o.out || dist(o.x, o.y, x, y) > SR * 2 + 2; }); }
  function inR(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function at(s, p, x, y) { var best = null, bd = SR * 1.8; s.st.forEach(function (o) { if (!o.out && o.p === p) { var d = dist(o.x, o.y, x, y); if (d < bd) { bd = d; best = o; } } }); return best; }

  function placeInput(s, p, inp) {
    var down = inp.tp && !s.tpw[p], up = !inp.tp && s.tpw[p];
    if (s.ready[p]) return;
    if (down) {
      if (mine(s, p).length >= N && inR(RD(s, p), inp.tx, inp.ty)) { s.ready[p] = true; ev(s, 'go'); return; }
      var o = at(s, p, inp.tx, inp.ty);
      if (o) s.drag[p] = o.id;
      else if (mine(s, p).length < N && inHalf(p, inp.tx, inp.ty) && free(s, inp.tx, inp.ty)) {
        var id = s.st.length + 1; s.st.push({ id: id, p: p, x: inp.tx, y: inp.ty, vx: 0, vy: 0, out: false, fall: 0, pop: 0.25 }); s.drag[p] = id; ev(s, 'drop');
      }
    }
    if (inp.tp && s.drag[p]) {
      var d = s.st.filter(function (q) { return q.id === s.drag[p]; })[0];
      if (d && inHalf(p, inp.tx, inp.ty) && free(s, inp.tx, inp.ty, d)) { d.x = inp.tx; d.y = inp.ty; }
    }
    if (up) s.drag[p] = null;
  }
  function aimInput(s, p, inp) {
    var down = inp.tp && !s.tpw[p], up = !inp.tp && s.tpw[p];
    if (down) { var o = at(s, p, inp.tx, inp.ty); s.aim[p] = o ? { id: o.id, x: inp.tx, y: inp.ty } : null; if (o) ev(s, 'move'); }
    if (inp.tp && s.aim[p]) { s.aim[p].x = inp.tx; s.aim[p].y = inp.ty; }
    if (up && s.aim[p]) {
      var a = s.aim[p], st = s.st.filter(function (q) { return q.id === a.id; })[0];
      s.aim[p] = null;
      if (!st) return;
      var dx = st.x - a.x, dy = st.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 14) return; // 너무 짧게 당기면 취소
      var pw = Math.min(1, d / PULL);
      st.vx = dx / d * pw * MAXV; st.vy = dy / d * pw * MAXV;
      s.ph = 'roll'; s.rollT = 0; ev(s, pw > 0.7 ? 'spike' : 'hit');
    }
  }
  function physics(s) {
    var sub = 4, h = DT / sub;
    for (var k = 0; k < sub; k++) {
      s.st.forEach(function (o) {
        if (o.out) return;
        var sp = Math.sqrt(o.vx * o.vx + o.vy * o.vy);
        if (sp > 0) { var ns = Math.max(0, sp - FRIC * h); o.vx *= ns / sp; o.vy *= ns / sp; }
        o.x += o.vx * h; o.y += o.vy * h;
      });
      for (var i = 0; i < s.st.length; i++) for (var j = i + 1; j < s.st.length; j++) {
        var a = s.st[i], b = s.st[j];
        if (a.out || b.out) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < SR * 2 && d > 0) {
          var nx = dx / d, ny = dy / d, ov = SR * 2 - d;
          a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
          var rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) { var imp = -rv * 0.96; a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny; if (-rv > 120) { ev(s, -rv > 500 ? 'hit' : 'puck'); impact(s, (a.x + b.x) / 2, (a.y + b.y) / 2, -rv > 500 ? 1.2 : 0.6); } }
        }
      }
    }
    s.st.forEach(function (o) {
      if (!o.out && (o.x < BX || o.x > BX + BS || o.y < BY || o.y > BY + BS)) { o.out = true; o.fall = 0.6; ev(s, 'pop'); }
      if (o.out && o.fall > 0) { o.fall -= DT; o.x += o.vx * DT * 0.4; o.y += o.vy * DT * 0.4; }
    });
  }
  function step(s, inp) {
    s.t += DT;
    s.st.forEach(function (o) { if (o.pop > 0) o.pop -= DT; });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; physics(s); return; }
    if (s.roundEnd > 0) { // 판 사이 쉬는 시간 → 새 판 (진 쪽이 먼저)
      s.roundEnd -= DT; physics(s);
      if (s.roundEnd <= 0) { s.st = []; s.ready = [false, false]; s.aim = [null, null]; s.drag = [null, null]; s.ph = 'place'; s.round++; s.t = 0; s.turn = s.nextTurn; }
      return;
    }
    if (s.ph === 'place') {
      placeInput(s, 0, inp[0]); placeInput(s, 1, inp[1]);
      if (s.ready[0] && s.ready[1]) { s.ph = 'aim'; s.turnT = 0; ev(s, 'go'); }
    } else if (s.ph === 'aim') {
      s.turnT += DT;
      var p = s.turn, use = inp[p];
      if (s.local) { use = inp[p].tp ? inp[p] : inp[1 - p].tp ? inp[1 - p] : inp[p]; s.tpw[p] = s.tpw[0] || s.tpw[1]; } // 한 폰 둘이서: 누가 눌러도 차례인 사람
      aimInput(s, p, use);
    } else if (s.ph === 'roll') {
      s.rollT += DT;
      physics(s);
      var moving = s.st.some(function (o) { return !o.out && (Math.abs(o.vx) + Math.abs(o.vy) > 4); });
      if (!moving && s.rollT > 0.3) {
        s.st.forEach(function (o) { o.vx = 0; o.vy = 0; });
        var a0 = mine(s, 0).length, a1 = mine(s, 1).length;
        if (!a0 || !a1) {
          // 3판 2선승
          var w = !a0 && !a1 ? -1 : a0 ? 0 : 1;
          if (w >= 0) s.wins[w]++;
          if (w >= 0 && s.wins[w] >= 2) { s.over = w; s.msg = CHAR[w].name + ' 승리!'; ev(s, 'win'); }
          else { s.roundEnd = 1.8; s.rmsg = w < 0 ? '비겼어요! 다시 한 판' : CHAR[w].name + ' ' + s.round + '판 승!'; s.nextTurn = w < 0 ? 1 - s.turn : 1 - w; ev(s, 'score'); }
        } else { s.turn = 1 - s.turn; s.ph = 'aim'; s.turnT = 0; s.turnN++; }
      }
    }
    s.tpw[0] = !!inp[0].tp; s.tpw[1] = !!inp[1].tp;
    if (s.local && s.ph === 'aim') { s.tpw[0] = s.tpw[1] = !!(inp[0].tp || inp[1].tp); }
  }
  function result(s) { return s.over > -2 && s.overT > 1.6 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function stone(ctx, o, p, sc, view) {
    var c = CHAR[p];
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(sc, sc);
    // 그림자 (부드럽게 두 겹)
    ctx.fillStyle = 'rgba(40,20,0,0.18)'; ctx.beginPath(); ctx.ellipse(4, 7, SR * 1.08, SR * 0.98, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(40,20,0,0.3)'; ctx.beginPath(); ctx.ellipse(2.5, 4.5, SR * 0.98, SR * 0.9, 0, 0, 7); ctx.fill();
    // 알 옆면(두께)
    ctx.fillStyle = c.dark; ctx.beginPath(); ctx.arc(0, 2.5, SR, 0, 7); ctx.fill();
    // 윗면: 반들반들한 바둑알
    var g = ctx.createRadialGradient(-SR * 0.35, -SR * 0.45, 1, 0, 0, SR * 1.05);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.28, c.light); g.addColorStop(0.75, c.color || c.light); g.addColorStop(1, c.dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, SR, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, SR - 1.5, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, SR, 0, 7); ctx.stroke();
    ctx.save(); ctx.rotate(upr(view, p)); drawChar(ctx, p, 0, 1, SR * 0.6, { noShadow: true, vector: true }); ctx.restore();
    // 반짝임
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(-SR * 0.42, -SR * 0.5, SR * 0.22, SR * 0.11, -0.6, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-SR * 0.62, -SR * 0.3, 1.8, 0, 7); ctx.fill();
    ctx.restore();
  }
  function render(ctx, s, view) {
    drawBoardLayer(ctx, s, view); // 선명하게 (도트로 뭉개지 않음)
    renderRest(ctx, s, view);
  }
  function drawBoardLayer(ctx, s, view) {
    // 방바닥(초록 융) + 가운데 조명
    var g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.65); g.addColorStop(0, '#2f5a4a'); g.addColorStop(1, '#14261f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 바둑판: 두꺼운 나무판 (옆면 + 윗면 + 테두리)
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(ctx, BX - 4, BY + 10, BS + 16, BS + 16, 14); ctx.fill();
    ctx.fillStyle = '#9a6430'; rrect(ctx, BX, BY + 8, BS, BS, 10); ctx.fill();
    var wg = ctx.createLinearGradient(BX, BY, BX + BS, BY + BS); wg.addColorStop(0, '#f6d49a'); wg.addColorStop(0.5, '#ebbd78'); wg.addColorStop(1, '#d9a35a');
    ctx.fillStyle = wg; rrect(ctx, BX, BY, BS, BS, 10); ctx.fill();
    // 나뭇결
    for (var w = 0; w < 16; w++) { ctx.strokeStyle = w % 3 ? 'rgba(160,100,40,0.12)' : 'rgba(140,85,30,0.2)'; ctx.lineWidth = w % 3 ? 1.5 : 2.5; var gy = BY + 14 + w * (BS - 20) / 15; ctx.beginPath(); ctx.moveTo(BX + 4, gy); ctx.bezierCurveTo(BX + BS * 0.3, gy - 8 + (w % 2) * 10, BX + BS * 0.65, gy + 9 - (w % 3) * 6, BX + BS - 4, gy - 2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,240,210,0.6)'; ctx.lineWidth = 2; rrect(ctx, BX + 1, BY + 1, BS - 2, BS - 2, 9); ctx.stroke();
    var sh = ctx.createLinearGradient(BX, BY, BX + BS * 0.6, BY + BS * 0.6); sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; rrect(ctx, BX, BY, BS, BS, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(60,35,10,0.55)'; ctx.lineWidth = 1.2;
    for (var i = 0; i < 13; i++) { var q = BX + 20 + i * (BS - 40) / 12; ctx.beginPath(); ctx.moveTo(q, BY + 20); ctx.lineTo(q, BY + BS - 20); ctx.stroke(); var q2 = BY + 20 + i * (BS - 40) / 12; ctx.beginPath(); ctx.moveTo(BX + 20, q2); ctx.lineTo(BX + BS - 20, q2); ctx.stroke(); }
    ctx.fillStyle = 'rgba(60,35,10,0.7)';
    [3, 6, 9].forEach(function (a) { [3, 6, 9].forEach(function (b) { ctx.beginPath(); ctx.arc(BX + 20 + a * (BS - 40) / 12, BY + 20 + b * (BS - 40) / 12, 3.5, 0, 7); ctx.fill(); }); });
    if (s.ph === 'place') {
      for (var p = 0; p < 2; p++) {
        if (s.ready[p]) continue;
        ctx.fillStyle = p ? 'rgba(80,140,255,0.13)' : 'rgba(255,150,40,0.15)';
        ctx.fillRect(p ? BX + BS / 2 : BX, BY, BS / 2, BS);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BX + BS / 2, BY); ctx.lineTo(BX + BS / 2, BY + BS); ctx.stroke(); ctx.setLineDash([]);
    }
    // 알
    s.st.forEach(function (o) {
      if (o.out && o.fall <= 0) return;
      var sc = o.out ? Math.max(0.05, o.fall / 0.6) : 1 + (o.pop > 0 ? Math.sin(o.pop / 0.25 * Math.PI) * 0.25 : 0);
      if (o.out) ctx.globalAlpha = Math.max(0, o.fall / 0.6);
      stone(ctx, o, o.p, sc, view); ctx.globalAlpha = 1;
    });
  }
  function renderRest(ctx, s, view) {
    drawImpacts(ctx, s);
    // 조준
    for (var q3 = 0; q3 < 2; q3++) {
      var a = s.aim[q3]; if (!a) continue;
      var st = s.st.filter(function (z) { return z.id === a.id; })[0]; if (!st) continue;
      var dx = st.x - a.x, dy = st.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, pw = Math.min(1, d / PULL);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(st.x - dx / d * Math.min(d, PULL), st.y - dy / d * Math.min(d, PULL)); ctx.stroke();
      ctx.setLineDash([6, 8]); ctx.strokeStyle = pw > 0.7 ? '#ff6b3d' : '#ffe08a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(st.x + dx / d * (60 + pw * 240), st.y + dy / d * (60 + pw * 240)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = pw > 0.7 ? '#ff6b3d' : '#ffe08a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(st.x, st.y, SR + 8, -Math.PI / 2, -Math.PI / 2 + pw * Math.PI * 2); ctx.stroke();
    }
    // 양옆 정보
    for (var k = 0; k < 2; k++) {
      if (view.field) { panelField(ctx, s, k); continue; }
      var x0 = k ? W - 125 : 125, cnt = mine(s, k).length;
      drawChar(ctx, k, x0, 110, 36, { face: k ? -1 : 1, anim: s.over === k ? 'win' : s.over === 1 - k ? 'hurt' : 'idle' });
      txt(ctx, CHAR[k].name + (view.me === k ? ' (나)' : ''), x0, 168, 17, CHAR[k].light);
      for (var n = 0; n < N; n++) { ctx.fillStyle = n < cnt ? CHAR[k].color : 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(x0 - 48 + n * 24, 200, 9, 0, 7); ctx.fill(); }
      txt(ctx, (s.wins[k] >= 1 ? '★' : '☆') + (s.wins[k] >= 2 ? '★' : '☆'), x0, 140 + 0 * 0 + 86, 16, '#ffd24a');
      if (s.ph === 'place') {
        var r = RD(s, k), left = N - mine(s, k).length;
        if (s.ready[k]) txt(ctx, '준비 완료!', x0, r.y + r.h / 2, 18, '#9dff9a');
        else if (left > 0) txt(ctx, '내 쪽에 알 ' + left + '개 놓기', x0, r.y + r.h / 2, 15, '#fff');
        else { ctx.fillStyle = '#ff5d73'; rrect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); txt(ctx, '다 놓았어요', x0, r.y + r.h / 2, 18, '#fff'); }
        if (!s.ready[k]) txt(ctx, '놓은 알은 끌어서 옮겨요', x0, r.y - 18, 12, 'rgba(255,255,255,0.6)', 'center', false);
      } else if (s.ph !== 'place' && s.over < -1 && s.turn === k) {
        ctx.fillStyle = 'rgba(255,210,74,0.2)'; rrect(ctx, x0 - 95, 230, 190, 70, 14); ctx.fill();
        txt(ctx, s.ph === 'aim' ? (view.me === k || view.me < 0 ? '내 차례!' : CHAR[k].name + ' 차례') : '굴러가는 중…', x0, 255, 18, '#ffd24a');
        if (s.ph === 'aim') txt(ctx, '내 알을 잡고 뒤로 당겼다 놓기', x0, 282, 12, 'rgba(255,255,255,0.75)', 'center', false);
      }
    }
    if (view.field) scoreHud(ctx, view, s.wins[0], s.wins[1], s.round + '판 · 2판 먼저');
    if (s.roundEnd > 0 && s.over < -1) banner(ctx, s.rmsg, s.wins[0] + ' : ' + s.wins[1]);
    else if (s.ph === 'place' && s.t < 3) banner(ctx, s.round > 1 ? s.round + '판' : '알까기', s.round > 1 ? '다시 내 쪽에 알 다섯 개를 놓아요' : '먼저 내 쪽에 알 다섯 개를 놓아요 · 2판 먼저 이기면 승리');
    if (s.over > -2) banner(ctx, s.msg);
  }

  // 세로로 돌린 판에서 각자 쪽 정보 (그 사람 쪽에서 바로 읽히게)
  function panelField(ctx, s, k) {
    var cnt = mine(s, k).length, r = RD(s, k);
    // 버튼 (다 놓았을 때)
    if (s.ph === 'place' && !s.ready[k] && cnt >= N) { ctx.fillStyle = '#ff5d73'; rrect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); }
    ctx.save();
    ctx.translate(k ? W - 172 : 172, H / 2); ctx.rotate(k ? -Math.PI / 2 : Math.PI / 2);
    drawChar(ctx, k, -150, -22, 20, { face: 1, noShadow: true, happy: s.over === k, hurt: s.over === 1 - k });
    txt(ctx, CHAR[k].name, -122, -22, 17, CHAR[k].light, 'left');
    for (var n = 0; n < N; n++) { ctx.fillStyle = n < cnt ? CHAR[k].color : 'rgba(255,255,255,0.15)'; ctx.beginPath(); ctx.arc(60 + n * 22, -22, 8, 0, 7); ctx.fill(); }
    var msg = '', col = '#fff';
    if (s.ph === 'place') { var left = N - cnt; msg = s.ready[k] ? '준비 완료! 상대를 기다려요' : left > 0 ? '내 쪽에 알 ' + left + '개 놓기 · 끌어서 옮겨요' : ''; col = s.ready[k] ? '#9dff9a' : '#fff'; }
    else if (s.over < -1 && s.turn === k) { msg = s.ph === 'aim' ? '내 차례! 내 알을 당겼다 놓기' : '굴러가는 중…'; col = '#ffd24a'; }
    if (msg) txt(ctx, msg, 0, 14, 15, col);
    ctx.restore();
    if (s.ph === 'place' && !s.ready[k] && cnt >= N) {
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.rotate(k ? -Math.PI / 2 : Math.PI / 2);
      txt(ctx, '다 놓았어요', 0, 0, 20, '#fff'); ctx.restore();
    }
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(), lvl = mem.lvl || 1;
    mem.t = (mem.t || 0) + DT;
    if (s.ph === 'place') {
      if (s.ready[p]) return inp;
      if (mem.hold) { mem.hold = false; return inp; } // 한 번 떼기
      if (mem.t < 0.35) return inp;
      mem.t = 0;
      if (mine(s, p).length >= N) { inp.tp = true; inp.tx = RD(s, p).x + 20; inp.ty = RD(s, p).y + 20; mem.hold = true; return inp; }
      for (var tries = 0; tries < 30; tries++) {
        var x = p ? BX + BS / 2 + 40 + rnd({ seed: (s.t * 1000 + tries) | 0 }) * (BS / 2 - 80) : BX + 40 + rnd({ seed: (s.t * 1000 + tries) | 0 }) * (BS / 2 - 80);
        var y = BY + 60 + rnd({ seed: (s.t * 777 + tries) | 0 }) * (BS - 120);
        if (free(s, x, y)) { inp.tp = true; inp.tx = x; inp.ty = y; mem.hold = true; return inp; }
      }
      return inp;
    }
    if (s.ph !== 'aim' || s.turn !== p) { mem.plan = null; mem.step = 0; return inp; }
    if (!mem.plan) {
      // 가장 좋은 한 방: 상대 알을 판 밖으로 밀어낼 수 있는 쪽
      var best = null;
      mine(s, p).forEach(function (a) {
        mine(s, 1 - p).forEach(function (b) {
          var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy), nx = dx / d, ny = dy / d;
          var blocked = s.st.some(function (c) { if (c.out || c === a || c === b) return false; var t = ((c.x - a.x) * nx + (c.y - a.y) * ny); if (t < 0 || t > d) return false; var px = a.x + nx * t - c.x, py = a.y + ny * t - c.y; return px * px + py * py < (SR * 2) * (SR * 2); });
          if (blocked) return;
          // 맞은 알이 밖까지 가는 거리
          var ex = nx > 0 ? (BX + BS - b.x) / nx : nx < 0 ? (BX - b.x) / nx : 1e9, ey = ny > 0 ? (BY + BS - b.y) / ny : ny < 0 ? (BY - b.y) / ny : 1e9, edge = Math.min(ex, ey);
          var sc = -d * 0.6 - edge;
          if (!best || sc > best.sc) best = { sc: sc, a: a, nx: nx, ny: ny, d: d, edge: edge };
        });
      });
      if (!best) { var a0 = mine(s, p)[0]; best = { a: a0, nx: p ? -1 : 1, ny: 0, d: 200, edge: 200 }; }
      var need = Math.sqrt(2 * FRIC * (best.d + best.edge + 40)) / 0.96;
      var pw = clamp(need / MAXV, 0.35, 1);
      var L = lvl < 0.85 ? 0 : lvl < 1.15 ? 1 : 2; // 단계별 겨냥 실수 (어려움일수록 정확)
      var err = (rnd({ seed: (s.t * 4441 + p * 97) | 0 }) - 0.5) * [0.3, 0.18, 0.07][L];
      pw = clamp(pw * (1 + (rnd({ seed: (s.t * 733 + p) | 0 }) - 0.5) * [0.4, 0.22, 0.08][L]), 0.3, 1);
      var ang = Math.atan2(best.ny, best.nx) + err;
      mem.plan = { x: best.a.x, y: best.a.y, px: best.a.x - Math.cos(ang) * pw * PULL, py: best.a.y - Math.sin(ang) * pw * PULL };
      mem.step = 0; mem.wait = 0.8 + rnd({ seed: (s.t * 13) | 0 }) * 0.6;
    }
    mem.wait -= DT;
    if (mem.wait > 0) return inp;
    mem.step++;
    var pl = mem.plan, k = Math.min(1, mem.step / 30);
    if (mem.step <= 40) { inp.tp = true; inp.tx = lerp(pl.x, pl.px, k); inp.ty = lerp(pl.y, pl.py, k); }
    else { mem.plan = null; }
    return inp;
  }

  GAMES.push({
    id: 'flick', music: 'snow', name: '알까기', sub: '내 알을 놓고 튕겨서 밀어내기', color: '#c8954a',
    controls: 'drag', mirror: false, labels: {}, dragOffset: 0,
    bands: ['#2a1f3d', '#1b2440'], // 남는 화면 칸 색
    local: { bg: '#1f2242', shared: true, crop: [20, 30, W - 40, 480] },
    shakeOn: { puck: 3, pop: 6 }, // 이 일이 생기면 화면이 살짝 흔들림
    help: '먼저 내 쪽 판에 알 다섯 개를 원하는 곳에 놓아요(놓은 알은 끌어서 옮겨요). 차례가 오면 내 알을 잡고 뒤로 당겼다 놓으면 튕겨 나가요. 상대 알을 모두 판 밖으로 밀어내면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
