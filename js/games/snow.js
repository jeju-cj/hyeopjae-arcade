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
      o.stun = Math.max(0, o.stun - DT); o.dodgeCd = Math.max(0, o.dodgeCd - DT); o.inv = Math.max(0, o.inv - DT);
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
        dead = true; splat(s, b.x, b.y); ev(s, 'score');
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
    s.balls.push({ x: o.x + dx / d * (PR + 6), y: o.y + dy / d * (PR + 6), vx: dx / d * sp, vy: dy / d * sp, owner: p, life: 2.5, big: o.charge > 0.8 });
    o.ammo--; o.reload = 0; o.face = sign(dx) || o.face;
    ev(s, 'throw');
  }
  function result(s) { return s.over > -2 && s.overT > 1.2 ? { winner: s.over } : null; }

  function drawWorld(ctx, s, view) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#dfefff'); g.addColorStop(1, '#f7fbff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 먼 산
    ctx.fillStyle = '#b9cbe0';
    ctx.beginPath(); ctx.moveTo(0, TOP); ctx.quadraticCurveTo(250, 20, 480, 50); ctx.quadraticCurveTo(700, 20, W, TOP); ctx.lineTo(W, TOP); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(380, 58); ctx.quadraticCurveTo(480, 38, 580, 58); ctx.lineTo(480, 52); ctx.fill();
    ctx.fillStyle = '#f2f7fc'; ctx.fillRect(0, TOP, W, BOT - TOP + 30);
    // 발자국 무늬
    ctx.fillStyle = 'rgba(160,185,215,0.25)';
    for (var i = 0; i < 50; i++) { ctx.beginPath(); ctx.ellipse((i * 131) % W, TOP + 20 + (i * 71) % (BOT - TOP), 6, 3, 0, 0, 7); ctx.fill(); }
    // 가운데 선
    ctx.strokeStyle = 'rgba(120,150,200,0.45)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(MID, TOP); ctx.lineTo(MID, BOT); ctx.stroke(); ctx.setLineDash([]);
    // 눈더미
    s.forts.forEach(function (f) {
      if (f.hp <= 0) { ctx.fillStyle = 'rgba(200,215,235,0.6)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 12, 26, 9, 0, 0, 7); ctx.fill(); return; }
      var r = f.r * (0.5 + f.hp / 8);
      ctx.fillStyle = 'rgba(100,130,170,0.25)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + r * 0.6, r, r * 0.35, 0, 0, 7); ctx.fill();
      var gg = ctx.createRadialGradient(f.x - r * 0.3, f.y - r * 0.4, 2, f.x, f.y, r);
      gg.addColorStop(0, '#ffffff'); gg.addColorStop(1, '#cfe0f2');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.8, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#a9c0db'; ctx.lineWidth = 2; ctx.stroke();
    });
    // 선수
    var ord = [0, 1].sort(function (a, b) { return s.pl[a].y - s.pl[b].y; });
    ord.forEach(function (p) {
      var o = s.pl[p];
      var blink = o.inv > 0 && Math.floor(s.t * 20) % 2 === 0;
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(upr(view, p)); ctx.translate(-o.x, -o.y);
      drawChar(ctx, p, o.x, o.y, PR, { face: p ? -1 : 1, hurt: o.stun > 0, alpha: blink ? 0.5 : 1, squash: o.charging ? o.charge * 0.4 : 0 });
      // 목도리
      ctx.fillStyle = p ? '#3a6fd8' : '#e8433a';
      ctx.fillRect(o.x - PR * 0.7, o.y + PR * 0.45, PR * 1.4, 6);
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
      ctx.fillStyle = '#fff'; ctx.strokeStyle = b.big ? '#ff7a45' : '#8fa8c8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.big ? BALLR + 3 : BALLR, 0, 7); ctx.fill(); ctx.stroke();
    });
    s.fx.forEach(function (f) {
      ctx.fillStyle = 'rgba(255,255,255,' + f.t * 2 + ')';
      for (var i = 0; i < 6; i++) { var a = i * 1.05; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * (0.4 - f.t) * 60, f.y + Math.sin(a) * (0.4 - f.t) * 60, 4, 0, 7); ctx.fill(); }
    });
    // 내리는 눈
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (var n = 0; n < 40; n++) { var x = (n * 97 + s.t * 20 * (1 + n % 3)) % W, y = (n * 53 + s.t * 40 * (1 + n % 2)) % H; ctx.beginPath(); ctx.arc(x, y, 1.5 + n % 3, 0, 7); ctx.fill(); }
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
