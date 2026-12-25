'use strict';
// 도트 그림 엔진: 캐릭터를 24칸 도트로 직접 찍어서(여러 장 애니메이션) 캐시해 두고 크게 그림.
// 그림은 전부 이 파일에서 직접 만든 것 (외부 그림 없음).
var PIX = (function () {
  var cache = {};
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function hex(h, k) { // 밝기 조절
    var n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  // 도트 판: 색 이름 배열에 찍고 마지막에 외곽선 자동
  function Grid(w, h) { this.w = w; this.h = h; this.a = new Array(w * h).fill(null); }
  Grid.prototype.set = function (x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = c; };
  Grid.prototype.get = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.a[y * this.w + x] : null; };
  Grid.prototype.ell = function (cx, cy, rx, ry, f) { // f(x,y,nx,ny) → 색
    for (var y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (var x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      var nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) { var cc = typeof f === 'function' ? f(x, y, nx, ny) : f; if (cc) this.set(x, y, cc); }
    }
  };
  Grid.prototype.rect = function (x, y, w, h, c) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.set(x + i, y + j, c); };
  Grid.prototype.outline = function (col) {
    var add = [];
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
    }
    var self = this; add.forEach(function (p) { self.set(p[0], p[1], col); });
  };
  Grid.prototype.toCanvas = function () {
    var c = mk(this.w, this.h), x2 = c.getContext('2d');
    for (var i = 0; i < this.a.length; i++) if (this.a[i]) { x2.fillStyle = this.a[i]; x2.fillRect(i % this.w, (i / this.w) | 0, 1, 1); }
    return c;
  };

  // ---------- 캐릭터 ----------
  // 판 크기 28×32, 몸 중심 (14, 19)
  var CW = 28, CH = 32, BX = 14, BY = 20;
  function charSprite(ci, anim, fr, mood) {
    var key = 'c' + ci + anim + fr + mood;
    if (cache[key]) return cache[key];
    var c = CHARS[ci], id = c.id, g = new Grid(CW, CH);
    var base = c.body[1], hi = c.body[0], sh = hex(c.body[1], -0.22), ol = hex(c.dark, -0.45);
    var bob = 0, rx = 9.5, ry = 9, cy = BY, feet = [[-4, 0], [4, 0]], arms = 'down';
    if (anim === 'idle') { bob = fr % 2; ry = 9 - (fr % 2) * 0.4; }
    else if (anim === 'run') { bob = fr % 2 ? -1 : 0; var st = [[-5, 0, 3, -1], [-4, -1, 4, 0], [-3, -1, 5, 0], [-4, 0, 4, -1]][fr % 4]; feet = [[st[0], st[1]], [st[2], st[3]]]; arms = fr % 2 ? 'swing1' : 'swing2'; }
    else if (anim === 'jump') { bob = -1; ry = 9.6; rx = 9; feet = [[-3, -1], [3, -1]]; arms = 'up'; }
    else if (anim === 'fall') { ry = 9; feet = [[-4, 0], [4, 0]]; arms = 'up'; }
    else if (anim === 'swing') { arms = fr ? 'strike' : 'raise'; feet = [[-3, -1], [3, -1]]; bob = -1; }
    else if (anim === 'dive') { rx = 11.5; ry = 6.5; cy = BY + 4; feet = [[-9, -2], [-7, 1]]; arms = 'forward'; }
    else if (anim === 'win') { bob = fr % 2 ? -2 : 0; arms = 'up'; mood = 'happy'; }
    else if (anim === 'hurt') { ry = 8; rx = 10; cy = BY + 1; mood = 'hurt'; arms = 'flail'; }
    cy += bob;
    // 귀·장식 (몸 뒤)
    if (id === 'rabbit') {
      [-1, 1].forEach(function (sd) {
        var ex = BX + sd * 4, tilt = anim === 'run' ? (fr % 2) * sd : 0;
        for (var y = 0; y < 10; y++) { var w = y < 2 || y > 8 ? 1 : 2; for (var k = -w; k < w; k++) g.set(ex + k + Math.round(tilt * (10 - y) / 6), cy - 8 - y, k === 0 && y > 1 && y < 9 ? '#ffb3c7' : base); }
      });
    } else if (id === 'cat') {
      [-1, 1].forEach(function (sd) {
        for (var y = 0; y < 5; y++) for (var k = 0; k <= 4 - y; k++) g.set(BX + sd * (5 + 2 - k + (y > 0 ? 0 : 0)) - (sd < 0 ? 0 : 0), cy - 6 - y, y < 3 && k > 0 && k < 3 - y ? '#ffb3a7' : sh);
      });
    } else if (id === 'bear') {
      [-1, 1].forEach(function (sd) { g.ell(BX + sd * 6.5, cy - 7, 3, 3, function (x, y, nx, ny) { return nx * nx + ny * ny < 0.3 ? '#f0c9a6' : sh; }); });
    }
    // 발
    feet.forEach(function (f, i) { g.rect(BX + f[0] - 2, cy + 7 + f[1], 4, 2, sh); });
    // 팔
    function arm(sd, dx, dy, len) { for (var k = 0; k < len; k++) g.set(BX + sd * (rx - 0.5) + dx * k, cy + 1 + dy * k, sh); }
    if (arms === 'down') { g.rect(BX - 11, cy + 1, 2, 3, sh); g.rect(BX + 9, cy + 1, 2, 3, sh); }
    else if (arms === 'swing1') { g.rect(BX - 11, cy, 2, 3, sh); g.rect(BX + 9, cy + 2, 2, 3, sh); }
    else if (arms === 'swing2') { g.rect(BX - 11, cy + 2, 2, 3, sh); g.rect(BX + 9, cy, 2, 3, sh); }
    else if (arms === 'up') { g.rect(BX - 11, cy - 6, 2, 4, sh); g.rect(BX + 9, cy - 6, 2, 4, sh); }
    else if (arms === 'raise') { g.rect(BX + 8, cy - 9, 3, 5, sh); g.rect(BX - 11, cy, 2, 3, sh); }
    else if (arms === 'strike') { g.rect(BX + 9, cy - 3, 5, 3, sh); g.rect(BX - 11, cy - 2, 2, 3, sh); }
    else if (arms === 'forward') { g.rect(BX + 10, cy - 2, 4, 2, sh); g.rect(BX + 10, cy + 1, 3, 2, sh); }
    else if (arms === 'flail') { g.rect(BX - 12, cy - 4, 2, 3, sh); g.rect(BX + 10, cy - 4, 2, 3, sh); }
    // 몸: 위왼쪽 밝게, 아래오른쪽 어둡게 (3단 음영)
    g.ell(BX, cy, rx, ry, function (x, y, nx, ny) {
      var l = -nx * 0.6 - ny * 0.8;
      if (nx * nx + ny * ny > 0.62 && l < -0.25) return sh;
      if (l > 0.45 && nx * nx + ny * ny > 0.12) return hi;
      return base;
    });
    // 캐릭터별 무늬
    if (id === 'gyul') {
      [[-6, 4], [6, 5], [-3, 7], [4, 7], [7, 0]].forEach(function (d) { g.set(BX + d[0], cy + d[1], hex(base, -0.12)); });
      g.set(BX, cy - ry, '#6a8f2a'); g.set(BX, cy - ry - 1, '#6a8f2a');
      g.rect(BX + 1, cy - ry - 2, 4, 1, '#5fc24a'); g.rect(BX + 2, cy - ry - 3, 3, 1, '#7fd65a'); g.set(BX + 5, cy - ry - 2, '#3f9a32');
    } else if (id === 'stone') {
      [[-6, 3], [6, 5], [-3, 7], [6, -1], [-7, -1]].forEach(function (d) { g.set(BX + d[0], cy + d[1], hex(base, -0.18)); });
      var hc = c.dark; g.rect(BX - 8, cy - 7, 17, 2, hc); g.ell(BX, cy - 8, 5, 3.5, function (x, y, nx, ny) { return y < cy - 7 ? (nx < -0.2 && ny < -0.2 ? hex(hc, 0.25) : hc) : null; });
    } else if (id === 'dog') {
      g.ell(BX + 3.5, cy - 1, 3, 2.5, '#e4c9a2');
      [-1, 1].forEach(function (sd) { for (var y = 0; y < 7; y++) { g.set(BX + sd * 9, cy - 5 + y, '#e8d6bd'); g.set(BX + sd * 10, cy - 4 + y, y > 0 ? '#d9c3a3' : null); } });
      for (var xx = -6; xx <= 6; xx++) { g.set(BX + xx, cy + 5 + (Math.abs(xx) < 2 ? 1 : 0), '#4a90e2'); }
      g.set(BX, cy + 7, '#4a90e2');
    } else if (id === 'cat') {
      [-2, 0, 2].forEach(function (d) { g.set(BX + d, cy - 7, '#e0892e'); g.set(BX + d, cy - 6, '#e0892e'); });
      g.ell(BX, cy + 4, 5, 3.5, '#fff3dd');
    } else if (id === 'rabbit') {
      g.ell(BX, cy + 4, 4.5, 3.5, '#ffffff');
    } else if (id === 'bear') {
      g.ell(BX, cy + 3, 4, 2.8, '#f0c9a6');
    }
    // 얼굴
    var ey = cy - (id === 'stone' ? 2 : 1), ex = 4;
    if (anim === 'dive') ey = cy - 1;
    [-1, 1].forEach(function (sd) {
      var x0 = BX + sd * ex - (sd < 0 ? 1 : 0);
      if (mood === 'hurt') { g.set(x0, ey - 1, '#2b211d'); g.set(x0 + 1, ey, '#2b211d'); g.set(x0, ey + 1, '#2b211d'); g.set(x0 + 1, ey - 1, '#2b211d'); g.set(x0, ey, '#2b211d'); g.set(x0 + 1, ey + 1, '#2b211d'); }
      else if (mood === 'happy') { g.set(x0, ey, '#2b211d'); g.set(x0 + 1, ey, '#2b211d'); g.set(x0 - 1, ey + 1, '#2b211d'); g.set(x0 + 2, ey + 1, '#2b211d'); }
      else { g.rect(x0, ey - 1, 2, 3, '#2b211d'); g.set(x0, ey - 1, '#ffffff'); }
    });
    // 볼
    g.set(BX - 7, ey + 2, '#ff8a9a'); g.set(BX - 6, ey + 2, '#ff8a9a'); g.set(BX + 6, ey + 2, '#ff8a9a'); g.set(BX + 7, ey + 2, '#ff8a9a');
    // 코·입
    var my = ey + 3;
    if (id === 'dog' || id === 'bear') { g.rect(BX - 1, my - 1, 2, 1, '#2b211d'); my++; }
    if (id === 'cat' || id === 'rabbit') { g.rect(BX - 1, my - 1, 2, 1, '#ff8fa3'); }
    if (mood === 'hurt' || anim === 'swing' && fr) { g.rect(BX - 1, my, 2, 2, '#c0392b'); }
    else { g.set(BX - 1, my, '#3a2a22'); g.set(BX, my, '#3a2a22'); if (mood === 'happy') { g.set(BX - 2, my - 1, '#3a2a22'); g.set(BX + 1, my - 1, '#3a2a22'); } }
    g.outline(ol);
    cache[key] = g.toCanvas();
    return cache[key];
  }
  var ANIM_FRAMES = { idle: 2, run: 4, jump: 1, fall: 1, swing: 2, dive: 1, win: 2, hurt: 1 };
  var ANIM_FPS = { idle: 2.5, run: 10, jump: 1, fall: 1, swing: 12, dive: 1, win: 5, hurt: 1 };
  // r: 기존 동그란 캐릭터 반지름 (화면 크기를 맞추려고 씀)
  function drawCharPix(ctx, ci, x, y, r, o) {
    var anim = o.anim || (o.hurt ? 'hurt' : o.happy ? 'win' : 'idle');
    var nf = ANIM_FRAMES[anim] || 1, t = o.t != null ? o.t : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
    var fr = o.frame != null ? o.frame : Math.floor(t * (ANIM_FPS[anim] || 2) + (o.phase || 0)) % nf;
    var spr = charSprite(ci, anim, fr, o.hurt ? 'hurt' : o.happy ? 'happy' : 'n');
    var k = r / 9.5; // 몸 반지름 9.5칸 = r
    ctx.save(); ctx.translate(x, y);
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (!o.noShadow) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, r * 0.98, r * 0.8, r * 0.17, 0, 0, Math.PI * 2); ctx.fill(); }
    var sq = o.squash || 0;
    ctx.scale((o.face || 1) * k * (1 + sq * 0.25), k * (1 - sq * 0.25));
    var sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, -BX, -BY);
    ctx.imageSmoothingEnabled = sm;
    ctx.restore();
  }
  // 저해상도 배경: painter(ctx, w, h)를 1/3 크기로 그려 두고 크게 늘려 그림
  function lowres(key, w, h, scale, painter) {
    var k = key + w + h + scale;
    if (!cache[k]) { var c = mk(Math.ceil(w / scale), Math.ceil(h / scale)), x2 = c.getContext('2d'); painter(x2, c.width, c.height); cache[k] = c; }
    return cache[k];
  }
  function blit(ctx, c, x, y, w, h) { var sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, x, y, w, h); ctx.imageSmoothingEnabled = sm; }
  // 벡터 그림을 낮은 해상도로 그린 뒤 크게 늘려 도트처럼 보이게 (k배 도트)
  var pool = {};
  function pixelate(ctx, x, y, w, h, k, fn) {
    var cw = Math.ceil(w / k), ch = Math.ceil(h / k), key = cw + 'x' + ch;
    var c = pool[key] || (pool[key] = mk(cw, ch)), t = c.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, cw, ch);
    t.setTransform(1 / k, 0, 0, 1 / k, -x / k, -y / k);
    t.imageSmoothingEnabled = false;
    fn(t);
    blit(ctx, c, x, y, cw * k, ch * k);
  }
  return { pixelate: pixelate, Grid: Grid, hex: hex, mk: mk, charSprite: charSprite, drawChar: drawCharPix, lowres: lowres, blit: blit, cache: cache };
})();
