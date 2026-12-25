'use strict';
// 1. 배구 대결 — 협재 해변 배구 (v2: 빠른 공, 방향 강타, 다이빙, 컴퓨터 상대 새로)
(function () {
  var GROUND = 470, NETX = W / 2, NETTOP = 300, NETHW = 6;
  var PR = 38, BR = 22, GOAL = 11;
  var P_GRAV = 2500, P_JUMP = 930, P_SPEED = 400;
  var B_GRAV = 1250, B_MAX = 1400;
  var HIT_R = PR + BR + 2;

  function newPlayer(p) {
    return { x: p ? W - 110 : 110, y: GROUND - PR, vy: 0, air: false, face: p ? -1 : 1, power: 0, dive: 0, diveDir: 0, lie: 0, cd: 0, win: 0 };
  }
  function serve(s, who) {
    s.ball = { x: who ? W - 110 : 110, y: 110, vx: 0, vy: 0, spin: 0, power: false };
    s.server = who; s.wait = 0.9; s.trail = [];
    s.pl = [newPlayer(0), newPlayer(1)];
  }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, sc: [0, 0], over: -2, msg: '', flash: 0, shake: 0, pointT: 0, landX: 0, rally: 0 };
    serve(s, rnd(s) < 0.5 ? 0 : 1);
    s.wait = 1.4;
    return s;
  }
  function fwd(p) { return p ? -1 : 1; }

  function stepPlayer(s, p, inp) {
    var o = s.pl[p];
    var jumpP = pressed(s, p, inp, 'a'), hitP = pressed(s, p, inp, 'b');
    var up = inp.dy < -0.55 && !o.upHeld; o.upHeld = inp.dy < -0.55;
    var mx = Math.abs(inp.dx) > 0.3 ? sign(inp.dx) : 0;
    o.cd = Math.max(0, o.cd - DT);
    if (o.power > 0) o.power -= DT;
    if (s.pointT > 0) { // 득점 뒤엔 멈춤
      o.vy += P_GRAV * DT; o.y = Math.min(GROUND - PR, o.y + o.vy * DT); if (o.y >= GROUND - PR) { o.vy = 0; o.air = false; }
      return;
    }
    if (o.dive > 0) {
      o.dive -= DT;
      o.x += o.diveDir * 560 * DT;
      if (o.dive <= 0) o.lie = 0.22;
    } else if (o.lie > 0) {
      o.lie -= DT;
    } else {
      o.x += mx * P_SPEED * DT;
      if (mx) o.face = mx;
      if ((jumpP || up) && !o.air) { o.vy = -P_JUMP; o.air = true; ev(s, 'jump'); }
      if (hitP) {
        if (o.air) { o.power = 0.2; o.pdx = mx * fwd(p); o.pdy = inp.dy < -0.4 ? -1 : inp.dy > 0.4 ? 1 : 0; ev(s, 'throw'); }
        else if (mx) { o.dive = 0.42; o.diveDir = mx; ev(s, 'jump'); }
      }
    }
    o.vy += P_GRAV * DT; o.y += o.vy * DT;
    if (o.y >= GROUND - PR) { o.y = GROUND - PR; o.vy = 0; o.air = false; }
    var minX = p ? NETX + NETHW + PR * 0.8 : PR * 0.8, maxX = p ? W - PR * 0.8 : NETX - NETHW - PR * 0.8;
    o.x = clamp(o.x, minX, maxX);
  }
  function bodyY(o) { return o.dive > 0 || o.lie > 0 ? o.y + PR * 0.45 : o.y - 4; }
  function hitBall(s, p) {
    var o = s.pl[p], b = s.ball;
    if (o.cd > 0) return;
    var by = bodyY(o), dx = b.x - o.x, dy = b.y - by, d = Math.sqrt(dx * dx + dy * dy);
    var rr = (o.dive > 0 || o.lie > 0) ? HIT_R + 6 : HIT_R;
    if (d >= rr) return;
    o.cd = 0.12; s.rally++;
    if (o.power > 0 && o.air) {
      // 강타: 방향키로 높게·곧게·아래로, 앞으로 누르면 더 세게
      var f = fwd(p), base = o.pdx > 0 ? 1150 : 900;
      b.vx = f * base; b.vy = o.pdy < 0 ? -base * 0.55 : o.pdy > 0 ? base * 0.62 : base * 0.08;
      b.power = true; o.power = 0; s.flash = 0.22; s.shake = 0.15; ev(s, 'spike');
    } else {
      // 몸에 맞으면: 맞은 자리에 따라 옆으로, 위로는 들어온 세기만큼 튀어 오름
      var off = dx === 0 ? (rnd(s) - 0.5) * 4 : dx;
      b.vx = off * 10 + (o.dive > 0 ? o.diveDir * 120 : 0);
      b.vy = -clamp(Math.abs(b.vy) * 0.9, 640, 1100);
      if (o.dive > 0 || o.lie > 0) { b.vy = -900; b.vx = fwd(p) * 150 + off * 6; }
      b.power = false; ev(s, 'hit');
    }
    // 공을 몸 밖으로
    var nx = d ? dx / d : 0, ny = d ? dy / d : -1;
    b.x = o.x + nx * rr; b.y = by + ny * rr;
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (sp > B_MAX) { b.vx *= B_MAX / sp; b.vy *= B_MAX / sp; }
  }
  function stepBall(b, dt, evf) {
    b.vy += B_GRAV * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.spin += b.vx * dt * 0.025;
    if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); evf && evf('wall'); }
    if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); evf && evf('wall'); }
    // 네트: 꼭대기에 맞으면 튀어 오르고, 기둥 옆에 맞으면 반사
    if (Math.abs(b.x - NETX) < NETHW + BR && b.y + BR > NETTOP) {
      if (b.y < NETTOP + 4 && b.vy > 0 && Math.abs(b.x - NETX) < NETHW + BR * 0.6) { b.y = NETTOP - BR; b.vy = -Math.abs(b.vy) * 0.8; }
      else if (b.y >= NETTOP) { if (b.x < NETX) { b.x = NETX - NETHW - BR; b.vx = -Math.abs(b.vx) * 0.85; } else { b.x = NETX + NETHW + BR; b.vx = Math.abs(b.vx) * 0.85; } }
      evf && evf('wall');
    }
  }
  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    s.flash = Math.max(0, s.flash - DT); s.shake = Math.max(0, s.shake - DT);
    stepPlayer(s, 0, inp[0]); stepPlayer(s, 1, inp[1]);
    if (s.pointT > 0) {
      s.pointT -= DT;
      if (s.pointT <= 0) {
        if (s.sc[0] >= GOAL || s.sc[1] >= GOAL) { s.over = s.sc[0] >= GOAL ? 0 : 1; s.msg = CHAR[s.over].name + ' 승리!'; ev(s, 'win'); }
        else serve(s, s.lastWin);
      }
      return;
    }
    var b = s.ball;
    if (s.wait > 0) { s.wait -= DT; b.vx = 0; b.vy = 0; return; }
    var n = 3;
    for (var i = 0; i < n; i++) {
      stepBall(b, DT / n, function (e) { if (e === 'wall') ev(s, 'wall'); });
      hitBall(s, 0); hitBall(s, 1);
      if (b.y + BR >= GROUND) break;
    }
    s.trail.push([b.x, b.y]); if (s.trail.length > 12) s.trail.shift();
    if (b.y + BR >= GROUND) {
      b.y = GROUND - BR;
      var w = b.x < NETX ? 1 : 0;
      s.sc[w]++; s.lastWin = w; s.landX = b.x; s.pointT = 1.1; s.rally = 0;
      s.pl[w].win = 1.1;
      ev(s, 'score');
    }
  }
  function result(s) { return s.over > -2 && s.overT > 1.2 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  function drawWorld(ctx, s) {
    var g = ctx.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, '#6ec3f0'); g.addColorStop(0.52, '#c8ecff'); g.addColorStop(0.53, '#25aec6'); g.addColorStop(1, '#63d7d9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, GROUND);
    ctx.fillStyle = '#3e8a74';
    ctx.beginPath(); ctx.moveTo(600, 282); ctx.quadraticCurveTo(690, 226, 750, 248); ctx.quadraticCurveTo(800, 236, 870, 282); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    [[120, 70, 1], [430, 45, 0.8], [790, 100, 1.2]].forEach(function (c) {
      var x = (c[0] + s.t * 6 * c[2]) % (W + 200) - 100;
      ctx.beginPath(); ctx.ellipse(x, c[1], 50 * c[2], 16 * c[2], 0, 0, 7); ctx.ellipse(x + 30 * c[2], c[1] - 8, 30 * c[2], 14 * c[2], 0, 0, 7); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    for (var i = 0; i < 5; i++) { var yy = 300 + i * 32, off = (s.t * 30 + i * 70) % 120; ctx.beginPath(); for (var x2 = -120 + off; x2 < W; x2 += 120) { ctx.moveTo(x2, yy); ctx.quadraticCurveTo(x2 + 30, yy - 6, x2 + 60, yy); } ctx.stroke(); }
    var sg = ctx.createLinearGradient(0, GROUND - 20, 0, H);
    sg.addColorStop(0, '#f6e3b4'); sg.addColorStop(1, '#e6c584');
    ctx.fillStyle = sg; ctx.fillRect(0, GROUND - 4, W, H - GROUND + 4);
    ctx.fillStyle = 'rgba(180,140,80,0.25)';
    for (var k = 0; k < 40; k++) ctx.fillRect((k * 97) % W, GROUND + 10 + (k * 37) % 55, 3, 2);
    // 네트
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(NETX - 3, NETTOP, 6, GROUND - NETTOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1;
    for (var y = NETTOP + 10; y < GROUND - 60; y += 12) { ctx.beginPath(); ctx.moveTo(NETX - NETHW, y); ctx.lineTo(NETX + NETHW, y); ctx.stroke(); }
    ctx.fillStyle = '#fff'; rrect(ctx, NETX - NETHW - 2, NETTOP - 6, NETHW * 2 + 4, 10, 4); ctx.fill();
    // 착지 표시
    if (s.pointT > 0) { ctx.fillStyle = 'rgba(255,80,60,' + Math.min(1, s.pointT) * 0.7 + ')'; ctx.beginPath(); ctx.ellipse(s.landX, GROUND + 3, 30 + (1.1 - s.pointT) * 50, 9, 0, 0, 7); ctx.fill(); }
    var b = s.ball;
    // 공이 화면 위로 나가면 화살표
    if (b.y < -BR) { ctx.fillStyle = '#ff6b3d'; ctx.beginPath(); ctx.moveTo(b.x, 8); ctx.lineTo(b.x - 10, 24); ctx.lineTo(b.x + 10, 24); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(b.x, GROUND + 4, BR * clamp(1 - (GROUND - b.y) / 700, 0.3, 1), 6, 0, 0, 7); ctx.fill();
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p];
      if (o.dive > 0 || o.lie > 0) {
        ctx.save(); ctx.translate(o.x, o.y + PR * 0.45); ctx.rotate(o.diveDir * 1.35);
        drawChar(ctx, p, 0, 0, PR * 0.92, { face: o.diveDir, noShadow: true, mouth: 'o' }); ctx.restore();
      } else {
        var sq = o.air ? (o.vy < 0 ? -0.18 : 0.05) : (o.win > 0 ? Math.abs(Math.sin(s.t * 14)) * 0.2 : 0);
        drawChar(ctx, p, o.x, o.y, PR, { face: o.face, squash: sq, mouth: o.power > 0 ? 'o' : null });
        if (o.power > 0 && o.air) {
          ctx.strokeStyle = 'rgba(255,230,90,0.95)'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(o.x, o.y - 4, PR + 12, -Math.PI * 0.9, Math.PI * 0.1); ctx.stroke();
        }
      }
      if (o.win > 0) o.win -= 0;
    }
    // 공 꼬리
    if (b.power || Math.abs(b.vx) > 700) {
      for (var t = 0; t < s.trail.length; t++) { ctx.fillStyle = 'rgba(255,' + (b.power ? 120 : 200) + ',40,' + (t / s.trail.length * 0.55) + ')'; ctx.beginPath(); ctx.arc(s.trail[t][0], s.trail[t][1], BR * t / s.trail.length, 0, 7); ctx.fill(); }
    }
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.spin);
    var cols = ['#ffffff', '#ff8a1a', '#ffffff', '#3cb4e6', '#ffffff', '#ffd23f'];
    for (var c = 0; c < 6; c++) { ctx.fillStyle = cols[c]; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, BR, c * Math.PI / 3, (c + 1) * Math.PI / 3); ctx.fill(); }
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, BR, 0, 7); ctx.stroke();
    ctx.restore();
    if (s.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + s.flash * 1.2 + ')'; ctx.fillRect(0, 0, W, H); }
  }
  function render(ctx, s, view) {
    ctx.save();
    if (s.shake > 0) ctx.translate(Math.sin(s.t * 90) * 5 * s.shake / 0.15, 0);
    if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    drawWorld(ctx, s);
    ctx.restore();
    scoreHud(ctx, view, s.sc[0], s.sc[1], GOAL + '점 먼저');
    if (s.wait > 0 && s.sc[0] + s.sc[1] === 0 && s.over < -1) banner(ctx, '배구 대결', '공중에서 강타! 방향을 함께 누르면 높게·세게·아래로');
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  // 공이 앞으로 어디로 가는지 (선수는 빼고) 미리 굴려 봄
  function future(s, maxT) {
    var b = { x: s.ball.x, y: s.ball.y, vx: s.ball.vx, vy: s.ball.vy, spin: 0 }, out = [], dt = 1 / 60;
    if (s.wait > 0) { b.vx = 0; b.vy = 0; }
    for (var t = 0; t < maxT; t += dt) {
      for (var i = 0; i < 3; i++) stepBall(b, dt / 3);
      out.push({ x: b.x, y: b.y, vy: b.vy, t: t + dt });
      if (b.y + BR >= GROUND) break;
    }
    return out;
  }
  function ai(s, p, mem) {
    var o = s.pl[p], f = fwd(p), inp = emptyInput();
    mem.an = mem.an || 0; mem.bn = mem.bn || 0; inp.an = mem.an; inp.bn = mem.bn;
    if (s.pointT > 0 || s.over > -2) return inp;
    var lvl = mem.lvl || 1;
    var path = future(s, 2.5);
    var mine = function (x) { return p ? x > NETX : x < NETX; };
    var hitY = o.y - 12; // 서서 공이 머리에 닿는 높이
    // 1) 내 쪽에서 머리 높이로 내려오는 지점
    var recv = null;
    for (var i = 0; i < path.length; i++) { var q = path[i]; if (q.vy > 0 && q.y >= hitY - PR && mine(q.x)) { recv = q; break; } }
    if (!recv) for (var j = 0; j < path.length; j++) if (mine(path[j].x) && path[j].y + BR >= GROUND - 2) { recv = path[j]; break; }
    // 랠리마다 바뀌는 습관 (맞히는 위치)
    if (mem.rally !== s.rally || mem.off === undefined) {
      mem.rally = s.rally; mem.off = 26 + rnd({ seed: (s.t * 1000) | 0 }) * 22; mem.style = rnd({ seed: (s.t * 733) | 0 });
      // 사람처럼 실수: 강타는 읽기 어렵게
      var es = 1.3 - lvl * 0.5, fast = s.ball.power || Math.abs(s.ball.vx) > 800;
      mem.err = (rnd({ seed: (s.t * 2027) | 0 }) - 0.5) * 2 * (fast ? 160 : 22) * es;
    }
    var tx, aggressive = mem.style < 0.3 + 0.35 * lvl;
    // 공격형이면 점프해서 때릴 높이(머리 위 150 근처)로 지나가는 지점을 먼저 노림
    var spot = null;
    if (aggressive && s.wait <= 0 && !o.air) {
      var apex = o.y - 150;
      for (var a = 0; a < path.length; a++) { var qa = path[a]; if (mine(qa.x) && Math.abs(qa.x - NETX) < 320 && qa.vy > -200 && Math.abs(qa.y - apex) < 40 && qa.t > 0.28) { spot = qa; break; } }
    }
    if (spot) {
      tx = spot.x - f * 14;
    } else if (recv) {
      tx = recv.x - f * mem.off; // 공보다 조금 뒤에 서서 앞으로 보냄
      // 너무 멀면 다이빙
      var dist0 = Math.abs(tx - o.x), reach = P_SPEED * recv.t + 30;
      if (!o.air && o.dive <= 0 && dist0 > reach && dist0 < reach + 260 && recv.t < 0.35 && recv.y > GROUND - 140) { inp.dx = sign(tx - o.x); mem.bn++; inp.bn = mem.bn; return inp; }
    } else tx = p ? W - 150 : 150; // 상대 쪽이면 기본 자리
    tx += mem.err || 0;
    if (s.wait > 0 && s.server === p) tx = s.ball.x - f * (20 + mem.style * 20);
    var d = tx - o.x;
    inp.dx = Math.abs(d) > 6 ? sign(d) : 0;
    // 2) 스파이크: 점프해서 공중에서 만나는 지점이 있으면 뛴다
    if (!o.air && o.dive <= 0 && o.lie <= 0 && mine(s.ball.x) && s.wait <= 0) {
      for (var k = 8; k < Math.min(path.length, 40); k += 2) {
        var q2 = path[k], t2 = q2.t, jy = o.y - (P_JUMP * t2 - 0.5 * P_GRAV * t2 * t2) - 6;
        var nearNet = Math.abs(q2.x - NETX) < 300;
        if (mine(q2.x) && Math.abs(q2.x - (o.x + inp.dx * P_SPEED * t2)) < 55 && Math.abs(q2.y - jy) < 40 && q2.y < NETTOP + 20 && aggressive && nearNet) { mem.an++; inp.an = mem.an; mem.spike = true; break; }
      }
    }
    // 공중에서 공이 가까우면 강타 (방향 섞기)
    if (o.air && o.power <= 0 && (mem.spike || mem.style > 0.5)) {
      var bdx = s.ball.x - o.x, bdy = s.ball.y - (o.y - 4);
      if (Math.sqrt(bdx * bdx + bdy * bdy) < HIT_R + 40 && mine(s.ball.x)) {
        mem.bn++; inp.bn = mem.bn; mem.spike = false;
        var r = rnd({ seed: (s.t * 4441) | 0 });
        inp.dy = r < 0.45 ? 1 : r < 0.6 ? -1 : 0;
        inp.dx = r > 0.3 ? f : 0;
      }
    }
    if (!o.air) mem.spike = false;
    return inp;
  }

  GAMES.push({
    id: 'volley', name: '배구 대결', sub: '협재 해변에서 한 판', color: '#2bb3c9',
    controls: 'stick', mirror: true, labels: { a: '점프', b: '강타' },
    help: '좌우로 움직이고, 점프(또는 위로 밀기)! 공중에서 강타를 누르면 스파이크예요. 강타와 함께 앞으로 밀면 더 세게, 아래로 밀면 내리꽂고, 위로 밀면 높게 넘겨요. 땅에서 좌우를 밀며 강타를 누르면 몸을 날려 받아요. 11점 먼저 내면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
