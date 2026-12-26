'use strict';
// 3. 방울 가두기 — 협재 밤바다 방울섬
(function () {
  var T = 30, COLS = 32, ROWS = 18, MH = ROWS * T, TIME = 90, FEVER = 15;
  var MAP = (function () {
    var m = [];
    for (var y = 0; y < ROWS; y++) { var row = []; for (var x = 0; x < COLS; x++) row.push(x === 0 || x === COLS - 1 ? '#' : '.'); m.push(row); }
    for (var x2 = 0; x2 < COLS; x2++) { if (x2 < 14 || x2 > 17) { m[0][x2] = '#'; m[ROWS - 1][x2] = '#'; } }
    function plat(y, a, b) { for (var x = a; x <= b; x++) m[y][x] = '='; }
    plat(14, 3, 10); plat(14, 21, 28);
    plat(11, 1, 5); plat(11, 12, 19); plat(11, 26, 30);
    plat(8, 4, 11); plat(8, 20, 27);
    plat(5, 1, 6); plat(5, 13, 18); plat(5, 25, 30);
    return m.map(function (r) { return r.join(''); });
  })();
  function tile(cx, cy) {
    if (cx < 0 || cx >= COLS) return '#';
    cy = ((cy % ROWS) + ROWS) % ROWS;
    return MAP[cy][cx];
  }
  var PW = 24, PH = 26, EW = 26, EH = 22, BR = 17;

  function create(seed) {
    var s = { seed: seed | 0, t: 0, time: TIME, over: -2, msg: '', sc: [0, 0], bubbles: [], en: [], fx: [], wave: 0, nid: 1, start: 1.5 };
    s.pl = [0, 1].map(function (p) { return { x: p ? 27 * T : 4 * T, y: (ROWS - 2) * T - PH / 2, vx: 0, vy: 0, ground: false, face: p ? -1 : 1, cd: 0, stun: 0, inv: 0, trapped: 0, run: 0 }; });
    spawnWave(s);
    return s;
  }
  function spawnWave(s) {
    s.wave++;
    var n = Math.min(7, 3 + s.wave);
    for (var i = 0; i < n; i++) {
      s.en.push({ id: s.nid++, x: (8 + (i * 17) % 17) * T + T / 2, y: -i * 40 - 20, vx: 0, vy: 0, face: rnd(s) < 0.5 ? -1 : 1, ground: false, jt: 1 + rnd(s) * 2, angry: false });
    }
    s.waveMsg = 1.2;
  }
  // 상자 충돌 (o: 가운데 x,y / w,h)
  function moveBody(o, w, h, dt) {
    var hw = w / 2, hh = h / 2;
    // 가로
    o.x += o.vx * dt;
    var top = Math.floor((o.y - hh + 1) / T), bot = Math.floor((o.y + hh - 1) / T);
    for (var ty = top; ty <= bot; ty++) {
      if (o.vx > 0 && tile(Math.floor((o.x + hw) / T), ty) === '#') { o.x = Math.floor((o.x + hw) / T) * T - hw - 0.01; o.vx = 0; o.hitWall = true; }
      if (o.vx < 0 && tile(Math.floor((o.x - hw) / T), ty) === '#') { o.x = (Math.floor((o.x - hw) / T) + 1) * T + hw + 0.01; o.vx = 0; o.hitWall = true; }
    }
    // 세로
    var prevBottom = o.y + hh;
    o.y += o.vy * dt;
    o.ground = false;
    var left = Math.floor((o.x - hw + 1) / T), right = Math.floor((o.x + hw - 1) / T);
    for (var tx = left; tx <= right; tx++) {
      if (o.vy >= 0) {
        var row = Math.floor((o.y + hh) / T), t = tile(tx, row);
        var rowTop = row * T;
        if (t === '#' || (t === '=' && prevBottom <= rowTop + 2)) { o.y = rowTop - hh; o.vy = 0; o.ground = true; }
      } else {
        var row2 = Math.floor((o.y - hh) / T);
        if (tile(tx, row2) === '#' && row2 >= 0) { o.y = (row2 + 1) * T + hh; o.vy = 0; }
      }
    }
    if (o.y > MH + hh) o.y -= MH + h; else if (o.y < -h * 2) o.y += MH + h;
  }
  function overlap(a, aw, ah, b, bw, bh) { return Math.abs(a.x - b.x) < (aw + bw) / 2 && Math.abs(a.y - b.y) < (ah + bh) / 2; }
  function pointsFx(s, x, y, txtv, who) { s.fx.push({ x: x, y: y, t: 1, s: txtv, who: who }); if (txtv[0] === '+') impact(s, x, y, 0.9, '#9fe0ff'); }

  function step(s, inp) {
    s.t += DT;
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    if (s.waveMsg > 0) s.waveMsg -= DT;
    if (s.start > 0) { s.start -= DT; return; }
    var wasF = s.time > FEVER;
    s.time -= DT;
    if (wasF && s.time <= FEVER) { s.feverMsg = 1.6; ev(s, 'go'); }
    if (s.feverMsg > 0) s.feverMsg -= DT;
    if (s.burst) { s.burst.t -= DT; if (s.burst.t <= 0) s.burst = null; }
    if (s.time <= 0) {
      s.time = 0;
      s.over = s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1;
      s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 승리!'; ev(s, 'win'); return;
    }
    if (s.fruit) for (var fi = s.fruit.length - 1; fi >= 0; fi--) {
      var fr = s.fruit[fi]; fr.t += DT; fr.vy = Math.min(260, fr.vy + 700 * DT);
      var ny = fr.y + fr.vy * DT, ty = Math.floor((ny + 10) / T), tx = Math.floor(fr.x / T);
      if (fr.vy > 0 && ty >= 0 && ty < ROWS && MAP[ty] && (MAP[ty][tx] === '#' || MAP[ty][tx] === '=') && Math.floor((fr.y + 10) / T) < ty) { fr.vy = 0; fr.y = ty * T - 10; } else fr.y = ny;
      if (fr.y > MH) fr.y = MH - 10;
      var gotF = -1; for (var q2 = 0; q2 < 2; q2++) if (dist(s.pl[q2].x, s.pl[q2].y, fr.x, fr.y) < 26) gotF = q2;
      if (gotF >= 0) { var fm = s.time <= FEVER ? 2 : 1; s.sc[gotF] += 200 * fm; pointsFx(s, fr.x, fr.y, '+' + 200 * fm, gotF); ev(s, 'item'); s.fruit.splice(fi, 1); }
      else if (fr.t > 6) s.fruit.splice(fi, 1);
    }
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], i = inp[p];
      var shoot = pressed(s, p, i, 'a'), jumpP = pressed(s, p, i, 'b');
      o.cd = Math.max(0, o.cd - DT); o.inv = Math.max(0, o.inv - DT); o.stun = Math.max(0, o.stun - DT);
      if (o.trapped > 0) {
        o.trapped -= DT + ((shoot || jumpP) ? 0.2 : 0);
        if (o.trapped <= 0) { o.trapped = 0; o.inv = 1; o.vy = -300; ev(s, 'pop'); }
        else { o.vx = 0; o.vy = -45; o.y += o.vy * DT; if (o.y < 2 * T) o.y = 2 * T; continue; }
      }
      var mx = o.stun > 0 ? 0 : (Math.abs(i.dx) > 0.3 ? sign(i.dx) : 0);
      o.vx = mx * 190; if (mx) { o.face = mx; o.run += DT; } else o.run = 0;
      if (jumpP && o.ground && o.stun <= 0) { o.vy = -575; ev(s, 'jump'); }
      o.vy = Math.min(560, o.vy + 1500 * DT);
      moveBody(o, PW, PH, DT);
      if (shoot && o.cd <= 0 && o.stun <= 0) {
        o.cd = 0.32;
        s.bubbles.push({ x: o.x + o.face * 16, y: o.y, vx: o.face * 520, vy: 0, shot: 0.34, life: 7, owner: p, en: null, pl: -1, w: 0 });
        ev(s, 'bubble');
      }
    }
    // 방울
    for (var k = s.bubbles.length - 1; k >= 0; k--) {
      var b = s.bubbles[k], pop = false;
      b.life -= DT; b.w += DT;
      if (b.shot > 0) {
        b.shot -= DT; b.x += b.vx * DT;
        var cx = Math.floor((b.x + sign(b.vx) * BR) / T), cy = Math.floor(b.y / T);
        if (tile(cx, cy) === '#') { b.shot = 0; b.x = clamp(b.x, T + BR, (COLS - 1) * T - BR); }
        if (!b.en && b.pl < 0) {
          for (var e = 0; e < s.en.length; e++) {
            var en = s.en[e];
            if (Math.abs(en.x - b.x) < BR + EW / 2 - 2 && Math.abs(en.y - b.y) < BR + EH / 2 - 2) {
              b.en = { angry: en.angry }; s.en.splice(e, 1); b.shot = 0; b.life = 6.5; ev(s, 'trap'); break;
            }
          }
          var opp = s.pl[1 - b.owner];
          if (!b.en && opp.trapped <= 0 && opp.inv <= 0 && Math.abs(opp.x - b.x) < BR + PW / 2 - 2 && Math.abs(opp.y - b.y) < BR + PH / 2 - 2) {
            b.pl = 1 - b.owner; opp.trapped = 1.8; b.shot = 0; b.life = 1.8; ev(s, 'trap');
          }
        }
      } else {
        // 천장 쪽으로 떠오름
        b.vy = lerp(b.vy, b.y > 2.2 * T ? -55 : 0, 0.05);
        b.vx = lerp(b.vx, Math.sin(b.w * 1.3 + k) * 25, 0.05);
        b.x += b.vx * DT; b.y += b.vy * DT;
        b.x = clamp(b.x, T + BR, (COLS - 1) * T - BR);
        if (b.y < 1.6 * T) b.y = 1.6 * T;
      }
      if (b.pl >= 0) { var tp = s.pl[b.pl]; b.x = tp.x; b.y = tp.y; if (tp.trapped <= 0) { s.bubbles.splice(k, 1); continue; } }
      // 선수가 닿으면 터뜨리기 (발사 직후 자기 방울은 제외)
      for (var q = 0; q < 2 && !pop; q++) {
        var pp = s.pl[q];
        if (pp.trapped > 0 || b.shot > 0) continue;
        if (b.pl === q) continue;
        if (dist(pp.x, pp.y, b.x, b.y) < BR + 13) {
          // 위에서 점프를 누른 채 내려오면 방울을 밟고 튀어 오름
          if (inp[q].b && pp.vy > 0 && pp.y < b.y - 8 && !b.en && b.pl < 0) { pp.vy = -470; ev(s, 'jump'); continue; }
          pop = true;
          if (b.en) {
            var chain = 1, mu = s.time <= FEVER ? 2 : 1; // 마지막 15초는 점수 2배
            s.sc[q] += 100 * mu; pointsFx(s, b.x, b.y, '+' + 100 * mu, q); s.burst = { x: b.x, y: b.y, t: 0.35, c: q };
            if (!s.fruit) s.fruit = []; s.fruit.push({ x: b.x, y: b.y, vy: -160, k: Math.floor(rnd(s) * 3), t: 0 }); // 원작처럼 터뜨린 게는 과일이 됨 (먼저 먹는 사람이 점수)
            for (var m = s.bubbles.length - 1; m >= 0; m--) {
              var o2 = s.bubbles[m];
              if (o2 !== b && o2.en && dist(o2.x, o2.y, b.x, b.y) < 70) { chain++; s.sc[q] += 100 * chain * mu; pointsFx(s, o2.x, o2.y, '+' + 100 * chain * mu, q); o2.life = -1; o2.en.done = true; }
            }
            ev(s, 'score');
          } else if (b.pl >= 0) {
            var tr = s.pl[b.pl]; tr.trapped = 0; tr.stun = 1; tr.inv = 1.5;
            var mu2 = s.time <= FEVER ? 2 : 1;
            s.sc[q] += 100 * mu2; s.sc[b.pl] = Math.max(0, s.sc[b.pl] - 100);
            pointsFx(s, b.x, b.y, '+' + 100 * mu2, q); ev(s, 'score');
          } else { s.sc[q] += 10; ev(s, 'pop'); }
        }
      }
      if (b.life <= 0 && !pop) {
        pop = true;
        if (b.en && !b.en.done) { s.en.push({ id: s.nid++, x: b.x, y: b.y, vx: 0, vy: -200, face: 1, ground: false, jt: 0.5, angry: true }); }
        if (b.pl >= 0) { s.pl[b.pl].trapped = 0; s.pl[b.pl].inv = 1; }
        ev(s, 'pop');
      }
      if (pop) s.bubbles.splice(k, 1);
    }
    // 게 (적)
    s.en.forEach(function (en) {
      var sp = en.angry ? 150 : 90;
      if (en.ground) {
        en.vx = en.face * sp;
        // 발판 끝: 가끔 돌아섬
        var ahead = Math.floor((en.x + en.face * (EW / 2 + 2)) / T), below = Math.floor((en.y + EH / 2 + 4) / T);
        if (tile(ahead, below) === '.' && rnd(s) < 0.5 * DT * 60 * 0.03) en.face = -en.face;
        en.jt -= DT;
        if (en.jt <= 0) { en.jt = 1.2 + rnd(s) * 2.5; if (rnd(s) < 0.55) en.vy = -560; }
      }
      en.hitWall = false;
      en.vy = Math.min(480, en.vy + 1500 * DT);
      moveBody(en, EW, EH, DT);
      if (en.hitWall) en.face = -en.face;
      for (var q2 = 0; q2 < 2; q2++) {
        var pl = s.pl[q2];
        if (pl.inv > 0 || pl.trapped > 0) continue;
        if (overlap(pl, PW - 6, PH - 6, en, EW - 6, EH - 6)) {
          pl.stun = 1.0; pl.inv = 2.2; pl.vy = -350; s.sc[q2] = Math.max(0, s.sc[q2] - 100);
          pointsFx(s, pl.x, pl.y - 20, '-100', q2); en.face = -en.face; ev(s, 'lose');
        }
      }
    });
    if (!s.en.length && !s.bubbles.some(function (b) { return b.en; })) spawnWave(s);
    for (var f = s.fx.length - 1; f >= 0; f--) { s.fx[f].t -= DT; s.fx[f].y -= 30 * DT; if (s.fx[f].t <= 0) s.fx.splice(f, 1); }
  }
  function result(s) { return s.over > -2 && s.overT > 1.5 ? { winner: s.over } : null; }

  // ---------- 그리기 ----------
  // ---------- 도트 그림 ----------
  var BS = {};
  function bs(key, w, h, fn) { if (!BS[key]) { var g = new PIX.Grid(w, h); fn(g); BS[key] = g.toCanvas(); } return BS[key]; }
  function crabSpr(angry, fr) {
    return bs('crab' + angry + fr, 16, 12, function (g) {
      var c = angry ? '#ff3b3b' : '#ff7b54', d = angry ? '#b51e1e' : '#c9512f', l = angry ? '#ff8a8a' : '#ffb08a';
      for (var j = 0; j < 3; j++) { g.set(3 - j, 8 + j - (fr && j % 2 ? 1 : 0), d); g.set(12 + j, 8 + j - (!fr && j % 2 ? 1 : 0), d); }
      g.ell(8, 7, 5.5, 3.6, function (x, y, nx, ny) { return ny < -0.3 ? l : c; });
      g.rect(0, 3 - fr, 3, 3, c); g.rect(13, 3 - (1 - fr), 3, 3, c); g.set(1, 3 - fr, d); g.set(14, 3 - (1 - fr), d);
      g.set(6, 3, d); g.set(9, 3, d); g.rect(5, 1, 2, 2, '#ffffff'); g.rect(9, 1, 2, 2, '#ffffff'); g.set(6, 2, '#222222'); g.set(10, 2, '#222222');
      if (angry) { g.set(5, 0, '#b51e1e'); g.set(10, 0, '#b51e1e'); }
      g.outline('#3a0c0c');
    });
  }
  function bubSpr(col, fl) {
    return bs('bub' + col + fl, 14, 14, function (g) {
      g.ell(7, 7, 6.6, 6.6, function (x, y, nx, ny) { var d = nx * nx + ny * ny; return d > 0.72 ? (fl ? '#ff8a8a' : col) : null; });
      g.rect(3, 3, 2, 1, '#ffffff'); g.set(3, 4, '#ffffff'); g.set(9, 10, 'rgba(255,255,255,0.6)');
    });
  }
  function fruitSpr(k) {
    return bs('fr' + k, 10, 10, function (g) {
      if (k === 0) { g.ell(5, 6, 4, 3.6, function (x, y, nx, ny) { return nx < -0.2 && ny < -0.2 ? '#ffc46b' : '#ff9a1f'; }); g.rect(5, 1, 1, 2, '#6a8f2a'); g.rect(6, 1, 2, 1, '#5fc24a'); }
      else if (k === 1) { g.ell(5, 6, 4, 3.8, function (x, y, nx, ny) { return nx < -0.2 && ny < -0.2 ? '#ff8a8a' : '#e8433a'; }); g.rect(4, 1, 3, 2, '#3f9a32'); g.set(3, 5, '#fff3a0'); g.set(6, 7, '#fff3a0'); }
      else { g.ell(5, 5, 4, 4, function (x, y, nx, ny) { return ny < -0.3 ? '#c9f0a0' : '#7bd14a'; }); g.rect(1, 4, 8, 1, '#3f9a32'); g.rect(4, 1, 1, 8, '#3f9a32'); }
      g.outline('#2b1d10');
    });
  }
  function tileSpr(kind) {
    return bs('t' + kind, 10, 10, function (g) {
      if (kind === '#') { g.rect(0, 0, 10, 10, '#2b2f38'); g.rect(1, 1, 4, 3, '#4a515e'); g.rect(6, 1, 3, 4, '#454c58'); g.rect(1, 5, 5, 4, '#454c58'); g.rect(7, 6, 2, 3, '#4a515e'); g.set(1, 1, '#5d6572'); g.set(6, 1, '#5d6572'); }
      else { g.rect(0, 0, 10, 5, '#4a4f5c'); g.rect(0, 0, 10, 2, '#5fb04a'); g.set(2, 2, '#5fb04a'); g.set(7, 2, '#5fb04a'); g.rect(0, 4, 10, 1, '#2f333d'); }
    });
  }
  function crab(ctx, x, y, face, angry, t) {
    var c = crabSpr(angry ? 1 : 0, Math.floor(t * 8) % 2);
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face, 1); PIX.blit(ctx, c, -24, -22, 48, 36); ctx.restore();
  }
  function crabOld(ctx, x, y, face, angry, t) {
    var c = angry ? '#ff3b3b' : '#ff7b54', d = angry ? '#b51e1e' : '#c9512f';
    ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
    ctx.strokeStyle = d; ctx.lineWidth = 2.5;
    var wig = Math.sin(t * 18) * 3;
    for (var i = -1; i <= 1; i += 2) for (var j = 0; j < 3; j++) { ctx.beginPath(); ctx.moveTo(i * 6, 4 + j * 2); ctx.lineTo(i * (14 + j * 2), 10 + j * 2 + (j % 2 ? wig : -wig)); ctx.stroke(); }
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 2, 13, 9, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(14, -4 + wig * 0.3, 5, 0, 7); ctx.arc(-14, -4 - wig * 0.3, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = d; ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-5, -10); ctx.moveTo(4, -4); ctx.lineTo(5, -10); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, -11, 3.5, 0, 7); ctx.arc(5, -11, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-4, -11, 1.8, 0, 7); ctx.arc(6, -11, 1.8, 0, 7); ctx.fill();
    if (angry) { ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-9, -16); ctx.lineTo(-2, -14); ctx.moveTo(9, -16); ctx.lineTo(2, -14); ctx.stroke(); }
    ctx.restore();
  }
  function render(ctx, s, view) {
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1838'); g.addColorStop(1, '#163a5c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff6cf'; ctx.beginPath(); ctx.arc(820, 90, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#0d1838'; ctx.beginPath(); ctx.arc(806, 82, 30, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (var i = 0; i < 40; i++) { if ((Math.floor(s.t * 2) + i) % 7 === 0) continue; ctx.fillRect((i * 151) % W, (i * 67) % 300, i % 3 ? 3 : 6, i % 3 ? 3 : 6); }
    // 타일
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var t = MAP[y][x], px = x * T, py = y * T;
      if (t === '#' || t === '=') PIX.blit(ctx, tileSpr(t), px, py, T, T);
    }
    // 게
    s.en.forEach(function (en) { crab(ctx, en.x, en.y + 2, en.face, en.angry, s.t); });
    if (s.fruit) s.fruit.forEach(function (fr) { if (fr.t > 5 && Math.floor(s.t * 10) % 2) return; PIX.blit(ctx, fruitSpr(fr.k), Math.round(fr.x - 15), Math.round(fr.y - 15), 30, 30); });
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], blink = o.inv > 0 && Math.floor(s.t * 16) % 2 === 0;
      var an = s.over > -2 ? (s.over === p ? 'win' : 'hurt') : o.stun > 0 ? 'hurt' : o.cd > 0.2 ? 'swing' : !o.ground ? (o.vy < 0 ? 'jump' : 'fall') : Math.abs(o.vx || 0) > 20 ? 'run' : 'idle';
      drawChar(ctx, p, o.x, o.y, 15, { face: o.face, anim: an, frame: an === 'swing' ? 1 : null, t: s.t, phase: p * 0.5, alpha: blink ? 0.45 : 1, noShadow: true });
      if (view.me === p) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(o.x - 5, o.y - 30); ctx.lineTo(o.x + 5, o.y - 30); ctx.lineTo(o.x, o.y - 24); ctx.fill(); }
    }
    // 방울
    s.bubbles.forEach(function (b) {
      var r = b.shot > 0 ? BR * (0.6 + (0.34 - b.shot) * 1.2) : BR, wob = Math.sin(b.w * 6) * 1.5;
      if (b.en) crab(ctx, b.x, b.y + 2, 1, b.en.angry, 0);
      var rim = CHAR[b.owner].color, flick = b.life < 1.5 && Math.floor(s.t * 10) % 2 === 0;
      ctx.fillStyle = flick ? 'rgba(255,120,120,0.2)' : 'rgba(170,230,255,0.18)';
      ctx.fillRect(Math.round(b.x - r * 0.8), Math.round(b.y - r * 0.8), r * 1.6, r * 1.6);
      PIX.blit(ctx, bubSpr(rim, flick ? 1 : 0), Math.round(b.x - r - wob), Math.round(b.y - r + wob), (r + wob) * 2, (r - wob) * 2);
    });
    drawImpacts(ctx, s);
    s.fx.forEach(function (f) { txtOutline(ctx, f.s, f.x, f.y, 18, f.s[0] === '-' ? '#ff6b6b' : CHAR[f.who].light, '#0b1430'); });
    // 점수판
    var l = view.swap ? 1 : 0;
    ctx.fillStyle = 'rgba(10,16,36,0.7)'; rrect(ctx, W / 2 - 170, 4, 340, 44, 22); ctx.fill();
    [l, 1 - l].forEach(function (q, k) {
      var x0 = k ? W / 2 + 70 : W / 2 - 70;
      drawChar(ctx, q, k ? W / 2 + 150 : W / 2 - 150, 26, 12, { noShadow: true });
      txt(ctx, s.sc[q] + '', x0, 27, 22, CHAR[q].light);
    });
    if (s.burst) { var bu = s.burst; ctx.strokeStyle = 'rgba(255,230,120,' + bu.t * 2.5 + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bu.x, bu.y, 20 + (0.35 - bu.t) * 180, 0, 7); ctx.stroke(); }
    var fv = s.time <= FEVER && s.over < -1;
    txt(ctx, Math.ceil(s.time) + '', W / 2, 27, 20, fv ? (Math.floor(s.t * 6) % 2 ? '#ffd24a' : '#ff6b6b') : '#fff');
    if (fv) txt(ctx, '점수 2배!', W / 2, 60, 14, '#ffd24a');
    if (s.feverMsg > 0 && s.over < -1) txtOutline(ctx, '마지막 15초! 점수 2배', W / 2, 120, 30, '#ffd24a');
    if (s.start > 0 && s.over < -1) banner(ctx, '방울 가두기', '방울로 게를 가두고 터뜨려 점수를 모아요');
    else if (s.waveMsg > 0 && s.wave > 1 && s.over < -1) txtOutline(ctx, s.wave + '번째 게 떼!', W / 2, 90, 26, '#ffd24a');
    if (s.over > -2) banner(ctx, s.msg, s.sc[0] + ' : ' + s.sc[1]);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var o = s.pl[p], inp = emptyInput();
    mem.an = mem.an || 0; mem.bn = mem.bn || 0; inp.an = mem.an; inp.bn = mem.bn;
    if (s.start > 0) return inp;
    if (o.trapped > 0) { if (Math.floor(s.t * 8) % 2) mem.an++; inp.an = mem.an; return inp; }
    mem.cd = (mem.cd || 0) - DT;
    // 갇힌 게 방울을 먼저 노림
    var tgt = null, best = 1e9;
    s.bubbles.forEach(function (b) { if ((b.en || (b.pl >= 0 && b.pl !== p)) && b.shot <= 0) { var d = dist(o.x, o.y, b.x, b.y); if (d < best) { best = d; tgt = { x: b.x, y: b.y, pop: true }; } } });
    if (!tgt) s.en.forEach(function (en) { var d = dist(o.x, o.y, en.x, en.y) + (Math.abs(en.y - o.y) > 20 ? 200 : 0); if (d < best) { best = d; tgt = { x: en.x, y: en.y, en: en }; } });
    if (!tgt) return inp;
    var dx = tgt.x - o.x, dy = tgt.y - o.y;
    if (tgt.en && Math.abs(dy) < 22 && Math.abs(dx) < 230) {
      if (sign(dx) !== o.face) inp.dx = sign(dx);
      else if (mem.cd <= 0) { mem.an++; mem.cd = 0.4; }
      if (Math.abs(dx) < 50) inp.dx = -sign(dx); // 너무 가까우면 물러남
    } else {
      inp.dx = Math.abs(dx) > 8 ? sign(dx) : 0;
      if (dy < -40 && o.ground) {
        var above = false;
        for (var r = 1; r <= 4; r++) if (tile(Math.floor(o.x / T), Math.floor(o.y / T) - r) === '=') above = true;
        if (above || Math.abs(dx) < 60) { mem.bn++; }
      }
    }
    // 막히면 점프
    if (mem.lx !== undefined && Math.abs(mem.lx - o.x) < 0.5 && inp.dx && o.ground) { mem.stuck = (mem.stuck || 0) + DT; if (mem.stuck > 0.4) { mem.bn++; mem.stuck = 0; } } else mem.stuck = 0;
    mem.lx = o.x;
    // 게가 바로 옆이면 피하기
    s.en.forEach(function (en) { if (Math.abs(en.y - o.y) < 25 && Math.abs(en.x - o.x) < 45 && o.ground && rnd({ seed: (s.t * 333) | 0 }) < 0.3) mem.bn++; });
    inp.an = mem.an; inp.bn = mem.bn;
    return inp;
  }

  GAMES.push({
    id: 'bubble', music: 'puzzle', name: '방울 가두기', sub: '밤바다 게 잡기', color: '#47c1d8',
    controls: 'stick', mirror: false, labels: { a: '방울', b: '점프' },
    bands: ['#0d1838', '#163a5c'], // 남는 화면 칸 색
    local: { side: true }, // 한 폰 둘이서: 가로 폰 한 화면에 나란히
    shakeOn: { score: 5, lose: 7, trap: 3 }, // 이 일이 생기면 화면이 살짝 흔들림
    help: '터뜨린 게는 과일이 돼서 먼저 먹는 사람이 200점! 방울을 쏴서 게를 가두고, 몸으로 부딪혀 터뜨리면 점수! 상대도 방울에 가둘 수 있어요. 점프를 누른 채 방울 위로 떨어지면 밟고 튀어 올라요. 90초 동안 점수가 높은 쪽이 이겨요. 마지막 15초는 점수가 2배라 뒤집을 수 있어요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
