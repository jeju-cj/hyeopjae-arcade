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
  if (!s.pv) s.pv = [{}, {}];
  var k = key + 'n';
  var was = s.pv[p][k], now = inp[k] || 0;
  if (was === undefined) { s.pv[p][k] = now; return false; } // 새 판 첫 순간: 지난 판에 누른 횟수를 눌림으로 착각하지 않음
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
  thump: function (f, d, vol) { this.tone(f || 110, d || 0.09, 'sine', vol || 0.3, 0.4); }, // 낮게 쿵 (타격의 무게)
  play: function (name) {
    switch (name) {
      case 'btn': this.tone(1800, 0.018, 'square', 0.05, 0.5); this.thump(160, 0.04, 0.12); break; // 버튼 딸깍
      case 'btn2': this.tone(1500, 0.015, 'square', 0.04, 0.6); break;
      case 'tick': this.tone(2400, 0.01, 'square', 0.025); break; // 레버 딸깍
      case 'cannon': this.noise(0.25, 0.32); this.thump(70, 0.3, 0.5); this.tone(160, 0.18, 'sawtooth', 0.08, 0.4); break; // 대포 쾅
      case 'ptock': this.noise(0.015, 0.16); this.tone(1050, 0.05, 'sine', 0.22, 0.7); this.thump(180, 0.05, 0.18); break; // 탁구공이 라켓에 '똑'
      case 'pperf': this.noise(0.02, 0.2); this.tone(1200, 0.05, 'sine', 0.26, 0.7); this.thump(140, 0.08, 0.3); this.tone(1568, 0.12, 'triangle', 0.1); this.tone(2349, 0.16, 'triangle', 0.07); break; // 정타: 똑 + 반짝
      case 'pweak': this.tone(620, 0.05, 'sine', 0.14, 0.6); this.noise(0.02, 0.08); break; // 빗맞음: 퍽
      case 'ptable': this.tone(1500, 0.025, 'sine', 0.16, 0.8); this.noise(0.008, 0.08); break; // 탁구대에 '딱'
      case 'hit': this.noise(0.03, 0.18); this.thump(150, 0.07, 0.25); this.tone(520, 0.08, 'square', 0.08, 1.6); break;
      case 'spike': this.noise(0.1, 0.3); this.thump(90, 0.16, 0.4); this.tone(880, 0.12, 'sawtooth', 0.12, 0.4); break;
      case 'jump': this.tone(300, 0.12, 'triangle', 0.12, 2); break;
      case 'score': this.tone(660, 0.1, 'square', 0.1); this.tone(990, 0.18, 'square', 0.08); break;
      case 'lose': this.thump(90, 0.25, 0.35); this.tone(300, 0.25, 'triangle', 0.12, 0.5); break;
      case 'throw': this.tone(700, 0.07, 'triangle', 0.08, 0.6); break;
      case 'splat': this.noise(0.12, 0.22); this.thump(120, 0.1, 0.25); break;
      case 'pop': this.tone(900, 0.06, 'sine', 0.14, 0.3); break;
      case 'bubble': this.tone(420, 0.1, 'sine', 0.1, 1.8); break;
      case 'trap': this.tone(500, 0.2, 'sine', 0.1, 2.2); break;
      case 'puck': this.noise(0.02, 0.15); this.tone(240, 0.05, 'square', 0.12, 1.3); break;
      case 'wall': this.tone(180, 0.04, 'square', 0.07); break;
      case 'goal': this.thump(80, 0.2, 0.4); this.noise(0.15, 0.2); this.tone(523, 0.12, 'square', 0.1); this.tone(784, 0.25, 'square', 0.08); break;
      case 'drop': this.tone(200, 0.06, 'triangle', 0.12); break;
      case 'boom': this.noise(0.35, 0.3); this.thump(70, 0.3, 0.45); this.tone(90, 0.3, 'sawtooth', 0.12, 0.5); break;
      case 'item': this.tone(700, 0.08, 'square', 0.08, 1.5); break;
      case 'coin': this.tone(988, 0.05, 'square', 0.08); setTimeout(function () { SFX.tone(1319, 0.12, 'square', 0.08); }, 50); break;
      case 'power': [440, 554, 659, 880].forEach(function (f, i) { setTimeout(function () { SFX.tone(f, 0.08, 'square', 0.07); }, i * 45); }); break;
      case 'move': this.tone(400, 0.02, 'square', 0.04); break;
      case 'rot': this.tone(600, 0.03, 'square', 0.05); break;
      case 'line': this.tone(660, 0.08, 'square', 0.1, 1.5); break;
      case 'tetra': this.tone(523, 0.1, 'square', 0.1); this.tone(1046, 0.25, 'square', 0.08, 1.2); break;
      case 'garbage': this.tone(120, 0.15, 'sawtooth', 0.1); break;
      case 'count': this.tone(440, 0.1, 'square', 0.08); break;
      case 'go': this.tone(880, 0.25, 'square', 0.1); break;
      case 'bell': this.tone(1760, 0.7, 'sine', 0.16, 0.98); this.tone(2637, 0.45, 'sine', 0.07, 0.99); this.tone(3520, 0.2, 'triangle', 0.04); this.thump(220, 0.05, 0.12); break; // 종 땡
      // 서부 결투: 신호 소리와 가짜 소리
      case 'shot': this.noise(0.32, 0.45); this.thump(60, 0.3, 0.55); this.tone(130, 0.22, 'sawtooth', 0.14, 0.3); break;
      case 'misfire': this.tone(420, 0.06, 'square', 0.1, 0.5); this.noise(0.05, 0.12); break;
      case 'step': this.noise(0.04, 0.1); this.thump(190, 0.05, 0.12); this.tone(3200, 0.03, 'triangle', 0.03); break;
      case 'wind': this.noise(1.4, 0.035); break;
      case 'mstop': if (typeof MUSIC !== 'undefined') MUSIC.stop(); break;
      case 'mwest': if (typeof MUSIC !== 'undefined') MUSIC.play('western'); break;
      case 'c_bell': this.tone(1760, 0.7, 'sine', 0.18, 0.98); this.tone(2637, 0.45, 'sine', 0.08, 0.99); break;
      case 'c_gun': this.noise(0.22, 0.4); this.thump(75, 0.22, 0.5); this.tone(180, 0.12, 'sawtooth', 0.12, 0.4); break;
      case 'c_whistle': this.tone(2900, 0.42, 'sine', 0.13, 1.02); this.tone(3060, 0.42, 'square', 0.025, 1.02); break;
      case 'c_drum': this.thump(62, 0.38, 0.65); this.noise(0.12, 0.22); break;
      case 'c_flag': this.noise(0.12, 0.08); this.tone(500, 0.12, 'triangle', 0.08, 1.8); break;
      case 'f_lowbell': this.tone(880, 0.6, 'sine', 0.16, 0.98); this.tone(1318, 0.4, 'sine', 0.06, 0.99); break;
      case 'f_dingdong': this.tone(1319, 0.28, 'sine', 0.15); setTimeout(function () { SFX.tone(1047, 0.5, 'sine', 0.15); }, 260); break;
      case 'f_rooster': this.tone(620, 0.13, 'sawtooth', 0.08, 1.4); setTimeout(function () { SFX.tone(950, 0.12, 'sawtooth', 0.08, 1.15); }, 150); setTimeout(function () { SFX.tone(1150, 0.5, 'sawtooth', 0.08, 0.62); }, 300); break;
      case 'f_pop': this.tone(520, 0.07, 'sine', 0.22, 2.4); this.noise(0.03, 0.1); break;
      case 'f_clap': this.noise(0.05, 0.32); setTimeout(function () { SFX.noise(0.04, 0.2); }, 30); break;
      case 'f_balloon': this.noise(0.16, 0.3); this.tone(300, 0.08, 'sine', 0.12, 0.5); break;
      case 'f_bird': [0, 110, 220].forEach(function (d) { setTimeout(function () { SFX.tone(3300, 0.07, 'sine', 0.1, 1.4); }, d); }); break;
      case 'f_kettle': this.tone(2700, 0.55, 'sine', 0.06, 1.05); this.noise(0.55, 0.05); break;
      case 'f_wood': this.tone(1150, 0.05, 'square', 0.11, 0.6); break;
      case 'f_knock': this.thump(160, 0.06, 0.32); setTimeout(function () { SFX.thump(160, 0.06, 0.32); }, 140); break;
      case 'f_flag': this.noise(0.12, 0.08); this.tone(500, 0.12, 'triangle', 0.08, 1.8); break;
      case 'win': [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { SFX.tone(f, 0.18, 'square', 0.09); }, i * 110); }); break;
    }
  }
};

