'use strict';
// 13. 두더지 잡기 대결 — 같은 순간 같은 구멍에 두더지가 나와요. 누가 더 빨리·정확하게 잡나.
// 원작 감각: 뿅망치 두더지 잡기(점점 빨라짐, 금색은 큰 점수, 잘못 때리면 손해)
(function () {
  var TIME = 60, FEVER = 15, BW = 440, BX = [20, W - 20 - 440], ROWS = [205, 320, 435], COLS = [80, 220, 360], HR = 46;
  var KIND = { n: { pts: 1 }, g: { pts: 3 }, b: { pts: -2 }, m: { pts: 1 } }; // 보통·금색·하르방(때리면 손해)·진흙(상대 구멍 가림)
  function holeXY(p, i) { return { x: BX[p] + COLS[i % 3], y: ROWS[Math.floor(i / 3)] }; }
  function create(seed) {
    var s = { seed: seed | 0, t: 0, time: TIME, over: -2, msg: '', start: 1.8, next: 0.4, sc: [0, 0], nid: 1, fx: [] };
    s.b = [0, 1].map(function () { return { holes: new Array(9).fill(null), mud: [], stuck: 0, combo: 0, hits: 0, miss: 0, hammer: null }; });
    return s;
  }
  function spawn(s) {
    var free = []; for (var i = 0; i < 9; i++) if (!s.b[0].holes[i] && !s.b[1].holes[i]) free.push(i);
    if (!free.length) return;
    var h = free[Math.floor(rnd(s) * free.length)], r = rnd(s), late = s.time < 30;
    var k = r < 0.08 ? 'g' : r < (late ? 0.24 : 0.18) ? 'b' : r < (late ? 0.34 : 0.26) ? 'm' : 'n';
    var up = (k === 'g' ? 0.62 : 1.0) * (s.time <= FEVER ? 0.7 : 1) * (0.75 + 0.25 * s.time / TIME);
    for (var p = 0; p < 2; p++) s.b[p].holes[h] = { id: s.nid, k: k, t: 0, up: up, hit: -1 };
    s.nid++;
  }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    for (var p0 = 0; p0 < 2; p0++) { pressed(s, p0, inp[p0], 'b'); }
    if (s.start > 0) { s.start -= DT; pressed(s, 0, inp[0], 'a'); pressed(s, 1, inp[1], 'a'); return; }
    var wasF = s.time > FEVER; s.time -= DT;
    if (wasF && s.time <= FEVER) { s.feverMsg = 1.6; ev(s, 'go'); }
    if (s.feverMsg > 0) s.feverMsg -= DT;
    if (s.time <= 0) { s.time = 0; s.over = s.sc[0] === s.sc[1] ? -1 : s.sc[0] > s.sc[1] ? 0 : 1; s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 승리!'; ev(s, 'win'); return; }
    s.next -= DT;
    if (s.next <= 0) { spawn(s); if (s.time < 40 && rnd(s) < 0.35) spawn(s); s.next = (s.time <= FEVER ? 0.38 : 0.55 + 0.35 * s.time / TIME) * (0.8 + rnd(s) * 0.4); }
    for (var p = 0; p < 2; p++) {
      var bd = s.b[p], i = inp[p];
      bd.stuck = Math.max(0, bd.stuck - DT);
      bd.mud = bd.mud.filter(function (m) { m.t -= DT; return m.t > 0; });
      if (bd.hammer) { bd.hammer.t -= DT; if (bd.hammer.t <= 0) bd.hammer = null; }
      bd.holes.forEach(function (m, h) { if (!m) return; m.t += DT; if (m.hit >= 0) { if (m.t - m.hit > 0.35) bd.holes[h] = null; } else if (m.t > m.up + 0.24) { bd.holes[h] = null; if (m.k !== 'b') bd.combo = 0; } });
      if (pressed(s, p, i, 'a') && bd.stuck <= 0) {
        bd.hammer = { x: i.tx, y: i.ty, t: 0.18 };
        var hitH = -1;
        for (var h = 0; h < 9; h++) { var c = holeXY(p, h); if (Math.abs(i.tx - c.x) < HR + 16 && i.ty > c.y - HR - 40 && i.ty < c.y + HR * 0.7) hitH = h; }
        var mud = bd.mud.filter(function (m) { return m.h === hitH; })[0];
        if (mud) { mud.wipe = (mud.wipe || 0) + 1; if (mud.wipe >= 2) mud.t = 0; ev(s, 'splat'); continue; } // 진흙은 두 번 문질러 닦음
        var mo = hitH >= 0 ? bd.holes[hitH] : null;
        if (mo && mo.hit < 0 && mo.t > 0.05) {
          mo.hit = mo.t; var pts = KIND[mo.k].pts;
          if (mo.k === 'b') { bd.combo = 0; bd.stuck = 0.6; ev(s, 'lose'); }
          else {
            bd.combo++; bd.hits++; if (bd.combo % 5 === 0) pts += 1; ev(s, mo.k === 'g' ? 'score' : 'hit'); var hc = holeXY(p, hitH); impact(s, hc.x, hc.y - HR * 0.6, mo.k === 'g' ? 1.3 : 0.9, mo.k === 'g' ? '#ffd24a' : '#ffffff');
            if (mo.k === 'm') { var o = s.b[1 - p], pick = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(function () { return rnd(s) - 0.5; }).slice(0, 3); pick.forEach(function (hh) { o.mud.push({ h: hh, t: 2.6 }); }); s.fx.push({ p: 1 - p, x: BX[1 - p] + BW / 2, y: 140, t: 1, txt: '진흙 날아옴!', c: '#c08a5a' }); }
          }
          if (s.time <= FEVER) pts *= 2;
          s.sc[p] = Math.max(0, s.sc[p] + pts);
          var c2 = holeXY(p, hitH); s.fx.push({ p: p, x: c2.x, y: c2.y - 70, t: 0.8, txt: (pts > 0 ? '+' : '') + pts + (bd.combo >= 5 && pts > 0 ? '  ' + bd.combo + '연속' : ''), c: pts > 0 ? '#ffe08a' : '#ff7a6a' });
        } else { bd.stuck = 0.28; bd.combo = 0; bd.miss++; ev(s, 'wall'); } // 빈 구멍을 치면 망치가 잠깐 박힘
      }
    }
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var MS = {};
  function ms(key, w, h, fn) { if (!MS[key]) { var g = new PIX.Grid(w, h); fn(g); MS[key] = g.toCanvas(); } return MS[key]; }
  function moleSpr(k, mood) {
    return ms('mole' + k + mood, 20, 20, function (g) {
      if (k === 'b') { // 돌하르방 (때리면 손해)
        g.ell(10, 12, 7, 8, function (x, y, nx, ny) { return nx < -0.3 ? '#b9c0c9' : nx > 0.4 ? '#6f7883' : '#8f98a4'; });
        g.rect(4, 3, 12, 2, '#59616c'); g.ell(10, 3, 4, 2.5, '#59616c');
        g.rect(7, 10, 2, 2, '#2b2f36'); g.rect(11, 10, 2, 2, '#2b2f36'); g.rect(9, 13, 2, 1, '#59616c'); g.rect(8, 16, 4, 1, '#59616c');
        [[6, 15], [14, 14], [12, 7]].forEach(function (d) { g.set(d[0], d[1], '#6f7883'); });
      } else {
        var base = k === 'g' ? '#ffcc33' : k === 'm' ? '#8b5fbf' : '#8a5a3a', lt = k === 'g' ? '#fff0a0' : k === 'm' ? '#b38ae0' : '#b07a52', dk = k === 'g' ? '#c99a00' : k === 'm' ? '#5d3a8a' : '#5e3a22';
        g.ell(10, 12, 7.5, 8, function (x, y, nx, ny) { return nx < -0.3 && ny < 0 ? lt : nx > 0.45 ? dk : base; });
        g.ell(10, 15, 4, 3, '#f0c9a6');
        g.rect(8, 13, 4, 2, '#ff8fa3'); g.set(9, 13, '#d6566f');
        if (mood === 'hit') { [[6, 9], [7, 10], [7, 9], [6, 10]].forEach(function (d) { g.set(d[0], d[1], '#2b211d'); g.set(d[0] + 7, d[1], '#2b211d'); }); g.rect(9, 17, 2, 1, '#2b211d'); }
        else { g.rect(6, 9, 2, 2, '#2b211d'); g.rect(12, 9, 2, 2, '#2b211d'); g.set(6, 9, '#ffffff'); g.set(12, 9, '#ffffff'); g.set(9, 17, '#ffffff'); g.set(10, 17, '#ffffff'); }
        g.rect(4, 17, 3, 2, '#f0c9a6'); g.rect(13, 17, 3, 2, '#f0c9a6');
        if (k === 'g') { g.set(4, 4, '#ffffff'); g.set(16, 6, '#ffffff'); }
        if (k === 'm') { g.rect(8, 3, 4, 2, '#6b4a2a'); }
      }
      g.outline('#1e140c');
    });
  }
  function holeSpr() { return ms('hole', 26, 12, function (g) { g.ell(13, 6, 12.5, 5.5, function (x, y, nx, ny) { return ny < -0.2 ? '#1a1008' : '#2a1a0e'; }); g.ell(13, 7, 12.5, 5, function (x, y, nx, ny) { return nx * nx + ny * ny > 0.7 && ny > 0 ? '#7a5230' : null; }); }); }
  function hammerSpr() { return ms('ham', 14, 16, function (g) { g.rect(1, 1, 12, 6, '#e8433a'); g.rect(1, 1, 12, 1, '#ff8a7a'); g.rect(0, 2, 1, 4, '#c0392b'); g.rect(13, 2, 1, 4, '#c0392b'); g.rect(6, 7, 2, 9, '#c8a066'); g.rect(6, 7, 1, 9, '#e0c08a'); g.outline('#2a1010'); }); }
  function boardPainter(c, w, h) {
    c.fillStyle = '#6fb34f'; c.fillRect(0, 0, w, h);
    for (var n = 0; n < 300; n++) { c.fillStyle = n % 3 ? '#62a446' : '#80c25e'; c.fillRect((n * 37) % w, (n * 53) % h, 1, n % 5 ? 1 : 2); }
    c.fillStyle = '#5a9a40'; for (var x = 0; x < w; x += 6) c.fillRect(x, 0, 3, 1);
  }
  function drawBoard(ctx, s, p, view) {
    var bd = s.b[p], x0 = BX[p];
    PIX.blit(ctx, PIX.lowres('moleb', BW, H - 110, 4, boardPainter), x0, 110, BW, H - 110);
    ctx.strokeStyle = CHAR[p].color; ctx.lineWidth = 4; ctx.strokeRect(x0 + 2, 112, BW - 4, H - 114);
    for (var h = 0; h < 9; h++) {
      var c = holeXY(p, h), m = bd.holes[h];
      PIX.blit(ctx, holeSpr(), c.x - 52, c.y - 12, 104, 48);
      if (m) {
        var rise = m.hit >= 0 ? Math.max(0, 1 - (m.t - m.hit) / 0.35) : m.t < 0.12 ? m.t / 0.12 : m.t > m.up ? Math.max(0, 1 - (m.t - m.up) / 0.24) : 1;
        var spr = moleSpr(m.k, m.hit >= 0 ? 'hit' : 'n'), sz = 80, top = c.y + 8 - rise * 62;
        ctx.save(); ctx.beginPath(); ctx.rect(c.x - 50, c.y - 90, 100, 104); ctx.clip();
        PIX.blit(ctx, spr, Math.round(c.x - sz / 2), Math.round(top - sz / 2 + 10), sz, sz);
        ctx.restore();
        if (m.hit >= 0 && m.k !== 'b') { ctx.fillStyle = '#ffe08a'; for (var st = 0; st < 3; st++) { var an = s.t * 8 + st * 2.1; ctx.fillRect(Math.round(c.x + Math.cos(an) * 26), Math.round(c.y - 60 + Math.sin(an) * 6), 6, 6); } }
        if (m.k === 'g' && m.hit < 0 && Math.floor(s.t * 10) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(c.x + 22, c.y - 64, 6, 6); }
      }
      bd.mud.forEach(function (md) { if (md.h !== h) return; ctx.fillStyle = 'rgba(110,70,35,' + Math.min(0.95, md.t * 2) + ')'; for (var k = 0; k < 7; k++) { var a = k * 0.9; ctx.fillRect(Math.round((c.x + Math.cos(a) * 26 - 18) / 4) * 4, Math.round((c.y - 40 + Math.sin(a) * 22 - 18) / 4) * 4, 36, 36); } if (md.wipe) { ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(c.x - 20, c.y - 44, 40, 6); } });
    }
    if (bd.hammer) {
      var hm = bd.hammer, rot = hm.t > 0.09 ? -0.9 : 0.2;
      ctx.save(); ctx.translate(hm.x + 20, hm.y + 10); ctx.rotate(rot + upr(view, p)); PIX.blit(ctx, hammerSpr(), -28, -48, 56, 64); ctx.restore();
    }
    if (bd.stuck > 0) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, 110, BW, H - 110); }
    // 위쪽: 캐릭터와 점수
    ctx.save(); ctx.translate(p ? x0 + BW - 50 : x0 + 50, 70); ctx.rotate(upr(view, p));
    drawChar(ctx, p, 0, 0, 26, { noShadow: true, t: s.t, anim: s.over > -2 ? (s.over === p ? 'win' : 'hurt') : bd.stuck > 0.3 ? 'hurt' : bd.hammer ? 'swing' : 'idle', frame: bd.hammer ? 1 : null });
    ctx.restore();
    txt(ctx, s.sc[p] + '점', p ? x0 + BW - 120 : x0 + 120, 64, 30, CHAR[p].light, p ? 'right' : 'left');
    if (bd.combo >= 3) txt(ctx, bd.combo + '연속!', p ? x0 + BW - 120 : x0 + 120, 94, 14, '#ffe08a', p ? 'right' : 'left', false);
    txt(ctx, Math.ceil(s.time) + '초', p ? x0 + 40 : x0 + BW - 40, 64, 18, s.time <= FEVER ? '#ffd24a' : 'rgba(255,255,255,0.8)');
    s.fx.forEach(function (f) { if (f.p !== p) return; ctx.globalAlpha = Math.min(1, f.t * 2.5); txtOutline(ctx, f.txt, f.x, f.y - (1 - f.t) * 30, 22, f.c); ctx.globalAlpha = 1; });
  }
  function render(ctx, s, view) {
    ctx.fillStyle = '#2b3a1f'; ctx.fillRect(0, 0, W, H);
    drawBoard(ctx, s, 0, view); drawBoard(ctx, s, 1, view);
    drawImpacts(ctx, s);
    var fv = s.time <= FEVER && s.over < -1;
    if (fv) txt(ctx, '점수 2배!', W / 2, 60, 13, '#ffd24a');
    if (s.feverMsg > 0 && s.over < -1) banner(ctx, '마지막 15초!', '두더지가 빨라지고 점수 2배');
    if (s.start > 0 && s.over < -1) banner(ctx, '두더지 잡기 대결', '같은 두더지를 누가 먼저? 하르방은 때리면 -2, 보라는 상대 구멍에 진흙!');
    if (s.over > -2) banner(ctx, s.msg, s.sc[0] + ' : ' + s.sc[1]);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(), bd = s.b[p]; mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.over > -2) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    mem.cool = (mem.cool || 0) - DT;
    if (mem.cool > 0 || bd.stuck > 0) return inp;
    var react = [0.5, 0.33, 0.22][L], acc = [0.8, 0.9, 0.97][L], avoid = [0.65, 0.88, 0.98][L];
    var best = null;
    bd.mud.forEach(function (md) { if (!best && bd.holes[md.h] && bd.holes[md.h].k !== 'b' && bd.holes[md.h].hit < 0) best = { h: md.h, mud: true }; });
    bd.holes.forEach(function (m, h) {
      if (!m || m.hit >= 0) return;
      var seed = (m.id * 97 + p * 13 + s.seed) | 0, r = rnd({ seed: seed });
      var myReact = react * (0.7 + r * 0.6);
      if (m.t < myReact) return;
      if (m.k === 'b' && rnd({ seed: seed + 5 }) < avoid) return;
      if (!best || m.k === 'g') best = { h: h };
    });
    if (best) {
      var c = holeXY(p, best.h), miss = rnd({ seed: (s.t * 131 + p) | 0 }) > acc;
      inp.tx = c.x + (miss ? 80 : 0); inp.ty = c.y - 30;
      mem.an++; inp.an = mem.an; inp.a = true; mem.cool = 0.12;
    }
    return inp;
  }

  GAMES.push({
    id: 'mole', music: 'shop', name: '두더지 잡기 대결', sub: '같은 두더지, 누가 먼저?', color: '#8a5a3a',
    controls: 'tap', mirror: false, labels: {},
    bands: ['#2b3a1f', '#2b3a1f'],
    local: { bg: '#2b3a1f', crop: function (p) { return [BX[p] - 10, 20, BW + 20, H - 20]; }, ctrl: 0 },
    shakeOn: { lose: 4 },
    help: '두 사람 판에 같은 순간 같은 구멍으로 두더지가 나와요. 눌러서 잡아요! 금색은 3점, 하르방은 때리면 -2점, 보라색을 잡으면 상대 구멍 3개에 진흙이 덮여요(두 번 눌러 닦기). 빈 구멍을 치면 망치가 잠깐 박혀요. 5번 연속마다 +1, 마지막 15초는 점수 2배. 60초 동안 많이 잡은 쪽이 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
