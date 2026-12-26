'use strict';
// 8. 귤 비행대 — 세로로 흐르는 제주 하늘 슈팅 (둘이 같이 날며 점수 대결)
(function () {
  var LIVES = 5, BOMBS = 3, MAXLV = 10, HITR = 5, SCROLL = 70;
  var KILL = { gull: 100, swirl: 150, boat: 400, heavy: 800, hawk: 200, mine: 150, jet: 500, mid: 6000, boss: 25000 };
  var HP = { gull: 2, swirl: 3, boat: 12, heavy: 24, hawk: 4, mine: 6, jet: 16, mid: 1300, boss: 12000 };
  var RAD = { gull: 18, swirl: 17, boat: 24, heavy: 36, hawk: 18, mine: 16, jet: 26, mid: 62, boss: 92 };
  // 10 스테이지: 배경·적·보스가 스테이지마다 달라지고 점점 어려워짐
  var NST = 10;
  var THEME = [
    { name: '제주 앞바다', sea: '#2390b8', w1: '#3aa6cb', w2: '#1b7ea6', isl: 1, tint: null, cl: 0.22 },
    { name: '노을 바다', sea: '#c8603a', w1: '#e08a4a', w2: '#a84a30', isl: 1, tint: '#ff7a3a', cl: 0.25 },
    { name: '비구름 속', sea: '#3a4a5e', w1: '#56677e', w2: '#2a3646', isl: 1, tint: '#6a7a9a', rain: 1, bolt: 1, cl: 0.32 },
    { name: '밤바다', sea: '#141e40', w1: '#26346a', w2: '#0e1430', isl: 1, tint: '#3a3a8a', stars: 1, cl: 0.1 },
    { name: '한라산 눈밭', sea: '#d8e6f0', w1: '#ffffff', w2: '#b8c8d8', tint: '#8ac8ff', snow: 1, cl: 0.3 },
    { name: '오름 들판', sea: '#4f9a5a', w1: '#5fb06a', w2: '#3d7d48', tint: '#5a9a3a', cl: 0.2 },
    { name: '우도 산호 바다', sea: '#27b8b0', w1: '#5ad8cc', w2: '#178a86', isl: 1, tint: '#2ac8b8', cl: 0.2 },
    { name: '불타는 화산', sea: '#3a1e1a', w1: '#ff6a2a', w2: '#7a2a1a', tint: '#ff4a1a', ember: 1, cl: 0.12 },
    { name: '오로라 하늘', sea: '#10284a', w1: '#2a6a8a', w2: '#0a1a34', isl: 1, tint: '#3affb0', stars: 1, aurora: 1, cl: 0.12 },
    { name: '구름 위 끝', sea: '#6a78c0', w1: '#c8d0ff', w2: '#4a529a', tint: '#ff3a8a', stars: 1, cl: 0.4 }
  ];
  var BOSSN = ['먹구름 비행선', '노을 갈매기 왕', '번개 먹구름', '밤 부엉이 비행선', '눈보라 구름', '오름 바람개비 요새', '우도 거북 함선', '화산 불새 비행선', '오로라 해파리', '하늘 끝 먹구름 왕'];
  var MIDN = ['작은 먹구름', '노을 구름', '천둥 구름', '밤 구름', '눈 구름', '바람 구름', '물보라 구름', '연기 구름', '빛 구름', '검은 구름'];
  var BPAT = [
    ['fan', 'spiral', 'rings'], ['burst', 'flower', 'sweep'], ['rain', 'fan', 'spiral'], ['flower', 'wall', 'rings'], ['sweep', 'rain', 'burst'],
    ['wall', 'spiral', 'flower'], ['burst', 'rings', 'sweep'], ['rain', 'wall', 'spiral'], ['flower', 'sweep', 'rings'], ['spiral', 'wall', 'storm']
  ];

  function script(s) {
    var w = [], t, k = s.stage - 1, gap = Math.max(2.0, 3.2 - k * 0.13);
    function add(at, kd, n, pat, x0, g, extra) { for (var i = 0; i < n; i++) w.push({ at: at + i * (g || 0.25), k: kd, pat: pat, x0: typeof x0 === 'function' ? x0(i) : x0, side: extra || 0, i: i }); }
    function wave(at, late) {
      var r = rnd(s), x = 120 + rnd(s) * 720, more = Math.floor(k / 3), pool = ['line', 'sine', 'side', 'vee', 'boat', 'heavy'];
      if (s.stage >= 2) pool.push('hawk', 'hawk');
      if (s.stage >= 3) pool.push('mine');
      if (s.stage >= 4) pool.push('jet', 'zig');
      if (s.stage >= 5) pool.push('circle', 'jet');
      if (s.stage >= 7) pool.push('mine', 'hawk', 'heavy');
      var pick = pool[Math.floor(r * pool.length)];
      switch (pick) {
        case 'line': add(at, 'gull', 5 + more, 'line', function (i) { return x + (i - 2) * 50; }, 0.12); break;
        case 'sine': add(at, 'gull', (late ? 8 : 6) + more, 'sine', x, 0.2); break;
        case 'side': add(at, 'swirl', 5 + more, 'side', 0, 0.28, rnd(s) < 0.5 ? -1 : 1); break;
        case 'vee': add(at, 'gull', (late ? 9 : 7), 'vee', function (i) { return x + (i - 3) * 42; }, 0); break;
        case 'boat': add(at, 'boat', late ? 3 : 2, 'boat', function (i) { return x + (i - 0.5) * 150; }, 0); break;
        case 'heavy': add(at, 'heavy', late && k > 2 ? 2 : 1, 'heavy', function (i) { return i ? 720 : x; }, 0); break;
        case 'hawk': add(at, 'hawk', 3 + more, 'dive', function (i) { return 160 + ((x + i * 230) % 640); }, 0.35); break;
        case 'mine': add(at, 'mine', 3 + more, 'mine', function (i) { return 140 + ((x + i * 260) % 680); }, 0.5); break;
        case 'jet': add(at, 'jet', 2, 'zig', function (i) { return i ? 300 : 660; }, 0.6); break;
        case 'zig': add(at, 'swirl', 6 + more, 'zig', x, 0.25); break;
        case 'circle': add(at, 'swirl', 8, 'circle', clamp(x, 200, 760), 0); break;
      }
    }
    for (t = 2; t < 50; t += gap) wave(t, false);
    add(22, 'heavy', 1, 'heavy', 300, 0); add(38, 'heavy', 1, 'heavy', 660, 0);
    w.push({ at: 52, k: 'mid', pat: 'mid', x0: W / 2 });
    for (t = 72; t < 118; t += gap * 0.88) wave(t, true);
    w.push({ at: 124, k: 'boss', pat: 'boss', x0: W / 2 });
    w.sort(function (a, b) { return a.at - b.at; });
    return w;
  }
  function nextStage(s) {
    s.stage++; s.st = 0; s.wi = 0; s.eb = []; s.waves = script(s); s.banner = 2.8; s.bossOn = 0;
    s.pl.forEach(function (o, p) {
      o.sc += 10000 * (s.stage - 1);
      o.lives = Math.min(9, o.lives + 1);
      o.bombs = Math.min(5, o.bombs + 1);
    });
    ev(s, 'power');
  }
  function create(seed, opts) {
    var s = { seed: seed | 0, t: 0, st: 0, scroll: 0, over: -2, msg: '', start: 2, en: [], ps: [], eb: [], it: [], fx: [], tx: [], pt: [], rings: [], nid: 1, wi: 0, flash: 0, clear: 0, bossOn: 0, stage: 1, banner: 0, solo: !(opts && (opts.local || opts.online)), cont: 0, conts: 0 };
    s.waves = script(s);
    s.pl = [0, 1].map(function (p) { return { x: p ? 620 : 340, y: 470, alive: true, lives: LIVES, bombs: BOMBS, lv: 1, sc: 0, inv: 2.5, dead: 0, cd: 0, anc: null, tp: false, bombT: 0, tilt: 0 }; });
    return s;
  }
  function spawn(s, wv) {
    var big = wv.k === 'mid' || wv.k === 'boss', hk = 1 + (s.stage - 1) * (big ? 0.3 : 0.18);
    var e = { id: s.nid++, k: wv.k, pat: wv.pat, x: wv.x0, y: -40, x0: wv.x0, t: 0, hp: Math.round(HP[wv.k] * hk), mhp: Math.round(HP[wv.k] * hk), hit: 0, side: wv.side, i: wv.i || 0, fire: 0.8 + rnd(s) * 1.2 };
    if (wv.pat === 'side') { e.x = wv.side < 0 ? -30 : W + 30; e.y = 70 + (e.i % 3) * 30; }
    if (wv.pat === 'vee') { e.y = -40 - Math.abs(e.i - 3) * 26; }
    if (wv.k === 'mid' || wv.k === 'boss') { e.y = -120; s.bossOn = e.id; ev(s, 'garbage'); }
    s.en.push(e);
  }
  function aim(s, x, y) { // 가장 가까운 살아 있는 선수 쪽 각도
    var best = null, bd = 1e9;
    s.pl.forEach(function (o) { if (o.alive) { var d = dist(o.x, o.y, x, y); if (d < bd) { bd = d; best = o; } } });
    return best ? Math.atan2(best.y - y, best.x - x) : Math.PI / 2;
  }
  function shoot(s, x, y, ang, sp, r) { sp *= 1 + (s.stage - 1) * 0.045; if (s.eb.length < 440) s.eb.push([x, y, Math.cos(ang) * sp, Math.sin(ang) * sp, r || 6]); }
  function fan(s, x, y, ang, n, spread, sp, r) { for (var i = 0; i < n; i++) shoot(s, x, y, ang + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), sp, r); }
  function ring(s, x, y, n, sp, off, r) { for (var i = 0; i < n; i++) shoot(s, x, y, off + i * Math.PI * 2 / n, sp, r); }

  function moveEnemy(s, e) {
    var t = e.t;
    switch (e.pat) {
      case 'line': e.y = -40 + t * 210; break;
      case 'sine': e.y = -40 + t * 150; e.x = e.x0 + Math.sin(t * 2.4 + e.i * 0.6) * 140; break;
      case 'vee': e.y += 170 * DT; break;
      case 'side': e.x += e.side * -1 * 250 * DT; e.y += (40 + t * 30) * DT; break;
      case 'boat': e.y = -40 + t * SCROLL; break;
      case 'dive': // 내려와 잠깐 멈췄다가 선수 쪽으로 내리꽂음
        if (t < 1.1) e.y = -40 + t * 170; else if (t < 1.7) { if (e.dx == null) { var a0 = aim(s, e.x, e.y); e.dx = Math.cos(a0); e.dy = Math.sin(a0); } } else { e.x += e.dx * 430 * DT; e.y += e.dy * 430 * DT; }
        break;
      case 'mine': e.y = -30 + t * 62; e.x = e.x0 + Math.sin(t * 1.6 + e.i) * 34; if (e.y > 330) { e.hp = 0; e.selfBurst = 1; } break;
      case 'zig': e.y = -40 + t * 125; e.x = e.x0 + (Math.abs((t * 0.8) % 2 - 1) * 2 - 1) * 170; break;
      case 'circle': e.y = -40 + t * 58 + Math.sin(t * 2.2 + e.i * 0.785) * 64; e.x = e.x0 + Math.cos(t * 2.2 + e.i * 0.785) * 110; break;
      case 'heavy': e.y = t < 3 ? -40 + t * 55 : t < 12 ? 125 : 125 + (t - 12) * 70; e.x = e.x0 + Math.sin(t * 0.7) * 70; break;
      case 'mid': e.y = t < 2.5 ? -120 + t * 100 : 130; if (t > 2.5) e.x = W / 2 + Math.sin((t - 2.5) * 0.55) * 270; break;
      case 'boss': e.y = t < 4 ? -120 + t * 62 : 128; if (t > 4) e.x = W / 2 + Math.sin((t - 4) * 0.33) * 210; break;
    }
  }
  function fireBoss(s, e, pat, mid) {
    var a = aim(s, e.x, e.y), slow = mid ? 1.35 : 1, k2;
    switch (pat) {
      case 'fan': if (e.fire <= 0) { e.fire = 0.7 * slow; fan(s, e.x, e.y + 50, a, mid ? 7 : 9, 1.3, 210); } break;
      case 'ring': if (e.fire <= 0) { e.fire = 0.9 * slow; ring(s, e.x, e.y, mid ? 16 : 22, 145, e.t, 7); } break;
      case 'spiral': if (e.fire <= 0) { e.fire = 0.07 * slow; for (k2 = 0; k2 < 3; k2++) shoot(s, e.x, e.y + 20, e.t * 1.9 + k2 * Math.PI * 2 / 3, 165, 6); } break;
      case 'rings': if (e.fire <= 0) { e.fire = 0.55 * slow; ring(s, e.x, e.y, mid ? 18 : 26, 135, e.t * 0.7, 7); if (!mid) ring(s, e.x, e.y, 13, 210, -e.t, 5); } break;
      case 'flower': if (e.fire <= 0) { e.fire = 0.5 * slow; e.alt = (e.alt || 0) + 1; ring(s, e.x, e.y, 16, e.alt % 2 ? 120 : 185, e.alt * 0.2, 6); } break;
      case 'burst': if (e.fire <= 0) { e.fire = 1.0 * slow; fan(s, e.x, e.y + 40, a, 5, 0.7, 230); e.bur = 3; } if (e.bur > 0 && Math.floor(e.t * 7) !== Math.floor((e.t - DT) * 7)) { e.bur--; shoot(s, e.x, e.y + 40, aim(s, e.x, e.y + 40), 320, 5); } break;
      case 'sweep': if (e.fire <= 0) { e.fire = 0.05 * slow; var sa = Math.PI / 2 + Math.sin(e.t * 1.3) * 1.1; shoot(s, e.x - 40, e.y + 40, sa, 260, 5); shoot(s, e.x + 40, e.y + 40, Math.PI - sa, 260, 5); } break;
      case 'wall': if (e.fire <= 0) { e.fire = 1.25 * slow; var gx = clamp(s.pl[0].alive ? s.pl[0].x : s.pl[1].x, 80, W - 80) + (Math.floor(e.t) % 2 ? 60 : -60); for (var x = 20; x < W; x += 38) if (Math.abs(x - gx) > 70) shoot(s, x, e.y + 30, Math.PI / 2, 150, 6); } break;
      case 'rain': if (e.fire <= 0) { e.fire = 0.085 * slow; var rr = rnd(s); shoot(s, 20 + rr * (W - 40), 0, Math.PI / 2 + (rnd(s) - 0.5) * 0.3, 160 + rnd(s) * 100, 5); } break;
      case 'storm': fireBoss(s, e, 'rain', mid); if (Math.floor(e.t * 2) !== Math.floor((e.t - DT) * 2)) ring(s, e.x, e.y, 20, 150, e.t, 6); break;
    }
  }
  function fireEnemy(s, e) {
    e.fire -= DT * (1 + (s.stage - 1) * 0.06);
    if (e.y < 10 || e.y > 420) return;
    var a = aim(s, e.x, e.y), hpk;
    switch (e.k) {
      case 'gull': if (e.fire <= 0) { e.fire = 2.4 + rnd(s) * 1.5; if (rnd(s) < 0.6) shoot(s, e.x, e.y + 10, a, 190); } break;
      case 'swirl': if (e.fire <= 0) { e.fire = 1.8; shoot(s, e.x, e.y, a, 170); } break;
      case 'boat': if (e.fire <= 0) { e.fire = 2.2; e.burst = 3; } if (e.burst > 0 && Math.floor(e.t * 8) !== Math.floor((e.t - DT) * 8)) { e.burst--; shoot(s, e.x, e.y, a, 230, 5); } break;
      case 'heavy': if (e.fire <= 0) { e.fire = 1.6; fan(s, e.x, e.y + 20, a, 5 + Math.floor((s.stage - 1) / 3) * 2, 0.9, 170); } break;
      case 'hawk': if (e.t > 1.1 && e.t < 1.7 && !e.shot) { e.shot = 1; fan(s, e.x, e.y + 10, a, 3, 0.45, 220); } break;
      case 'jet': if (e.fire <= 0) { e.fire = 1.5; e.burst = 5; } if (e.burst > 0 && Math.floor(e.t * 10) !== Math.floor((e.t - DT) * 10)) { e.burst--; shoot(s, e.x, e.y + 16, a, 260, 5); } break;
      case 'mine': break;
      case 'mid':
        if (e.t < 2.5) break;
        fireBoss(s, e, BPAT[s.stage - 1][Math.floor((e.t - 2.5) / 4) % 2], true);
        break;
      case 'boss':
        if (e.t < 4) break;
        hpk = e.hp / e.mhp;
        fireBoss(s, e, BPAT[s.stage - 1][hpk > 0.66 ? 0 : hpk > 0.33 ? 1 : 2], false);
        if (hpk <= 0.33 && Math.floor(e.t * 10) % 25 < 6 && Math.floor(e.t * 20) % 2 === 0) shoot(s, e.x, e.y + 60, a, 330, 5);
        break;
    }
  }
  function killEnemy(s, e, by) {
    var pts = KILL[e.k];
    if (by >= 0) {
      var ob = s.pl[by]; ob.combo = (ob.comboT > 0 ? ob.combo || 0 : 0) + 1; ob.comboT = 0.9;
      var bonus = ob.combo >= 5 ? ob.combo * 20 : 0; ob.sc += pts + bonus;
      if (pts >= 400 || ob.combo % 10 === 0) s.tx.push({ x: e.x, y: e.y - 10, t: 0, txt: ob.combo >= 10 && ob.combo % 10 === 0 ? ob.combo + ' 콤보!' : '+' + (pts + bonus).toLocaleString('ko-KR'), c: by ? '#bfe0ff' : '#ffe08a', sm: 1 });
    }
    boom(s, e.x, e.y, RAD[e.k] / 18);
    if (e.k === 'mine') ring(s, e.x, e.y, 8 + Math.min(8, s.stage), 150, e.t, 6); // 기뢰: 터지면 사방으로 총알
    // 아이템
    var r = rnd(s);
    if (e.k === 'heavy' || e.k === 'mid') { drop(s, e.x - 14, e.y, 'P'); var r3 = rnd(s); drop(s, e.x + 14, e.y, r3 < 0.35 ? 'B' : r3 < 0.6 ? 'S' : 'M', by); }
    else if (e.k === 'boat') drop(s, e.x, e.y, r < 0.35 ? 'P' : r < 0.45 ? 'S' : 'M', by);
    else if (r < 0.09) drop(s, e.x, e.y, 'P'); else if (r < 0.3) drop(s, e.x, e.y, 'M', by);
    if (e.k === 'mid' || e.k === 'boss') { s.bossOn = 0; s.eb = []; s.flash = 0.6; for (var i = 0; i < 6; i++) drop(s, e.x + (i - 2.5) * 30, e.y + (i % 2) * 20, 'M', -1); }
    if (e.k === 'boss') { s.clear = 3.5; ev(s, 'win'); } else ev(s, e.k === 'mid' ? 'tetra' : 'boom');
    if (e.k === 'boss') s.tx.push({ x: W / 2, y: H / 2 + 40, t: 0, txt: '스테이지 ' + s.stage + ' 클리어!', c: '#fff6a0' });
  }
  function drop(s, x, y, k, by) { s.it.push({ x: x, y: y, k: k, vx: (rnd(s) - 0.5) * 80, t: 0, by: by == null ? -1 : by, ph: rnd(s) * 1.6 }); }
  // 귤 동전(메달): 연달아 먹을수록 값이 오르고(원작처럼), 반짝일 때 먹으면 두 배. 내가 떨군 동전을 놓치거나 격추되면 처음 값으로
  var MEDAL = [200, 400, 800, 1200, 2000, 3000];
  function shiny(it) { return (it.t + it.ph) % 1.6 < 0.35; }
  function boom(s, x, y, sz) {
    if (s.fx.length < 70) s.fx.push({ x: x, y: y, t: 0, sz: sz });
    // 불꽃 파편 (크기만큼 많이)
    var n = Math.min(18, Math.round(4 + sz * 5));
    for (var i = 0; i < n && s.pt.length < 240; i++) { var a = rnd(s) * 6.283, v = (60 + rnd(s) * 260) * (0.6 + sz * 0.3); s.pt.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.35 + rnd(s) * 0.45, c: rnd(s) < 0.3 ? 1 : 0, g: rnd(s) < 0.25 }); }
    if (sz >= 1.5 && s.rings.length < 8) s.rings.push({ x: x, y: y, t: 0, r: 40 * sz });
  }

  function stepPlayer(s, p, inp) {
    var o = s.pl[p];
    var bombP = pressed(s, p, inp, 'b'), chgP = pressed(s, p, inp, 'a');
    o.inv = Math.max(0, o.inv - DT); o.bombT = Math.max(0, o.bombT - DT);
    if (!o.alive) {
      // 혼자 할 때: 목숨이 다 떨어지면 이어하기 (버튼이나 화면을 누르면 목숨 5개로 다시)
      var tpE = !!inp.tp && !o.tpWas; o.tpWas = !!inp.tp;
      if (o.lives <= 0 && s.solo && p === 0 && s.cont > 0 && s.cont < 9.4 && (bombP || chgP || tpE)) { o.lives = LIVES; o.dead = 0.4; s.cont = 0; s.conts++; ev(s, 'power'); s.tx.push({ x: W / 2, y: H / 2, t: 0, txt: '이어하기!', c: '#fff6a0' }); }
      if (o.lives > 0) { o.dead -= DT; if (o.dead <= 0) { o.alive = true; o.x = p ? 620 : 340; o.y = 560; o.inv = 3; o.anc = null; } }
      return;
    }
    if (o.y > 480 && o.inv > 2.4) o.y -= 180 * DT; // 다시 날아오르기
    var ox = o.x;
    if (inp.tp) {
      if (!o.tp || !o.anc) o.anc = [o.x - inp.tx, o.y - inp.ty];
      var tx = inp.tx + o.anc[0], ty = inp.ty + o.anc[1], dx = tx - o.x, dy = ty - o.y, d = Math.sqrt(dx * dx + dy * dy), mv = 1500 * DT;
      if (d > mv) { o.x += dx / d * mv; o.y += dy / d * mv; } else { o.x = tx; o.y = ty; }
    } else {
      var len = Math.sqrt(inp.dx * inp.dx + inp.dy * inp.dy), k = len > 1 ? 1 / len : 1;
      var spd = 380 * (1 + (o.evo || 0) * 0.12); o.x += inp.dx * k * spd * DT; o.y += inp.dy * k * spd * DT;
    }
    o.tp = !!inp.tp;
    o.x = clamp(o.x, 20, W - 20); o.y = clamp(o.y, 70, H - 24);
    o.tilt = lerp(o.tilt, clamp((o.x - ox) / DT / 600, -1, 1), 0.2);
    // 자동 발사
    o.cd -= DT;
    if (o.cd <= 0 && s.start <= 0 && s.clear <= 0) {
      o.cd = 0.085;
      var lv = o.lv, vol = Math.floor(s.t / 0.085), Y = o.y - 20, dm = 1 + (lv - 1) * 0.12 + (o.evo || 0) * 0.15; // 단계마다 탄 위력도 12%씩, 기체 진화마다 15%씩 셈
      var P = function (x, y, vx, vy, k) { s.ps.push([x, y, vx, vy, p, k, -1, dm]); };
      // 1 쌍발 / 2 굵은 쌍발 / 3 3갈래 / 4 5갈래 산탄 / 5 보조기 2대 / 6 유도탄 / 7 센 샷건 한 발 + 산탄
      // 8 기체 둘레를 도는 회전 탄 / 9 관통 레이저 / 10(최대) 보조기 4대·7갈래·샷건 연사·회전 탄 6개
      if (lv >= 9) { P(o.x - 7, Y, 0, -1300, 4); P(o.x + 7, Y, 0, -1300, 4); }
      else if (lv >= 2) { P(o.x - 7, Y, 0, -1150, 2); P(o.x + 7, Y, 0, -1150, 2); }
      else { P(o.x - 7, Y, 0, -1100, 1); P(o.x + 7, Y, 0, -1100, 1); }
      if (lv >= 3) { P(o.x - 14, o.y - 12, -170, -1060, lv >= 6 ? 2 : 1); P(o.x + 14, o.y - 12, 170, -1060, lv >= 6 ? 2 : 1); }
      if (lv >= 4) { P(o.x - 20, o.y - 6, -340, -990, 1); P(o.x + 20, o.y - 6, 340, -990, 1); }
      optPos(o).forEach(function (q, i) {
        if (lv >= 9 && vol % 3 === i % 3) P(q[0], q[1] - 8, (i % 2 ? 1 : -1) * 80, -700, 3);
        else P(q[0], q[1] - 10, 0, -1150, lv >= 7 ? 2 : 1);
      });
      if (lv >= 6 && vol % 3 === 0) { P(o.x - 30, o.y, -60, -700, 3); P(o.x + 30, o.y, 60, -700, 3); }
      if (lv >= 7 && vol % (lv >= 10 ? 2 : 4) === 0) P(o.x, o.y - 30, 0, -820, 5); // 샷건 슬러그
      // 기체 진화 특수 공격
      if (o.evo >= 1 && vol % 2 === 0) { P(o.x - 44, o.y + 24, -520, -620, 2); P(o.x + 44, o.y + 24, 520, -620, 2); } // 1차: 날개 끝 사선 탄
    }
    // 2차 진화: 3초마다 굵은 빔 / 3차 진화: 4초마다 앞쪽 큰 폭발
    if (o.evo >= 2 && s.start <= 0) {
      o.beamCd = (o.beamCd == null ? 1 : o.beamCd) - DT;
      if (o.beamCd <= 0) { o.beam = 0.7; o.beamCd = 3; ev(s, 'spike'); }
    }
    if (o.beam > 0) {
      o.beam -= DT;
      var bdm = (1 + (o.lv - 1) * 0.12 + o.evo * 0.15) * 40 * DT;
      s.en.forEach(function (e5) { if (e5.y < o.y && e5.y > -20 && Math.abs(e5.x - o.x) < 30 + RAD[e5.k]) { e5.hp -= bdm; e5.hit = 0.06; e5.lastHit = p; } });
      s.eb = s.eb.filter(function (b5) { return !(b5[1] < o.y && Math.abs(b5[0] - o.x) < 34); });
    }
    if (o.evo >= 3 && s.start <= 0) {
      o.novaCd = (o.novaCd == null ? 2 : o.novaCd) - DT;
      if (o.novaCd <= 0) {
        o.novaCd = 4; var nx = o.x, ny = o.y - 210;
        s.en.forEach(function (e6) { if (dist(e6.x, e6.y, nx, ny) < 150 + RAD[e6.k]) { e6.hp -= e6.k === 'boss' || e6.k === 'mid' ? 60 : 30; e6.hit = 0.1; e6.lastHit = p; } });
        s.eb = s.eb.filter(function (b6) { return dist(b6[0], b6[1], nx, ny) > 170; });
        boom(s, nx, ny, 3); s.rings.push({ x: nx, y: ny, t: 0, r: 170, c: 2 }); ev(s, 'boom');
      }
    }
    // 모아 쏘기 (원작의 차지 샷): 쏘는 동안·맞힐 때 게이지가 3칸까지 차고, 누르면 모은 만큼 센 공격
    if (s.start <= 0) o.chg = Math.min(300, (o.chg || 0) + DT * 9);
    if (chgP && o.chg >= 100) chargeShot(s, p, o);
    if (o.storm > 0) {
      o.storm -= DT;
      var sdm = (1 + (o.lv - 1) * 0.1) * 75 * DT;
      s.en.forEach(function (e7) { if (e7.y < o.y && e7.y > -30 && Math.abs(e7.x - o.x) < 70 + RAD[e7.k]) { e7.hp -= sdm; e7.hit = 0.06; e7.lastHit = p; } });
      s.eb = s.eb.filter(function (b7) { return !(b7[1] < o.y + 20 && Math.abs(b7[0] - o.x) < 80); });
      if (Math.floor(o.storm * 20) % 3 === 0) boom(s, o.x + (rnd(s) - 0.5) * 110, o.y - 80 - rnd(s) * 360, 0.8);
    }
    if (bombP && o.bombs > 0 && o.bombT <= 0) {
      o.bombs--; o.bombT = 2.2; o.inv = Math.max(o.inv, 2.4); s.flash = 0.5;
      s.eb = []; ev(s, 'boom');
      s.en.forEach(function (e) { if (e.y > -20) { e.hp -= e.k === 'boss' || e.k === 'mid' ? 60 : 40; e.hit = 0.1; } });
      for (var b = 0; b < 8; b++) boom(s, o.x + Math.cos(b) * 120, o.y - 120 + Math.sin(b) * 90, 2);
      s.rings.push({ x: o.x, y: o.y, t: 0, r: 700, c: 3 });
    }
  }
  function chargeShot(s, p, o) {
    var n = Math.floor(o.chg / 100); o.chg = 0; o.chgFx = 0.5;
    var dm = 1 + (o.lv - 1) * 0.12 + (o.evo || 0) * 0.15;
    s.ps.push([o.x, o.y - 30, 0, -760, p, 6, -1, dm * (n >= 2 ? 1.4 : 1)]); // 귤 대포: 맞으면 크게 터짐
    if (n >= 2) for (var k = 0; k < 6; k++) { var a = -Math.PI / 2 + (k - 2.5) * 0.35; s.ps.push([o.x + (k - 2.5) * 10, o.y - 10, Math.cos(a) * 520, Math.sin(a) * 520, p, 3, -1, dm * 2.2]); }
    if (n >= 3) { o.storm = 1.3; s.flash = Math.max(s.flash, 0.2); }
    s.tx.push({ x: o.x, y: o.y - 50, t: 0, txt: ['', '귤 대포!', '귤 대포 + 유도탄!', '귤 태풍!'][n], c: '#ffb03a' });
    s.rings.push({ x: o.x, y: o.y, t: 0, r: 50 + n * 20, c: 2 }); ev(s, n >= 3 ? 'boom' : 'spike');
  }
  function optPos(o) {
    if (o.lv < 5) return [];
    var w = Math.sin(o.t2 || 0) * 4, a = [[o.x - 40, o.y + 12 + w], [o.x + 40, o.y + 12 - w]];
    if (o.lv >= 10) a.push([o.x - 66, o.y + 26 - w], [o.x + 66, o.y + 26 + w]);
    return a;
  }
  function orbPos(o) { // 회전 탄
    if (o.lv < 8) return [];
    var n = o.lv >= 10 ? 6 : o.lv >= 9 ? 4 : 3, a = [], t = (o.t2 || 0) * 0.9;
    for (var i = 0; i < n; i++) { var an = t + i * Math.PI * 2 / n; a.push([o.x + Math.cos(an) * 52, o.y + Math.sin(an) * 52]); }
    return a;
  }
  function powerUp(s, o, p) {
    if (o.lv < MAXLV) {
      o.lv++; o.lvFx = 1;
      s.tx.push({ x: o.x, y: o.y - 40, t: 0, txt: o.lv >= MAXLV ? '파워 최대!' : '파워 업! ' + o.lv + '단계', c: o.lv >= MAXLV ? '#ff5ad8' : '#ffd24a' });
      ev(s, 'score');
    } else if ((o.evo || 0) < 3) {
      o.evo = (o.evo || 0) + 1; o.shield = Math.min(5, (o.shield || 0) + 1); o.lvFx = 1; s.flash = Math.max(s.flash, 0.25);
      s.tx.push({ x: o.x, y: o.y - 40, t: 0, txt: ['', '기체 진화! 제트 날개', '기체 진화! 쌍발 엔진', '최종 진화! 황금 기체'][o.evo], c: '#ffd24a' });
      ev(s, 'score');
    } else if (o.bombs < 5) { o.bombs++; s.tx.push({ x: o.x, y: o.y - 40, t: 0, txt: '폭탄 +1', c: '#7fb2ff' }); ev(s, 'item'); }
    else { o.sc += 5000; s.tx.push({ x: o.x, y: o.y - 40, t: 0, txt: '+5,000', c: '#fff' }); ev(s, 'item'); }
  }
  function die(s, p) {
    var o = s.pl[p];
    if (o.shield > 0) { // 보호막이 남아 있으면 한 번 막아 줌
      o.shield--; o.inv = 1.2; s.rings.push({ x: o.x, y: o.y, t: 0, r: 60, c: 1 }); s.eb = s.eb.filter(function (b) { return dist(b[0], b[1], o.x, o.y) > 90; });
      boom(s, o.x, o.y, 1); s.tx.push({ x: o.x, y: o.y - 40, t: 0, txt: o.shield > 0 ? '보호막 ' + o.shield + '번 남음' : '보호막이 깨졌어요', c: '#9fe0ff' }); ev(s, 'hit'); return;
    }
    o.alive = false; o.lives--; o.dead = 1.6; boom(s, o.x, o.y, 2.2); ev(s, 'lose');
    // 원작처럼: 목숨을 잃으면 그동안 먹은 P와 폭탄이 흩어지고, 0단계(1단계)부터 다시 시작
    var nP = Math.min(8, (o.lv - 1) + (o.evo || 0)), nB = Math.min(4, Math.max(0, o.bombs - 1));
    for (var di = 0; di < nP + nB; di++) {
      var an = -Math.PI / 2 + (di - (nP + nB - 1) / 2) * 0.45;
      s.it.push({ x: o.x, y: o.y - 10, k: di < nP ? 'P' : 'B', vx: Math.cos(an) * 240, vy: Math.sin(an) * 260 - 60, t: 0 });
    }
    o.lv = 1; o.evo = 0; o.mc = 0; o.chg = Math.min(o.chg || 0, 100);
    o.bombs = BOMBS - 1;
  }
  function step(s, inp) {
    s.t += DT; s.scroll += SCROLL * DT;
    s.flash = Math.max(0, s.flash - DT);
    s.fx.forEach(function (f) { f.t += DT; }); s.fx = s.fx.filter(function (f) { return f.t < 0.7; });
    s.tx.forEach(function (f) { f.t += DT; f.y -= 40 * DT; }); s.tx = s.tx.filter(function (f) { return f.t < 1.2; });
    for (var pi = s.pt.length - 1; pi >= 0; pi--) { var q = s.pt[pi]; q.x += q.vx * DT; q.y += q.vy * DT; q.vx *= 0.93; q.vy = q.vy * 0.93 + (q.g ? 300 * DT : 0); q.t -= DT; if (q.t <= 0) s.pt.splice(pi, 1); }
    s.rings.forEach(function (g) { g.t += DT; }); s.rings = s.rings.filter(function (g) { return g.t < 0.5; });
    s.pl.forEach(function (o) { if (o.comboT > 0) o.comboT -= DT; });
    s.pl.forEach(function (o) { o.t2 = (o.t2 || 0) + DT * 5; if (o.lvFx > 0) o.lvFx = Math.max(0, o.lvFx - DT * 1.5); });
    if (s.over > -2) { s.overT = (s.overT || 0) + DT; return; }
    stepPlayer(s, 0, inp[0]); stepPlayer(s, 1, inp[1]);
    var out = s.pl.map(function (o) { return !o.alive && o.lives <= 0; });
    if (!s.solo && (out[0] || out[1])) { // 둘이서: 한쪽 목숨이 다 떨어지면 끝
      if (out[0] && out[1]) endGame(s, '둘 다 격추됐어요');
      else { s.over = out[0] ? 1 : 0; s.msg = CHAR[s.over].name + ' 승리!'; s.why = CHAR[1 - s.over].name + ' 목숨이 다 떨어졌어요'; ev(s, 'win'); }
      return;
    }
    if (s.solo) {
      if (out[1]) { s.pl[1].lives = LIVES; s.pl[1].dead = 1.6; } // 같이 나는 컴퓨터는 알아서 이어함
      if (out[0]) {
        if (s.cont <= 0 && !s.contShown) { s.cont = 10; s.contShown = true; }
        else if (s.cont > 0) { var c0 = Math.ceil(s.cont); s.cont -= DT; if (Math.ceil(s.cont) !== c0) ev(s, 'tick'); if (s.cont <= 0) { s.over = -1; s.label = '게임 오버'; s.msg = '게임 오버'; s.why = '스테이지 ' + s.stage + '까지'; ev(s, 'lose'); return; } }
      } else s.contShown = false;
    }
    if (s.start > 0) { s.start -= DT; return; }
    if (s.banner > 0) s.banner -= DT;
    if (s.clear > 0) {
      s.clear -= DT;
      if (s.clear <= 0) {
        if (s.stage < NST) nextStage(s);
        else { s.pl.forEach(function (o) { o.sc += o.lives * 5000 + o.bombs * 1000; }); endGame(s, '10 스테이지를 모두 지켰어요!'); }
      }
    } else s.st += DT;
    while (s.wi < s.waves.length && s.waves[s.wi].at <= s.st) {
      var wv = s.waves[s.wi];
      if ((wv.k !== 'boss' && wv.k !== 'mid') && s.bossOn) { s.st = Math.min(s.st, wv.at); break; } // 큰 적이 있는 동안 멈춤
      spawn(s, wv); s.wi++;
    }
    // 적
    for (var i = s.en.length - 1; i >= 0; i--) {
      var e = s.en[i];
      e.t += DT; e.hit = Math.max(0, e.hit - DT);
      moveEnemy(s, e); fireEnemy(s, e);
      if (e.hp <= 0) { killEnemy(s, e, e.selfBurst ? -1 : e.lastHit != null ? e.lastHit : -1); s.en.splice(i, 1); continue; }
      if (e.y > H + 80 || e.x < -80 || e.x > W + 80) { s.en.splice(i, 1); continue; }
      for (var q = 0; q < 2; q++) { var o = s.pl[q]; if (o.alive && o.inv <= 0 && dist(o.x, o.y, e.x, e.y) < RAD[e.k] * 0.8 + 8) die(s, q); }
    }
    // 내 총알
    for (var b = s.ps.length - 1; b >= 0; b--) {
      var sh = s.ps[b]; sh[0] += sh[2] * DT; sh[1] += sh[3] * DT;
      if (sh[5] === 3) { // 유도탄
        var tg = null, td = 1e9; s.en.forEach(function (e2) { var d2 = dist(e2.x, e2.y, sh[0], sh[1]); if (d2 < td && e2.y < sh[1]) { td = d2; tg = e2; } });
        if (tg) { var a = Math.atan2(tg.y - sh[1], tg.x - sh[0]); sh[2] = lerp(sh[2], Math.cos(a) * 750, 0.12); sh[3] = lerp(sh[3], Math.sin(a) * 750, 0.12); }
      }
      var gone = sh[1] < -30 || sh[0] < -30 || sh[0] > W + 30 || sh[1] > H + 30;
      for (var j = 0; j < s.en.length && !gone; j++) {
        var e3 = s.en[j];
        if (e3.y > -10 && Math.abs(e3.x - sh[0]) < RAD[e3.k] && Math.abs(e3.y - sh[1]) < RAD[e3.k] * 0.85) {
          if (sh[5] === 4) { // 관통 레이저: 지나가며 계속 깎음
            if (sh[6] !== e3.id) { e3.hp -= 2 * (sh[7] || 1); sh[6] = e3.id; } else e3.hp -= 0.45 * (sh[7] || 1);
            e3.hit = 0.06; e3.lastHit = sh[4]; s.pl[sh[4]].sc += 2; continue;
          }
          if (sh[5] === 6) { // 귤 대포: 크게 터져 둘레까지
            var bxp = sh[0], byp = sh[1];
            s.en.forEach(function (e8) { if (dist(e8.x, e8.y, bxp, byp) < 110 + RAD[e8.k]) { e8.hp -= (e8 === e3 ? 45 : 20) * (sh[7] || 1); e8.hit = 0.1; e8.lastHit = sh[4]; } });
            s.eb = s.eb.filter(function (b8) { return dist(b8[0], b8[1], bxp, byp) > 130; });
            boom(s, bxp, byp, 2.6); s.rings.push({ x: bxp, y: byp, t: 0, r: 120, c: 2 }); ev(s, 'boom'); gone = true; break;
          }
          var hd = (sh[5] === 5 ? 7 : sh[5] === 3 || sh[5] === 2 ? 2 : 1) * (sh[7] || 1);
          e3.hp -= hd; e3.hit = 0.06; s.pl[sh[4]].chg = Math.min(300, (s.pl[sh[4]].chg || 0) + hd * 0.5);
          if (sh[5] === 5) boom(s, sh[0], sh[1], 0.7); e3.lastHit = sh[4]; s.pl[sh[4]].sc += 5; gone = true;
        }
      }
      if (gone) s.ps.splice(b, 1);
    }
    // 회전 탄: 닿는 적을 깎고 적 총알을 지움
    for (var qo = 0; qo < 2; qo++) {
      var oo = s.pl[qo]; if (!oo.alive) continue;
      orbPos(oo).forEach(function (q) {
        s.en.forEach(function (e4) { if (e4.y > -10 && dist(e4.x, e4.y, q[0], q[1]) < RAD[e4.k] + 10) { e4.hp -= 0.5 * (1 + (oo.lv - 1) * 0.12); e4.hit = 0.06; e4.lastHit = qo; } });
        for (var k2 = s.eb.length - 1; k2 >= 0; k2--) if (dist(s.eb[k2][0], s.eb[k2][1], q[0], q[1]) < 14) s.eb.splice(k2, 1);
      });
    }
    // 적 총알
    for (var k = s.eb.length - 1; k >= 0; k--) {
      var bb = s.eb[k]; if (!bb) continue; bb[0] += bb[2] * DT; bb[1] += bb[3] * DT;
      if (bb[1] < -20 || bb[1] > H + 20 || bb[0] < -20 || bb[0] > W + 20) { s.eb.splice(k, 1); continue; }
      for (var q2 = 0; q2 < 2; q2++) { var o2 = s.pl[q2]; if (o2.alive && o2.inv <= 0 && dist(o2.x, o2.y, bb[0], bb[1]) < HITR + bb[4] * 0.6) { die(s, q2); s.eb.splice(k, 1); break; } }
    }
    // 아이템
    for (var m = s.it.length - 1; m >= 0; m--) {
      var it = s.it[m]; it.t += DT; it.y += (75 + (it.vy || 0)) * DT; if (it.vy) it.vy *= 0.95; it.x += it.vx * DT; it.vx *= 0.98;
      if (it.x < 20 || it.x > W - 20) { it.vx = -it.vx; it.x = clamp(it.x, 20, W - 20); }
      if (it.y < 60 && it.vy < 0) it.vy = 0;
      var got = false;
      for (var q3 = 0; q3 < 2 && !got; q3++) {
        var o3 = s.pl[q3];
        if (o3.alive && dist(o3.x, o3.y, it.x, it.y) < 30) {
          got = true;
          if (it.k === 'P') powerUp(s, o3, q3); else if (it.k === 'S') { o3.shield = Math.min(5, (o3.shield || 0) + 3); s.tx.push({ x: o3.x, y: o3.y - 40, t: 0, txt: '보호막 3번!', c: '#9fe0ff' }); } else if (it.k === 'B') o3.bombs = Math.min(5, o3.bombs + 1);
          else {
            var mi = Math.min(MEDAL.length - 1, o3.mc || 0), val = MEDAL[mi] * (shiny(it) ? 2 : 1); o3.mc = (o3.mc || 0) + 1; o3.sc += val;
            s.tx.push({ x: it.x, y: it.y - 20, t: 0, txt: '+' + val.toLocaleString('ko-KR') + (shiny(it) ? ' 반짝!' : ''), c: shiny(it) ? '#fff6a0' : '#ffd24a', sm: 1 });
          }
          ev(s, 'item');
        }
      }
      if (!got && it.y > H + 20 && it.k === 'M' && it.by >= 0 && s.pl[it.by].mc > 0) { s.pl[it.by].mc = 0; s.tx.push({ x: clamp(it.x, 60, W - 60), y: H - 40, t: 0, txt: '동전 놓침', c: '#ffb0a0', sm: 1 }); }
      if (got || it.y > H + 20) s.it.splice(m, 1);
    }
  }
  function endGame(s, why) {
    var a = s.pl[0].sc, b = s.pl[1].sc;
    s.over = a === b ? -1 : a > b ? 0 : 1;
    s.msg = s.over < 0 ? '무승부!' : CHAR[s.over].name + ' 점수 승리!'; s.why = why; ev(s, 'win');
  }
  function result(s) { return s.over > -2 && s.overT > 2 ? (s.label ? { winner: -1, label: s.label } : { winner: s.over }) : null; }

  // ---------- 그리기 ----------
  function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  // ---------- 도트 그림 (직접 찍은 그림) ----------
  var PS = 3, SPC = {};
  function spr(key, w, h, fn) { if (!SPC[key]) { var g = new PIX.Grid(w, h); fn(g); SPC[key] = g.toCanvas(); } return SPC[key]; }
  function white(key, c) { // 맞았을 때 하얗게 번쩍이는 판
    if (!SPC[key + 'W']) { var w = PIX.mk(c.width, c.height), x = w.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); SPC[key + 'W'] = w; }
    return SPC[key + 'W'];
  }
  function put(ctx, c, x, y, flipX) { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flipX) ctx.scale(-1, 1); PIX.blit(ctx, c, -c.width * PS / 2, -c.height * PS / 2, c.width * PS, c.height * PS); ctx.restore(); }
  function planeSpr(p, evo) {
    var C = CHAR[p], key = 'pl' + C.id + p + evo;
    return spr(key, 26, 26, function (g) {
      var base = p ? '#8fa6c0' : C.color, lt = p ? '#c9d8e8' : C.light, dk = p ? '#4f6782' : C.dark, tr = evo >= 3 ? '#ffd24a' : p ? '#3a6fd8' : '#e8433a';
      if (p === 0 && C.id !== 'gyul') { base = C.color; lt = C.light; dk = C.dark; }
      if (evo >= 1) { for (var k = 0; k < 7; k++) { g.rect(12 - 2 - k, 13 + k, 2, 2, evo >= 3 ? '#ffd24a' : dk); g.rect(14 + k, 13 + k, 2, 2, evo >= 3 ? '#ffd24a' : dk); } }
      if (evo >= 2) { g.rect(6, 9, 3, 8, '#59616c'); g.rect(17, 9, 3, 8, '#59616c'); g.rect(6, 9, 1, 8, '#7d8590'); g.rect(17, 9, 1, 8, '#7d8590'); }
      g.rect(1, 9, 24, 5, base); g.rect(1, 9, 24, 1, lt); g.rect(1, 13, 24, 1, dk); // 날개
      g.rect(1, 10, 3, 3, tr); g.rect(22, 10, 3, 3, tr);
      g.rect(8, 20, 10, 3, base); g.rect(8, 22, 10, 1, dk); // 꼬리날개
      g.rect(11, 2, 4, 22, base); g.rect(11, 2, 1, 22, lt); g.rect(14, 2, 1, 22, dk); // 몸통
      g.rect(12, 1, 2, 1, '#555'); // 코
      g.rect(11, 6, 4, 4, '#9fd8ff'); g.rect(12, 7, 2, 2, C.light); g.set(12, 7, '#ffffff'); // 조종석 + 캐릭터
      g.rect(12, 23, 2, 2, dk);
      g.outline('#1f2430');
    });
  }
  function gullSpr(fr, kind) {
    return spr('g' + kind + fr, 16, 12, function (g) {
      var b = kind === 'gull' ? '#3b3550' : '#6a3b6e', l = kind === 'gull' ? '#5a5278' : '#9a5ea0';
      var wy = fr ? 2 : 6;
      for (var k = 0; k < 7; k++) { g.rect(7 - k, 5 + Math.round((wy - 5) * k / 6), 1, 2, k > 4 ? l : b); g.rect(8 + k, 5 + Math.round((wy - 5) * k / 6), 1, 2, k > 4 ? l : b); }
      g.rect(6, 3, 4, 7, b); g.rect(7, 3, 2, 1, l); g.rect(7, 10, 2, 2, '#ffcc33');
      g.set(6, 6, '#ff5a5a'); g.set(9, 6, '#ff5a5a');
      g.outline('#14101c');
    });
  }
  function boatSpr() {
    return spr('boat', 20, 34, function (g) {
      for (var y = 0; y < 30; y++) { var w = y < 6 ? 4 + y : y > 24 ? 10 - (y - 24) : 10; g.rect(10 - w, y + 2, w * 2, 1, y % 6 === 0 ? '#6c5a74' : '#58475e'); }
      g.rect(6, 12, 8, 8, '#3e3246'); g.ell(10, 16, 4, 4, '#2b2233'); g.set(9, 15, '#6c5a74');
      g.rect(9, 6, 2, 3, '#ff5a5a');
      g.outline('#120c18');
    });
  }
  function heavySpr() {
    return spr('heavy', 34, 26, function (g) {
      g.rect(1, 9, 32, 6, '#433a5c'); g.rect(1, 9, 32, 1, '#5d5480'); g.rect(1, 14, 32, 1, '#2e2840');
      [6, 24].forEach(function (x) { g.rect(x, 6, 4, 12, '#2e2840'); g.rect(x, 6, 1, 12, '#4a4266'); });
      g.rect(14, 1, 6, 24, '#3a3252'); g.rect(14, 1, 1, 24, '#5d5480'); g.rect(11, 21, 12, 3, '#433a5c');
      g.rect(15, 17, 4, 3, '#ff5a5a'); g.set(16, 18, '#ffd0d0');
      g.rect(15, 3, 4, 3, '#8fd0ff');
      g.outline('#120c18');
    });
  }
  function cloudShip(big) {
    var w = big ? 64 : 44, h = big ? 40 : 28;
    return spr('cs' + big, w, h, function (g) {
      g.ell(w / 2, h * 0.45, w * 0.48, h * 0.3, function (x, y, nx, ny) { return ny < -0.4 ? '#4b4068' : ny > 0.5 ? '#231c34' : '#2f2744'; });
      for (var k = 0; k < (big ? 7 : 5); k++) g.ell(w * 0.12 + k * w * 0.76 / ((big ? 7 : 5) - 1), h * 0.25 + (k % 2) * 3, big ? 7 : 5, big ? 5 : 4, function (x, y, nx, ny) { return ny < -0.3 ? '#8a78b8' : '#6a5a96'; });
      g.rect(w / 2 - w * 0.2, h * 0.6, w * 0.4, h * 0.22, '#1c1628'); g.rect(w / 2 - w * 0.2, h * 0.6, w * 0.4, 1, '#3a3052');
      if (big) { g.rect(6, h * 0.55, 6, 12, '#1c1628'); g.rect(w - 12, h * 0.55, 6, 12, '#1c1628'); }
      g.outline('#0c0812');
    });
  }
  function hawkSpr(fr) { // 매: 내리꽂는 새
    return spr('hawk' + fr, 18, 14, function (g) {
      var wy = fr ? 1 : 7;
      for (var k = 0; k < 8; k++) { var yy = 6 + Math.round((wy - 6) * k / 7); g.rect(8 - k, yy, 1, 2, k > 5 ? '#e0a040' : '#8a4a24'); g.rect(9 + k, yy, 1, 2, k > 5 ? '#e0a040' : '#8a4a24'); }
      g.rect(7, 3, 4, 8, '#a85a2a'); g.rect(8, 3, 2, 1, '#d88a4a'); g.rect(8, 11, 2, 3, '#ffcc33');
      g.set(7, 6, '#ffee55'); g.set(10, 6, '#ffee55'); g.rect(6, 12, 2, 2, '#6a3a1a'); g.rect(10, 12, 2, 2, '#6a3a1a');
      g.outline('#1c0c04');
    });
  }
  function mineSpr(fr) { // 가시 기뢰
    return spr('mine' + fr, 14, 14, function (g) {
      g.ell(7, 7, 5, 5, function (x, y, nx, ny) { return nx < -0.2 && ny < -0.2 ? '#6a6a7a' : '#3a3a48'; });
      [[7, 0], [7, 13], [0, 7], [13, 7], [2, 2], [11, 11], [2, 11], [11, 2]].forEach(function (q) { g.set(q[0], q[1], '#9a9aaa'); });
      g.rect(6, 6, 2, 2, fr ? '#ff3a3a' : '#ffd0d0');
      g.outline('#0c0c14');
    });
  }
  function jetSpr() { // 제트 전투기
    return spr('jet', 24, 26, function (g) {
      for (var y = 0; y < 10; y++) { g.rect(11 - y, 8 + y, 2 + y * 2, 1, y % 3 === 0 ? '#5a6a8a' : '#46506e'); }
      g.rect(10, 1, 4, 24, '#3a4462'); g.rect(10, 1, 1, 24, '#6a7aa0'); g.rect(11, 0, 2, 1, '#888');
      g.rect(7, 20, 10, 3, '#46506e'); g.rect(11, 18, 2, 3, '#ffd24a');
      g.rect(10, 4, 4, 4, '#ff6a6a'); g.set(11, 5, '#ffd0d0');
      g.outline('#0c0e18');
    });
  }
  function tinted(key, c, col, a) { // 스테이지마다 보스 색을 바꿈
    var k2 = key + col;
    if (!SPC[k2]) { var w = PIX.mk(c.width, c.height), x = w.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); SPC[k2] = w; }
    return SPC[k2];
  }
  function islandSpr(v) {
    return spr('isl' + v, 48, 30, function (g) {
      g.ell(24, 16, 23, 13, '#ead6a0'); g.ell(24, 14, 20, 11, function (x, y, nx, ny) { return nx < -0.3 && ny < -0.2 ? '#5fb06a' : ny > 0.5 ? '#3d7d48' : '#4f9a5a'; });
      g.ell(28 + v * 3, 11, 8, 6, '#3d7d48'); g.ell(28 + v * 3, 10, 3, 2, '#2f6a3a');
      for (var d = 0; d < 9; d++) g.set(10 + (d * 7 + v * 3) % 22, 13 + (d * 5) % 8, d % 2 ? '#ff9a1f' : '#ffb84a');
      g.outline('#a88c50');
    });
  }
  function puff(ctx, x, y, r, k) { // 도트 폭발 덩어리
    var q = PS * 2, n = Math.max(1, Math.round(r / q));
    for (var j = -n; j <= n; j++) for (var i = -n; i <= n; i++) {
      var d = (i * i + j * j) / (n * n); if (d > 1) continue;
      ctx.fillStyle = d < 0.25 * (1 - k) ? '#fffbe0' : d < 0.55 ? 'rgba(255,' + Math.round(210 - k * 120) + ',60,' + (1 - k) + ')' : 'rgba(120,70,60,' + (1 - k) * 0.85 + ')';
      ctx.fillRect(Math.round((x + i * q) / PS) * PS, Math.round((y + j * q) / PS) * PS, q, q);
    }
  }
  function drawBg(ctx, s) {
    var th = THEME[(s.stage || 1) - 1];
    ctx.fillStyle = th.sea; ctx.fillRect(0, 0, W, H);
    if (th.aurora) for (var ab = 0; ab < 3; ab++) { var ag = ctx.createLinearGradient(0, 0, 0, H * 0.6); var aa = 0.12 + Math.sin(s.t * 0.7 + ab) * 0.06; ag.addColorStop(0, 'rgba(60,255,170,0)'); ag.addColorStop(0.5, ab === 1 ? 'rgba(160,110,255,' + aa + ')' : 'rgba(60,255,170,' + aa + ')'); ag.addColorStop(1, 'rgba(60,255,170,0)'); ctx.fillStyle = ag; ctx.beginPath(); ctx.moveTo(0, 60 + ab * 50); for (var ax = 0; ax <= W; ax += 40) ctx.lineTo(ax, 60 + ab * 50 + Math.sin(ax * 0.012 + s.t * 0.8 + ab * 2) * 40); ctx.lineTo(W, H * 0.6); ctx.lineTo(0, H * 0.6); ctx.fill(); }
    if (th.stars) for (var st = 0; st < 50; st++) { var sx = hash(st + 300) * W, sy = (hash(st + 400) * H + s.scroll * 0.3) % H, tw = Math.floor(s.t * 3 + st) % 4; ctx.fillStyle = tw ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.25)'; ctx.fillRect(Math.round(sx), Math.round(sy), PS, PS); }
    // 바다·땅 무늬 (도트 물결이 흘러감)
    var q = PS * 2, off = Math.floor(s.scroll * 1) % 48;
    for (var y = -48; y < H + 48; y += 24) for (var x = ((y / 24) & 1) * 30; x < W; x += 60) {
      var yy = Math.round((y + off) / PS) * PS; ctx.fillStyle = th.w1; ctx.fillRect(x, yy, q * 3, PS); ctx.fillStyle = th.w2; ctx.fillRect(x + q, yy + PS, q * 3, PS);
    }
    if (th.ember) for (var em = 0; em < 40; em++) { var ex = hash(em + 700) * W + Math.sin(s.t * 2 + em) * 10, ey = H - ((hash(em + 800) * H + s.t * (60 + hash(em) * 80)) % H); ctx.fillStyle = em % 3 ? 'rgba(255,140,40,0.8)' : 'rgba(255,230,120,0.9)'; ctx.fillRect(Math.round(ex), Math.round(ey), PS, PS); }
    var chunk = 420, base = Math.floor(s.scroll / chunk);
    if (th.isl) for (var c = base - 1; c <= base + 2; c++) {
      if (hash(c) < 0.35) continue;
      var ix = 60 + hash(c + 9) * (W - 120), yy2 = H - (c * chunk - s.scroll) - 200, isl = islandSpr(Math.floor(hash(c + 3) * 3));
      ctx.save(); ctx.translate(Math.round(ix), Math.round(yy2)); var sc = 1 + hash(c + 5) * 0.6; ctx.scale(sc, sc); PIX.blit(ctx, isl, -isl.width * PS / 2, -isl.height * PS / 2, isl.width * PS, isl.height * PS); ctx.restore();
    }
    if (th.tint && th.isl) { ctx.fillStyle = th.tint; ctx.globalAlpha = 0.14; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  function drawWeather(ctx, s) {
    var th = THEME[(s.stage || 1) - 1], i;
    if (th.rain) { ctx.fillStyle = 'rgba(200,220,255,0.45)'; for (i = 0; i < 70; i++) { var rx = (hash(i + 900) * W + s.t * 120) % W, ry = (hash(i + 950) * H + s.t * 900) % H; ctx.fillRect(Math.round(rx), Math.round(ry), 2, 14); } }
    if (th.bolt && Math.floor(s.t * 10) % 83 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W, H); }
    if (th.snow) { ctx.fillStyle = 'rgba(255,255,255,0.9)'; for (i = 0; i < 60; i++) { var nx = (hash(i + 1100) * W + Math.sin(s.t + i) * 20) % W, ny = (hash(i + 1200) * H + s.t * 80) % H; ctx.fillRect(Math.round(nx), Math.round(ny), PS + (i % 2) * PS, PS + (i % 2) * PS); } }
  }
  function drawClouds(ctx, s) {
    var chunk = 300, sc = s.scroll * 2.2, base = Math.floor(sc / chunk), q = PS * 3;
    for (var c = base - 1; c <= base + 2; c++) {
      var x = Math.round(hash(c + 50) * W / q) * q, y = Math.round((H - (c * chunk - sc) - 100) / PS) * PS, w = Math.round((4 + hash(c + 51) * 6)) * q;
      ctx.fillStyle = 'rgba(255,255,255,' + THEME[(s.stage || 1) - 1].cl + ')'; ctx.fillRect(x - w / 2, y, w, q * 2); ctx.fillRect(x - w / 2 + q, y - q, w - q * 2, q); ctx.fillRect(x - w / 2 + q * 2, y - q * 2, w * 0.4, q);
    }
  }
  function plane(ctx, p, x, y, tilt, s, evo) {
    var c = planeSpr(p, evo || 0);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(Math.round(x + 4), Math.round(y + 26), 48, 9);
    ctx.save(); ctx.translate(x, y); ctx.scale(1 - Math.abs(tilt) * 0.22, 1); if ((evo || 0) >= 3) ctx.scale(1.12, 1.12);
    PIX.blit(ctx, c, -c.width * PS / 2, -c.height * PS / 2, c.width * PS, c.height * PS);
    var a = Math.floor(s.t * 30) % 2; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(a ? -15 : -6, -c.height * PS / 2 - 3, a ? 30 : 12, 3); // 프로펠러
    if ((evo || 0) >= 2) for (var e = -1; e <= 1; e += 2) { ctx.fillStyle = Math.floor(s.t * 20) % 2 ? '#bfe6ff' : '#6fc0ff'; ctx.fillRect(e * 16 - 3, 14, 6, 6 + (Math.floor(s.t * 20) % 2) * 6); }
    ctx.restore();
  }
  function enemy(ctx, e, s) {
    var c, key;
    if (e.k === 'gull' || e.k === 'swirl') { var fr = Math.floor(s.t * 8 + e.id) % 2; key = 'g' + e.k + fr; c = gullSpr(fr, e.k); }
    else if (e.k === 'boat') { key = 'boat'; c = boatSpr(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(Math.round(e.x - 9), Math.round(e.y - 66), 18, 18); ctx.fillRect(Math.round(e.x - 15), Math.round(e.y - 84), 30, 12); }
    else if (e.k === 'heavy') { key = 'heavy'; c = heavySpr(); }
    else if (e.k === 'hawk') { var hf = Math.floor(s.t * 10 + e.id) % 2; key = 'hawk' + hf; c = hawkSpr(hf); }
    else if (e.k === 'mine') { var mf = Math.floor(s.t * 4 + e.id) % 2; key = 'mine' + mf; c = mineSpr(mf); }
    else if (e.k === 'jet') { key = 'jet'; c = jetSpr(); }
    else { key = 'cs' + (e.k === 'boss'); c = cloudShip(e.k === 'boss'); var tc = THEME[(s.stage || 1) - 1].tint; if (tc) { c = tinted(key, c, tc, 0.32); key += tc; } }
    if (e.hit > 0) c = white(key, c);
    put(ctx, c, e.x, e.y);
    if (e.k === 'jet') { ctx.fillStyle = Math.floor(s.t * 30) % 2 ? '#ffd24a' : '#ff8a2a'; ctx.fillRect(Math.round(e.x - 4), Math.round(e.y - 48), 8, 10); }
    if (e.k === 'heavy') { var aa = Math.floor(s.t * 30) % 2; ctx.fillStyle = 'rgba(255,255,255,0.6)'; [-27, 27].forEach(function (xx) { ctx.fillRect(Math.round(e.x + xx - (aa ? 12 : 4)), Math.round(e.y + 20), aa ? 24 : 8, 3); }); }
    if (e.k === 'mid' || e.k === 'boss') { // 깜빡이는 눈
      var R = RAD[e.k]; ctx.fillStyle = Math.floor(s.t * 6) % 2 ? '#ff4d6d' : '#ff9aa8';
      ctx.fillRect(Math.round(e.x - R * 0.3), Math.round(e.y + R * 0.18), 9, 9); ctx.fillRect(Math.round(e.x + R * 0.3 - 9), Math.round(e.y + R * 0.18), 9, 9);
    }
  }
  function render(ctx, s, view) {
    drawBg(ctx, s);
    // 배 (바다 위) 먼저
    s.en.forEach(function (e) { if (e.k === 'boat') enemy(ctx, e, s); });
    s.it.forEach(function (it) {
      var bob = Math.sin(it.t * 6) * 3, col = it.k === 'P' ? '#ff5a3c' : it.k === 'B' ? '#3a6fd8' : '#ffd24a';
      ctx.save(); ctx.translate(it.x, it.y + bob);
      if (it.k === 'M') { if (shiny(it)) { ctx.fillStyle = 'rgba(255,250,200,0.6)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, 7); ctx.fill(); col = '#fff2a0'; } ctx.scale(Math.cos(it.t * 5), 1); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, '귤', 0, 1, 11, '#8a5a00'); }
      else if (it.k === 'S') { var sg = ctx.createRadialGradient(0, 0, 2, 0, 0, 16); sg.addColorStop(0, '#fff'); sg.addColorStop(0.5, '#7fd8ff'); sg.addColorStop(1, 'rgba(60,160,255,0.2)'); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#1e6fb8'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(7, -5); ctx.lineTo(6, 3); ctx.lineTo(0, 9); ctx.lineTo(-6, 3); ctx.lineTo(-7, -5); ctx.closePath(); ctx.fill(); }
      else { ctx.fillStyle = col; rrect(ctx, -14, -12, 28, 24, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, it.k, 0, 1, 15, '#fff'); }
      ctx.restore();
    });
    s.en.forEach(function (e) { if (e.k !== 'boat') enemy(ctx, e, s); });
    // 내 총알
    s.ps.forEach(function (sh) {
      var z = 0.8 + ((sh[7] || 1) - 1) * 0.55; // 셀수록 탄이 커짐
      if (sh[5] === 6) { var gz = 22 + Math.sin(s.t * 30) * 3, g6 = ctx.createRadialGradient(sh[0], sh[1], 3, sh[0], sh[1], gz); g6.addColorStop(0, '#fff'); g6.addColorStop(0.35, '#ffd24a'); g6.addColorStop(0.7, '#ff8a1a'); g6.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g6; ctx.beginPath(); ctx.arc(sh[0], sh[1], gz, 0, 7); ctx.fill(); ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.arc(sh[0], sh[1], 9, 0, 7); ctx.fill(); ctx.fillStyle = '#3d8a3a'; ctx.fillRect(sh[0] - 2, sh[1] - 13, 4, 5); return; }
      if (sh[5] === 5) { var gl = ctx.createRadialGradient(sh[0], sh[1], 2, sh[0], sh[1], 16 * z); gl.addColorStop(0, '#fff'); gl.addColorStop(0.4, '#ffb03a'); gl.addColorStop(1, 'rgba(255,80,30,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sh[0], sh[1], 16 * z, 0, 7); ctx.fill(); return; }
      if (sh[5] === 1 || sh[5] === 2) { ctx.save(); ctx.translate(sh[0], sh[1]); ctx.scale(z, z); ctx.translate(-sh[0], -sh[1]); }
      if (sh[5] === 3) { ctx.fillStyle = 'rgba(120,230,255,0.4)'; ctx.beginPath(); ctx.arc(sh[0], sh[1] + 6, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#e8fbff'; ctx.beginPath(); ctx.arc(sh[0], sh[1], 4.5, 0, 7); ctx.fill(); }
      else if (sh[5] === 4) { ctx.fillStyle = sh[4] ? 'rgba(140,190,255,0.45)' : 'rgba(255,120,200,0.45)'; var lw = sh[7] > 1.9 ? 1.5 : 1; ctx.fillRect(sh[0] - 6 * lw, sh[1] - 40, 12 * lw, 62); ctx.fillStyle = '#fff'; ctx.fillRect(sh[0] - 2.5 * lw, sh[1] - 38, 5 * lw, 58); }
      else if (sh[5] === 2) { ctx.fillStyle = sh[4] ? 'rgba(150,200,255,0.5)' : 'rgba(255,190,60,0.5)'; ctx.fillRect(sh[0] - 5, sh[1] - 12, 10, 22); ctx.fillStyle = sh[4] ? '#eaf4ff' : '#fff3b0'; ctx.fillRect(sh[0] - 3, sh[1] - 11, 6, 20); }
      else { ctx.fillStyle = sh[4] ? '#cfe6ff' : '#ffe27a'; ctx.fillRect(sh[0] - 2, sh[1] - 9, 4, 16); }
      if (sh[5] === 1 || sh[5] === 2) ctx.restore();
    });
    // 선수
    for (var p = 0; p < 2; p++) {
      var o = s.pl[p];
      if (!o.alive) continue;
      if (o.inv > 0 && Math.floor(s.t * 16) % 2) ctx.globalAlpha = 0.45;
      if (o.lv >= MAXLV) { var ag = 0.25 + Math.sin(s.t * 8) * 0.1; ctx.fillStyle = p ? 'rgba(120,170,255,' + ag + ')' : 'rgba(255,140,60,' + ag + ')'; ctx.beginPath(); ctx.arc(o.x, o.y, 64, 0, 7); ctx.fill(); }
      orbPos(o).forEach(function (q) {
        var og = ctx.createRadialGradient(q[0], q[1], 1, q[0], q[1], 13); og.addColorStop(0, '#fff'); og.addColorStop(0.45, p ? '#8fc0ff' : '#ffc04a'); og.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = og; ctx.beginPath(); ctx.arc(q[0], q[1], 13, 0, 7); ctx.fill();
      });
      optPos(o).forEach(function (q) {
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(q[0] + 8, q[1] + 14, 9, 5, 0, 0, 7); ctx.fill();
        ctx.fillStyle = CHAR[p].dark; ctx.beginPath(); ctx.arc(q[0], q[1], 10, 0, 7); ctx.fill();
        ctx.fillStyle = CHAR[p].light; ctx.beginPath(); ctx.arc(q[0], q[1] - 1, 7, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0] - 2, q[1] - 3, 2.5, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q[0] - 7, q[1] + 8); ctx.lineTo(q[0] + 7, q[1] + 8); ctx.stroke();
      });
      plane(ctx, p, o.x, o.y, o.tilt, s, o.evo);
      if (o.shield > 0) {
        var sgl = ctx.createRadialGradient(o.x, o.y, 20, o.x, o.y, 42); sgl.addColorStop(0, 'rgba(120,210,255,0)'); sgl.addColorStop(0.8, 'rgba(120,210,255,' + (0.18 + Math.sin(s.t * 8) * 0.06) + ')'); sgl.addColorStop(1, 'rgba(200,240,255,0.55)');
        ctx.fillStyle = sgl; ctx.beginPath(); ctx.arc(o.x, o.y, 42, 0, 7); ctx.fill();
        for (var si = 0; si < o.shield; si++) { ctx.fillStyle = '#e8f8ff'; ctx.strokeStyle = '#1e6fb8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(o.x + (si - (o.shield - 1) / 2) * 11, o.y + 46, 4, 0, 7); ctx.fill(); ctx.stroke(); }
      }
      var cg = o.chg || 0;
      for (var gi = 0; gi < 3; gi++) { var fillk = clamp((cg - gi * 100) / 100, 0, 1), gx = o.x - 25 + gi * 17; ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(gx, o.y + 30, 15, 5); ctx.fillStyle = fillk >= 1 ? (Math.floor(s.t * 6) % 2 ? '#ffd24a' : '#ff9a2a') : '#c8a050'; ctx.fillRect(gx, o.y + 30, Math.round(15 * fillk), 5); }
      if (o.comboT > 0 && o.combo >= 5) txtOutline(ctx, o.combo + ' 콤보', o.x, o.y + 62, 14, '#ffe08a');
      if (o.lvFx > 0) { ctx.strokeStyle = 'rgba(255,230,120,' + o.lvFx + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(o.x, o.y, 30 + (1 - o.lvFx) * 60, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(o.x, o.y + 2, HITR, 0, 7); ctx.fill(); ctx.strokeStyle = p ? '#3a6fd8' : '#e8433a'; ctx.lineWidth = 2; ctx.stroke();
      if (view.me === p) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(o.x - 6, o.y + 40); ctx.lineTo(o.x + 6, o.y + 40); ctx.lineTo(o.x, o.y + 33); ctx.fill(); }
    }
    // 적 총알
    s.eb.forEach(function (bb) {
      ctx.fillStyle = 'rgba(255,60,120,0.35)'; ctx.beginPath(); ctx.arc(bb[0], bb[1], bb[4] + 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff4d8d'; ctx.beginPath(); ctx.arc(bb[0], bb[1], bb[4], 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bb[0], bb[1], bb[4] * 0.45, 0, 7); ctx.fill();
    });
    // 폭발
    s.fx.forEach(function (f) { var k = f.t / 0.7; puff(ctx, f.x, f.y, (12 + k * 26) * f.sz, k); });
    s.pt.forEach(function (q) { var a = Math.min(1, q.t * 2.5); ctx.fillStyle = q.c ? 'rgba(90,70,60,' + a + ')' : 'rgba(255,' + (180 + (q.t * 120 | 0)) + ',80,' + a + ')'; ctx.fillRect(q.x - 2, q.y - 2, q.c ? 5 : 4, q.c ? 5 : 4); });
    s.rings.forEach(function (g) { var k = g.t / 0.5; ctx.strokeStyle = g.c === 1 ? 'rgba(150,220,255,' + (1 - k) + ')' : g.c === 2 ? 'rgba(255,220,100,' + (1 - k) + ')' : g.c === 3 ? 'rgba(255,255,255,' + (1 - k) * 0.8 + ')' : 'rgba(255,200,120,' + (1 - k) * 0.8 + ')'; ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.arc(g.x, g.y, g.r * (0.3 + k * 0.9), 0, 7); ctx.stroke(); });
    for (var bq = 0; bq < 2; bq++) { var ob2 = s.pl[bq]; if (ob2.alive && ob2.beam > 0) { var bw = 26 + Math.sin(s.t * 50) * 4, ba = Math.min(1, ob2.beam * 3); var bg2 = ctx.createLinearGradient(ob2.x - bw, 0, ob2.x + bw, 0); bg2.addColorStop(0, 'rgba(255,255,255,0)'); bg2.addColorStop(0.3, bq ? 'rgba(120,180,255,' + ba * 0.7 + ')' : 'rgba(255,150,40,' + ba * 0.7 + ')'); bg2.addColorStop(0.5, 'rgba(255,255,255,' + ba + ')'); bg2.addColorStop(0.7, bq ? 'rgba(120,180,255,' + ba * 0.7 + ')' : 'rgba(255,150,40,' + ba * 0.7 + ')'); bg2.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = bg2; ctx.fillRect(ob2.x - bw, 0, bw * 2, ob2.y - 24); } }
    for (var sq = 0; sq < 2; sq++) { var os = s.pl[sq]; if (os.alive && os.storm > 0) { var sa = Math.min(1, os.storm * 2), sw = 74 + Math.sin(s.t * 40) * 8; var sg2 = ctx.createLinearGradient(os.x - sw, 0, os.x + sw, 0); sg2.addColorStop(0, 'rgba(255,160,40,0)'); sg2.addColorStop(0.25, 'rgba(255,170,50,' + sa * 0.55 + ')'); sg2.addColorStop(0.5, 'rgba(255,245,200,' + sa * 0.85 + ')'); sg2.addColorStop(0.75, 'rgba(255,170,50,' + sa * 0.55 + ')'); sg2.addColorStop(1, 'rgba(255,160,40,0)'); ctx.fillStyle = sg2; ctx.fillRect(os.x - sw, 0, sw * 2, os.y - 20); for (var lf = 0; lf < 8; lf++) { var ly = (s.t * 600 + lf * 70) % (os.y - 20); ctx.fillStyle = 'rgba(80,160,60,' + sa + ')'; ctx.fillRect(os.x + Math.sin(ly * 0.05 + lf) * 40 - 4, ly, 8, 5); } } }
    s.tx.forEach(function (f) { ctx.globalAlpha = Math.min(1, (1.2 - f.t) * 2); var pop = f.t < 0.15 ? 1 + (0.15 - f.t) * 4 : 1; txtOutline(ctx, f.txt, f.x, f.y, (f.sm ? 15 : 20) * pop, f.c); ctx.globalAlpha = 1; });
    drawWeather(ctx, s);
    drawClouds(ctx, s);
    if (s.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + s.flash + ')'; ctx.fillRect(0, 0, W, H); }
    // 점수판
    for (var q = 0; q < 2; q++) {
      var o2 = s.pl[q], x0 = q ? W - 12 : 12, al = q ? 'right' : 'left';
      txt(ctx, o2.sc.toLocaleString('ko-KR'), x0, 20, 20, CHAR[q].light, al);
      var line = '♥'.repeat(Math.max(0, o2.lives)) + '  ' + '●'.repeat(o2.bombs) + (o2.shield > 0 ? '  ◆' + o2.shield : '') + '  ' + (o2.lv >= MAXLV ? (o2.evo ? '진화 ' + o2.evo : 'P MAX') : 'P' + o2.lv) + (o2.mc > 1 ? '  동전 ' + MEDAL[Math.min(MEDAL.length - 1, o2.mc)] : '') + (view.me === q ? '  나' : '');
      txt(ctx, line, x0, 44, 13, 'rgba(255,255,255,0.9)', al, false);
      if (!o2.alive && o2.lives <= 0) txt(ctx, '격추', x0, 64, 13, '#ff8a7a', al);
    }
    var boss = s.en.filter(function (e) { return e.id === s.bossOn; })[0];
    if (boss) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(ctx, W / 2 - 160, 10, 320, 14, 7); ctx.fill();
      ctx.fillStyle = '#ff4d6d'; rrect(ctx, W / 2 - 158, 12, 316 * Math.max(0, boss.hp / (boss.mhp || HP[boss.k])), 10, 5); ctx.fill();
      txt(ctx, (boss.k === 'boss' ? BOSSN : MIDN)[s.stage - 1], W / 2, 36, 12, '#fff');
    }
    if (s.over < -1) txt(ctx, 'STAGE ' + s.stage + '/' + NST, W / 2, boss ? 52 : 20, 13, 'rgba(255,255,255,0.85)');
    if (s.start > 0 && s.over < -1) banner(ctx, '귤 비행대 출격!', '끌어서 움직여요 · 총은 자동 · 게이지가 차면 모아쏘기 · 폭탄은 위기 때');
    if (boss && boss.t < 3) {
      var wa = 0.35 + Math.sin(s.t * 12) * 0.25;
      ctx.fillStyle = 'rgba(255,40,60,' + wa + ')'; ctx.fillRect(0, H / 2 - 100, W, 12); ctx.fillRect(0, H / 2 - 24, W, 12);
      txtOutline(ctx, '경고! 큰 적이 와요', W / 2, H / 2 - 60, 34, '#ff6b6b');
    }
    if (s.clear > 0 && s.over < -1) banner(ctx, BOSSN[s.stage - 1] + '을 물리쳤어요!', s.stage < NST ? '다음 스테이지로! 목숨 +1 · 폭탄 +1' : '마지막 보스까지 해냈어요!');
    if (s.banner > 0 && s.over < -1) { var bk = Math.min(1, s.banner, 2.8 - s.banner + 0.2); ctx.globalAlpha = Math.max(0, Math.min(1, bk * 2)); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, H / 2 - 56, W, 96); txtOutline(ctx, 'STAGE ' + s.stage, W / 2, H / 2 - 14, 46, '#ffe08a'); txt(ctx, THEME[s.stage - 1].name, W / 2, H / 2 + 26, 18, '#fff'); ctx.globalAlpha = 1; }
    if (s.cont > 0 && s.over < -1) {
      ctx.fillStyle = 'rgba(10,10,30,0.55)'; ctx.fillRect(0, H / 2 - 90, W, 170);
      txtOutline(ctx, '이어하기?', W / 2, H / 2 - 44, 40, '#ffe08a');
      var cn = Math.ceil(s.cont), pk = 1 + (Math.ceil(s.cont) - s.cont) * 0.4; txtOutline(ctx, String(cn), W / 2, H / 2 + 12, 54 * pk, cn <= 3 ? '#ff6a5a' : '#fff');
      txt(ctx, '버튼이나 화면을 누르면 목숨 5개로 이어서 날아요' + (s.conts ? ' · 이어하기 ' + s.conts + '번' : ''), W / 2, H / 2 + 60, 15, '#fff');
    }
    if (s.over > -2) banner(ctx, s.msg, s.why + ' · ' + s.pl[0].sc.toLocaleString('ko-KR') + ' : ' + s.pl[1].sc.toLocaleString('ko-KR'));
  }

  // ---------- 컴퓨터 (같이 나는 동료) ----------
  function ai(s, p, mem) {
    var o = s.pl[p], inp = emptyInput();
    mem.bn = mem.bn || 0; inp.bn = mem.bn; mem.an = mem.an || 0; inp.an = mem.an;
    if (!o.alive) return inp;
    var lvl = mem.lvl || 1;
    // 목표: 가장 가까운 적 아래, 조금 떨어져서
    var tx = p ? 620 : 340, ty = 440, best = 1e9;
    s.en.forEach(function (e) { if (e.y > 0 && e.y < 380) { var d = Math.abs(e.x - o.x) + (e.k === 'boss' || e.k === 'mid' ? -300 : 0); if (d < best) { best = d; tx = e.x; } } });
    s.it.forEach(function (it) { if (it.y > 250 && dist(it.x, it.y, o.x, o.y) < 220) { tx = it.x; ty = clamp(it.y + 10, 300, 500); } });
    // 위험 피하기: 주변 칸 중 0.35초 안에 총알이 덜 오는 곳
    var bestC = null, bestS = -1e9;
    for (var dx = -90; dx <= 90; dx += 30) for (var dy = -60; dy <= 60; dy += 30) {
      var cx = clamp(o.x + dx, 20, W - 20), cy = clamp(o.y + dy, 200, H - 24), sc = -Math.abs(cx - tx) * 0.5 - Math.abs(cy - ty) * 0.3 - (dx * dx + dy * dy) * 0.002;
      for (var i = 0; i < s.eb.length; i++) {
        var b = s.eb[i];
        for (var tt = 0.05; tt <= 0.4; tt += 0.1) { var bx = b[0] + b[2] * tt, by = b[1] + b[3] * tt; var d2 = (bx - cx) * (bx - cx) + (by - cy) * (by - cy); if (d2 < 900) sc -= (900 - d2) * (0.5 - tt) * 2 * lvl; }
      }
      s.en.forEach(function (e) { if (dist(e.x, e.y, cx, cy) < RAD[e.k] + 40) sc -= 3000; });
      if (sc > bestS) { bestS = sc; bestC = [cx, cy]; }
    }
    // 아주 위험하면 폭탄
    var close = 0; s.eb.forEach(function (b) { if (dist(b[0], b[1], o.x, o.y) < 34) close++; });
    if (close >= 3 && o.bombs > 0 && o.inv <= 0 && rnd({ seed: (s.t * 991) | 0 }) < 0.15 * lvl) mem.bn++;
    inp.bn = mem.bn;
    // 모아쏘기: 큰 적이 앞에 있거나 게이지가 다 차면 (쉬움은 아무 때나 1칸)
    mem.an = mem.an || 0;
    var big = s.en.some(function (e) { return (e.k === 'boss' || e.k === 'mid' || e.k === 'heavy') && e.y > 0 && Math.abs(e.x - o.x) < 120; });
    var want = lvl < 0.85 ? o.chg >= 100 && rnd({ seed: (s.t * 613) | 0 }) < 0.01 : (o.chg >= 300 && (big || s.en.length > 6)) || (big && o.chg >= 200 && lvl > 1.15);
    if (want) mem.an++;
    inp.an = mem.an;
    var mv = 9 * lvl; var ddx = bestC[0] - o.x, ddy = bestC[1] - o.y, dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
    inp.dx = clamp(ddx / mv, -1, 1) * (dd > 3 ? 1 : 0); inp.dy = clamp(ddy / mv, -1, 1) * (dd > 3 ? 1 : 0);
    return inp;
  }

  GAMES.push({
    id: 'sky', music: 'sky', name: '귤 비행대', sub: '둘이 날며 점수 대결', color: '#1d7fa6',
    controls: 'drag', mirror: false, labels: { a: '모아쏘기', b: '폭탄' }, snapEvery: 3,
    bands: ['#1f8fb5', '#1f8fb5'], // 남는 화면 칸 색
    local: { side: true }, // 한 폰 둘이서: 가로 폰 한 화면에 나란히
    shakeOn: { boom: 5, lose: 8, garbage: 4 }, calm: ['boom', 'score', 'item', 'hit'], // 이 일이 생기면 화면이 살짝 흔들림 (격추는 잦아서 멈춤·번쩍임 없음)
    help: '목숨은 5개. 둘이서 할 때는 한쪽 목숨이 다 떨어지면 끝, 혼자 할 때는 10초 안에 누르면 이어하기로 계속 날아요. 손가락을 화면에 대고 끌면 비행기가 따라 움직이고, 총은 저절로 쏴요. 가운데 흰 점에만 맞지 않으면 돼요. P는 화력(10단계, 다 채우면 기체가 진화), B는 폭탄, 파란 방패는 보호막(총알 3번 막기), 귤 동전은 점수예요. 동전은 연달아 먹을수록 값이 올라가고(200→3,000), 반짝일 때 먹으면 두 배! 내가 떨군 동전을 놓치면 처음 값으로 돌아가요. 비행기 밑 주황 게이지가 차면 모아쏘기: 1칸 귤 대포, 2칸 + 유도탄, 3칸 귤 태풍. 격추되면 먹은 P와 폭탄이 흩어지고 1단계부터 다시 시작해요. 위험할 땐 폭탄으로 총알을 지워요. 둘이 같이 날며 먹구름 비행선을 물리치고, 점수가 높은 쪽이 이겨요.',
    create: create, step: step, render: render, ai: ai, result: result
  });
})();
