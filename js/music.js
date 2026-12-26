'use strict';
// 8비트 배경음악: 직접 만든 짧은 곡을 오실레이터로 연주 (외부 음원 없음)
// 한 칸 = 8분음표. 음 이름(C4, D#5…) / '.' 쉼 / '-' 늘임. 북: k(킥) s(스네어) h(하이햇)
var MUSIC = (function () {
  var TUNES = {
    beach: { bpm: 150,
      lead: 'E5 . G5 E5 C5 . D5 E5 F5 . A5 F5 D5 . E5 F5 G5 . E5 C5 A4 . C5 D5 E5 D5 C5 . - - . . ' +
            'E5 . G5 E5 C5 . D5 E5 F5 . A5 F5 D5 . E5 F5 G5 . C6 B5 A5 . G5 F5 E5 D5 C5 . - - . . ',
      bass: 'C3 . C3 . G2 . G2 . F2 . F2 . G2 . G2 . A2 . A2 . E2 . E2 . F2 . G2 . C3 . . . ',
      drum: 'k . h . s . h h k . h . s . h h ' },
    sky: { bpm: 168,
      lead: 'A4 . A4 C5 E5 . D5 C5 B4 . B4 D5 E5 . . . F5 . E5 D5 C5 . B4 A4 G#4 . B4 . E5 . . . ' +
            'A5 . G5 . E5 . C5 . D5 . E5 . F5 . E5 D5 C5 . B4 . A4 . C5 . B4 . A4 . . . ',
      bass: 'A2 A3 A2 A3 A2 A3 A2 A3 G2 G3 G2 G3 G2 G3 G2 G3 F2 F3 F2 F3 F2 F3 F2 F3 E2 E3 E2 E3 E2 E3 E2 E3 ',
      drum: 'k h s h k k s h ' },
    maze: { bpm: 140,
      lead: 'F4 A4 C5 A4 F4 . C5 . A#4 . G4 . A4 . F4 . G4 A#4 D5 A#4 G4 . D5 . C5 . A4 . C5 . . . ' +
            'F5 . E5 . D5 . C5 . A#4 . A4 . G4 . F4 . G4 . A4 . A#4 . C5 . A4 . G4 . F4 . . . ',
      bass: 'F2 . C3 . F2 . C3 . A#2 . F3 . A#2 . F3 . G2 . D3 . G2 . D3 . C3 . G2 . C3 . G2 . ',
      drum: 'k . s . k k s . ' },
    puzzle: { bpm: 132,
      lead: 'D5 . A4 . F4 . A4 D5 C5 . A4 . E4 . A4 C5 A#4 . G4 . D4 . G4 A#4 A4 . E5 . C#5 . A4 . ' +
            'D5 F5 E5 D5 C5 . A4 . A#4 C5 D5 . E5 . C#5 . D5 . A4 . F4 . E4 . D4 . . . . . . . ',
      bass: 'D2 . D3 . D2 . D3 . C2 . C3 . C2 . C3 . A#1 . A#2 . A#1 . A#2 . A1 . A2 . A1 . A2 . ',
      drum: 'k . h . s . h . ' },
    snow: { bpm: 126,
      lead: 'G5 . E5 . C5 . E5 . G5 . - . A5 . G5 . F5 . D5 . B4 . D5 . F5 . - . G5 . F5 . ' +
            'E5 . C5 . E5 . G5 . C6 . - . B5 . A5 . G5 . F5 . E5 . D5 . C5 . - . - . . . ',
      bass: 'C3 . G3 . E3 . G3 . F3 . C4 . A3 . C4 . G2 . D3 . B2 . D3 . C3 . G3 . E3 . G3 . ',
      drum: 'k . h . k s h . ' },
    shop: { bpm: 120,
      lead: 'C5 D5 E5 . G5 . E5 . A5 . G5 . E5 . D5 . C5 D5 E5 . D5 . C5 . A4 . C5 . - . . . ' +
            'F5 . E5 . D5 . C5 . G5 . F5 . E5 . D5 . C5 . E5 . G5 . C6 . - . . . . . . . ',
      bass: 'C3 . E3 . G3 . E3 . F3 . A3 . C4 . A3 . G2 . B2 . D3 . B2 . C3 . G2 . C3 . . . ',
      drum: 'k . h h s . h . ' },
    western: { bpm: 104,
      lead: 'A4 . . E5 A5 - - . G5 E5 D5 . E5 - - . A4 . . E5 A5 - G5 . E5 - - . D5 - - . ' +
            'C5 . D5 E5 G5 - E5 . D5 . C5 . A4 - - . G4 . A4 C5 D5 - C5 . A4 - - - . . . . ',
      bass: 'A2 . E3 . A2 . E3 . G2 . D3 . G2 . D3 . F2 . C3 . F2 . C3 . E2 . B2 . E2 . B2 . ',
      drum: 'k . . h s . h . ' },
    march: { bpm: 116,
      lead: 'G4 . G4 G4 C5 - - . E5 . D5 C5 D5 - - . E5 . E5 F5 G5 - E5 . C5 . D5 . G4 - - . ' +
            'A4 . A4 B4 C5 - A4 . G4 . E5 . D5 - - . C5 . E5 D5 C5 - B4 . A4 . B4 . C5 - - . ',
      bass: 'C3 . G2 . C3 . G2 . C3 . G2 . G2 . D3 . C3 . G2 . E3 . C3 . F2 . C3 . G2 . D3 . ',
      drum: 'k . s . k k s . ' },
    race: { bpm: 176,
      lead: 'D5 . F#5 . A5 . F#5 D5 E5 . G5 . B5 . A5 . F#5 . D5 . E5 F#5 G5 . A5 . . . B4 . D5 . ' +
            'G5 . F#5 . E5 . D5 . C#5 . D5 . E5 . A4 . B4 C#5 D5 . E5 . F#5 . E5 . D5 . . . . . ',
      bass: 'D3 D3 A2 A2 D3 D3 A2 A2 G2 G2 D3 D3 G2 G2 D3 D3 E2 E2 B2 B2 A2 A2 E3 E3 D3 D3 A2 A2 D3 . . . ',
      drum: 'k h s h k h s s ' }
  };
  var ctx = null, gain = null, cur = null, step = 0, nextT = 0, timer = null, parsed = {};
  function freq(n) {
    var m = /^([A-G])(#?)(\d)$/.exec(n); if (!m) return 0;
    var idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12;
    return 440 * Math.pow(2, (idx - 69) / 12);
  }
  function parse(str) { return str.trim().split(/\s+/); }
  function note(type, f, t, d, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(g); g.connect(gain); o.start(t); o.stop(t + d + 0.02);
  }
  function drum(k, t) {
    if (k === '.') return;
    var len = k === 'k' ? 0.12 : k === 's' ? 0.1 : 0.03, n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) { var e = 1 - i / n; d[i] = k === 'k' ? Math.sin(i / ctx.sampleRate * 2 * Math.PI * (120 * e + 40)) * e : (Math.random() * 2 - 1) * e * e; }
    var src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; g.gain.value = k === 'k' ? 0.5 : k === 's' ? 0.22 : 0.08;
    src.connect(g); g.connect(gain); src.start(t);
  }
  function tick() {
    if (!cur || !ctx) return;
    var T = TUNES[cur], P = parsed[cur], sp = 60 / T.bpm / 2;
    while (nextT < ctx.currentTime + 0.25) {
      var li = step % P.lead.length, bi = step % P.bass.length, di = step % P.drum.length;
      var ln = P.lead[li]; if (ln !== '.' && ln !== '-') { var h = 1; while (P.lead[(li + h) % P.lead.length] === '-') h++; note('square', freq(ln), nextT, sp * h * 0.95, 0.05); }
      var bn = P.bass[bi]; if (bn !== '.' && bn !== '-') note('triangle', freq(bn), nextT, sp * 0.9, 0.12);
      drum(P.drum[di], nextT);
      nextT += sp; step++;
    }
  }
  return {
    play: function (name) {
      if (!TUNES[name] || typeof SFX === 'undefined' || !SFX.on) return;
      SFX.init(); ctx = SFX.ctx; if (!ctx) return;
      if (cur === name) return;
      this.stop();
      if (!parsed[name]) parsed[name] = { lead: parse(TUNES[name].lead), bass: parse(TUNES[name].bass), drum: parse(TUNES[name].drum) };
      gain = ctx.createGain(); gain.gain.value = 0.55; gain.connect(ctx.destination);
      cur = name; step = 0; nextT = ctx.currentTime + 0.1;
      timer = setInterval(tick, 80); tick();
    },
    stop: function () {
      if (timer) clearInterval(timer); timer = null; cur = null;
      if (gain && ctx) { try { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); var g = gain; setTimeout(function () { try { g.disconnect(); } catch (e) { } }, 400); } catch (e) { } }
      gain = null;
    },
    tunes: TUNES
  };
})();
