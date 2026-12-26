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
    if (c.type === 'btn') { inp[c.key] = true; inp[c.key + 'n']++; if (navigator.vibrate) navigator.vibrate(8); }
    else if (c.type === 'hold') { applyHold(c.pl); }
    else if (c.type === 'stick') { pt.ox = c.hx; pt.oy = c.hy; c.pl.stick = pt; stickVec(pt, inp); }
    else if (c.type === 'drag') { setDrag(c.pl, x, y); }
    else if (c.type === 'tap') { var w = toWorld(x, y, c.pl.p); inp.tx = w.x; inp.ty = w.y; inp.an++; inp.a = true; }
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
        ctx.fillStyle = 'rgba(16,20,44,' + (st ? 0.32 : 0.18) + ')'; ctx.beginPath(); ctx.arc(bx, by, rad, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + (st ? 0.6 : 0.35) + ')'; ctx.lineWidth = 2; ctx.stroke();
        var kx = bx + inp.dx * rad, ky = by + inp.dy * rad;
        ctx.fillStyle = 'rgba(255,255,255,' + (st ? 0.7 : 0.4) + ')'; ctx.beginPath(); ctx.arc(kx, ky, rad * 0.45, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(16,20,44,0.35)'; ctx.stroke();
        if (players.length > 1 && !c.pl.reg.side) txt(ctx, CHAR[c.pl.p].name, bx, by - rad - 12, 12, CHAR[c.pl.p].light);
      } else if (c.type === 'btn' || c.type === 'hold') {
        var on = c.type === 'btn' ? inp[c.key] : (c.key === 'L' ? inp.dx < 0 : c.key === 'D' ? inp.dy > 0 : inp.dx > 0);
        ctx.fillStyle = on ? 'rgba(255,190,60,0.7)' : 'rgba(16,20,44,0.38)';
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
        ctx.strokeStyle = players.length > 1 ? CHAR[c.pl.p].color : 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.5; ctx.stroke();
        txt(ctx, c.label, c.x, c.y + 1, clamp(c.r * (c.label.length > 1 ? 0.42 : 0.62), 11, 24), 'rgba(255,255,255,0.92)');
      } else if (c.type === 'drag' && players.length > 1 && !c.pl.inp.tp && !(game.local && game.local.shared)) {
        txt(ctx, CHAR[c.pl.p].name + ' 쪽', (c.x0 + c.x1) / 2, r.h - 24, 13, 'rgba(255,255,255,0.45)');
      }
    });
    if (cur) ctx.restore();
  }
  return { setup: setup, bind: bind, get: get, draw: draw, relayout: relayout, clear: clear };
})();
