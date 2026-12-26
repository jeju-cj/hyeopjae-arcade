'use strict';
// 19. 서부 결투 — 등을 맞대고 다섯 걸음, 이번 판의 진짜 신호가 나오면 돌아서 빵!
// 원작에서 배운 점(닌텐도 '빨리 쏘기'류): 총을 내린 채 기다리다 신호에 맞춰 쏘고, 신호 전에 쏘면 짐.
// 가짜 신호 판에서는 비슷한 소리가 섞여 나와 참을성이 중요함.
// 더한 재미: 판마다 진짜 신호가 바뀜(종·신호총·호루라기·북·빨간 깃발), 비슷한 가짜(꼬끼오 포함),
// 깃발 판은 눈으로 보는 신호, 결승 판은 가짜가 더 많음, 반응 시간 표시와 가장 빠른 손 기록,
// 이긴 순간 슬로 모션·총구 불꽃·모자 날아가기.
(function () {
  var WIN = 3, INTRO = 2.2, WALK = 2.6, RES = 2.8, PEND = 0.3;
  var CUES = {
    bell: { word: '땡!', name: '종소리', snd: 'c_bell', fakes: ['f_lowbell', 'f_dingdong', 'f_rooster'] },
    gun: { word: '탕!', name: '신호총', snd: 'c_gun', fakes: ['f_balloon', 'f_pop', 'f_clap', 'f_rooster'] },
    whistle: { word: '삐익!', name: '호루라기', snd: 'c_whistle', fakes: ['f_kettle', 'f_bird', 'f_rooster'] },
    drum: { word: '둥!', name: '북소리', snd: 'c_drum', fakes: ['f_knock', 'f_wood', 'f_rooster'] },
    flag: { word: '빨간 깃발', name: '빨간 깃발', snd: 'c_flag', flag: '#e8433a', fakes: ['f_flag'] }
  };
  var FAKES = {
    f_lowbell: { word: '떵~' }, f_dingdong: { word: '띵동' }, f_rooster: { word: '꼬끼오!' }, f_balloon: { word: '펑!' }, f_pop: { word: '퐁!' },
    f_clap: { word: '짝!' }, f_kettle: { word: '삐이~' }, f_bird: { word: '삐요삐요' }, f_knock: { word: '쿵쿵' }, f_wood: { word: '똑!' },
    f_flag: { word: '', flags: ['#3a6fd8', '#ffd24a', '#ffffff', '#5cc85c'] }
  };
  var KEYS = ['bell', 'gun', 'whistle', 'drum', 'flag'];
  var GX = 470, GY = 352, FAR = 330;
  function create(seed, opts) {
    var s = { seed: seed | 0, t: 0, over: -2, wins: [0, 0], round: 0, fx: [], online: !!(opts && opts.online), best: [9, 9], start: 0.01, pt: [0, 0] };
    newRound(s);
    return s;
  }
  function newRound(s) {
    s.round++;
    var key = s.round === 1 ? 'bell' : KEYS[Math.floor(rnd(s) * KEYS.length)];
    var last = s.wins[0] === WIN - 1 && s.wins[1] === WIN - 1;
    var nf = s.round === 1 ? 1 : last ? 3 : 1 + Math.floor(rnd(s) * 3);
    s.cue = key; s.ph = 'intro'; s.phT = 0; s.wait = 1.8 + rnd(s) * 3.4 + nf * 0.7; s.fireT = 0;
    s.fakes = [];
    for (var i = 0; i < nf; i++) {
      var fl = CUES[key].fakes, f = fl[Math.floor(rnd(s) * fl.length)];
      s.fakes.push({ at: 0.9 + (s.wait - 1.5) * (i + 0.3 + rnd(s) * 0.5) / nf, k: f, col: FAKES[f].flags ? FAKES[f].flags[Math.floor(rnd(s) * 4)] : null, done: false });
    }
    s.sign = null; s.shot = null; s.pend = null; s.last = last;
  }
  function isFlag(k) { return !!((CUES[k] && CUES[k].flag) || (FAKES[k] && FAKES[k].flags)); }
  // 온라인: 각자 화면에서 본 대로 반응 시간을 붙여 보냄 (누른 순간의 값을 유지)
  var stampAn = [null, null], stampRt = [-1, -1];
  function stamp(s, inp, p) {
    if (stampAn[p] !== inp.an) { stampAn[p] = inp.an; stampRt[p] = s.ph === 'fire' && !s.shot ? s.fireT : -1; }
    inp.rt = stampRt[p];
  }
  function decide(s, w, why, rts) {
    var l = 1 - w;
    s.shot = { w: w, l: l, why: why, rt: rts || [null, null], t: 0 };
    s.wins[w]++; s.ph = 'res'; s.phT = 0; s.pend = null;
    if (why === 'fast') { ev(s, 'shot'); impact(s, w ? 300 : 640, GY - 50, 2, '#fff2a0'); if (rts && rts[w] != null) s.best[w] = Math.min(s.best[w], rts[w]); }
    else { ev(s, 'misfire'); ev(s, 'lose'); }
    ev(s, 'mwest');
  }
  function step(s, inp) {
    s.t += DT;
    s.fx.forEach(function (f) { f.t -= DT; }); s.fx = s.fx.filter(function (f) { return f.t > 0; });
    var pr = [pressed(s, 0, inp[0], 'a'), pressed(s, 1, inp[1], 'a')];
    for (var q = 0; q < 2; q++) { s.pt[q] = Math.max(0, s.pt[q] - DT); if (pr[q]) s.pt[q] = 0.18; }
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    s.phT += DT;
    if (s.sign) { s.sign.t += DT; if (s.sign.t > (s.sign.real ? 0.7 : 0.9)) s.sign = null; }
    if (s.ph === 'intro') {
      if (s.phT > 0.5 && !s.previewed) { s.previewed = 1; ev(s, CUES[s.cue].snd); }
      if (s.phT >= INTRO) { s.ph = 'walk'; s.phT = 0; s.steps = 0; s.previewed = 0; }
    } else if (s.ph === 'walk') {
      var st = Math.floor(s.phT / (WALK / 5.5));
      if (st > s.steps && st <= 5) { s.steps = st; ev(s, 'step'); }
      if (s.phT >= WALK) { s.ph = 'wait'; s.phT = 0; ev(s, 'mstop'); ev(s, 'wind'); }
    } else if (s.ph === 'wait') {
      s.fakes.forEach(function (f) { if (!f.done && s.phT >= f.at) { f.done = true; ev(s, f.k); s.sign = { k: f.k, real: false, t: 0, col: f.col }; } });
      if (s.phT >= s.wait) { s.ph = 'fire'; s.phT = 0; s.fireT = 0; ev(s, CUES[s.cue].snd); s.sign = { k: s.cue, real: true, t: 0, col: CUES[s.cue].flag }; }
    } else if (s.ph === 'fire') {
      s.fireT += DT;
      if (s.pend) { s.pend.t += DT; if (s.pend.t >= PEND) decide(s, s.pend.p, 'fast', s.pend.rts); }
      if (s.ph === 'fire' && s.fireT > 3) { s.fx.push({ k: 'miss', t: 1.4 }); newRoundSoon(s); }
    } else if (s.ph === 'res') {
      if (s.shot) s.shot.t += DT;
      if (s.phT >= RES) {
        if (s.wins[0] >= WIN || s.wins[1] >= WIN) { var w = s.wins[0] >= WIN ? 0 : 1; s.over = w; s.msg = CHAR[w].name + ' 승리!'; s.loser = 1 - w; ev(s, 'win'); return; }
        newRound(s);
      }
      return;
    }
    // 누름 처리
    var order = rnd(s) < 0.5 ? [0, 1] : [1, 0];
    order.forEach(function (p) {
      if (!pr[p] || s.ph === 'res' || s.over > -2) return;
      var rt = inp[p].rt != null ? inp[p].rt : (s.ph === 'fire' ? s.fireT : -1);
      if (s.ph === 'intro') return; // 신호 미리 듣기 중에는 무시
      if (rt < 0) { // 신호 전에 쏨 = 반칙
        s.fx.push({ k: 'foul', p: p, t: 1.5, word: s.sign && !s.sign.real ? FAKES[s.sign.k].word : '' });
        decide(s, 1 - p, 'foul');
        return;
      }
      if (s.ph !== 'fire') return;
      if (!s.online) { var rts = [null, null]; rts[p] = rt; decide(s, p, 'fast', rts); return; }
      // 온라인: 상대 반응 기록이 늦게 올 수 있어 잠깐 기다렸다가 더 빠른 쪽을 고름
      if (!s.pend) { var r0 = [null, null]; r0[p] = rt; s.pend = { p: p, t: 0, rts: r0 }; }
      else if (s.pend.p !== p) { s.pend.rts[p] = rt; if (rt < s.pend.rts[s.pend.p]) s.pend.p = p; decide(s, s.pend.p, 'fast', s.pend.rts); }
    });
  }
  function newRoundSoon(s) { s.round--; newRound(s); }
  function result(s) { return s.over > -2 && s.overT > 2.4 ? { winner: s.over } : null; }

  // ---------- 도트 그림 ----------
  var U = 4;
  function bg(c, w, h) {
    var sky = ['#3a2a5a', '#6a3a6a', '#b04a5a', '#e8704a', '#ffa04a', '#ffc86a'];
    for (var y = 0; y < 82; y++) { c.fillStyle = sky[Math.min(5, (y / 14) | 0)]; c.fillRect(0, y, w, 1); }
    // 해
    var sx = (w * 0.5) | 0, sy = 70; for (var yy = -16; yy <= 16; yy++) for (var xx = -16; xx <= 16; xx++) if (xx * xx + yy * yy < 256 && sy + yy < 84) { c.fillStyle = yy < -6 ? '#fff0a0' : '#ffd86a'; c.fillRect(sx + xx, sy + yy, 1, 1); }
    // 메사 (먼 바위산)
    c.fillStyle = '#8a3a3a';
    [[10, 60, 36], [70, 66, 24], [150, 58, 40], [200, 68, 20]].forEach(function (m) { c.fillRect(m[0], m[1], m[2], 84 - m[1]); c.fillRect(m[0] - 3, m[1] + 6, m[2] + 6, 84 - m[1] - 6); });
    c.fillStyle = '#a84a3a'; [[10, 60, 36], [150, 58, 40]].forEach(function (m) { c.fillRect(m[0], m[1], 4, 84 - m[1]); });
    // 땅
    for (var y2 = 82; y2 < h; y2++) { c.fillStyle = y2 < 86 ? '#c8783a' : (y2 % 7 < 3 ? '#e0a058' : '#d8954e'); c.fillRect(0, y2, w, 1); }
    for (var n = 0; n < 160; n++) { c.fillStyle = n % 2 ? '#b87838' : '#f0c078'; c.fillRect((n * 47) % w, 86 + (n * 19) % (h - 86), 1, 1); }
    // 선인장
    function cactus(x, y, k) { c.fillStyle = '#3e7a3a'; c.fillRect(x, y - 14 * k, 4 * k, 14 * k); c.fillRect(x - 4 * k, y - 10 * k, 3 * k, 3 * k); c.fillRect(x - 4 * k, y - 13 * k, 2 * k, 4 * k); c.fillRect(x + 4 * k, y - 8 * k, 3 * k, 2 * k); c.fillRect(x + 6 * k, y - 11 * k, 2 * k, 4 * k); c.fillStyle = '#5ca050'; c.fillRect(x + 1, y - 14 * k, 1, 14 * k); }
    cactus(24, 100, 1); cactus(214, 104, 1); cactus(196, 96, 0.6 + 0.4);
    // 먼 마을
    c.fillStyle = '#7a4a3a'; c.fillRect(96, 72, 16, 12); c.fillRect(114, 76, 10, 8); c.fillStyle = '#5a3428'; c.fillRect(100, 70, 8, 2); c.fillRect(102, 78, 3, 6);
  }
  function hat(ctx, x, y, r, face, fly) {
    ctx.save(); ctx.translate(x, y); if (fly) ctx.rotate(fly); ctx.scale(face, 1);
    var k = r / 22;
    ctx.fillStyle = '#6a4024'; ctx.fillRect(-26 * k, -2 * k, 52 * k, 6 * k);
    ctx.fillStyle = '#8a5a30'; ctx.fillRect(-14 * k, -18 * k, 28 * k, 17 * k); ctx.fillRect(-18 * k, -10 * k, 36 * k, 9 * k);
    ctx.fillStyle = '#3a2416'; ctx.fillRect(-14 * k, -6 * k, 28 * k, 4 * k);
    ctx.fillStyle = '#a8703c'; ctx.fillRect(-10 * k, -16 * k, 6 * k, 8 * k);
    ctx.restore();
  }
  function gun(ctx, x, y, face, up) {
    ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); ctx.rotate(up ? 0 : 1.1);
    ctx.fillStyle = '#3a3e48'; ctx.fillRect(0, -4, 30, 7); ctx.fillStyle = '#8a92a0'; ctx.fillRect(2, -4, 26, 2);
    ctx.fillStyle = '#6a4024'; ctx.fillRect(-4, -2, 8, 14);
    ctx.restore();
  }
  function cowboy(ctx, s, p, view) {
    var dir = p ? 1 : -1, x, face, an = 'idle', up = false, kb = 0, hatFly = null;
    if (s.ph === 'intro') { x = GX + (p ? 30 : -30); face = dir; }
    else if (s.ph === 'walk') { var k = Math.min(1, s.phT / WALK); x = GX + dir * (30 + k * (FAR - 30)); face = dir; an = 'run'; }
    else { x = GX + dir * FAR; face = dir; }
    if (s.ph === 'res' && s.shot) {
      var t = s.shot.t;
      if (p === s.shot.w) { face = -dir; up = s.shot.why === 'fast'; an = t > 0.9 ? 'win' : 'idle'; }
      else { face = s.shot.why === 'fast' ? -dir : dir; an = 'hurt'; kb = s.shot.why === 'fast' ? Math.min(1, t * 3) * 30 : 0; if (s.shot.why === 'fast') hatFly = t; }
    }
    if (s.ph === 'fire' && s.pt[p] > 0) { face = -dir; up = true; }
    if (s.over > -2) { an = s.over === p ? 'win' : 'hurt'; face = -dir; }
    var cx = x + dir * kb, cy = GY;
    drawChar(ctx, p, cx, cy, 34, { face: face, anim: an, t: s.t, phase: p });
    if (hatFly != null) { var ht = Math.min(1.2, hatFly); hat(ctx, cx + dir * ht * 140, cy - 40 - Math.sin(Math.min(1, ht) * Math.PI) * 110 + Math.max(0, ht - 1) * 200, 30, face, ht * 9); }
    else hat(ctx, cx, cy - 30, 30, face);
    gun(ctx, cx + face * 20, cy + 8, face, up);
    if (up && s.ph === 'res' && s.shot && s.shot.t < 0.18 && p === s.shot.w) { // 총구 불꽃
      ctx.fillStyle = '#fff6b0'; var mx = cx + face * 54, my = cy + 6;
      ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2, rr = i % 2 ? 10 : 26; ctx.lineTo(mx + Math.cos(a) * rr, my + Math.sin(a) * rr); } ctx.fill();
    }
    void view;
  }
  function render(ctx, s, view) {
    var tens = s.ph === 'wait' ? Math.min(1, s.phT / 2) : s.ph === 'fire' ? 1 : 0;
    var slow = s.ph === 'res' && s.shot && s.shot.why === 'fast' && s.shot.t < 0.5, zoom = slow ? 1 + (0.5 - s.shot.t) * 0.12 : 1;
    ctx.save(); if (view.mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    if (zoom !== 1) { ctx.translate(GX, GY); ctx.scale(zoom, zoom); ctx.translate(-GX, -GY); }
    PIX.blit(ctx, PIX.lowres('duelbg', W, H, U, bg), 0, 0, W, H);
    // 굴러가는 덤불
    if (s.ph === 'wait' || s.ph === 'fire') {
      var tx = ((s.phT * 120 + (s.round * 211) % 300) % (W + 200)) - 100, ty = GY + 34 - Math.abs(Math.sin(s.phT * 5)) * 18;
      ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 3; for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(tx, ty, 12 + i * 3, s.phT * 6 + i, s.phT * 6 + i + 4); ctx.stroke(); }
    }
    // 총알 자국
    if (s.ph === 'res' && s.shot && s.shot.why === 'fast' && s.shot.t < 0.45) {
      var w = s.shot.w, x0 = GX + (w ? 1 : -1) * FAR - (w ? 54 : -54), x1 = GX + (w ? -1 : 1) * FAR, a = 1 - s.shot.t / 0.45;
      ctx.fillStyle = 'rgba(255,250,200,' + a + ')'; ctx.fillRect(Math.min(x0, x1), GY + 4, Math.abs(x1 - x0), 5);
      ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fillRect(Math.min(x0, x1), GY + 5, Math.abs(x1 - x0), 2);
    }
    cowboy(ctx, s, 0, view); cowboy(ctx, s, 1, view);
    drawImpacts(ctx, s);
    // 신호 (깃발은 가운데 장대에서)
    if (s.sign && isFlag(s.sign.k)) {
      var up2 = Math.min(1, s.sign.t * 8), col = s.sign.col;
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(GX - 3, GY - 150, 6, 170);
      ctx.fillStyle = col; ctx.fillRect(GX + 3, GY - 150 + (1 - up2) * 100, 70, 44);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(GX + 3, GY - 150 + (1 - up2) * 100 + 36, 70, 8);
    }
    ctx.restore();
    // 긴장감: 위아래 검은 띠가 천천히 조여 옴
    if (tens > 0) { var bh = 30 + tens * 40; ctx.fillStyle = 'rgba(10,6,12,' + (0.6 + tens * 0.3) + ')'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
    // 소리 신호 글자 (진짜·가짜 같은 모양이라 잘 들어야 해요)
    if (s.sign && !isFlag(s.sign.k)) {
      var word = s.sign.real ? CUES[s.sign.k].word : FAKES[s.sign.k].word, k2 = Math.min(1, s.sign.t * 10), sc = 0.6 + k2 * 0.6 - Math.max(0, s.sign.t - 0.12) * 0.3;
      ctx.save(); ctx.translate(GX, 150); ctx.scale(Math.max(0.8, sc), Math.max(0.8, sc));
      ctx.fillStyle = '#ffe14a'; ctx.beginPath(); for (var j = 0; j < 16; j++) { var an = j / 16 * Math.PI * 2, rr = j % 2 ? 44 : 64; ctx.lineTo(Math.cos(an) * rr * 1.5, Math.sin(an) * rr * 0.8); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a3a10'; ctx.lineWidth = 4; ctx.stroke();
      txtOutline(ctx, word, 0, 2, 34, '#c8201a', '#fff');
      ctx.restore();
    }
    // 내 총 버튼 (누르면 쑥)
    for (var p = 0; p < 2; p++) {
      var sp = view.mirror ? 1 - p : p, bx = sp ? W - 70 : 70, by = H - 90, prs = s.pt[p] > 0 ? 5 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(bx, by + 10, 46, 20, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a1a14'; ctx.beginPath(); ctx.ellipse(bx, by + 6, 44, 18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = s.ph === 'fire' ? '#ff4a3a' : '#c8302a'; ctx.beginPath(); ctx.ellipse(bx, by + prs - 2, 42, 17, 0, 0, 7); ctx.fill();
      txt(ctx, '빵!', bx, by + prs - 3, 18, '#fff');
    }
    // 안내 글자
    var cue = CUES[s.cue];
    if (s.ph === 'intro' && s.over < -1) {
      ctx.fillStyle = 'rgba(20,10,20,0.72)'; rrect(ctx, GX - 230, 120, 460, 168, 18); ctx.fill();
      txtOutline(ctx, s.last ? '결승 판! 가짜가 더 많아요' : s.round + '판', GX, 150, 20, '#ffd86a', '#3a1a0a');
      txt(ctx, '이번 신호', GX, 186, 16, '#f0d8b8');
      txtOutline(ctx, cue.flag ? '빨간 깃발이 오르면' : cue.name + ' "' + cue.word + '"', GX, 222, 30, cue.flag ? '#ff6a5a' : '#fff6c0', '#3a1a0a');
      txt(ctx, '다른 소리·다른 색에 쏘면 져요!', GX, 262, 15, '#ffb0a0');
    } else if (s.ph === 'walk') {
      txtOutline(ctx, ['', '하나', '둘', '셋', '넷', '다섯'][Math.min(5, s.steps)] || '', GX, 140, 30, '#fff', '#3a1a0a');
    } else if (s.ph === 'wait' && !s.sign) {
      txt(ctx, cue.flag ? '빨간 깃발을 기다려요…' : '"' + cue.word + '" 를 기다려요…', GX, 128, 16, 'rgba(255,240,220,0.8)');
    }
    s.fx.forEach(function (f) {
      if (f.k === 'foul') { var spf = view.mirror ? 1 - f.p : f.p; txtOutline(ctx, (f.word ? f.word + ' 에 속았어요!' : '성급했어요!'), spf ? W - 230 : 230, 210, 24, '#ffb0a0', '#3a1010'); }
      if (f.k === 'miss') txtOutline(ctx, '둘 다 안 쐈어요, 다시!', GX, 210, 24, '#fff', '#3a1010');
    });
    if (s.ph === 'res' && s.shot && s.shot.why === 'fast') {
      for (var p2 = 0; p2 < 2; p2++) {
        var r = s.shot.rt[p2], sp2 = view.mirror ? 1 - p2 : p2;
        if (r != null) txtOutline(ctx, r.toFixed(3) + '초', sp2 ? W - 200 : 200, 206, p2 === s.shot.w ? 30 : 20, p2 === s.shot.w ? '#fff36a' : '#ddd', '#3a1a0a');
      }
      if (s.shot.t > 0.6) txtOutline(ctx, CHAR[s.shot.w].name + ' 명중!', GX, 160, 30, '#fff', '#7a1a10');
    }
    scoreHud(ctx, view, s.wins[0], s.wins[1], WIN + '판 먼저');
    if (s.over > -2) {
      var bb = Math.min(s.best[0], s.best[1]);
      banner(ctx, s.msg, bb < 9 ? '가장 빠른 손 ' + bb.toFixed(3) + '초' : '');
    }
  }

  // ---------- 컴퓨터 ----------
  function ai(s, p, mem) {
    var inp = emptyInput(); mem.an = mem.an || 0; inp.an = mem.an;
    if (s.over > -2) return inp;
    var L = (mem.lvl || 1) < 0.85 ? 0 : (mem.lvl || 1) < 1.15 ? 1 : 2;
    var r = function (k) { return rnd({ seed: (s.round * 977 + k * 131 + p * 17 + s.seed) | 0 }); };
    if (mem.round !== s.round) { mem.round = s.round; mem.at = -1; mem.fk = {}; mem.jump = r(1) < [0.03, 0.01, 0][L] ? 0.5 + r(2) * 2 : -1; }
    if (s.ph === 'wait') {
      if (mem.jump > 0 && s.phT > mem.jump) { mem.jump = -1; mem.an++; inp.an = mem.an; return inp; }
      var sid = s.sign && !s.sign.real ? s.sign.k + Math.round((s.phT - s.sign.t) * 10) : null;
      if (sid && !mem.fk[sid]) {
        mem.fk[sid] = 1;
        if (r(3 + Object.keys(mem.fk).length) < [0.3, 0.12, 0.04][L]) mem.at = s.t + [0.3, 0.24, 0.2][L];
      }
    } else if (s.ph === 'fire') {
      if (mem.at < 0 && !mem.fired) { mem.fired = 1; mem.at = s.t + [0.32, 0.25, 0.2][L] + r(5) * [0.16, 0.08, 0.06][L]; }
    } else mem.fired = 0;
    if (mem.at > 0 && s.t >= mem.at) { mem.at = -1; mem.an++; inp.an = mem.an; }
    return inp;
  }

  GAMES.push({
    id: 'duel', music: 'western', name: '서부 결투', sub: '진짜 신호에만 빵!', color: '#c8783a',
    controls: 'tap', mirror: true, labels: {},
    bands: ['#ffa04a', '#d8954e'],
    local: { side: true },
    calm: ['step'],
    help: '판마다 처음에 이번 진짜 신호(종·신호총·호루라기·북·빨간 깃발)를 알려 줘요. 등을 맞대고 다섯 걸음 떨어진 뒤, 그 신호가 나오는 순간 화면(한 폰 둘이서는 내 쪽 반)을 눌러 먼저 쏘면 그 판 승리. 신호 전에 누르거나 비슷한 가짜 소리(꼬끼오 등)·다른 색 깃발에 누르면 반칙으로 져요. 3판 먼저 이기면 승리, 결승 판은 가짜가 더 많아요.',
    create: create, step: step, render: render, ai: ai, result: result, stamp: stamp
  });
})();
