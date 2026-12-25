'use strict';
// 협재오락실 공용 도구: 난수, 수학, 소리, 캐릭터 그리기
var W = 960, H = 540, DT = 1 / 60;
var GAMES = [];

// 상태 안에 들어가는 난수 (방장·참가자 예측이 같게)
function rnd(s) {
  s.seed = (Math.imul(s.seed ^ (s.seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
  var t = s.seed;
  t = Math.imul(t ^ (t >>> 13), 0x5bd1e995);
  t ^= t >>> 15;
  return (t >>> 0) / 4294967296;
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(ax, ay, bx, by) { var x = ax - bx, y = ay - by; return Math.sqrt(x * x + y * y); }
function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
function emptyInput() { return { dx: 0, dy: 0, a: false, b: false, an: 0, bn: 0, tp: false, tx: 0, ty: 0 }; }
// 버튼을 새로 눌렀는지 (누른 횟수 카운터 비교)
function pressed(s, p, inp, key) {
  if (!s.pv) s.pv = [{ an: 0, bn: 0 }, { an: 0, bn: 0 }];
  var k = key + 'n';
  var was = s.pv[p][k], now = inp[k] || 0;
  s.pv[p][k] = now;
  return now !== was;
}
function ev(s, name) { (s.ev || (s.ev = [])).push(name); }

// ---------- 소리 (직접 합성) ----------
var SFX = {
  ctx: null, on: true,
  init: function () {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
  },
  tone: function (f, d, type, vol, slide) {
    if (!this.on || !this.ctx) return;
    var c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + d + 0.02);
  },
  noise: function (d, vol) {
    if (!this.on || !this.ctx) return;
    var c = this.ctx, n = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; g.gain.value = vol || 0.2;
    src.connect(g); g.connect(c.destination); src.start();
  },
  play: function (name) {
    switch (name) {
      case 'hit': this.tone(520, 0.08, 'square', 0.1, 1.6); break;
      case 'spike': this.tone(880, 0.12, 'sawtooth', 0.12, 0.4); this.noise(0.08, 0.12); break;
      case 'jump': this.tone(300, 0.12, 'triangle', 0.12, 2); break;
      case 'score': this.tone(660, 0.1, 'square', 0.1); this.tone(990, 0.18, 'square', 0.08); break;
      case 'lose': this.tone(300, 0.25, 'triangle', 0.12, 0.5); break;
      case 'throw': this.tone(700, 0.07, 'triangle', 0.08, 0.6); break;
      case 'splat': this.noise(0.12, 0.18); break;
      case 'pop': this.tone(900, 0.06, 'sine', 0.14, 0.3); break;
      case 'bubble': this.tone(420, 0.1, 'sine', 0.1, 1.8); break;
      case 'trap': this.tone(500, 0.2, 'sine', 0.1, 2.2); break;
      case 'puck': this.tone(240, 0.05, 'square', 0.12, 1.3); break;
      case 'wall': this.tone(180, 0.04, 'square', 0.07); break;
      case 'goal': this.tone(523, 0.12, 'square', 0.1); this.tone(784, 0.25, 'square', 0.08); break;
      case 'drop': this.tone(200, 0.06, 'triangle', 0.12); break;
      case 'boom': this.noise(0.35, 0.28); this.tone(90, 0.3, 'sawtooth', 0.12, 0.5); break;
      case 'item': this.tone(700, 0.08, 'square', 0.08, 1.5); break;
      case 'move': this.tone(400, 0.02, 'square', 0.04); break;
      case 'rot': this.tone(600, 0.03, 'square', 0.05); break;
      case 'line': this.tone(660, 0.08, 'square', 0.1, 1.5); break;
      case 'tetra': this.tone(523, 0.1, 'square', 0.1); this.tone(1046, 0.25, 'square', 0.08, 1.2); break;
      case 'garbage': this.tone(120, 0.15, 'sawtooth', 0.1); break;
      case 'count': this.tone(440, 0.1, 'square', 0.08); break;
      case 'go': this.tone(880, 0.25, 'square', 0.1); break;
      case 'win': [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { SFX.tone(f, 0.18, 'square', 0.09); }, i * 110); }); break;
    }
  }
};

// ---------- 캐릭터 ----------
// who 0 = 귤이 (감귤), 1 = 하르방 (돌하르방)
var CHAR = [
  { name: '귤이', color: '#ff9a1f', dark: '#d96b00', light: '#ffc46b' },
  { name: '하르방', color: '#8d9299', dark: '#5f646b', light: '#b7bcc2' }
];
function drawChar(ctx, who, x, y, r, o) {
  o = o || {};
  var face = o.face || 1, sq = o.squash || 0, hurt = o.hurt, c = CHAR[who];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face * (1 + sq * 0.25), 1 - sq * 0.25);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  // 그림자
  if (!o.noShadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.95, r * 0.8, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (who === 0) {
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, c.light); g.addColorStop(1, c.color);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.stroke();
    // 껍질 점
    ctx.fillStyle = 'rgba(200,90,0,0.25)';
    for (var i = 0; i < 6; i++) { var a = i * 1.1 + 0.4; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.55, r * 0.05, 0, 7); ctx.fill(); }
    // 꼭지와 잎
    ctx.fillStyle = '#5b8a2b';
    ctx.beginPath(); ctx.arc(0, -r * 0.9, r * 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = '#4caf3a';
    ctx.beginPath(); ctx.ellipse(r * 0.32, -r * 1.02, r * 0.38, r * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
  } else {
    // 하르방: 둥근 돌 몸 + 모자
    var g2 = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
    g2.addColorStop(0, c.light); g2.addColorStop(1, c.color);
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.9, r * 0.95, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.dark; ctx.lineWidth = Math.max(1.5, r * 0.07); ctx.stroke();
    ctx.fillStyle = 'rgba(60,64,70,0.28)';
    for (var j = 0; j < 8; j++) { var b = j * 0.9 + 0.2; ctx.beginPath(); ctx.arc(Math.cos(b) * r * 0.6, Math.sin(b) * r * 0.62 + r * 0.1, r * 0.06, 0, 7); ctx.fill(); }
    // 모자
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 0.72, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.75); ctx.quadraticCurveTo(0, -r * 1.45, r * 0.45, -r * 0.75); ctx.fill();
    // 코
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.ellipse(r * 0.18, r * 0.12, r * 0.14, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 눈
  var ex = who === 0 ? r * 0.12 : r * 0.05, ey = who === 0 ? -r * 0.12 : -r * 0.2;
  if (hurt) {
    ctx.strokeStyle = '#222'; ctx.lineWidth = r * 0.08;
    [ex, ex + r * 0.42].forEach(function (xx) {
      ctx.beginPath(); ctx.moveTo(xx - r * 0.1, ey - r * 0.1); ctx.lineTo(xx + r * 0.1, ey + r * 0.1);
      ctx.moveTo(xx + r * 0.1, ey - r * 0.1); ctx.lineTo(xx - r * 0.1, ey + r * 0.1); ctx.stroke();
    });
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.16, r * 0.2, 0, 0, 7); ctx.ellipse(ex + r * 0.42, ey, r * 0.16, r * 0.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(ex + r * 0.05, ey + r * 0.02, r * 0.09, 0, 7); ctx.arc(ex + r * 0.47, ey + r * 0.02, r * 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex + r * 0.08, ey - r * 0.04, r * 0.035, 0, 7); ctx.arc(ex + r * 0.5, ey - r * 0.04, r * 0.035, 0, 7); ctx.fill();
  }
  // 볼
  ctx.fillStyle = 'rgba(255,80,80,0.35)';
  ctx.beginPath(); ctx.ellipse(ex - r * 0.12, ey + r * 0.3, r * 0.12, r * 0.07, 0, 0, 7); ctx.ellipse(ex + r * 0.62, ey + r * 0.3, r * 0.12, r * 0.07, 0, 0, 7); ctx.fill();
  // 입
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.beginPath();
  if (o.mouth === 'o') ctx.arc(ex + r * 0.25, ey + r * 0.42, r * 0.08, 0, 7);
  else ctx.arc(ex + r * 0.25, ey + r * 0.3, r * 0.14, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

// 공용 그리기 도구
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
var FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
function txt(ctx, s, x, y, size, color, align, bold) {
  ctx.font = (bold === false ? '' : '800 ') + size + 'px ' + FONT;
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
}
function txtOutline(ctx, s, x, y, size, color, outline, align) {
  ctx.font = '900 ' + size + 'px ' + FONT;
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.18; ctx.strokeStyle = outline || '#1b2440'; ctx.strokeText(s, x, y);
  ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
}
// 위쪽 점수판 (view.mirror 면 좌우 바꿔서 '나'가 왼쪽)
function scoreHud(ctx, view, sc0, sc1, label) {
  var l = view.swap ? 1 : 0, r = 1 - l, sc = [sc0, sc1];
  ctx.save();
  ctx.fillStyle = 'rgba(20,28,50,0.55)';
  rrect(ctx, W / 2 - 150, 10, 300, 50, 25); ctx.fill();
  drawChar(ctx, l, W / 2 - 122, 35, 15, { noShadow: true });
  drawChar(ctx, r, W / 2 + 122, 35, 15, { noShadow: true, face: -1 });
  txt(ctx, sc[l] + '', W / 2 - 55, 36, 30, CHAR[l].light);
  txt(ctx, ':', W / 2, 34, 26, '#fff');
  txt(ctx, sc[r] + '', W / 2 + 55, 36, 30, CHAR[r].light);
  if (view.me === l || view.me === r) {
    txt(ctx, '나', view.me === l ? W / 2 - 122 : W / 2 + 122, 70, 14, '#ffe08a');
  }
  if (label) txt(ctx, label, W / 2, 74, 14, 'rgba(255,255,255,0.8)', 'center', false);
  ctx.restore();
}
function banner(ctx, s, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(15,20,40,0.45)'; ctx.fillRect(0, H / 2 - 60, W, 120);
  txtOutline(ctx, s, W / 2, H / 2 - (sub ? 12 : 0), 52, '#ffd24a');
  if (sub) txt(ctx, sub, W / 2, H / 2 + 36, 20, '#fff', 'center', false);
  ctx.restore();
}