// ---------- 캐릭터 (6종 중에서 골라요) ----------
var CHARS = [
  { id: 'gyul', name: '귤이', color: '#ff9a1f', dark: '#e07a00', light: '#ffc46b', body: ['#ffd08a', '#ff9a1f'] },
  { id: 'stone', name: '하르방', color: '#8d96a3', dark: '#5f6875', light: '#c3cad3', body: ['#d4dae2', '#98a2ae'] },
  { id: 'dog', name: '흰둥이', color: '#f4f1ea', dark: '#b9ae9a', light: '#ffffff', body: ['#ffffff', '#ece6da'] },
  { id: 'cat', name: '치즈', color: '#ffb347', dark: '#d9822b', light: '#ffd79a', body: ['#ffe2b0', '#ffb04a'] },
  { id: 'rabbit', name: '토토', color: '#ffb7c9', dark: '#e48aa3', light: '#ffd9e3', body: ['#fff4f7', '#ffd0dc'] },
  { id: 'bear', name: '곰곰', color: '#b07a4f', dark: '#7d5232', light: '#d9a97c', body: ['#d8a67a', '#a8714a'] }
];
var CHAR = [CHARS[0], CHARS[1]];
function setChars(a, b) { CHAR[0] = CHARS[a] || CHARS[0]; CHAR[1] = CHARS[b] || CHARS[1]; }
// who 0/1 = 그 판의 선수 (고른 캐릭터로 그림). o.char 로 캐릭터를 직접 고를 수도 있음
function drawChar(ctx, who, x, y, r, o) {
  o = o || {};
  var c = o.char != null ? CHARS[o.char] : CHAR[who], id = c.id;
  if (typeof PIX !== 'undefined' && !o.vector) { PIX.drawChar(ctx, CHARS.indexOf(c), x, y, r, o); return; } // 도트 그림
  var face = o.face || 1, sq = o.squash || 0;
  ctx.save();
  ctx.translate(x, y);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (!o.noShadow) { ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(0, r * 0.98, r * 0.78, r * 0.16, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.scale(face * (1 + sq * 0.25), 1 - sq * 0.25);
  var lw = Math.max(1.4, r * 0.075);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  function bodyFill() { var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.05); g.addColorStop(0, c.body[0]); g.addColorStop(1, c.body[1]); return g; }
  // 귀·머리 장식 (몸 뒤)
  ctx.strokeStyle = c.dark; ctx.lineWidth = lw;
  if (id === 'rabbit') {
    [-1, 1].forEach(function (sd) {
      ctx.save(); ctx.translate(sd * r * 0.38, -r * 0.7); ctx.rotate(sd * 0.18);
      ctx.fillStyle = c.body[0]; ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.22, r * 0.6, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb3c7'; ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.1, r * 0.42, 0, 0, 7); ctx.fill(); ctx.restore();
    });
  } else if (id === 'cat') {
    [-1, 1].forEach(function (sd) {
      ctx.fillStyle = c.body[1]; ctx.beginPath(); ctx.moveTo(sd * r * 0.78, -r * 0.35); ctx.lineTo(sd * r * 0.62, -r * 1.05); ctx.lineTo(sd * r * 0.18, -r * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb3a7'; ctx.beginPath(); ctx.moveTo(sd * r * 0.64, -r * 0.5); ctx.lineTo(sd * r * 0.58, -r * 0.88); ctx.lineTo(sd * r * 0.32, -r * 0.7); ctx.closePath(); ctx.fill();
    });
  } else if (id === 'bear') {
    [-1, 1].forEach(function (sd) {
      ctx.fillStyle = c.body[1]; ctx.beginPath(); ctx.arc(sd * r * 0.62, -r * 0.68, r * 0.3, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f0c9a6'; ctx.beginPath(); ctx.arc(sd * r * 0.62, -r * 0.68, r * 0.15, 0, 7); ctx.fill();
    });
  } else if (id === 'dog') {
    // 늘어진 귀는 몸 위에 그림
  }
  // 발
  ctx.fillStyle = c.body[1];
  [-1, 1].forEach(function (sd) { ctx.beginPath(); ctx.ellipse(sd * r * 0.38, r * 0.86, r * 0.24, r * 0.14, 0, 0, 7); ctx.fill(); ctx.stroke(); });
  // 몸 (동글동글)
  ctx.fillStyle = bodyFill();
  ctx.beginPath();
  if (id === 'stone') ctx.ellipse(0, r * 0.04, r * 0.92, r * 0.94, 0, 0, 7);
  else ctx.ellipse(0, 0, r, r * 0.92, 0, 0, 7);
  ctx.fill(); ctx.stroke();
  // 캐릭터별 무늬
  if (id === 'gyul') {
    ctx.fillStyle = 'rgba(230,120,0,0.22)';
    [[-0.55, 0.3], [0.6, 0.35], [-0.3, 0.62], [0.35, 0.65], [0.7, -0.1]].forEach(function (d) { ctx.beginPath(); ctx.arc(d[0] * r, d[1] * r, r * 0.04, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#6a8f2a'; ctx.lineWidth = lw * 1.1; ctx.beginPath(); ctx.moveTo(0, -r * 0.86); ctx.quadraticCurveTo(r * 0.04, -r * 1.02, -r * 0.04, -r * 1.12); ctx.stroke();
    ctx.fillStyle = '#5fc24a'; ctx.strokeStyle = '#3f9a32'; ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.02); ctx.quadraticCurveTo(r * 0.35, -r * 1.35, r * 0.62, -r * 1.05); ctx.quadraticCurveTo(r * 0.3, -r * 0.88, 0, -r * 1.02); ctx.fill(); ctx.stroke();
  } else if (id === 'stone') {
    ctx.fillStyle = 'rgba(90,98,110,0.25)';
    [[-0.55, 0.25], [0.55, 0.45], [-0.25, 0.65], [0.62, -0.05], [-0.68, -0.1]].forEach(function (d) { ctx.beginPath(); ctx.arc(d[0] * r, d[1] * r, r * 0.06, 0, 7); ctx.fill(); });
    // 동그란 모자
    ctx.fillStyle = c.dark; ctx.strokeStyle = '#4a525e'; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.66, r * 0.8, r * 0.17, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -r * 0.78, r * 0.48, r * 0.38, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.ellipse(-r * 0.18, -r * 0.98, r * 0.14, r * 0.07, -0.4, 0, 7); ctx.fill();
  } else if (id === 'dog') {
    ctx.fillStyle = '#d9b48a'; ctx.beginPath(); ctx.ellipse(r * 0.32, -r * 0.08, r * 0.26, r * 0.22, 0.2, 0, 7); ctx.fill(); // 눈가 얼룩
    [-1, 1].forEach(function (sd) {
      ctx.save(); ctx.translate(sd * r * 0.8, -r * 0.5); ctx.rotate(-sd * 0.45);
      ctx.fillStyle = '#e8d6bd'; ctx.strokeStyle = c.dark; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(sd * r * 0.08, r * 0.28, r * 0.2, r * 0.42, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    });
    // 파란 손수건
    ctx.fillStyle = '#4a90e2'; ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.45); ctx.quadraticCurveTo(0, r * 0.62, r * 0.6, r * 0.45); ctx.lineTo(0, r * 0.88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-r * 0.12, r * 0.6, r * 0.04, 0, 7); ctx.arc(r * 0.15, r * 0.62, r * 0.04, 0, 7); ctx.fill();
  } else if (id === 'cat') {
    ctx.strokeStyle = '#e0892e'; ctx.lineWidth = lw * 1.2;
    [-0.18, 0, 0.18].forEach(function (d) { ctx.beginPath(); ctx.moveTo(d * r, -r * 0.88); ctx.lineTo(d * r * 0.8, -r * 0.64); ctx.stroke(); });
    ctx.fillStyle = '#fff3dd'; ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.5, r * 0.36, 0, 0, 7); ctx.fill();
  } else if (id === 'rabbit') {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, r * 0.4, r * 0.45, r * 0.34, 0, 0, 7); ctx.fill();
  } else if (id === 'bear') {
    ctx.fillStyle = '#f0c9a6'; ctx.beginPath(); ctx.ellipse(0, r * 0.3, r * 0.42, r * 0.3, 0, 0, 7); ctx.fill();
  }
  // 얼굴
  var ey = id === 'stone' ? -r * 0.1 : -r * 0.06, ex = r * 0.34;
  if (o.hurt) {
    ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = r * 0.09;
    [-ex, ex].forEach(function (xx) { ctx.beginPath(); ctx.moveTo(xx - r * 0.1, ey - r * 0.1); ctx.lineTo(xx + r * 0.1, ey + r * 0.1); ctx.moveTo(xx + r * 0.1, ey - r * 0.1); ctx.lineTo(xx - r * 0.1, ey + r * 0.1); ctx.stroke(); });
  } else if (o.happy) {
    ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = r * 0.09;
    [-ex, ex].forEach(function (xx) { ctx.beginPath(); ctx.arc(xx, ey + r * 0.05, r * 0.12, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); });
  } else {
    [-ex, ex].forEach(function (xx) {
      ctx.fillStyle = '#2b211d'; ctx.beginPath(); ctx.ellipse(xx, ey, r * 0.15, r * 0.19, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(xx - r * 0.05, ey - r * 0.07, r * 0.065, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(xx + r * 0.05, ey + r * 0.06, r * 0.03, 0, 7); ctx.fill();
    });
  }
  // 볼터치
  ctx.fillStyle = 'rgba(255,105,120,0.38)';
  ctx.beginPath(); ctx.ellipse(-r * 0.58, ey + r * 0.26, r * 0.15, r * 0.09, 0, 0, 7); ctx.ellipse(r * 0.58, ey + r * 0.26, r * 0.15, r * 0.09, 0, 0, 7); ctx.fill();
  // 코·입
  var my = ey + r * 0.24;
  if (id === 'dog' || id === 'bear') { ctx.fillStyle = '#2b211d'; ctx.beginPath(); ctx.ellipse(0, my - r * 0.02, r * 0.1, r * 0.07, 0, 0, 7); ctx.fill(); my += r * 0.08; }
  if (id === 'cat' || id === 'rabbit') { ctx.fillStyle = '#ff8fa3'; ctx.beginPath(); ctx.moveTo(-r * 0.06, my - r * 0.06); ctx.lineTo(r * 0.06, my - r * 0.06); ctx.lineTo(0, my); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = Math.max(1.2, r * 0.065);
  ctx.beginPath();
  if (o.mouth === 'o') { ctx.fillStyle = '#c0392b'; ctx.ellipse(0, my + r * 0.08, r * 0.08, r * 0.1, 0, 0, 7); ctx.fill(); }
  else if (id === 'cat' || id === 'rabbit' || id === 'dog' || id === 'bear') { ctx.arc(-r * 0.07, my, r * 0.07, 0.1, Math.PI - 0.3); ctx.moveTo(r * 0.14, my); ctx.arc(r * 0.07, my, r * 0.07, 0.3, Math.PI - 0.1); ctx.stroke(); }
  else { ctx.arc(0, my - r * 0.02, r * 0.11, 0.25, Math.PI - 0.25); ctx.stroke(); }
  if (id === 'dog' && o.mouth !== 'o') { ctx.fillStyle = '#ff7f9a'; ctx.beginPath(); ctx.ellipse(0, my + r * 0.1, r * 0.06, r * 0.07, 0, 0, Math.PI); ctx.fill(); }
  if (id === 'rabbit' && o.mouth !== 'o') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d9c9cc'; ctx.lineWidth = 1; ctx.fillRect(-r * 0.05, my + r * 0.04, r * 0.1, r * 0.09); ctx.strokeRect(-r * 0.05, my + r * 0.04, r * 0.1, r * 0.09); }
  if (id === 'cat') { ctx.strokeStyle = 'rgba(90,60,40,0.6)'; ctx.lineWidth = 1; [-1, 1].forEach(function (sd) { ctx.beginPath(); ctx.moveTo(sd * r * 0.42, my - r * 0.02); ctx.lineTo(sd * r * 0.85, my - r * 0.1); ctx.moveTo(sd * r * 0.42, my + r * 0.05); ctx.lineTo(sd * r * 0.85, my + r * 0.08); ctx.stroke(); }); }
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
// 한 폰 둘이서(경기장 하나를 같이 볼 때): 점수·글자는 따로 모아 양쪽 사람 쪽에 바로 세워 그림
var HUDQ = null;
// 경기장을 돌려 그릴 때 캐릭터가 그 주인 쪽에서 똑바로 보이게 돌릴 각도
function upr(view, p) { return view && view.field ? (p ? -Math.PI / 2 : Math.PI / 2) : 0; }
function scoreHud(ctx, view, sc0, sc1, label) {
  if (HUDQ) { HUDQ.push(['score', sc0, sc1, label]); return; }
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
  if (HUDQ) { HUDQ.push(['banner', s, sub]); return; }
  ctx.save();
  ctx.fillStyle = 'rgba(15,20,40,0.45)'; ctx.fillRect(0, H / 2 - 60, W, 120);
  txtOutline(ctx, s, W / 2, H / 2 - (sub ? 12 : 0), 52, '#ffd24a');
  if (sub) txt(ctx, sub, W / 2, H / 2 + 36, 20, '#fff', 'center', false);
  ctx.restore();
}

// ---------- 타격 순간 별빛 (오락실식 히트 스파크) ----------
// impact(s, x, y, 크기, 색): 맞은 자리에 하얀 별·고리·불꽃 조각이 0.35초 동안 터짐. drawImpacts(ctx, s)로 그림
function impact(s, x, y, k, col) {
  var a = s.imp || (s.imp = []);
  a.push([Math.round(x), Math.round(y), s.t, k || 1, col || '#ffe08a']);
  while (a.length && (a.length > 10 || s.t - a[0][2] > 0.4)) a.shift();
}
function drawImpacts(ctx, s) {
  if (!s.imp) return;
  for (var i = 0; i < s.imp.length; i++) {
    var q = s.imp[i], age = (s.t - q[2]) / 0.35;
    if (age < 0 || age >= 1) continue;
    var x = q[0], y = q[1], k = q[3], e = 1 - age, R = (18 + 26 * age) * k;
    ctx.save(); ctx.translate(x, y);
    // 고리
    ctx.strokeStyle = 'rgba(255,255,255,' + e + ')'; ctx.lineWidth = 3 * e + 1; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
    // 별: 긴 빛 4개 + 짧은 빛 4개 (처음엔 크고 빠르게 줄어듦)
    var L = 30 * k * (age < 0.25 ? 1 : e * 1.2), w = Math.max(2, 6 * k * e);
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(1, e * 1.5) + ')';
    ctx.fillRect(-w / 2, -L, w, L * 2); ctx.fillRect(-L, -w / 2, L * 2, w);
    ctx.rotate(Math.PI / 4); ctx.fillStyle = q[4]; ctx.fillRect(-w / 3, -L * 0.6, w * 0.66, L * 1.2); ctx.fillRect(-L * 0.6, -w / 3, L * 1.2, w * 0.66);
    ctx.rotate(-Math.PI / 4);
    // 조각
    ctx.fillStyle = q[4];
    for (var j = 0; j < 8; j++) { var an = j * 0.785 + q[2] * 3, d = R * 1.15; ctx.fillRect(Math.round(Math.cos(an) * d) - 2, Math.round(Math.sin(an) * d) - 2, 4 * e + 1, 4 * e + 1); }
    ctx.restore();
  }
}
