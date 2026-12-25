'use strict';
// 15. 줄다리기 연타 — 화면을 눌러 "영차!" 박자에 맞추면 두 배 힘. 마구 누르면 힘이 빠져요.
// 원작 감각: 버튼 연타 대결 + 박자 맞추기(리듬), 지치면 약해지는 줄다리기
(function () {
  var ROUNDS = 2, BEAT = 0.5, WINDOW = 0.1, COST = 14, REGEN = 24, LINE = 1;
  function create(seed) {
    var s = { seed: seed | 0, t: 0, over: -2, msg: '', wins: [0, 0], round: 1, fx: [] };
    newRound(s); s.start = 2.2;
    return s;
  }
  function newRound(s) {
    s.m = 0; s.v = 0; s.rt = 0; s.start = 1.6; s.roundOver = 0; s.bt = 0;
    s.pl = [0, 1].map(function () { return { st: 100, pull: 0, hit: 0, combo: 0, last: -1, pressT: 0 }; });
  }
  function onBeat(s) { var ph = s.bt % BEAT; return ph < WINDOW || ph > BEAT - WINDOW; }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    var pr = [pressed(s, 0, inp[0], 'a'), pressed(s, 1, inp[1], 'a')]; pressed(s, 0, inp[0], 'b'); pressed(s, 1, inp[1], 'b');
    if (s.roundOver > 0) { s.roundOver -= DT; if (s.roundOver <= 0) { s.round++; newRound(s); } return; }
    if (s.start > 0) { s.start -= DT; return; }
    var prevB = Math.floor(s.bt / BEAT); s.bt += DT; if (Math.floor(s.bt / BEAT) !== prevB) s.tick = 0.12;
    if (s.tick > 0) s.tick -= DT;
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p];
      o.st = Math.min(100, o.st + REGEN * DT); o.hit = Math.max(0, o.hit - DT); o.pressT = Math.max(0, o.pressT - DT);
      if (pr[p]) {
        var beat = onBeat(s), tired = o.st < 20, pw = (beat ? 2 : 0.7) * (tired ? 0.45 : 1);
        if (beat) { o.combo++; if (o.combo >= 4) pw *= 1.25; } else o.combo = 0;
        o.st = Math.max(0, o.st - COST);
        o.pull += pw; o.tot = (o.tot || 0) + pw; o.pressT = 0.12;
        if (beat) { o.hit = 0.2; s.fx.push({ p: p, t: 0.5, txt: o.combo >= 4 ? '영차! x' + o.combo : '영차!' }); ev(s, 'pop'); } else ev(s, 'drop');
        if (tired && o.st < 5) s.fx.push({ p: p, t: 0.5, txt: '헉헉…', tired: 1 });
      }
    }
    // 힘 → 줄 움직임 (0번은 왼쪽으로, 1번은 오른쪽으로)
    s.rt += DT;
    // 오래 갈수록 줄이 미끄러지듯 한쪽으로 쏠림 (밀리는 쪽은 더 밀림)
    var f = (s.pl[1].pull - s.pl[0].pull) * 0.028 * (1 + s.rt / 16) + s.m * 1.0 * DT;
    s.pl[0].pull = 0; s.pl[1].pull = 0;
    s.v += f; s.v *= Math.pow(0.08, DT); s.m += s.v * DT;
    if (Math.abs(s.m) >= LINE) {
      var w = s.m > 0 ? 1 : 0; s.wins[w]++; s.m = clamp(s.m, -LINE, LINE); ev(s, 'splat');
      if (s.wins[w] >= ROUNDS) { s.over = w; s.msg = CHAR[w].name + ' 승리!'; ev(s, 'win'); }
      else { s.roundOver = 2; s.rmsg = CHAR[w].name + ' ' + s.round + '판 승!'; ev(s, 'score'); }
      s.loser = 1 - w;
    }
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var U = 4;
  function bg(c, w, h) {
    var sky = ['#ffcf8a', '#ffd9a0', '#ffe3b6', '#ffeccb'];
    for (var y = 0; y < 70; y++) { c.fillStyle = sky[Math.min(3, y / 18 | 0)]; c.fillRect(0, y, w, 1); }
    var sx = (w * 0.7) | 0; c.fillStyle = '#ff9a5a'; c.fillRect(sx + 3, 18, 8, 14); c.fillRect(sx + 1, 20, 12, 10); c.fillRect(sx, 22, 14, 6); c.fillStyle = '#ffb07a'; c.fillRect(sx + 3, 21, 6, 6);
    for (var x = 0; x < w; x++) { var hh = Math.max(0, 14 - Math.abs(x - w * 0.3) * 0.25) | 0; c.fillStyle = '#7aa86a'; c.fillRect(x, 70 - hh, 1, hh); }
    for (var y2 = 70; y2 < h; y2++) { c.fillStyle = y2 % 6 < 3 ? '#e8cf98' : '#e2c58a'; c.fillRect(0, y2, w, 1); }
    for (var n = 0; n < 120; n++) { c.fillStyle = n % 2 ? '#d2b072' : '#f4e0b0'; c.fillRect((n * 41) % w, 72 + (n * 23) % (h - 72), 1, 1); }
    // 가운데 물웅덩이
    c.fillStyle = '#5ab0d8'; c.fillRect(w / 2 - 12, 96, 24, 6); c.fillStyle = '#7ecbe8'; c.fillRect(w / 2 - 10, 96, 20, 2);
    c.fillStyle = '#ffffff'; c.fillRect(w / 2 - 6, 97, 3, 1);
  }
  function render(ctx, s, view) {
    ctx.save(); if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    PIX.blit(ctx, PIX.lowres('tugbg', W, H, U, bg), 0, 0, W, H);
    var shift = s.m * 170, ry = 330;
    // 줄
    ctx.fillStyle = '#b8864a'; ctx.fillRect(60, ry - 3, W - 120, 8); ctx.fillStyle = '#d8a66a'; ctx.fillRect(60, ry - 3, W - 120, 3);
    for (var k = 60; k < W - 60; k += 16) { ctx.fillStyle = '#8a5f2a'; ctx.fillRect(Math.round(k + (shift % 16)), ry - 2, 4, 6); }
    // 가운데 깃발
    var fx = W / 2 + shift; ctx.fillStyle = '#e8433a'; ctx.fillRect(Math.round(fx - 3), ry - 34, 6, 34); ctx.fillStyle = '#ffd24a'; ctx.fillRect(Math.round(fx + 3), ry - 34, 22, 14);
    // 선 (넘어가면 짐)
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; [W / 2 - 170, W / 2 + 170].forEach(function (x) { ctx.fillRect(Math.round(x - 2), ry + 30, 4, 60); });
    // 선수 (각자 세 명처럼 보이게: 본인 + 그림자 둘)
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p], dir = p ? 1 : -1, baseX = W / 2 + dir * 260 + shift, lean = o.pressT > 0 ? 6 : 0;
      for (var q = 2; q >= 0; q--) {
        var x = baseX + dir * q * 70, sz = q === 0 ? 36 : 26;
        var an = s.over > -2 || s.roundOver > 0 ? ((s.over === p || (s.roundOver > 0 && s.loser !== p)) ? 'win' : 'hurt') : o.pressT > 0 ? 'swing' : 'run';
        ctx.globalAlpha = q === 0 ? 1 : 0.85;
        drawChar(ctx, p, x + dir * lean, ry - (q === 0 ? 30 : 20), sz, { face: -dir, anim: an, frame: an === 'swing' ? 1 : null, t: s.t, phase: q * 0.3 + p });
        ctx.globalAlpha = 1;
      }
      // 힘(스태미나) 막대
      var bx = p ? W - 210 : 30;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(bx, 470, 180, 16);
      ctx.fillStyle = o.st < 20 ? '#ff5a4a' : o.st < 50 ? '#ffb43a' : '#5cc85c'; ctx.fillRect(bx, 470, 180 * o.st / 100, 16);
    }
    ctx.restore();
    for (var p2 = 0; p2 < 2; p2++) {
      var bx2 = (view.mirror ? 1 - p2 : p2) ? W - 210 : 30;
      txt(ctx, '힘', bx2 + 90, 500, 13, 'rgba(60,40,20,0.8)', 'center', false);
      // 박자 원: 박자에 맞춰 줄어드는 원, 작은 원에 겹칠 때 누르기
      var cx = (view.mirror ? 1 - p2 : p2) ? W - 120 : 120, cy = 400, ph = (s.bt % BEAT) / BEAT, rr = 14 + (1 - ph) * 40;
      ctx.strokeStyle = 'rgba(80,50,20,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.stroke();
      ctx.strokeStyle = onBeat(s) ? '#ff7a1a' : 'rgba(80,50,20,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.stroke();
      if (s.pl[p2].hit > 0) { ctx.fillStyle = 'rgba(255,200,80,' + s.pl[p2].hit * 4 + ')'; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, 7); ctx.fill(); }
      s.fx.forEach(function (f) { if (f.p !== p2) return; txtOutline(ctx, f.txt, cx, 250 - (0.5 - f.t) * 40, f.tired ? 16 : 22, f.tired ? '#9ad0ff' : '#ff7a1a'); });
    }
    scoreHud(ctx, view, s.wins[0], s.wins[1], ROUNDS + '판 먼저');
    if (s.start > 0 && s.over < -1) banner(ctx, s.round === 1 ? '줄다리기' : s.round + '판', '화면을 눌러 영차! 원이 작은 원에 겹칠 때 누르면 두 배 힘');
    else if (s.roundOver > 0 && s.over < -1) banner(ctx, s.rmsg, s.wins[0] + ' : ' + s.wins[1]);
    if (s.over > -2) banner(ctx, s.msg);
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(), o = s.pl[p]; mem.an = mem.an || 0; inp.an = mem.an;
    if (s.start > 0 || s.over > -2 || s.roundOver > 0) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    mem.cd = (mem.cd || 0) - DT;
    var extra = [3.2, 1.3, 0.7][L], beatSkill = [0.25, 0.82, 0.96][L], terr = [0.16, 0.07, 0.035][L];
    var bi = Math.floor(s.bt / BEAT);
    if (mem.round !== s.round) { mem.round = s.round; mem.plan = -1; mem.at = -1; }
    if (!(mem.plan >= bi + 1) && (mem.at < 0 || mem.at === undefined || s.bt > mem.at + 0.2)) { // 다음 박자를 노림: 박자 시각 + 오차
      mem.plan = bi + 1; var r0 = rnd({ seed: (bi * 131 + p * 17 + s.seed) | 0 });
      mem.at = r0 < beatSkill ? (bi + 1) * BEAT + (rnd({ seed: (bi * 71 + p * 5 + s.seed) | 0 }) - 0.5) * 2 * terr : -1;
    }
    if (mem.at > 0 && s.bt >= mem.at && o.st > 12) { mem.at = -1; mem.an++; inp.an = mem.an; return inp; }
    var r = rnd({ seed: (s.t * 977 + p * 31 + s.seed) | 0 });
    if (o.st < [8, 55, 70][L]) return inp; // 지치면 쉬기 (어려울수록 힘을 아껴 박자에 씀)
    if (mem.cd <= 0) { mem.cd = (1 / extra) * (0.7 + r * 0.6); if (!onBeat(s) || L === 0) { mem.an++; inp.an = mem.an; } }
    return inp;
  }

  GAMES.push({
    id: 'tug', music: 'race', name: '줄다리기 연타', sub: '박자 맞춰 영차!', color: '#b8864a',
    controls: 'tap', mirror: true, labels: {},
    bands: ['#ffcf8a', '#e8cf98'],
    local: { side: true },
    help: '화면 아무 데나 눌러 줄을 당겨요(한 폰 둘이서는 각자 내 쪽 반). 큰 원이 줄어들어 작은 원에 겹칠 때 누르면 "영차!" 두 배 힘, 4번 연속 맞추면 더 세요. 마구 누르면 힘 막대가 줄어 약해지니 숨 고르며 박자에 맞춰요. 깃발을 상대 쪽 선 너머로 끌어오면 그 판 승리, 2판 먼저 이기면 승리.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
