'use strict';
// 2. 눈싸움 — 한라산 눈밭
(function () {
  var TOP = 90, BOT = 520, MID = W / 2, PR = 26, HP = 5, BALLR = 9;
  function fort(x, y) { return { x: x, y: y, hp: 4, r: 34 }; }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, balls: [], fx: [], over: -2, msg: '' };
    s.pl = [0, 1].map(function (p) {
      return { x: p ? W - 120 : 120, y: (TOP + BOT) / 2, hp: HP, charge: 0, charging: false, ammo: 3, reload: 0, dodge: 0, dodgeCd: 0, stun: 0, face: p ? -1 : 1, vx: 0, vy: 0, inv: 0 };
    });
    s.forts = [fort(300, 200), fort(250, 410), fort(W - 300, 340), fort(W - 250, 130)];
    s.start = 1.2;
    return s;
  }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; tickFx(s); return; }
    if (s.start > 0) { s.start -= DT; }
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p], minX = p ? MID + 30 : PR + 6, maxX = p ? W - PR - 6 : MID - 30;
      var dodgeP = pressed(s, p, i, 'b');
      pressed(s, p, i, 'a');
      o.stun = Math.max(0, o.stun - DT); o.throwT = Math.max(0, (o.throwT || 0) - DT); o.dodgeCd = Math.max(0, o.dodgeCd - DT); o.inv = Math.max(0, o.inv - DT);
      if (o.ammo < 3) { o.reload += DT; if (o.reload > 1.1) { o.reload = 0; o.ammo++; } }
      if (s.start > 0) continue;
      var mvx = i.dx, mvy = i.dy, len = Math.sqrt(mvx * mvx + mvy * mvy);
      if (len > 1) { mvx /= len; mvy /= len; }
      if (len < 0.2) { mvx = 0; mvy = 0; }
      if (o.dodge > 0) {
        o.dodge -= DT;
      } else if (o.stun > 0) {
        o.vx *= 0.85; o.vy *= 0.85;
      } else {
        var sp = o.charging ? 120 : 240;
        o.vx = mvx * sp; o.vy = mvy * sp;
        if (dodgeP && o.dodgeCd <= 0 && (mvx || mvy)) {
          o.dodge = 0.28; o.dodgeCd = 1.1; o.inv = 0.3; o.vx = mvx * 620; o.vy = mvy * 620; ev(s, 'jump');
          o.charging = false; o.charge = 0;
        }
        // 던지기: 누르고 있으면 모으고, 떼면 던짐
        if (i.a && o.ammo > 0 && o.dodge <= 0) { o.charging = true; o.charge = Math.min(1, o.charge + DT / 0.9); }
        else if (o.charging) {
          throwBall(s, p); o.charging = false; o.charge = 0;
        }
      }
      o.x = clamp(o.x + o.vx * DT, minX, maxX); o.y = clamp(o.y + o.vy * DT, TOP + PR, BOT - PR);
      // 눈더미에 밀리기
      s.forts.forEach(function (f) {
        if (f.hp <= 0) return;
        var d = dist(o.x, o.y, f.x, f.y), rr = f.r + PR - 6;
        if (d < rr && d > 0) { o.x = f.x + (o.x - f.x) / d * rr; o.y = f.y + (o.y - f.y) / d * rr; }
      });
      o.x = clamp(o.x, minX, maxX);
    }
    // 눈덩이
    for (var k = s.balls.length - 1; k >= 0; k--) {
      var b = s.balls[k]; b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      var dead = b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < TOP - 30 || b.y > BOT + 30;
      for (var f = 0; f < s.forts.length && !dead; f++) {
        var ft = s.forts[f];
        if (ft.hp > 0 && dist(b.x, b.y, ft.x, ft.y) < ft.r * (0.5 + ft.hp / 8) + BALLR) { ft.hp--; dead = true; splat(s, b.x, b.y); }
      }
      var tg = s.pl[1 - b.owner];
      if (!dead && dist(b.x, b.y, tg.x, tg.y) < PR + BALLR && tg.inv <= 0) {
        tg.hp--; s.shake = 0.22; tg.stun = 0.35; tg.vx = b.vx * 0.25; tg.vy = b.vy * 0.25; tg.inv = 0.4; tg.charging = false; tg.charge = 0;
        dead = true; splat(s, b.x, b.y); ev(s, 'score'); impact(s, b.x, b.y, 1.2, '#bfe6ff');
        if (tg.hp <= 0) { s.over = b.owner; s.msg = CHAR[b.owner].name + ' 승리!'; ev(s, 'win'); }
      }
      if (dead) s.balls.splice(k, 1);
    }
    tickFx(s);
  }
  function tickFx(s) { s.shake = Math.max(0, (s.shake || 0) - DT); for (var i = s.fx.length - 1; i >= 0; i--) { s.fx[i].t -= DT; if (s.fx[i].t <= 0) s.fx.splice(i, 1); } }
  function splat(s, x, y) { s.fx.push({ x: x, y: y, t: 0.4 }); ev(s, 'splat'); }
  function throwBall(s, p) {
    var o = s.pl[p], tg = s.pl[1 - p];
    var sp = 420 + o.charge * 520;
    // 상대의 현재 위치를 향해 (모을수록 빠름)
    var d0 = dist(tg.x, tg.y, o.x, o.y), lead = d0 / sp * 0.2; // 살짝만 앞을 읽음: 움직이면 피할 수 있게
    var dx = tg.x + tg.vx * lead - o.x, dy = clamp(tg.y + tg.vy * lead, TOP + PR, BOT - PR) - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    o.throwT = 0.2;
    s.balls.push({ x: o.x + dx / d * (PR + 6), y: o.y + dy / d * (PR + 6), vx: dx / d * sp, vy: dy / d * sp, owner: p, life: 2.5, big: o.charge > 0.8 });
    o.ammo--; o.reload = 0; o.face = sign(dx) || o.face;
    ev(s, 'throw');
  }
  function result(s) { return s.over > -2 && s.overT > 1.2 ? { winner: s.over } : null; }

  var U = 4;
  function bgPainter(c, w, h) { // 한라산 눈밭 (1/4 크기로 찍어 둠)
    var top = Math.round(TOP / U), bot = Math.round(BOT / U), mid = Math.round(MID / U);
    var sky = ['#a9cdf0', '#b8d6f3', '#c8e0f6', '#d8e9f8'];
    for (var y = 0; y < top; y++) { c.fillStyle = sky[Math.min(3, Math.floor(y / top * 4))]; c.fillRect(0, y, w, 1); }
    for (var x = 0; x < w; x++) { // 산
      var hh = Math.max(0, 26 - Math.abs(x - w * 0.5) * 0.28), h2 = Math.max(0, 14 - Math.abs(x - w * 0.18) * 0.25), h3 = Math.max(0, 12 - Math.abs(x - w * 0.84) * 0.22);
      var m = Math.max(hh, h2, h3) | 0; if (!m) continue;
      for (var k = 0; k < m; k++) { var yy = top - k; c.fillStyle = k > m - 5 && hh >= m ? '#ffffff' : k > m - 3 ? '#e8f0fa' : (x + k) % 5 === 0 ? '#8aa3c2' : '#9cb4d0'; c.fillRect(x, yy, 1, 1); }
    }
    for (var y2 = top; y2 < h; y2++) { c.fillStyle = y2 % 7 === 0 ? '#eef4fb' : '#f6f9fd'; c.fillRect(0, y2, w, 1); }
    for (var n = 0; n < 140; n++) { c.fillStyle = n % 4 ? '#dbe6f3' : '#c9d8ea'; c.fillRect((n * 47) % w, top + 2 + (n * 31) % (h - top - 2), n % 3 ? 2 : 1, 1); }
    for (var y3 = top; y3 < bot; y3 += 4) { c.fillStyle = '#9fb6d6'; c.fillRect(mid, y3, 1, 2); }
    // 눈 쌓인 나무
    [[12, top + 2], [w - 16, top + 4], [w * 0.3 | 0, top - 1], [w * 0.7 | 0, top]].forEach(function (t) {
      for (var k = 0; k < 9; k++) { var ww = (k >> 1) + 1; c.fillStyle = k % 3 === 0 ? '#ffffff' : '#2f6b4f'; c.fillRect(t[0] - ww, t[1] - 10 + k, ww * 2 + 1, 1); }
      c.fillStyle = '#6e4a28'; c.fillRect(t[0], t[1] - 1, 1, 2);
    });
  }
  var SNOWB = null, FORT = null;
  function snowSpr() { if (!SNOWB) { var g = new PIX.Grid(7, 7); g.ell(3.5, 3.5, 3.2, 3.2, function (x, y, nx, ny) { return nx > 0.2 && ny > 0.2 ? '#cfdcee' : '#ffffff'; }); g.outline('#7d97ba'); SNOWB = g.toCanvas(); } return SNOWB; }
  function fortSpr() { if (!FORT) { var g = new PIX.Grid(16, 12); g.ell(8, 7, 7.5, 5, function (x, y, nx, ny) { return ny > 0.4 || nx > 0.5 ? '#c9d9ee' : ny < -0.3 && nx < 0 ? '#ffffff' : '#e8f0fa'; }); g.rect(3, 4, 2, 1, '#ffffff'); g.outline('#8aa3c2'); FORT = g.toCanvas(); } return FORT; }
  function drawWorld(ctx, s, view) {
    PIX.blit(ctx, PIX.lowres('snowbg', W, H, U, bgPainter), 0, 0, W, H);
    // 눈더미
    s.forts.forEach(function (f) {
      if (f.hp <= 0) { ctx.fillStyle = 'rgba(200,215,235,0.7)'; ctx.fillRect(Math.round((f.x - 24) / U) * U, Math.round((f.y + 8) / U) * U, 48, 8); return; }
      var k = (0.5 + f.hp / 8) * f.r / 20, c = fortSpr();
      PIX.blit(ctx, c, Math.round((f.x - c.width * U * k / 2) / U) * U, Math.round((f.y - c.height * U * k / 2) / U) * U, c.width * U * k, c.height * U * k);
    });
    // 선수
    var ord = [0, 1].sort(function (a, b) { return s.pl[a].y - s.pl[b].y; });
    ord.forEach(function (p) {
      var o = s.pl[p];
      var blink = o.inv > 0 && Math.floor(s.t * 20) % 2 === 0;
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(upr(view, p)); ctx.translate(-o.x, -o.y);
      var an = s.over > -2 ? (s.over === p ? 'win' : 'hurt') : o.stun > 0 ? 'hurt' : o.dodge > 0 ? 'dive' : o.charging ? 'swing' : (o.throwT > 0 ? 'swing' : (Math.abs(o.vx) + Math.abs(o.vy) > 40 ? 'run' : 'idle'));
      drawChar(ctx, p, o.x, o.y, PR, { face: p ? -1 : 1, anim: an, frame: an === 'swing' ? (o.charging ? 0 : 1) : null, t: s.t, phase: p * 0.5, alpha: blink ? 0.5 : 1 });
      // 손의 눈덩이 + 모으기 표시
      if (o.charging) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#9db6d4'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(o.x + (p ? -1 : 1) * PR * 1.1, o.y - PR * 0.6, BALLR + o.charge * 4, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = o.charge > 0.8 ? '#ff6b3d' : '#4a7bd0'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(o.x, o.y, PR + 9, -Math.PI / 2, -Math.PI / 2 + o.charge * Math.PI * 2); ctx.stroke();
      }
      // 체력 하트 + 눈덩이 수
      for (var h = 0; h < HP; h++) {
        ctx.fillStyle = h < o.hp ? '#ff4d6d' : 'rgba(0,0,0,0.15)';
        heart(ctx, o.x - 26 + h * 13, o.y - PR - 22, 5);
      }
      for (var a = 0; a < 3; a++) { ctx.fillStyle = a < o.ammo ? '#ffffff' : 'rgba(0,0,0,0.12)'; ctx.strokeStyle = '#8fa8c8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(o.x - 12 + a * 12, o.y + PR + 14, 4, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    });
    // 눈덩이
    s.balls.forEach(function (b) {
      ctx.fillStyle = 'rgba(80,110,150,0.2)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 10, BALLR, 3, 0, 0, 7); ctx.fill();
      var br = b.big ? BALLR + 4 : BALLR + 1; PIX.blit(ctx, snowSpr(), Math.round(b.x - br), Math.round(b.y - br), br * 2, br * 2);
      if (b.big) { ctx.fillStyle = 'rgba(255,140,80,0.8)'; ctx.fillRect(Math.round(b.x - b.vx * 0.03) - 3, Math.round(b.y - b.vy * 0.03) - 3, 6, 6); }
    });
    s.fx.forEach(function (f) {
      ctx.fillStyle = 'rgba(255,255,255,' + f.t * 2 + ')';
      for (var i = 0; i < 8; i++) { var a = i * 0.785; ctx.fillRect(Math.round((f.x + Math.cos(a) * (0.4 - f.t) * 70) / U) * U, Math.round((f.y + Math.sin(a) * (0.4 - f.t) * 70) / U) * U, U * 2, U * 2); }
    });
    // 내리는 눈
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (var n = 0; n < 40; n++) { var x = (n * 97 + s.t * 20 * (1 + n % 3)) % W, y = (n * 53 + s.t * 40 * (1 + n % 2)) % H; ctx.fillRect(Math.round(x / U) * U, Math.round(y / U) * U, n % 3 ? U : U * 2, n % 3 ? U : U * 2); }
  }
  function heart(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.5, x - r * 0.6, y - r * 1.8, x, y - r * 0.5);
    ctx.bezierCurveTo(x + r * 0.6, y - r * 1.8, x + r * 2, y - r * 0.5, x, y + r); ctx.fill();
  }
  function render(ctx, s, view) {
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 7 * s.shake / 0.22, Math.cos(s.t * 73) * 4 * s.shake / 0.22);
    if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    drawWorld(ctx, s, view);
    drawImpacts(ctx, s);
    ctx.restore();
    scoreHud(ctx, view, s.pl[0].hp, s.pl[1].hp, '남은 하트');
    if (s.start > 0 && s.over < -1) banner(ctx, '눈싸움 시작!', '누르고 있다가 떼면 던져요');
    if (s.over > -2) banner(ctx, s.msg);
  }

  function ai(s, p, mem) {
    var o = s.pl[p], tg = s.pl[1 - p], inp = emptyInput();
    mem.bn = mem.bn || 0; mem.t = (mem.t || 0) + DT;
    if (!mem.goalY || mem.t > mem.next) { mem.goalY = TOP + 50 + rnd({ seed: (s.t * 997) | 0 }) * (BOT - TOP - 100); mem.goalX = (p ? W - 70 : 70) + (p ? -1 : 1) * rnd({ seed: (s.t * 331) | 0 }) * 280; mem.next = mem.t + 0.8 + rnd({ seed: (s.t * 13) | 0 }) * 1.2; }
    var dx = mem.goalX - o.x, dy = mem.goalY - o.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 8) { inp.dx = dx / d; inp.dy = dy / d; }
    // 날아오는 눈덩이 피하기
    var danger = null;
    s.balls.forEach(function (b) {
      if (b.owner === p) return;
      var tx = (o.x - b.x) / (b.vx || 1);
      if (tx > 0 && tx < 0.35) { var yAt = b.y + b.vy * tx; if (Math.abs(yAt - o.y) < PR + 14) danger = b; }
    });
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    if (danger && o.dodgeCd <= 0 && rnd({ seed: (s.t * 51) | 0 }) < [0.015, 0.04, 0.09][L]) { inp.dy = danger.vy > 0 ? -1 : 1; if (Math.abs(danger.y - o.y) < 6) inp.dy = o.y > (TOP + BOT) / 2 ? -1 : 1; inp.dx = 0; mem.bn++; }
    else if (danger && rnd({ seed: (s.t * 29) | 0 }) < [0.25, 0.5, 0.75][L]) { inp.dy = o.y > danger.y ? 1 : -1; }
    // 던지기
    if (mem.hold === undefined) mem.hold = 0;
    if (o.charging) { mem.hold -= DT; inp.a = mem.hold > 0; }
    else if (o.ammo > 0 && mem.t > (mem.cool || 0)) {
      // 어려움일수록 상대가 느릴 때(모으는 중) 노리고, 힘을 더 모음
      var slow = Math.abs(tg.vx) + Math.abs(tg.vy) < 150, picky = [0, 0.35, 0.7][L];
      if (slow || rnd({ seed: (s.t * 43) | 0 }) > picky) {
        mem.hold = [0.2, 0.35, 0.5][L] + rnd({ seed: (s.t * 71) | 0 }) * 0.45; inp.a = true;
        mem.cool = mem.t + [1.1, 0.8, 0.55][L] + rnd({ seed: (s.t * 19) | 0 }) * 0.8;
      }
    }
    inp.bn = mem.bn;
    return inp;
  }

  GAMES.push({
    id: 'snow', music: 'snow', name: '눈싸움', sub: '한라산 눈밭 한 판', color: '#6aa6e8',
    controls: 'stick', mirror: true, labels: { a: '던지기', b: '구르기' },
    bands: ['#e9f1f9', '#e9f1f9'], // 남는 화면 칸 색
    local: { side: true }, // 한 폰 둘이서: 가로 폰 한 화면에 나란히
    help: '던지기를 누르고 있으면 힘이 모이고, 떼면 상대에게 날아가요. 눈더미 뒤에 숨고, 구르기로 피하세요. 하트 5개를 먼저 다 뺏으면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
