'use strict';
// 터치 조작판 + 키보드
var Input = (function () {
  var cv, game, players = [], ptrs = {}, layout = [], cw = 0, ch = 0, toWorld = null, keys = {}, regFn = null;
  // players: [{p:0, inp:{...}, side:'all'|'left'|'right', reg:{x,y,w,h,rot}}]
  // reg: 그 사람의 화면 칸. rot이면 180도 돌려서(마주 앉은 사람) 그 칸 안의 좌표로 다룸
  function setup(canvas, g, localPlayers, worldFn, regions) {
    cv = canvas; game = g; toWorld = worldFn; ptrs = {}; regFn = regions || null;
    players = localPlayers.map(function (lp) { return { p: lp.p, side: lp.side, inp: emptyInput(), stick: null, reg: null }; });
    relayout();
  }
  function toLocal(pl, x, y) {
    var r = pl.reg;
    return r.rot ? { x: r.x + r.w - x, y: r.y + r.h - y } : { x: x - r.x, y: y - r.y };
  }
  function relayout() {
    if (!cv) return;
    var CW0 = cv.clientWidth, CH0 = cv.clientHeight; layout = [];
    var regs = regFn ? regFn() : null;
    players.forEach(function (pl, pi) {
      pl.reg = regs ? regs[pi] : { x: 0, y: 0, w: CW0, h: CH0, rot: 0 };
      cw = pl.reg.w; ch = pl.reg.h;
      if (regs) pl.side = 'all';
      var u = Math.min(cw, ch * 1.9) / 100; // 기준 단위
      var br = clamp(u * 5.2, 30, 52), bs = clamp(u * 4.2, 26, 44);
      if (regs && !pl.reg.side) { br = clamp(cw * 0.115, 36, 58); bs = clamp(cw * 0.095, 30, 48); } // 둘이서: 엄지로 누르기 좋게 크게
      var x0 = 0, x1 = cw;
      if (pl.side === 'left') x1 = cw / 2; if (pl.side === 'right') x0 = cw / 2;
      var mid = (x0 + x1) / 2, w = x1 - x0, solo = pl.side === 'all', R = pl.side === 'right';
      if (game.controls === 'stick' && pl.reg.side) {
        // 나란히 앉아 한 화면(가로 폰): 내 쪽 끝에 스틱은 아래, 버튼은 그 위로
        var SR = pl.reg.side === 'R', rad2 = clamp(Math.min(cw * 2, ch) * 0.11, 38, 66), bb = clamp(Math.min(cw * 2, ch) * 0.1, 34, 58);
        var ex = SR ? cw - rad2 - 18 : rad2 + 18;
        layout.push({ pl: pl, type: 'stick', rad: rad2, x0: 0, x1: cw, hx: ex, hy: ch - rad2 - 18 });
        var bx, by;
        if (ch > cw * 1.15) { // 거의 네모난 화면(폴드 등): 스틱 옆 안쪽에 버튼
          bx = SR ? ex - rad2 - bb - 26 : ex + rad2 + bb + 26; by = ch - bb - 22;
          if (game.labels.a) layout.push({ pl: pl, type: 'btn', key: 'a', x: bx, y: by, r: bb, label: game.labels.a });
          if (game.labels.b) layout.push({ pl: pl, type: 'btn', key: 'b', x: bx + (SR ? -bb * 0.6 : bb * 0.6), y: by - bb * 2.2, r: bb * 0.85, label: game.labels.b });
        } else { // 가로로 긴 폰: 화면 끝에 세로로 (스틱 위에 버튼)
          bx = SR ? cw - bb - 14 : bb + 14; by = ch - rad2 * 2 - 36 - bb;
          if (game.labels.a) layout.push({ pl: pl, type: 'btn', key: 'a', x: bx, y: by, r: bb, label: game.labels.a });
          if (game.labels.b) layout.push({ pl: pl, type: 'btn', key: 'b', x: bx + (SR ? -bb * 0.9 : bb * 0.9), y: by - bb * 2.1, r: bb * 0.85, label: game.labels.b });
        }
      } else if (game.controls === 'drag' && pl.reg.side) {
        layout.push({ pl: pl, type: 'drag', x0: 0, x1: cw });
        if (game.labels.b) { var SR2 = pl.reg.side === 'R', b2 = clamp(ch * 0.09, 30, 50); layout.push({ pl: pl, type: 'btn', key: 'b', x: SR2 ? cw - b2 - 12 : b2 + 12, y: ch - b2 - 12, r: b2, label: game.labels.b }); }
        if (game.labels.a) { var SR3 = pl.reg.side === 'R', b3 = clamp(ch * 0.09, 30, 50); layout.push({ pl: pl, type: 'btn', key: 'a', x: SR3 ? cw - b3 - 12 : b3 + 12, y: ch - b3 * 3.5 - 12, r: b3, label: game.labels.a }); }
      } else if (game.controls === 'stick') {
        var sz = solo ? { x0: 0, x1: cw * 0.5 } : (R ? { x0: x0 + w * 0.42, x1: x1 } : { x0: x0, x1: x0 + w * 0.58 });
        layout.push({ pl: pl, type: 'stick', rad: regs ? clamp(cw * 0.12, 40, 64) : clamp(Math.min(cw, ch) * 0.09, 34, 70), x0: sz.x0, x1: sz.x1, hx: regs ? Math.max(cw * 0.15, clamp(cw * 0.12, 40, 64) + 14) : solo ? cw * 0.14 : (R ? x1 - w * 0.22 : x0 + w * 0.22), hy: regs ? ch - clamp(cw * 0.12, 40, 64) - 26 : ch - clamp(ch * 0.24, 70, 130) });
        var ax = solo ? cw - br * 1.6 : (R ? x0 + br * 1.5 : x1 - br * 1.5), ay = ch - br * 1.6;
        if (game.labels.a) layout.push({ pl: pl, type: 'btn', key: 'a', x: ax, y: ay, r: br, label: game.labels.a });
        if (game.labels.b) layout.push({ pl: pl, type: 'btn', key: 'b', x: solo ? ax - br * 2.4 : ax, y: solo ? ay + br * 0.35 : ay - br * 2.3, r: bs, label: game.labels.b });
      } else if (game.controls === 'blocks') {
        // 십자 방향키: ◀ ▶ 옮기기, ▲ 회전, ▼ 누르는 동안 빨리 내리기 + 따로 뚝(한 번에 떨어뜨리기)
        if (regs) {
          // 둘이서(세로 폰 반쪽): 왼쪽 아래 ◀ ▼ ▶ 한 줄, 오른쪽 아래 ▲ 위에 뚝
          var rr = clamp(cw * 0.085, 28, 40), yy = ch - rr * 1.25;
          layout.push({ pl: pl, type: 'hold', key: 'L', x: rr * 1.2, y: yy, r: rr, label: '◀' });
          layout.push({ pl: pl, type: 'hold', key: 'D', x: rr * 3.45, y: yy, r: rr, label: '▼' });
          layout.push({ pl: pl, type: 'hold', key: 'R', x: rr * 5.7, y: yy, r: rr, label: '▶' });
          layout.push({ pl: pl, type: 'btn', key: 'b', x: cw - rr * 1.25, y: yy, r: rr * 1.05, label: '뚝' });
          layout.push({ pl: pl, type: 'btn', key: 'a', x: cw - rr * 1.25, y: yy - rr * 2.4, r: rr * 1.05, label: '▲' });
          return;
        }
        var r = solo ? br * 0.9 : bs * 0.92, g2 = r * 2.15;
        var cx = solo ? r * 1.25 + g2 : (R ? x1 - r * 1.2 - g2 : x0 + r * 1.2 + g2), cy = ch - r * 1.15 - g2;
        layout.push({ pl: pl, type: 'hold', key: 'L', x: cx - g2, y: cy, r: r, label: '◀' });
        layout.push({ pl: pl, type: 'hold', key: 'R', x: cx + g2, y: cy, r: r, label: '▶' });
        layout.push({ pl: pl, type: 'hold', key: 'D', x: cx, y: cy + g2, r: r, label: '▼' });
        layout.push({ pl: pl, type: 'btn', key: 'a', x: cx, y: cy - g2, r: r, label: '▲' });
        if (solo) layout.push({ pl: pl, type: 'btn', key: 'b', x: cw - r * 1.6, y: ch - r * 1.9, r: r * 1.2, label: '뚝' });
        else layout.push({ pl: pl, type: 'btn', key: 'b', x: R ? cx - g2 * 2.2 : cx + g2 * 2.2, y: cy + g2 * 0.5, r: r, label: '뚝' });
      } else if (game.controls === 'drag') {
        layout.push({ pl: pl, type: 'drag', x0: x0, x1: x1 });
        if (game.labels.b) layout.push({ pl: pl, type: 'btn', key: 'b', x: R || solo ? x1 - bs * 1.5 : x0 + bs * 1.5, y: ch - bs * 1.5, r: bs, label: game.labels.b });
        if (game.labels.a) layout.push({ pl: pl, type: 'btn', key: 'a', x: R || solo ? x1 - bs * 1.5 : x0 + bs * 1.5, y: ch - bs * 4, r: bs, label: game.labels.a });
      } else if (game.controls === 'tap') {
        layout.push({ pl: pl, type: 'tap', x0: x0, x1: x1 });
      }
      void mid;
    });
  }
  function hitTest(px, py) {
    var best = null, bd = 1e9, pl = null;
    for (var k = 0; k < players.length; k++) { var r = players[k].reg; if (r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { pl = players[k]; break; } }
    if (!pl) return null;
    var L = toLocal(pl, px, py), x = L.x, y = L.y;
    var mine = layout.filter(function (c) { return c.pl === pl; });
    mine.forEach(function (c) {
      if (c.type === 'btn' || c.type === 'hold') { var d = dist(x, y, c.x, c.y); if (d < c.r * 1.35 && d < bd) { bd = d; best = c; } }
    });
    if (best) return best;
    for (var i = 0; i < mine.length; i++) { var c = mine[i]; if ((c.type === 'stick' || c.type === 'drag' || c.type === 'tap') && x >= c.x0 && x <= c.x1) return c; }
    return null;
  }
  function down(e) {
    e.preventDefault(); SFX.init();
    var c = hitTest(e.offsetX, e.offsetY);
    if (!c) return;
    var L = toLocal(c.pl, e.offsetX, e.offsetY), x = L.x, y = L.y;
    try { cv.setPointerCapture(e.pointerId); } catch (er) { }
    var pt = { c: c, ox: x, oy: y, x: x, y: y };
    ptrs[e.pointerId] = pt;
    var inp = c.pl.inp;
    if (c.type === 'btn') { inp[c.key] = true; inp[c.key + 'n']++; feel(c, 14, 'btn'); }
    else if (c.type === 'hold') { applyHold(c.pl); feel(c, 10, 'btn2'); }
    else if (c.type === 'stick') { pt.ox = c.hx; pt.oy = c.hy; c.pl.stick = pt; stickVec(pt, inp); }
    else if (c.type === 'drag') { setDrag(c.pl, x, y); }
    else if (c.type === 'tap') { var w = toWorld(x, y, c.pl.p); inp.tx = w.x; inp.ty = w.y; inp.an++; inp.a = true; taps.push({ x: x, y: y, pl: c.pl, t: 0.3 }); if (navigator.vibrate) navigator.vibrate(6); }
  }
  // 오락실 버튼 손맛: 누르는 순간 딸깍 소리·짧은 진동·퍼지는 고리, 버튼이 쑥 들어감
  var rings = [], taps = [];
  function feel(c, buzz, snd) {
    c.pt = performance.now();
    rings.push({ c: c, t: 0.35 });
    if (navigator.vibrate) { try { navigator.vibrate(buzz); } catch (e) { } }
    SFX.play(snd);
  }
  function move(e) {
    var pt = ptrs[e.pointerId]; if (!pt) return;
    e.preventDefault();
    var c = pt.c, inp = c.pl.inp, L = toLocal(c.pl, e.offsetX, e.offsetY);
    pt.x = L.x; pt.y = L.y;
    if (c.type === 'stick') stickVec(pt, inp);
    else if (c.type === 'drag') setDrag(c.pl, pt.x, pt.y);
    else if (c.type === 'hold') applyHold(c.pl);
  }
  function up(e) {
    var pt = ptrs[e.pointerId]; if (!pt) return;
    delete ptrs[e.pointerId];
    var c = pt.c, inp = c.pl.inp;
    if (c.type === 'btn') inp[c.key] = false;
    else if (c.type === 'stick') { inp.dx = 0; inp.dy = 0; c.pl.stick = null; }
    else if (c.type === 'drag') { inp.tp = false; }
    else if (c.type === 'tap') { inp.a = false; }
    else if (c.type === 'hold') applyHold(c.pl);
  }
  // 고정 조이스틱: 정해진 자리를 가운데로 보고 손가락 방향만큼 기울임
  function stickVec(pt, inp) {
    var dx = pt.x - pt.ox, dy = pt.y - pt.oy, rad = pt.c.rad, d = Math.sqrt(dx * dx + dy * dy);
    if (d > rad) { dx = dx / d * rad; dy = dy / d * rad; d = rad; }
    // 레버가 새 방향(8방향)으로 넘어갈 때 딸깍 (오락실 레버의 마이크로스위치 느낌)
    var four = game && game.dirs === 4; // 4방향 레버: 상하좌우로만 (대각선 없음)
    if (four && d >= rad * 0.18) { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; d = Math.abs(dx) + Math.abs(dy); }
    var oct = d > rad * 0.45 ? Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) & 7 : -1;
    if (oct !== pt.oct) { if (oct >= 0) { if (navigator.vibrate) { try { navigator.vibrate(5); } catch (e) { } } SFX.play('tick'); } pt.oct = oct; }
    inp.dx = d < rad * 0.18 ? 0 : dx / rad; inp.dy = d < rad * 0.18 ? 0 : dy / rad;
  }
  function applyHold(pl) {
    var L = false, R = false, D = false;
    Object.keys(ptrs).forEach(function (k) { var pt = ptrs[k]; if (pt.c.pl === pl && pt.c.type === 'hold') { if (pt.c.key === 'L') L = true; if (pt.c.key === 'R') R = true; if (pt.c.key === 'D') D = true; } });
    pl.inp.dx = (R ? 1 : 0) - (L ? 1 : 0); pl.inp.dy = D ? 1 : 0;
  }
  function setDrag(pl, x, y) {
    var w = toWorld(x, y, pl.p);
    // 손가락 바로 아래보다 조금 위에 채가 오게
    pl.inp.tp = true; pl.inp.tx = w.x; pl.inp.ty = w.y - (regFn && game.local && game.local.shared ? 0 : game.dragOffset != null ? game.dragOffset : 30);
  }
  // 키보드
  var KM = [
    { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyF', b: 'KeyG', a2: 'Space' },
    { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyK', b: 'KeyL', a2: 'Enter' }
  ];
  function key(e, isDown) {
    if (!players.length) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    var was = keys[e.code]; keys[e.code] = isDown;
    KM.forEach(function (m, mi) {
      var pl = players.length === 1 ? players[0] : players[mi];
      if (!pl) return;
      if (e.code === m.a || e.code === m.a2) { if (isDown && !was) pl.inp.an++; pl.inp.a = isDown; }
      if (e.code === m.b) { if (isDown && !was) pl.inp.bn++; pl.inp.b = isDown; }
      if ([m.up, m.down, m.left, m.right].indexOf(e.code) >= 0) {
        pl.inp.dx = (keys[m.right] ? 1 : 0) - (keys[m.left] ? 1 : 0);
        pl.inp.dy = (keys[m.down] ? 1 : 0) - (keys[m.up] ? 1 : 0);
        if (game && game.controls === 'blocks' && e.code === m.up && isDown && !was) { pl.inp.an++; }
        if (game && game.controls === 'blocks') pl.inp.dy = keys[m.down] ? 1 : 0;
        if (game && game.controls === 'drag') {
          pl.inp.tp = false;
        }
      }
    });
  }
  window.addEventListener('keydown', function (e) { key(e, true); });
  window.addEventListener('keyup', function (e) { key(e, false); });
  function bind(canvas) {
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  function get(p) { for (var i = 0; i < players.length; i++) if (players[i].p === p) return players[i].inp; return null; }
  function clear() { players = []; ptrs = {}; layout = []; }
  // 조작판 그리기 (화면 좌표, dpr 적용된 ctx)
  function draw(ctx) {
    var cur = null;
    layout.forEach(function (c) {
      var inp = c.pl.inp, r = c.pl.reg;
      if (cur !== c.pl) {
        if (cur) ctx.restore();
        cur = c.pl; ctx.save();
        if (r.rot) { ctx.translate(r.x + r.w, r.y + r.h); ctx.rotate(Math.PI); } else ctx.translate(r.x, r.y);
      }
      if (c.type === 'stick') {
        var st = c.pl.stick, bx = st ? st.ox : c.hx, by = st ? st.oy : c.hy, rad = c.rad;
        // 받침: 어두운 원판 + 8각 테두리(레버 가이드)
        ctx.fillStyle = 'rgba(10,12,28,' + (st ? 0.42 : 0.28) + ')'; ctx.beginPath(); ctx.arc(bx, by, rad + 6, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (st ? 0.5 : 0.28) + ')'; ctx.lineWidth = 2; ctx.beginPath();
        for (var g8 = 0; g8 <= 8; g8++) { var ga = g8 / 8 * Math.PI * 2 + Math.PI / 8; if (g8) ctx.lineTo(bx + Math.cos(ga) * rad, by + Math.sin(ga) * rad); else ctx.moveTo(bx + Math.cos(ga) * rad, by + Math.sin(ga) * rad); }
        ctx.stroke();
        if (game.dirs === 4) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = rad * 0.34; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx - rad * 0.8, by); ctx.lineTo(bx + rad * 0.8, by); ctx.moveTo(bx, by - rad * 0.8); ctx.lineTo(bx, by + rad * 0.8); ctx.stroke(); ctx.lineCap = 'butt'; } // 십자 홈
        for (var g4 = 0; g4 < 8; g4++) { if (game.dirs === 4 && g4 % 2) continue; var gb = g4 / 8 * Math.PI * 2, lit = st && st.oct === g4; ctx.fillStyle = lit ? 'rgba(255,200,80,0.95)' : 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(bx + Math.cos(gb) * rad * 0.78, by + Math.sin(gb) * rad * 0.78, lit ? 4 : 2.5, 0, 7); ctx.fill(); }
        var kx = bx + inp.dx * rad * 0.8, ky = by + inp.dy * rad * 0.8, kr = rad * 0.46;
        // 막대(기둥)와 공 손잡이: 기울면 기둥이 보이고 그림자가 반대로
        ctx.strokeStyle = 'rgba(30,30,40,0.85)'; ctx.lineWidth = kr * 0.45; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(kx, ky); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(kx + 3, ky + 5, kr, 0, 7); ctx.fill();
        var pc = players.length > 1 ? CHAR[c.pl.p].color : '#e8433a';
        var kg = ctx.createRadialGradient(kx - kr * 0.35, ky - kr * 0.4, kr * 0.1, kx, ky, kr);
        kg.addColorStop(0, '#ffffff'); kg.addColorStop(0.25, st ? pc : 'rgba(230,80,70,0.75)'); kg.addColorStop(1, 'rgba(60,10,10,' + (st ? 0.95 : 0.6) + ')');
        ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(kx, ky, kr, 0, 7); ctx.fill();
        if (players.length > 1 && !c.pl.reg.side) txt(ctx, CHAR[c.pl.p].name, bx, by - rad - 14, 12, CHAR[c.pl.p].light);
      } else if (c.type === 'btn' || c.type === 'hold') {
        var on = c.type === 'btn' ? inp[c.key] : (c.key === 'L' ? inp.dx < 0 : c.key === 'D' ? inp.dy > 0 : inp.dx > 0);
        var since = c.pt ? (performance.now() - c.pt) / 1000 : 9, bounce = on ? 1 : Math.max(0, 1 - since * 8); // 뗀 뒤 살짝 튀어 오름
        var depth = Math.max(3, c.r * 0.13), off = on ? depth * 0.15 : depth * (1 - bounce * 0.6);
        var col = players.length > 1 ? CHAR[c.pl.p].color : (c.key === 'b' ? '#3a6fd8' : '#e8433a');
        // 받침 링 (금속 테)
        ctx.fillStyle = 'rgba(10,12,28,0.55)'; ctx.beginPath(); ctx.arc(c.x, c.y + depth * 0.6, c.r + 4, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(200,210,230,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y + depth * 0.6, c.r + 4, 0, 7); ctx.stroke();
        // 버튼 옆면 (두께)
        ctx.fillStyle = PIXhex(col, -0.45, on ? 0.95 : 0.75); ctx.beginPath(); ctx.arc(c.x, c.y + depth * 0.6, c.r, 0, 7); ctx.fill();
        // 윗면: 누르면 내려감
        var ty = c.y + depth * 0.6 - (depth - off);
        var bg = ctx.createRadialGradient(c.x - c.r * 0.3, ty - c.r * 0.35, c.r * 0.1, c.x, ty, c.r);
        bg.addColorStop(0, on ? '#fff6d0' : PIXhex(col, 0.45, 0.85)); bg.addColorStop(0.6, PIXhex(col, on ? 0.15 : 0, on ? 0.98 : 0.8)); bg.addColorStop(1, PIXhex(col, -0.25, on ? 0.98 : 0.8));
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(c.x, ty, c.r * (on ? 0.96 : 1), 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,' + (on ? 0.15 : 0.35) + ')'; ctx.beginPath(); ctx.ellipse(c.x - c.r * 0.2, ty - c.r * 0.45, c.r * 0.45, c.r * 0.2, -0.3, 0, 7); ctx.fill();
        txtOutline(ctx, c.label, c.x, ty + 1, clamp(c.r * (c.label.length > 1 ? 0.42 : 0.62), 11, 24), '#ffffff');
      } else if (c.type === 'drag' && players.length > 1 && !c.pl.inp.tp && !(game.local && game.local.shared)) {
        txt(ctx, CHAR[c.pl.p].name + ' 쪽', (c.x0 + c.x1) / 2, r.h - 24, 13, 'rgba(255,255,255,0.45)');
      }
    });
    if (cur) ctx.restore();
    // 누른 자리에서 퍼지는 고리
    rings = rings.filter(function (q) { q.t -= 1 / 60; return q.t > 0; });
    taps = taps.filter(function (q) { q.t -= 1 / 60; return q.t > 0; });
    rings.concat(taps).forEach(function (q) {
      var r = q.pl ? q.pl.reg : q.c.pl.reg, cx = q.pl ? q.x : q.c.x, cy = q.pl ? q.y : q.c.y + (q.c.r * 0.13), rr = q.pl ? 14 : q.c.r;
      ctx.save(); if (r.rot) { ctx.translate(r.x + r.w, r.y + r.h); ctx.rotate(Math.PI); } else ctx.translate(r.x, r.y);
      var k = 1 - q.t / (q.pl ? 0.3 : 0.35);
      ctx.strokeStyle = 'rgba(255,230,140,' + (1 - k) + ')'; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.arc(cx, cy, rr * (1 + k * 0.8), 0, 7); ctx.stroke();
      ctx.restore();
    });
  }
  function PIXhex(c, k, a) { var h = typeof PIX !== 'undefined' ? PIX.hex(c, k) : c; if (a == null || a >= 1) return h; if (h[0] === '#') { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; } return h.replace('rgb(', 'rgba(').replace(')', ',' + a + ')'); }
  return { setup: setup, bind: bind, get: get, draw: draw, relayout: relayout, clear: clear };
})();
