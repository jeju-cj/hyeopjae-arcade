'use strict';
// 20. 귤 포격전 — 언덕 위 대포로 번갈아 쏘는 턴제 포격 (포트리스·웜즈 같은 놀이)
// 원작에서 배운 점(포격 게임들): 한 사람씩 차례로 각도와 힘을 정해 쏘고, 바람이 매번 바뀌어 탄이 휘어짐.
// 맞은 자리는 땅이 파여 지형이 계속 바뀜. 밀려나 바다에 빠지면 끝. 무기마다 쓰는 맛이 다름.
// 지난번에 쏜 힘을 게이지에 표시해 줘서 "조금 더 세게"를 맞춰 가는 재미. 차례 시간이 있어 늘어지지 않음.
// 더한 재미: 통통 튀는 시한폭탄, 세 갈래탄, 한 판에 한 번 귤 폭격, 낙하산 구급상자,
// 열여섯 번째 차례부터 바닷물이 차오름, 끝내는 한 방은 슬로 모션, 맞으면 숫자가 톡 튀어 오름.
(function () {
  var COL = 4, NC = W / COL, SEA0 = 500, GRAV = 400, VMIN = 140, VMAX = 720, CHG = 1.5, TURN = 20, WINDK = 14, FUEL = 2.4, SD = 16;
  var WP = [
    { name: '귤탄', r: 36, dmg: 32, ammo: -1 },
    { name: '세 갈래', r: 24, dmg: 16, ammo: 3 },
    { name: '통통 폭탄', r: 44, dmg: 40, ammo: 2 },
    { name: '귤 폭격', r: 26, dmg: 15, ammo: 1 }
  ];
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', ph: 'intro', phT: 0, turn: 0, tn: 0, timer: TURN, wind: 0, sea: SEA0, shots: [], fx: [], parts: [], nums: [], crate: null, slow: 0, start: 2.2, note: null };
    // 땅: 사인 물결 여러 개 + 가운데 언덕, 양 끝은 바다로 떨어지는 절벽
    var a = rnd(s) * 6, b = rnd(s) * 6, c = rnd(s) * 6, mid = 0.5 + rnd(s) * 0.9, hgt = [];
    for (var i = 0; i < NC; i++) {
      var x = i * COL, y = 340 + Math.sin(x * 0.006 + a) * 55 + Math.sin(x * 0.017 + b) * 26 + Math.sin(x * 0.043 + c) * 8;
      y -= 120 * mid * Math.exp(-Math.pow((x - W / 2) / 140, 2));
      if (i < 8 || i > NC - 9) y = Math.max(y, SEA0 + 30 - Math.min(i, NC - 1 - i) * 2); // 끝 절벽
      hgt.push(Math.round(clamp(y, 150, 470)));
    }
    s.hgt = hgt;
    var sx = [130 + Math.round(rnd(s) * 30), W - 130 - Math.round(rnd(s) * 30)];
    sx.forEach(function (x) { flatten(s, x, 22); });
    s.pl = [0, 1].map(function (p) {
      var ws = {}; WP.forEach(function (w, k) { ws[k] = w.ammo; });
      return { x: sx[p], y: ground(s, sx[p]), vx: 0, vy: 0, hp: 100, ang: 45, chg: 0, armed: false, fuel: FUEL, face: p ? -1 : 1, wp: 0, ammo: ws, last: -1, air: false, shake: 0 };
    });
    s.wind = Math.round((rnd(s) - 0.5) * 6);
    s.turn = rnd(s) < 0.5 ? 0 : 1; // 먼저 쏘는 쪽은 제비뽑기
    return s;
  }
  function flatten(s, x, r) {
    var i0 = Math.max(0, Math.floor((x - r) / COL)), i1 = Math.min(NC - 1, Math.floor((x + r) / COL)), sum = 0;
    for (var i = i0; i <= i1; i++) sum += s.hgt[i];
    var avg = Math.round(sum / (i1 - i0 + 1)); for (var j = i0; j <= i1; j++) s.hgt[j] = avg;
  }
  function ground(s, x) { var i = Math.floor(x / COL); if (i < 0 || i >= NC) return H + 200; return s.hgt[i]; }
  function carve(s, x, y, r) {
    var i0 = Math.max(0, Math.floor((x - r) / COL)), i1 = Math.min(NC - 1, Math.floor((x + r) / COL));
    for (var i = i0; i <= i1; i++) { var cx = i * COL + COL / 2 - x, hh = Math.sqrt(Math.max(0, r * r - cx * cx)); if (s.hgt[i] < y + hh) s.hgt[i] = Math.min(H + 60, Math.round(Math.max(s.hgt[i], y + hh))); }
  }
  // ---------- 쏘기 ----------
  function fire(s, p) {
    var o = s.pl[p], w = o.wp, pw = clamp(o.chg, 0.04, 1), v = VMIN + pw * (VMAX - VMIN), rad = o.ang * Math.PI / 180;
    var bx = o.x + Math.cos(rad) * 26 * o.face, by = o.y - 16 - Math.sin(rad) * 26;
    var dirs = w === 1 ? [-5, 0, 5] : [0];
    dirs.forEach(function (d) { var r2 = (o.ang + d) * Math.PI / 180; s.shots.push({ x: bx, y: by, vx: Math.cos(r2) * v * o.face, vy: -Math.sin(r2) * v, w: w, t: 0, by: p, sub: 0 }); });
    if (WP[w].ammo > 0) o.ammo[w]--;
    o.last = pw; o.chg = 0; o.armed = false;
    s.ph = 'fly'; s.phT = 0;
    s.fx.push({ k: 'muzzle', x: bx, y: by, t: 0.25, a: rad, f: o.face });
    o.recoil = 0.18;
    ev(s, 'cannon');
  }
  function explode(s, x, y, r, dmg, by) {
    carve(s, x, y, r);
    s.fx.push({ k: 'boom', x: x, y: y, r: r, t: 0.55 });
    for (var i = 0; i < Math.min(16, 8 + r / 4); i++) {
      var a = rnd(s) * Math.PI * 2, sp = 120 + rnd(s) * 260;
      if (s.parts.length < 70) s.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140, t: 0.8 + rnd(s) * 0.6, c: i % 3 });
    }
    impact(s, x, y, r / 24, '#ffd24a');
    var lethal = false;
    s.pl.forEach(function (o, p) {
      if (o.hp <= 0) return;
      var dx = o.x - x, dy = o.y - 12 - y, d = Math.sqrt(dx * dx + dy * dy) || 1, R = r + 16;
      if (d >= R) return;
      var k = 1 - d / R, hit = Math.max(3, Math.round(dmg * (0.35 + k * 0.65)));
      o.hp = Math.max(0, o.hp - hit); o.shake = 0.4;
      o.vx = clamp(o.vx + dx / d * 150 * k + (dx >= 0 ? 20 : -20), -190, 190); o.vy = Math.max(-300, Math.min(o.vy, -(70 + 170 * k))); o.y -= 3; o.air = true;
      s.nums.push({ x: o.x, y: o.y - 50, t: 1.2, v: '-' + hit, c: p === by ? '#ffb0a0' : '#ff5a5a', big: hit >= 30 });
      if (hit >= 30) s.nums.push({ x: o.x, y: o.y - 78, t: 1.2, v: '치명타!', c: '#ffe08a' });
      if (o.hp <= 0) lethal = true;
    });
    if (s.crate && Math.abs(s.crate.x - x) < r + 12 && Math.abs(s.crate.y - y) < r + 12) { s.fx.push({ k: 'boom', x: s.crate.x, y: s.crate.y, r: 18, t: 0.4 }); s.crate = null; }
    if (lethal) { s.slow = 1.1; ev(s, 'goal'); } else ev(s, r >= 40 ? 'tetra' : 'boom');
  }
  function stepShots(s, dt) {
    for (var n = s.shots.length - 1; n >= 0; n--) {
      var sh = s.shots[n], gone = false, wd = WP[sh.w];
      for (var k = 0; k < 4 && !gone; k++) {
        var h = dt / 4;
        if (sh.w !== 2) sh.vx += s.wind * WINDK * h;
        sh.vy += GRAV * h; sh.x += sh.vx * h; sh.y += sh.vy * h; sh.t += h;
        if (sh.w === 2 && sh.t > 2.6) { explode(s, sh.x, sh.y, wd.r, wd.dmg, sh.by); gone = true; break; }
        // 사람에 맞음 (쏜 직후 내 대포는 빼고)
        for (var p = 0; p < 2; p++) { var o = s.pl[p]; if (o.hp > 0 && !(p === sh.by && sh.t < 0.25) && Math.abs(sh.x - o.x) < 16 && Math.abs(sh.y - (o.y - 14)) < 18) { if (sh.w === 3 && !sh.sub) rain(s, sh); else explode(s, sh.x, sh.y, sh.sub ? WP[3].r : wd.r, sh.sub ? WP[3].dmg : wd.dmg, sh.by); gone = true; break; } }
        if (gone) break;
        if (s.crate && Math.abs(sh.x - s.crate.x) < 14 && Math.abs(sh.y - s.crate.y) < 14) { explode(s, sh.x, sh.y, wd.r, wd.dmg, sh.by); gone = true; break; }
        var gy = ground(s, sh.x);
        if (sh.y >= gy && sh.x >= 0 && sh.x < W) {
          if (sh.w === 2) { // 통통: 튕겨 나감
            var sl = (ground(s, sh.x + 6) - ground(s, sh.x - 6)) / 12, nx = sl, ny = -1, nl = Math.sqrt(nx * nx + ny * ny); nx /= nl; ny /= nl;
            var dot = sh.vx * nx + sh.vy * ny; sh.vx = (sh.vx - 2 * dot * nx) * 0.62; sh.vy = (sh.vy - 2 * dot * ny) * 0.5; sh.y = gy - 1;
            if (Math.abs(dot) > 60) { ev(s, 'puck'); s.fx.push({ k: 'dust', x: sh.x, y: gy, t: 0.3 }); }
          } else if (sh.w === 3 && !sh.sub) { rain(s, sh); gone = true; } else { explode(s, sh.x, Math.min(sh.y, gy + 4), sh.sub ? WP[3].r : wd.r, sh.sub ? WP[3].dmg : wd.dmg, sh.by); gone = true; }
        } else if (sh.y > s.sea) { s.fx.push({ k: 'splash', x: sh.x, y: s.sea, t: 0.6 }); ev(s, 'splat'); gone = true; }
        else if (sh.x < -260 || sh.x > W + 260 || sh.y > H + 40) gone = true;
      }
      if (gone) s.shots.splice(n, 1);
      else if (Math.floor(sh.t * 30) !== Math.floor((sh.t - dt) * 30) && s.fx.length < 60) s.fx.push({ k: 'smoke', x: sh.x, y: sh.y, t: 0.5 });
    }
  }
  function rain(s, sh) { // 귤 폭격: 떨어진 자리 하늘에서 귤 5개가 쏟아짐
    s.fx.push({ k: 'flare', x: sh.x, y: Math.min(sh.y, ground(s, sh.x)), t: 0.8 });
    for (var i = 0; i < 5; i++) s.shots.push({ x: sh.x + (i - 2) * 34 + (rnd(s) - 0.5) * 16, y: -40 - i * 50, vx: (rnd(s) - 0.5) * 30, vy: 120, w: 3, t: 0.3, by: sh.by, sub: 1 });
    ev(s, 'power');
  }
  // ---------- 사람 (떨어짐·밀림·바다) ----------
  function stepBodies(s, dt) {
    s.pl.forEach(function (o, p) {
      if (o.hp <= 0 && o.sunk) return;
      o.shake = Math.max(0, o.shake - dt); o.recoil = Math.max(0, (o.recoil || 0) - dt);
      var gy = ground(s, o.x);
      if (o.air || o.y < gy - 0.5) {
        o.air = true; o.vy += GRAV * dt; o.vx *= 1 - 0.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt;
        gy = ground(s, o.x);
        if (o.y >= gy && o.vy >= 0) {
          var fall = o.vy; o.y = gy; o.vy = 0; o.vx *= 0.3; o.air = Math.abs(o.vx) > 20;
          if (fall > 430 && o.hp > 0) { var fd = Math.round((fall - 430) * 0.06); if (fd > 0) { o.hp = Math.max(0, o.hp - fd); s.nums.push({ x: o.x, y: o.y - 50, t: 1, v: '-' + fd, c: '#ffb0a0' }); } }
          s.fx.push({ k: 'dust', x: o.x, y: gy, t: 0.3 }); if (fall > 200) ev(s, 'drop');
        }
      } else { o.y = gy; o.vx = 0; }
      if (o.y > s.sea + 6 && !o.sunk) { o.sunk = true; o.hp = 0; s.fx.push({ k: 'splash', x: o.x, y: s.sea, t: 0.9, big: 1 }); s.nums.push({ x: o.x, y: s.sea - 40, t: 1.4, v: '풍덩!', c: '#9fe0ff', big: true }); ev(s, 'splat'); ev(s, 'lose'); }
    });
  }
  function nextTurn(s) {
    s.turn = 1 - s.turn; s.tn++; s.ph = 'aim'; s.phT = 0; s.timer = TURN;
    s.wind = Math.round((rnd(s) - 0.5) * (8 + Math.min(4, s.tn / 4)));
    var o = s.pl[s.turn]; o.fuel = FUEL; o.chg = 0; o.armed = false;
    o.face = s.pl[1 - s.turn].x > o.x ? 1 : -1;
    s.note = null;
    if (s.tn >= SD) { s.sea -= 14; s.note = { txt: s.tn === SD ? '바닷물이 차오르기 시작해요!' : '바닷물이 또 올라와요', t: 1.6 }; ev(s, 'garbage'); }
    if (!s.crate && s.tn % 4 === 3) { s.crate = { x: 140 + rnd(s) * (W - 280), y: -30, land: false }; }
  }
  function step(s, inp) {
    s.t += DT;
    var pb = [pressed(s, 0, inp[0], 'b'), pressed(s, 1, inp[1], 'b')];
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    var sdt = s.slow > 0 ? DT * 0.3 : DT; s.slow = Math.max(0, s.slow - DT);
    s.fx.forEach(function (f) { f.t -= sdt; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    s.nums.forEach(function (f) { f.t -= DT; f.y -= 34 * DT; }); s.nums = s.nums.filter(function (f) { return f.t > 0; });
    s.parts.forEach(function (q) { q.vy += GRAV * sdt; q.x += q.vx * sdt; q.y += q.vy * sdt; q.t -= sdt; if (q.y > ground(s, q.x) && q.vy > 0) { q.vy *= -0.3; q.vx *= 0.5; q.y = ground(s, q.x); } });
    s.parts = s.parts.filter(function (q) { return q.t > 0; });
    if (s.note) { s.note.t -= DT; if (s.note.t <= 0) s.note = null; }
    stepBodies(s, sdt);
    if (s.crate) { // 낙하산 구급상자
      var cr = s.crate, cg = ground(s, cr.x);
      if (!cr.land) { cr.y += 70 * sdt; if (cr.y >= cg) { cr.y = cg; cr.land = true; ev(s, 'drop'); } } else cr.y = cg;
      if (cr.y > s.sea) s.crate = null;
      else if (cr.land) s.pl.forEach(function (o, p) { if (s.crate && o.hp > 0 && Math.abs(o.x - cr.x) < 20 && Math.abs(o.y - cr.y) < 24) { o.hp = Math.min(100, o.hp + 25); s.nums.push({ x: o.x, y: o.y - 50, t: 1.2, v: '+25', c: '#7aff8a', big: true }); s.crate = null; ev(s, 'item'); impact(s, o.x, o.y - 14, 1, '#7aff8a'); } });
    }
    if (s.start > 0) { s.start -= DT; if (s.start <= 0) { s.ph = 'aim'; s.timer = TURN; s.pl[s.turn].armed = false; } return; }
    s.phT += DT;
    var p = s.turn, o = s.pl[p], i = inp[p];
    if (s.ph === 'aim') {
      s.timer -= DT;
      if (!i.a) o.armed = true; // 지난번에 누른 채로 넘어온 것은 무시
      if (!o.air && o.hp > 0) {
        var dx = clamp(i.dx || 0, -1, 1), dy = clamp(i.dy || 0, -1, 1);
        if (Math.abs(dy) > 0.3 && Math.abs(dy) >= Math.abs(dx) * 0.8) o.ang = clamp(o.ang - dy * 50 * DT, 0, 88);
        else if (Math.abs(dx) > 0.3 && o.chg <= 0) {
          o.face = dx > 0 ? 1 : -1;
          if (o.fuel > 0) {
            var nx = clamp(o.x + o.face * 62 * DT, 12, W - 12), ng = ground(s, nx);
            if (ng > o.y - 7) { o.x = nx; o.y = Math.min(ng, o.y + 9); if (ng > o.y) o.air = true; o.fuel = Math.max(0, o.fuel - DT); o.walk = (o.walk || 0) + DT; }
          }
        }
        if (pb[p]) { // 무기 바꾸기
          for (var k = 1; k <= WP.length; k++) { var w = (o.wp + k) % WP.length; if (WP[w].ammo < 0 || o.ammo[w] > 0) { o.wp = w; break; } }
          ev(s, 'btn2');
        }
        if (o.armed && i.a) { var before = o.chg; o.chg = Math.min(1, o.chg + DT / CHG); if (Math.floor(o.chg * 10) !== Math.floor(before * 10)) ev(s, 'tick'); if (o.chg >= 1) fire(s, p); }
        else if (o.chg > 0) fire(s, p);
      }
      if (s.ph === 'aim' && s.timer <= 0) { s.note = { txt: '시간 초과!', t: 1.1 }; s.ph = 'settle'; s.phT = 0; o.chg = 0; }
    } else if (s.ph === 'fly') {
      stepShots(s, sdt);
      if (!s.shots.length) { s.ph = 'settle'; s.phT = 0; }
    } else if (s.ph === 'settle') {
      var still = s.pl.every(function (q) { return !q.air || q.sunk; });
      if (still && s.phT > 1.0 && s.slow <= 0) {
        var dead = s.pl.map(function (q) { return q.hp <= 0; });
        if (dead[0] || dead[1]) {
          s.over = dead[0] && dead[1] ? -1 : dead[0] ? 1 : 0;
          s.msg = s.over < 0 ? '둘 다 쓰러졌어요!' : CHAR[s.over].name + ' 승리!'; ev(s, 'win');
        } else nextTurn(s);
      }
    }
  }
  function result(s) { return s.over > -2 && s.overT > 2.2 ? (s.over < 0 ? { winner: -1, label: '무승부' } : { winner: s.over }) : null; }

  // ---------- 그리기 ----------
  function hash(n) { var x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); }
  var BG = null;
  function sky(ctx) {
    if (!BG) {
      BG = typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null;
      if (BG) {
        BG.width = W; BG.height = H; var c = BG.getContext('2d');
        var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3b4f9a'); g.addColorStop(0.45, '#c9779a'); g.addColorStop(0.75, '#ffb27a'); g.addColorStop(1, '#ffd49a');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        var sg = c.createRadialGradient(700, 300, 10, 700, 300, 140); sg.addColorStop(0, 'rgba(255,250,220,1)'); sg.addColorStop(0.25, 'rgba(255,220,150,0.8)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
        c.fillStyle = sg; c.fillRect(500, 120, 400, 380);
        // 먼 한라산 실루엣
        c.fillStyle = 'rgba(90,70,120,0.55)'; c.beginPath(); c.moveTo(0, 360); c.quadraticCurveTo(250, 340, 420, 250); c.quadraticCurveTo(480, 226, 540, 250); c.quadraticCurveTo(720, 340, W, 350); c.lineTo(W, H); c.lineTo(0, H); c.fill();
        c.fillStyle = 'rgba(120,80,130,0.5)'; c.beginPath(); c.moveTo(0, 400); for (var x = 0; x <= W; x += 40) c.lineTo(x, 390 - Math.sin(x * 0.02) * 14 - Math.sin(x * 0.05) * 8); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      }
    }
    if (BG) ctx.drawImage(BG, 0, 0); else { ctx.fillStyle = '#c9779a'; ctx.fillRect(0, 0, W, H); }
  }
  function clouds(ctx, s) {
    for (var k = 0; k < 6; k++) {
      var x = ((hash(k) * W + s.t * (8 + s.wind * 6) * (0.6 + hash(k + 9))) % (W + 240) + W + 240) % (W + 240) - 120, y = 50 + hash(k + 3) * 150, w = 70 + hash(k + 5) * 80;
      ctx.fillStyle = 'rgba(255,240,240,0.55)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x - w * 0.3, y - w * 0.12, w * 0.4, w * 0.2, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + w * 0.25, y - w * 0.15, w * 0.35, w * 0.22, 0, 0, 7); ctx.fill();
    }
  }
  function land(ctx, s) {
    var hg = s.hgt;
    ctx.beginPath(); ctx.moveTo(0, H + 10);
    for (var i = 0; i < NC; i++) { ctx.lineTo(i * COL, hg[i]); ctx.lineTo(i * COL + COL, hg[i]); }
    ctx.lineTo(W, H + 10); ctx.closePath();
    var g = ctx.createLinearGradient(0, 180, 0, H); g.addColorStop(0, '#a8703a'); g.addColorStop(0.5, '#7a4a26'); g.addColorStop(1, '#4a2c18');
    ctx.fillStyle = g; ctx.fill();
    // 흙 속 돌·지층
    ctx.save(); ctx.clip();
    for (var j = 0; j < 140; j++) { var px = hash(j * 3.1) * W, py = 200 + hash(j * 7.7) * 340; ctx.fillStyle = j % 3 ? 'rgba(60,35,15,0.35)' : 'rgba(200,150,100,0.3)'; ctx.beginPath(); ctx.ellipse(px, py, 3 + hash(j) * 5, 2 + hash(j + 1) * 3, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,220,160,0.12)'; ctx.lineWidth = 6; for (var l = 0; l < 4; l++) { ctx.beginPath(); for (var x = 0; x <= W; x += 30) ctx.lineTo(x, 330 + l * 45 + Math.sin(x * 0.01 + l) * 12); ctx.stroke(); }
    ctx.restore();
    // 풀 (위가 하늘에 닿은 곳만)
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#4a9a3a'; ctx.lineWidth = 8; ctx.beginPath();
    for (var i2 = 0; i2 < NC; i2++) { var y2 = hg[i2] + 3; if (i2 === 0) ctx.moveTo(0, y2); ctx.lineTo(i2 * COL + COL / 2, y2); }
    ctx.stroke();
    ctx.strokeStyle = '#8ad86a'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (var i3 = 0; i3 < NC; i3++) { var y3 = hg[i3]; if (i3 === 0) ctx.moveTo(0, y3); ctx.lineTo(i3 * COL + COL / 2, y3); }
    ctx.stroke();
    for (var t = 0; t < NC; t += 3) { if (hash(t + 77) < 0.5) { ctx.fillStyle = hash(t) < 0.5 ? '#ffd24a' : '#ff9a1f'; ctx.beginPath(); ctx.arc(t * COL + 2, hg[t] - 2, 2.2, 0, 7); ctx.fill(); } }
  }
  function sea(ctx, s) {
    var g = ctx.createLinearGradient(0, s.sea, 0, H); g.addColorStop(0, 'rgba(40,130,190,0.92)'); g.addColorStop(1, 'rgba(15,50,100,0.97)');
    ctx.fillStyle = g; ctx.fillRect(0, s.sea, W, H - s.sea + 20);
    ctx.strokeStyle = 'rgba(200,240,255,0.7)'; ctx.lineWidth = 2;
    for (var r = 0; r < 3; r++) { ctx.beginPath(); for (var x = 0; x <= W; x += 12) { var y = s.sea + r * 14 + Math.sin(x * 0.04 + s.t * (2 + r) + r) * 3; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.globalAlpha = 1 - r * 0.3; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function cannon(ctx, s, p, view) {
    var o = s.pl[p]; if (o.sunk) return;
    var C = CHAR[p], sx = o.shake > 0 ? Math.sin(s.t * 80) * 3 * o.shake / 0.4 : 0, x = o.x + sx, y = o.y, f = o.face, rad = o.ang * Math.PI / 180, rc = (o.recoil || 0) / 0.18;
    ctx.save(); ctx.translate(x, y);
    var sl = (ground(s, o.x + 10) - ground(s, o.x - 10)) / 20; if (!o.air) ctx.rotate(Math.atan(sl) * 0.6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 2, 22, 4, 0, 0, 7); ctx.fill();
    // 포신
    ctx.save(); ctx.translate(0, -16); ctx.scale(f, 1); ctx.rotate(-rad);
    ctx.fillStyle = '#3a3a48'; rrect(ctx, -4 - rc * 6, -5, 32, 10, 4); ctx.fill(); ctx.fillStyle = '#5a5a6a'; ctx.fillRect(-2 - rc * 6, -4, 28, 3);
    ctx.fillStyle = '#2a2a34'; ctx.fillRect(24 - rc * 6, -6, 6, 12);
    ctx.restore();
    // 몸통 수레
    ctx.fillStyle = C.dark; rrect(ctx, -20, -18, 40, 14, 5); ctx.fill();
    ctx.fillStyle = C.color; rrect(ctx, -20, -20, 40, 11, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-16, -18, 30, 2);
    var wr = (o.walk || 0) * 8;
    [-12, 12].forEach(function (wx) { ctx.fillStyle = '#2a2a34'; ctx.beginPath(); ctx.arc(wx, -4, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#8a8a9a'; ctx.beginPath(); ctx.arc(wx, -4, 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a8a9a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wx + Math.cos(wr) * 6, -4 + Math.sin(wr) * 6); ctx.lineTo(wx - Math.cos(wr) * 6, -4 - Math.sin(wr) * 6); ctx.stroke(); });
    ctx.restore();
    drawChar(ctx, p, x - f * 4, y - 36, 15, { face: f, anim: s.over === p ? 'win' : o.hp <= 0 ? 'hurt' : o.shake > 0 ? 'hurt' : 'idle', t: s.t, phase: p * 0.4, noShadow: true });
    // 체력 막대
    var bw = 44, hx = x - bw / 2, hy = y - 66;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rrect(ctx, hx - 2, hy - 2, bw + 4, 9, 4); ctx.fill();
    ctx.fillStyle = o.hp > 50 ? '#5cd65c' : o.hp > 25 ? '#ffc040' : '#ff4a4a'; rrect(ctx, hx, hy, bw * o.hp / 100, 5, 2.5); ctx.fill();
    txt(ctx, String(o.hp), x, hy - 9, 11, '#fff');
  }
  function aimGuide(ctx, s, p) {
    var o = s.pl[p], rad = o.ang * Math.PI / 180, f = o.face, bx = o.x + Math.cos(rad) * 30 * f, by = o.y - 16 - Math.sin(rad) * 30;
    var len = 46 + o.chg * 80;
    for (var d = 0; d < len; d += 10) { var k = d / len; ctx.fillStyle = 'rgba(255,255,255,' + (0.9 - k * 0.6) + ')'; ctx.beginPath(); ctx.arc(bx + Math.cos(rad) * d * f, by - Math.sin(rad) * d, 2.6 - k, 0, 7); ctx.fill(); }
    // 각도 숫자
    txtOutline(ctx, Math.round(o.ang) + '°', bx + Math.cos(rad) * (len + 16) * f, by - Math.sin(rad) * (len + 16), 13, '#fff', '#1a1a2a');
    // 힘 게이지 (지난번 힘 표시)
    var gw = 70, gx = o.x - gw / 2, gy = o.y + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(ctx, gx - 2, gy - 2, gw + 4, 12, 5); ctx.fill();
    var pg = ctx.createLinearGradient(gx, 0, gx + gw, 0); pg.addColorStop(0, '#5cd65c'); pg.addColorStop(0.6, '#ffd24a'); pg.addColorStop(1, '#ff4a3a');
    ctx.fillStyle = pg; rrect(ctx, gx, gy, gw * o.chg, 8, 4); ctx.fill();
    if (o.last >= 0) { ctx.fillStyle = '#fff'; ctx.fillRect(gx + gw * o.last - 1, gy - 4, 3, 16); }
    txt(ctx, '힘', gx - 14, gy + 4, 11, 'rgba(255,255,255,0.9)'); txt(ctx, '연료', gx - 20, gy + 16, 9, 'rgba(160,220,255,0.9)');
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(gx, gy + 13, gw, 3); ctx.fillStyle = '#7ad0ff'; ctx.fillRect(gx, gy + 13, gw * o.fuel / FUEL, 3);
  }
  function render(ctx, s, view) {
    sky(ctx); clouds(ctx, s);
    land(ctx, s);
    // 구급상자
    if (s.crate) {
      var cr = s.crate;
      if (!cr.land) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cr.x - 10, cr.y - 14); ctx.lineTo(cr.x - 20, cr.y - 44); ctx.moveTo(cr.x + 10, cr.y - 14); ctx.lineTo(cr.x + 20, cr.y - 44); ctx.stroke(); ctx.fillStyle = '#ff6a5a'; ctx.beginPath(); ctx.arc(cr.x, cr.y - 44, 24, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cr.x, cr.y - 44, 24, Math.PI * 1.35, Math.PI * 1.65); ctx.lineTo(cr.x, cr.y - 44); ctx.fill(); }
      ctx.fillStyle = '#c89050'; ctx.fillRect(cr.x - 11, cr.y - 20, 22, 20); ctx.strokeStyle = '#7a5020'; ctx.lineWidth = 2; ctx.strokeRect(cr.x - 11, cr.y - 20, 22, 20);
      ctx.fillStyle = '#ff4a4a'; ctx.fillRect(cr.x - 2.5, cr.y - 17, 5, 14); ctx.fillRect(cr.x - 7, cr.y - 12.5, 14, 5);
    }
    for (var p = 0; p < 2; p++) cannon(ctx, s, p, view);
    if (s.ph === 'aim' && s.over < -1) {
      var cp = s.pl[s.turn];
      aimGuide(ctx, s, s.turn);
      var bob = Math.sin(s.t * 6) * 4; ctx.fillStyle = CHAR[s.turn].light; ctx.beginPath(); ctx.moveTo(cp.x - 8, cp.y - 92 + bob); ctx.lineTo(cp.x + 8, cp.y - 92 + bob); ctx.lineTo(cp.x, cp.y - 80 + bob); ctx.fill();
    }
    // 탄
    s.fx.forEach(function (f) { if (f.k === 'smoke') { var k = f.t / 0.5; ctx.fillStyle = 'rgba(240,240,240,' + k * 0.4 + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, 3 + (1 - k) * 7, 0, 7); ctx.fill(); } });
    s.shots.forEach(function (sh) {
      var big = sh.w === 2 ? 9 : sh.sub ? 6 : sh.w === 1 ? 6 : 8;
      if (sh.w === 2) { ctx.fillStyle = '#2a2a34'; ctx.beginPath(); ctx.arc(sh.x, sh.y, big, 0, 7); ctx.fill(); var bl = Math.floor(sh.t * (sh.t > 1.8 ? 14 : 5)) % 2; ctx.fillStyle = bl ? '#ff3a3a' : '#ffd0d0'; ctx.beginPath(); ctx.arc(sh.x, sh.y - big, 3, 0, 7); ctx.fill(); txt(ctx, String(Math.max(0, Math.ceil(2.6 - sh.t))), sh.x, sh.y - big - 12, 12, '#fff'); return; }
      var gl = ctx.createRadialGradient(sh.x, sh.y, 1, sh.x, sh.y, big * 2.2); gl.addColorStop(0, 'rgba(255,230,140,0.8)'); gl.addColorStop(1, 'rgba(255,140,40,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sh.x, sh.y, big * 2.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff9a1f'; ctx.beginPath(); ctx.arc(sh.x, sh.y, big, 0, 7); ctx.fill(); ctx.fillStyle = '#ffc46b'; ctx.beginPath(); ctx.arc(sh.x - big * 0.3, sh.y - big * 0.3, big * 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#3d8a3a'; ctx.fillRect(sh.x - 1.5, sh.y - big - 4, 3, 5);
    });
    // 터짐
    s.fx.forEach(function (f) {
      var k;
      if (f.k === 'boom') {
        k = 1 - f.t / 0.55;
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) * 0.9 + ')'; ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.6 + k * 1.4), 0, 7); ctx.stroke();
        var fg = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r * (0.5 + k * 0.9)); fg.addColorStop(0, 'rgba(255,255,230,' + (1 - k) + ')'); fg.addColorStop(0.4, 'rgba(255,190,60,' + (1 - k) * 0.95 + ')'); fg.addColorStop(0.8, 'rgba(230,80,30,' + (1 - k) * 0.7 + ')'); fg.addColorStop(1, 'rgba(80,40,30,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.5 + k * 0.9), 0, 7); ctx.fill();
        for (var m = 0; m < 5; m++) { var a = m * 1.26 + f.x * 0.01; ctx.fillStyle = 'rgba(70,60,60,' + (1 - k) * 0.5 + ')'; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * f.r * k * 0.9, f.y + Math.sin(a) * f.r * k * 0.6 - k * 30, 6 + k * 12, 0, 7); ctx.fill(); }
      } else if (f.k === 'muzzle') {
        k = f.t / 0.25; ctx.save(); ctx.translate(f.x, f.y); ctx.scale(f.f, 1); ctx.rotate(-f.a);
        ctx.fillStyle = 'rgba(255,230,120,' + k + ')'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(26 * (1.4 - k), 0); ctx.lineTo(0, 8); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,' + k + ')'; ctx.beginPath(); ctx.arc(2, 0, 7 * k + 2, 0, 7); ctx.fill(); ctx.restore();
      } else if (f.k === 'splash') {
        k = 1 - f.t / (f.big ? 0.9 : 0.6); var hh = (f.big ? 70 : 40) * Math.sin(k * Math.PI);
        ctx.fillStyle = 'rgba(200,240,255,' + (1 - k) + ')'; for (var q = -3; q <= 3; q++) { ctx.beginPath(); ctx.ellipse(f.x + q * 7, f.y - hh * (1 - Math.abs(q) * 0.2) / 2, 3, hh * (1 - Math.abs(q) * 0.2) / 2, 0, 0, 7); ctx.fill(); }
      } else if (f.k === 'dust') { k = f.t / 0.3; ctx.fillStyle = 'rgba(200,170,130,' + k * 0.6 + ')'; ctx.beginPath(); ctx.ellipse(f.x, f.y - 2, 26 * (1.4 - k), 5, 0, 0, 7); ctx.fill(); }
      else if (f.k === 'flare') { k = f.t / 0.8; ctx.strokeStyle = 'rgba(255,80,80,' + k + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x, f.y - 300 * (1 - k)); ctx.stroke(); }
    });
    s.parts.forEach(function (q) { ctx.fillStyle = q.c === 0 ? '#5a3a1a' : q.c === 1 ? '#8a5a2a' : '#ffb04a'; ctx.fillRect(Math.round(q.x - 2), Math.round(q.y - 2), q.c === 2 ? 3 : 5, q.c === 2 ? 3 : 5); });
    drawImpacts(ctx, s);
    sea(ctx, s);
    s.nums.forEach(function (n) { var pop = n.t > 1.05 ? 1 + (n.t - 1.05) * 4 : 1; ctx.globalAlpha = Math.min(1, n.t * 2); txtOutline(ctx, n.v, n.x, n.y, (n.big ? 26 : 19) * pop, n.c, '#2a0a0a'); ctx.globalAlpha = 1; });
    if (s.slow > 0) { var lb = Math.min(1, s.slow * 3) * 36; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, lb); ctx.fillRect(0, H - lb, W, lb); }
    hud(ctx, s, view);
  }
  function hud(ctx, s, view) {
    // 양쪽 이름·체력
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], x0 = p ? W - 16 : 16, al = p ? 'right' : 'left', act = s.turn === p && s.ph === 'aim' && s.over < -1;
      ctx.fillStyle = act ? 'rgba(255,220,120,0.28)' : 'rgba(0,0,0,0.3)'; rrect(ctx, p ? W - 196 : 6, 6, 190, 44, 10); ctx.fill();
      txt(ctx, CHAR[p].name + (view.me === p ? ' (나)' : ''), x0, 20, 15, CHAR[p].light, al);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(ctx, p ? W - 186 : 16, 32, 170, 10, 5); ctx.fill();
      ctx.fillStyle = o.hp > 50 ? '#5cd65c' : o.hp > 25 ? '#ffc040' : '#ff4a4a'; rrect(ctx, p ? W - 186 + 170 * (1 - o.hp / 100) : 16, 32, 170 * o.hp / 100, 10, 5); ctx.fill();
      txt(ctx, o.hp + '', p ? W - 192 : 192, 20, 14, '#fff', p ? 'left' : 'right');
    }
    // 바람
    var wx = W / 2, wy = 22;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rrect(ctx, wx - 90, 6, 180, 40, 10); ctx.fill();
    txt(ctx, s.wind === 0 ? '바람 없음' : '바람 ' + Math.abs(s.wind), wx, wy - 2, 13, '#fff');
    if (s.wind) { var len = Math.abs(s.wind) * 9, d = s.wind > 0 ? 1 : -1, ay = wy + 15; ctx.strokeStyle = '#9fe0ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(wx - d * len, ay); ctx.lineTo(wx + d * len, ay); ctx.stroke(); ctx.fillStyle = '#9fe0ff'; ctx.beginPath(); ctx.moveTo(wx + d * (len + 8), ay); ctx.lineTo(wx + d * len, ay - 6); ctx.lineTo(wx + d * len, ay + 6); ctx.fill(); }
    if (s.ph === 'aim' && s.over < -1 && s.start <= 0) {
      var tl = Math.ceil(s.timer); txtOutline(ctx, String(tl), W / 2, 66, tl <= 5 ? 26 : 20, tl <= 5 ? '#ff6a5a' : '#fff', '#1a1a2a');
      // 무기 칸
      var o2 = s.pl[s.turn], bw = 92, bx0 = W / 2 - bw * 2 - 6, by0 = H - 40;
      for (var w = 0; w < WP.length; w++) {
        var cur = o2.wp === w, left = WP[w].ammo < 0 ? '∞' : o2.ammo[w], none = WP[w].ammo >= 0 && o2.ammo[w] <= 0;
        ctx.fillStyle = cur ? 'rgba(255,200,80,0.9)' : 'rgba(0,0,0,' + (none ? 0.2 : 0.4) + ')'; rrect(ctx, bx0 + w * (bw + 4), by0, bw, 30, 8); ctx.fill();
        txt(ctx, WP[w].name + ' ' + left, bx0 + w * (bw + 4) + bw / 2, by0 + 15, 13, cur ? '#2a1a0a' : none ? 'rgba(255,255,255,0.35)' : '#fff');
      }
    }
    if (s.note) txtOutline(ctx, s.note.txt, W / 2, 110, 24, '#ffe08a', '#2a1a0a');
    if (s.ph === 'aim' && s.phT < 1.1 && s.over < -1 && s.start <= 0) txtOutline(ctx, CHAR[s.turn].name + ' 차례!', W / 2, 150, 34 * (s.phT < 0.12 ? 1.3 - s.phT * 2.5 : 1), CHAR[s.turn].light, '#1a1a2a');
    if (s.start > 0 && s.over < -1) banner(ctx, '귤 포격전', '스틱 위아래로 각도, 좌우로 이동 · 발사를 꾹 누르면 힘이 모이고 떼면 쏴요 · 바람을 봐요!');
    if (s.over > -2) banner(ctx, s.msg, s.pl[0].hp + ' : ' + s.pl[1].hp);
  }

  // ---------- 컴퓨터: 쏴 보기를 머릿속으로 여러 번 해 보고 가장 가까운 각도·힘을 고름 ----------
  function simShot(s, p, ang, pw, face, w) {
    var o = s.pl[p], v = VMIN + pw * (VMAX - VMIN), rad = ang * Math.PI / 180;
    var x = o.x + Math.cos(rad) * 26 * face, y = o.y - 16 - Math.sin(rad) * 26, vx = Math.cos(rad) * v * face, vy = -Math.sin(rad) * v, h = DT / 4, tg = s.pl[1 - p];
    for (var k = 0; k < 1800; k++) {
      if (w !== 2) vx += s.wind * WINDK * h;
      vy += GRAV * h; x += vx * h; y += vy * h;
      if (Math.abs(x - tg.x) < 16 && Math.abs(y - (tg.y - 14)) < 18) return { x: x, y: y, hit: true };
      if (x >= 0 && x < W && y >= ground(s, x)) return { x: x, y: y };
      if (y > s.sea || x < -300 || x > W + 300) return { x: x, y: y, lost: true };
    }
    return { x: x, y: y, lost: true };
  }
  function plan(s, p, L) {
    var o = s.pl[p], tg = s.pl[1 - p], face = tg.x > o.x ? 1 : -1, best = null;
    for (var ang = 12; ang <= 82; ang += 2.5) for (var pw = 0.18; pw <= 1.0001; pw += 0.02) {
      var r = simShot(s, p, ang, pw, face, 0);
      var d = r.lost ? 9999 : Math.hypot(r.x - tg.x, r.y - tg.y) - (r.hit ? 20 : 0);
      if (!r.lost && Math.hypot(r.x - o.x, r.y - o.y) < 60) d += 400; // 내 발밑은 피함
      if (!best || d < best.d) best = { ang: ang, pw: pw, d: d, face: face };
    }
    var seed = (s.tn * 131 + p * 17 + s.seed) | 0, w = 0;
    if (L >= 1 && o.ammo[3] > 0 && tg.hp > 45 && best.d < 60 && rnd({ seed: seed + 9 }) < 0.4) w = 3;
    else if (o.ammo[1] > 0 && best.d < 50 && rnd({ seed: seed + 8 }) < [0.3, 0.45, 0.6][L]) w = 1;
    best.w = w;
    // 사람처럼: 처음엔 빗나가다가 쏠수록 맞춰 감 (상대가 움직이면 다시 처음부터)
    var near = o.aimAt != null && Math.abs(o.aimAt - tg.x) < 30 ? (o.tries || 0) : 0;
    o.aimAt = tg.x; o.tries = near + 1;
    var ek = Math.max([0.6, 0.35, 0.2][L], 1 - near * [0.12, 0.22, 0.3][L]);
    best.ang = clamp(best.ang + (rnd({ seed: seed }) - 0.5) * 2 * [15, 7.5, 1.4][L] * ek, 2, 86);
    best.pw = clamp(best.pw + (rnd({ seed: seed + 1 }) - 0.5) * 2 * [0.16, 0.085, 0.014][L] * ek, 0.05, 1);
    return best;
  }
  function ai(s, p, mem) {
    var o = s.pl[p], inp = emptyInput(); mem.bn = mem.bn || 0; inp.bn = mem.bn;
    if (s.over > -2 || s.turn !== p || s.ph !== 'aim' || s.start > 0) { mem.pl = null; mem.hold = false; return inp; }
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    if (s.phT < [1.4, 0.9, 0.6][L]) return inp; // 생각하는 척
    if (!mem.pl || mem.tn !== s.tn) { mem.pl = plan(s, p, L); mem.tn = s.tn; mem.cool = 0; }
    var pl = mem.pl;
    mem.cool = (mem.cool || 0) - DT;
    if (o.wp !== pl.w && o.chg <= 0) { if (mem.cool <= 0) { mem.bn++; inp.bn = mem.bn; mem.cool = 0.25; } return inp; }
    if (o.face !== pl.face && o.chg <= 0) { inp.dx = pl.face * 0.6; return inp; }
    if (Math.abs(o.ang - pl.ang) > 0.8 && o.chg <= 0) { inp.dy = o.ang < pl.ang ? -1 : 1; if (Math.abs(o.ang - pl.ang) < 3) inp.dy *= 0.5; return inp; }
    if (o.chg + DT / CHG < pl.pw) inp.a = true;
    return inp;
  }

  GAMES.push({
    id: 'fort', music: 'march', name: '귤 포격전', sub: '바람 보고 각도·힘 맞춰 쾅!', color: '#c8603a',
    controls: 'stick', mirror: false, labels: { a: '발사(꾹)', b: '무기' }, aiNoDelay: true,
    bands: ['#3b4f9a', '#4a2c18'],
    local: { side: true },
    shakeOn: { boom: 7, tetra: 10, goal: 12 }, calm: ['tick', 'btn2'],
    help: '차례가 오면 스틱 위아래로 대포 각도를, 좌우로 이동해요(연료만큼). 발사를 꾹 누르면 힘이 모이고, 떼는 순간 쏴요. 게이지의 흰 줄은 지난번 힘이라 "조금 더 세게"를 맞추기 좋아요. 바람이 매번 바뀌어 탄이 휘니 위쪽 화살표를 봐요. 무기 버튼으로 바꿔요: 귤탄(무한), 세 갈래(3번), 통통 폭탄(2번, 튕기다 3초 뒤 쾅, 바람 안 탐), 귤 폭격(1번, 떨어진 자리에 귤 5개가 쏟아짐). 맞은 땅은 파이고, 밀려서 바다에 빠지면 끝! 낙하산 구급상자는 밟으면 +25. 열여섯 번째 차례부터는 바닷물이 차올라요. 체력 100을 먼저 다 깎으면 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
