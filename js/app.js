'use strict';
// 협재오락실 화면 흐름 + 게임 돌리기
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d');
  var G = null, s = null, mode = null, level = 1, me = 0, view = { me: 0, mirror: false, swap: false };
  var side = false, shared = false, fld = {}, port = false, split = false, views = [], half = [{ sc: 1, ox: 0, oy: 0 }, { sc: 1, ox: 0, oy: 0 }], running = false, acc = 0, last = 0, aiMem = {}, aiQ = [], frameNo = 0, scale = 1, offX = 0, offY = 0, dpr = 1;
  // 온라인
  var remoteInp = emptyInput(), lastSeq = 0, seq = 0, hist = [], hostInp = emptyInput(), waitingReady = false, gotSnap = false;
  var myAgain = false, peerAgain = false, pingT = 0, lat = 0, inRoom = false;
  var myChar = +(localStorage.getItem('hj-char') || 0), opChar = +(localStorage.getItem('hj-op') || 1), peerChar = 1;
  function buildPicks(boxId, sel, onPick) {
    var box = $(boxId); box.innerHTML = '';
    CHARS.forEach(function (c, i) {
      var b = document.createElement('button'); if (i === sel) b.classList.add('sel');
      var cv2 = document.createElement('canvas'); cv2.width = 124; cv2.height = 124; b.appendChild(cv2);
      b.insertAdjacentHTML('beforeend', '<span>' + c.name + '</span>');
      var x = cv2.getContext('2d'); drawChar(x, 0, 62, 66, 40, { char: i, noShadow: true });
      b.onclick = function () { box.querySelectorAll('button').forEach(function (q) { q.classList.remove('sel'); }); b.classList.add('sel'); onPick(i); SFX.init(); SFX.play('item'); };
      box.appendChild(b);
    });
  }
  function pairFor(a, b) { if (a === b) b = (b + 1) % CHARS.length; return [a, b]; }
  var LV = [{ lvl: 0.7, delay: 10 }, { lvl: 1, delay: 3 }, { lvl: 1.3, delay: 0 }];

  function show(id) { ['home', 'room', 'play'].forEach(function (k) { $(k).classList.toggle('on', k === id); }); }
  function modal(id, on) { $(id).classList.toggle('on', on); }
  function toast(t, ms) { var el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('on'); }, ms || 2600); }
  document.querySelectorAll('[data-close]').forEach(function (b) { b.onclick = function () { b.closest('.modal').classList.remove('on'); }; });

  // ---------- 첫 화면 ----------
  function thumb(canvas, g, frames) {
    var c2 = canvas.getContext('2d'), st = g.create(7), mem = [{ lvl: 1 }, { lvl: 1 }];
    for (var i = 0; i < (frames || 150); i++) { g.step(st, [g.ai(st, 0, mem[0]), g.ai(st, 1, mem[1])]); st.ev = []; }
    c2.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    try { g.render(c2, st, { me: -1, mirror: false, swap: false }); } catch (e) { console.error(e); }
  }
  function buildHome() {
    var box = $('cards'); box.innerHTML = '';
    GAMES.forEach(function (g) {
      var b = document.createElement('button'); b.className = 'card';
      var c = document.createElement('canvas'); c.width = 384; c.height = 216;
      b.appendChild(c);
      b.insertAdjacentHTML('beforeend', '<div class="nm">' + g.name + '</div><div class="sb">' + g.sub + '</div>');
      b.onclick = function () { SFX.init(); openSheet(g); };
      box.appendChild(b);
      setTimeout(function () { thumb(c, g, 200); }, 30);
    });
  }
  function openSheet(g) {
    G = g;
    $('sheetName').textContent = g.name;
    $('sheetHelp').textContent = g.help;
    thumb($('sheetThumb'), g, 240);
    modal('sheet', true);
  }
  $('lvlSeg').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    level = +b.dataset.l;
    this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('sel', x === b); });
  };
  $('mSolo').onclick = function () { modal('sheet', false); mode = 'solo'; startMatch((Math.random() * 1e9) | 0); };
  $('mLocal').onclick = function () { modal('sheet', false); mode = 'local'; startMatch((Math.random() * 1e9) | 0); };
  var OFF_MSG = '친구와 대결은 인터넷이 있어야 해요. 혼자 연습과 한 폰 둘이서는 인터넷 없이도 돼요.';
  function isOff() { return navigator.onLine === false; }
  function netMark() {
    var off = isOff(); document.body.classList.toggle('offline', off);
    var sm = $('mHost').querySelector('small'); if (sm) sm.textContent = off ? '인터넷이 있어야 해요' : '방 만들고 코드 알려 주기';
    if (!off && !Net.available()) { // 오프라인일 때 못 받은 연결 도구를 다시 받음
      var old = document.getElementById('peerjs'); if (old) old.remove();
      var sc = document.createElement('script'); sc.id = 'peerjs'; sc.async = true; sc.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; document.body.appendChild(sc);
    }
  }
  window.addEventListener('online', netMark); window.addEventListener('offline', netMark); netMark();
  $('mHost').onclick = function () { if (isOff()) { toast(OFF_MSG, 3600); return; } modal('sheet', false); openRoomHost(); };
  $('btnJoin').onclick = function () { SFX.init(); if (isOff()) { toast(OFF_MSG, 3600); return; } $('joinStatus').textContent = ''; modal('joinModal', true); setTimeout(function () { $('joinCode').focus(); }, 100); };
  $('btnJoinGo').onclick = function () { var c = $('joinCode').value.replace(/\D/g, ''); if (c.length !== 4) { $('joinStatus').textContent = '4자리 숫자를 넣어 주세요'; return; } joinRoom(c); };
  $('joinCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('btnJoinGo').click(); });
  var snd = localStorage.getItem('hj-sound'); SFX.on = snd !== 'off';
  function sndLabel() { $('btnSound').textContent = SFX.on ? '소리 켜짐' : '소리 꺼짐'; }
  sndLabel();
  $('btnSound').onclick = function () { SFX.on = !SFX.on; if (!SFX.on && typeof MUSIC !== 'undefined') MUSIC.stop(); localStorage.setItem('hj-sound', SFX.on ? 'on' : 'off'); SFX.init(); sndLabel(); };

  // ---------- 방 (친구와 대결) ----------
  function roomGames(locked) {
    var box = $('roomGames'); box.innerHTML = ''; box.classList.toggle('locked', !!locked);
    GAMES.forEach(function (g) {
      var b = document.createElement('button'); b.textContent = g.name; b.dataset.id = g.id;
      if (G && g.id === G.id) b.classList.add('sel');
      b.onclick = function () { G = g; markPick(); Net.send({ t: 'pick', g: g.id }); };
      box.appendChild(b);
    });
  }
  function markPick() { $('roomGames').querySelectorAll('button').forEach(function (b) { b.classList.toggle('sel', G && b.dataset.id === G.id); }); }
  function openRoomHost() {
    if (!Net.available()) { toast(isOff() ? OFF_MSG : '친구 대결 연결 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', 3600); return; }
    mode = 'host'; me = 0; inRoom = true;
    show('room');
    $('roomLbl').textContent = '방 코드'; $('roomCode').textContent = '····';
    $('roomStatus').textContent = '방을 만드는 중…';
    $('btnStart').style.display = ''; $('btnStart').disabled = true; $('btnShare').style.display = '';
    $('roomHint').style.display = '';
    roomGames(false);
    Net.host();
  }
  function joinRoom(code) {
    if (!Net.available()) { $('joinStatus').textContent = '연결 도구를 불러오지 못했어요. 인터넷을 확인해 주세요.'; return; }
    mode = 'guest'; me = 1; inRoom = true;
    $('joinStatus').textContent = '연결하는 중…';
    Net.join(code);
  }
  function guestRoomView() {
    show('room');
    $('roomLbl').textContent = '들어간 방'; $('roomCode').textContent = Net.code;
    $('roomStatus').textContent = '연결됐어요! 방장이 게임을 고르고 시작해요';
    $('btnStart').style.display = 'none'; $('btnShare').style.display = 'none'; $('roomHint').style.display = 'none';
    roomGames(true);
  }
  function hostRoomView() {
    show('room');
    $('roomStatus').textContent = Net.connected ? '친구가 들어왔어요! 게임을 고르고 시작하세요' : '친구를 기다리는 중…';
    $('btnStart').disabled = !Net.connected;
    roomGames(false);
  }
  $('btnShare').onclick = function () {
    var url = (/github\.io$/.test(location.hostname) ? location.origin + location.pathname : 'https://jeju-cj.github.io/hyeopjae-arcade/') + '?room=' + Net.code;
    var t = '협재오락실에서 한 판 해요! 방 코드 ' + Net.code;
    if (window.HyeopjaeApp && window.HyeopjaeApp.share) { try { window.HyeopjaeApp.share(t + ' ' + url); return; } catch (e) { } }
    if (navigator.share) navigator.share({ title: '협재오락실', text: t, url: url }).catch(function () { });
    else if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + url).then(function () { toast('링크를 복사했어요'); });
  };
  $('btnStart').onclick = function () {
    if (!Net.connected || !G) return;
    var seed = (Math.random() * 1e9) | 0;
    waitingReady = true; $('roomStatus').textContent = '시작하는 중…';
    var pr = pairFor(myChar, peerChar);
    Net.send({ t: 'start', g: G.id, seed: seed, ch: pr });
    prepareMatch(seed, pr);
  };
  $('roomBack').onclick = function () { leaveOnline(); };
  function leaveOnline(msg) {
    Net.send({ t: 'bye' });
    setTimeout(function () { Net.close(); }, 100);
    inRoom = false; stopMatch(); show('home'); modal('result', false);
    if (msg) toast(msg);
  }

  Net.on('open', function (code) { $('roomCode').textContent = code; $('roomStatus').textContent = '친구를 기다리는 중…'; });
  Net.on('connect', function () {
    if (rejoinT) { clearTimeout(rejoinT); rejoinT = null; toast('다시 연결됐어요! 방장이 시작하면 이어서 해요', 3000); }
    if (mode === 'host') { hostRoomView(); Net.send({ t: 'hi', g: G ? G.id : null }); SFX.play('score'); }
    else { modal('joinModal', false); guestRoomView(); Net.send({ t: 'me', c: myChar }); SFX.play('score'); }
  });
  Net.on('error', function (t) {
    if (rejoinT) return; // 다시 잇는 중에는 조용히 재시도
    if (mode === 'guest' && !Net.connected) { $('joinStatus').textContent = t; return; }
    if (inRoom) { $('roomStatus').textContent = t; }
    toast(t, 4000);
  });
  // 연결이 잠깐 끊겨도 바로 나가지 않고 다시 이어 봄 (참가자가 같은 방 코드로 다시 들어감)
  var rejoinT = null, rejoinTries = 0;
  Net.on('close', function () {
    if (!inRoom) return;
    stopMatch(); modal('result', false);
    if (rejoinT) clearTimeout(rejoinT);
    rejoinT = setTimeout(function () { rejoinT = null; if (inRoom && !Net.connected) leaveOnline('친구와 연결이 끊겼어요'); }, 20000);
    if (mode === 'host') { hostRoomView(); $('roomStatus').textContent = '연결이 끊겼어요. 친구가 다시 들어오길 기다리는 중…'; toast('연결이 끊겨서 다시 잇는 중이에요', 3000); }
    else { show('room'); $('roomStatus').textContent = '다시 연결하는 중…'; toast('연결이 끊겨서 다시 잇는 중이에요', 3000); rejoinTries = 0; tryRejoin(); }
  });
  function tryRejoin() {
    if (!inRoom || Net.connected || mode !== 'guest') return;
    rejoinTries++; Net.join(Net.code);
    setTimeout(function () { if (inRoom && !Net.connected && rejoinTries < 4 && rejoinT) tryRejoin(); }, 4500);
  }
  // 결과 화면·대기실에서도 연결이 잠들지 않게 살짝 신호를 주고받음
  setInterval(function () { if (inRoom && Net.connected && !running) Net.send({ t: 'ka' }); }, 2000);
  Net.on('data', function (d) {
    if (!d || !d.t) return;
    switch (d.t) {
      case 'hi': case 'pick':
        if (mode === 'guest') { G = GAMES.filter(function (g) { return g.id === d.g; })[0] || G; markPick(); if (d.t === 'pick' && G) toast(G.name + ' 골랐어요', 1200); }
        break;
      case 'start':
        if (mode !== 'guest') break;
        G = GAMES.filter(function (g) { return g.id === d.g; })[0];
        prepareMatch(d.seed, d.ch);
        if (d.ch && d.ch[1] !== myChar) toast('친구와 캐릭터가 겹쳐서 ' + CHARS[d.ch[1]].name + '(으)로 바꿨어요');
        Net.send({ t: 'ready' });
        break;
      case 'me':
        if (mode === 'host') { peerChar = d.c | 0; $('roomStatus').textContent = '친구(' + CHARS[peerChar].name + ')가 들어왔어요! 게임을 고르고 시작하세요'; }
        break;
      case 'ready':
        if (mode === 'host' && waitingReady) { waitingReady = false; running = true; last = performance.now(); acc = 0; }
        break;
      case 'i':
        if (mode === 'host') { remoteInp = d.i; lastSeq = d.q; }
        break;
      case 's':
        if (mode === 'guest') onSnap(d);
        break;
      case 'again':
        peerAgain = true;
        if (myAgain && mode === 'host') $('resAgain').onclick(); else toast('상대가 한 판 더 원해요');
        break;
      case 'lobby':
        if (mode === 'guest') { stopMatch(); modal('result', false); guestRoomView(); }
        break;
      case 'pg': Net.send({ t: 'po', ts: d.ts }); if (d.lat) { lat = d.lat; } break;
      case 'po': lat = Math.round(performance.now() - d.ts); break;
      case 'bye': leaveOnline('친구가 방을 나갔어요'); break;
    }
  });

  // ---------- 게임 시작/끝 ----------
  function prepareMatch(seed, chars) {
    var pr = chars || pairFor(myChar, opChar);
    setChars(pr[0], pr[1]);
    s = G.create(seed, { local: mode === 'local', online: mode === 'host' || mode === 'guest', lvl: LV[level].lvl }); frameNo = 0; seq = 0; hist = []; lastSeq = 0; remoteInp = emptyInput(); hostInp = emptyInput();
    myAgain = false; peerAgain = false; gotSnap = false;
    aiMem = { lvl: LV[level].lvl }; aiQ = [];
    var online = mode === 'host' || mode === 'guest';
    view = { me: mode === 'local' ? -1 : (online ? me : 0), mirror: online && me === 1 && !!G.mirror, swap: online && me === 1 && !!(G.mirror || G.swap) };
    // 한 폰 둘이서: 화면을 위아래로 나눠 마주 앉음. 아래 = 1번 사람, 위 = 2번 사람(180도 돌려서, 내 쪽이 왼쪽에 오게)
    // 옆에서 보는 게임(배구 등)은 가로 폰 한 화면에 나란히: 왼쪽 사람은 왼쪽 끝, 오른쪽 사람은 오른쪽 끝
    side = mode === 'local' && !!(G.local && G.local.side);
    split = mode === 'local' && !side; shared = split && !!(G.local && G.local.shared);
    views = [{ me: 0, mirror: false, swap: false }, { me: 1, mirror: split && !shared && !!G.mirror, swap: split && !shared && !!(G.mirror || G.swap) }];
    // 한 폰 둘이서 + 게임이 세로 배치를 지원하면 폰을 세로로
    port = split && !!G.local;
    show('play'); $('play').classList.toggle('needland', !port); $('play').classList.toggle('needport', port); modal('result', false);
    $('rotate').querySelector('p').textContent = port ? '폰을 세로로 세우고 마주 앉아요' : '폰을 가로로 돌려 주세요';
    tryLandscape(port);
    resize();
    var locals = mode === 'local' ? [{ p: 0, side: 'all' }, { p: 1, side: 'all' }] : [{ p: online ? me : 0, side: 'all' }];
    Input.setup(cv, G, locals, function (x, y, p) {
      if (side) { var Q = toPhys(x, y, p); return { x: (Q.x - offX) / scale, y: (Q.y - offY) / scale }; }
      if (split && shared) { var P = toPhys(x, y, p); return { x: fld.cx + (fld.h - fld.oy - P.y) / fld.sc, y: fld.cy + (P.x - fld.ox) / fld.sc }; }
      if (split) { var hf = half[p]; return { x: (x - hf.ox) / hf.sc + hf.cx, y: (y - hf.oy) / hf.sc + hf.cy }; }
      return { x: (x - offX) / scale, y: (y - offY) / scale };
    }, split ? splitRegions : side ? sideRegions : null);
    $('netInfo').textContent = '';
    running = !online; // 온라인은 준비 신호(방장) / 첫 상태(참가자)를 받고 시작
    last = performance.now(); acc = 0;
    SFX.play('go');
    if (typeof MUSIC !== 'undefined') MUSIC.play(G.music || 'beach');
  }
  function startMatch(seed) { prepareMatch(seed); }
  function stopMatch() { if (window.HyeopjaeApp) { try { window.HyeopjaeApp.orient('any'); } catch (e) { } } running = false; Input.clear(); if (typeof MUSIC !== 'undefined') MUSIC.stop(); }
  function tryLandscape(port) {
    if (window.HyeopjaeApp) { try { window.HyeopjaeApp.orient(port ? 'portrait' : 'landscape'); } catch (e) { } return; } // 안드로이드 앱: 화면 방향을 앱이 돌림
    try {
      var el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen && /Android|Mobi/i.test(navigator.userAgent)) {
        el.requestFullscreen({ navigationUI: 'hide' }).then(function () { if (screen.orientation && screen.orientation.lock) screen.orientation.lock(port ? 'portrait' : 'landscape').catch(function () { }); }).catch(function () { });
      }
    } catch (e) { }
  }
  function conv(inp) { return convV(inp, view); }
  function convV(inp, v) {
    var o = { dx: inp.dx, dy: inp.dy, a: inp.a, b: inp.b, an: inp.an, bn: inp.bn, tp: inp.tp, tx: inp.tx, ty: inp.ty };
    if (v.mirror) { o.dx = -o.dx; o.tx = W - o.tx; }
    return o;
  }
  // 한 폰 둘이서 입력: 경기장을 돌려 그렸으면 스틱 방향도 돌림 (손가락 위치는 이미 경기장 좌표)
  function convL(inp, p) {
    var o = convV(inp, views[p]);
    if (shared) { var dx = o.dx, dy = o.dy; if (p === 0) { o.dx = -dy; o.dy = dx; } else { o.dx = dy; o.dy = -dx; } }
    return o;
  }
  function sideRegions() {
    var w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
    return [{ x: 0, y: 0, w: w / 2, h: h, rot: 0, side: 'L' }, { x: w / 2, y: 0, w: w / 2, h: h, rot: 0, side: 'R' }];
  }
  function toPhys(x, y, p) {
    var r = (side ? sideRegions() : splitRegions())[p];
    return r.rot ? { x: r.x + r.w - x, y: r.y + r.h - y } : { x: x + r.x, y: y + r.y };
  }
  // 폰 위·아래 끝의 노치·막대 자리는 비워 둠
  function inset(name) { var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return isNaN(v) ? 0 : v; }
  function splitRegions() {
    var w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, hh = h / 2;
    var st = inset('--sat'), sb = inset('--sab');
    return [{ x: 0, y: hh, w: w, h: hh - sb, rot: 0 }, { x: 0, y: st, w: w, h: hh - st, rot: 1 }];
  }
  function aiInput() {
    aiQ.push(G.ai(s, 1, aiMem));
    var d = G.aiNoDelay ? 0 : LV[level].delay;
    return aiQ.length > d ? aiQ.shift() : aiQ[0];
  }
  // 소리 + (게임이 정해 둔) 화면 흔들림 + 짧은 진동
  // 타격감 (오락실 게임처럼): 맞는 순간 잠깐 멈춤(히트스톱), 화면 번쩍임, 확대 펀치, 집중선, 흔들림, 진동
  var BUZZ = { shot: [30, 20, 60], boom: 34, goal: [20, 30, 40], score: 18, lose: [40, 30, 60], spike: 22, tetra: [25, 20, 35], garbage: 20, hit: 10, pperf: [14, 12, 22], ptock: 7, splat: 16, wall: 6, item: 12, pop: 8, puck: 9, coin: 10, power: [15, 20, 15], win: [30, 40, 30, 40, 80] }, appShake = 0;
  var STOP = { shot: 9, spike: 5, boom: 4, goal: 7, tetra: 6, lose: 8, splat: 3, hit: 2, score: 3, pperf: 4, ptock: 1 }; // 멈출 틱 수
  var FLASH = { shot: 0.5, spike: 0.18, boom: 0.28, goal: 0.35, tetra: 0.3, lose: 0.32, win: 0.4, power: 0.15, pperf: 0.12 };
  var PUNCH = { shot: 0.06, spike: 0.035, boom: 0.03, goal: 0.045, tetra: 0.03, lose: 0.04, win: 0.03, pperf: 0.022 };
  var LINES = { shot: 0.8, spike: 0.35, goal: 0.55, tetra: 0.45, win: 0.7, lose: 0.45, boom: 0.3 };
  var SHAKE0 = { shot: 9, boom: 6, goal: 7, spike: 4, lose: 8, tetra: 6, splat: 3, hit: 1.5, garbage: 4, pperf: 2.5 };
  var hitStop = 0, stopCd = 0, flashA = 0, flashC = '255,255,255', punch = 0, linesT = 0;
  function playEv(st) {
    if (st.ev && st.ev.length) {
      st.ev.forEach(function (e) {
        SFX.play(e);
        var sh = G && G.shakeOn && G.shakeOn[e] != null ? G.shakeOn[e] : SHAKE0[e];
        if (sh) appShake = Math.max(appShake, sh);
        if (BUZZ[e] && navigator.vibrate) { try { navigator.vibrate(BUZZ[e]); } catch (er) { } }
        if (G && G.calm && G.calm.indexOf(e) >= 0) return; // 자주 나는 소리(비행대 격추 등)는 멈춤·번쩍임 없이
        if ((mode === 'solo' || mode === 'local') && STOP[e] && (STOP[e] >= 6 || stopCd <= 0)) { hitStop = Math.max(hitStop, STOP[e]); stopCd = 0.35; } // 온라인은 맞춰야 해서 멈추지 않음
        if (FLASH[e] && FLASH[e] >= flashA) { flashA = FLASH[e]; flashC = e === 'lose' ? '255,90,90' : e === 'goal' || e === 'win' || e === 'tetra' ? '255,236,170' : '255,255,255'; }
        if (PUNCH[e]) punch = Math.max(punch, PUNCH[e]);
        if (LINES[e]) linesT = Math.max(linesT, LINES[e]);
      });
      st.ev = [];
    }
  }
  // 집중선 (만화·오락실식 효과선): 화면 가장자리에서 가운데로
  function drawFx(c, w, h) {
    if (flashA > 0.01) { c.fillStyle = 'rgba(' + flashC + ',' + flashA + ')'; c.fillRect(0, 0, w, h); }
    if (linesT > 0) {
      var a = Math.min(1, linesT * 2.5), cx = w / 2, cy = h / 2, R = Math.sqrt(cx * cx + cy * cy), n = 36, seed = Math.floor(performance.now() / 50);
      c.fillStyle = 'rgba(255,255,255,' + 0.55 * a + ')';
      for (var i = 0; i < n; i++) {
        var an = i / n * Math.PI * 2 + ((seed * 7 + i * 13) % 10) * 0.012, inner = R * (0.62 + ((seed + i * 5) % 7) * 0.035), wd = 0.012 + ((i * 3 + seed) % 4) * 0.006;
        c.beginPath(); c.moveTo(cx + Math.cos(an - wd) * R * 1.1, cy + Math.sin(an - wd) * R * 1.1); c.lineTo(cx + Math.cos(an) * inner, cy + Math.sin(an) * inner); c.lineTo(cx + Math.cos(an + wd) * R * 1.1, cy + Math.sin(an + wd) * R * 1.1); c.fill();
      }
    }
  }
  function tick() {
    if (hitStop > 0 && (mode === 'solo' || mode === 'local')) { hitStop--; return; }
    if (mode === 'solo') { G.step(s, [conv(Input.get(0)), aiInput()]); playEv(s); }
    else if (mode === 'local') { G.step(s, [convL(Input.get(0), 0), convL(Input.get(1), 1)]); playEv(s); }
    else if (mode === 'host') {
      var mine = conv(Input.get(0)); if (G.stamp) G.stamp(s, mine, 0);
      G.step(s, [mine, remoteInp]); playEv(s);
      frameNo++;
      if (frameNo % (G.snapEvery || 2) === 0) Net.send({ t: 's', f: frameNo, a: lastSeq, h: mine, j: pack(s) });
      pingT += DT; if (pingT > 2) { pingT = 0; Net.send({ t: 'pg', ts: performance.now(), lat: lat }); }
    } else if (mode === 'guest') {
      var my = conv(Input.get(me)); if (G.stamp) G.stamp(s, my, me); // 내 화면에서 본 반응 시간 (온라인 공정성)
      seq++; hist.push({ q: seq, i: my });
      if (hist.length > 240) hist.shift();
      Net.send({ t: 'i', q: seq, i: my });
      G.step(s, [hostInp, my]); playEv(s);
    }
    if (mode !== 'guest') {
      var r = G.result(s);
      if (r) { if (mode === 'host') Net.send({ t: 's', f: frameNo, a: lastSeq, h: conv(Input.get(0)), j: pack(s) }); endMatch(r); }
    }
  }
  function pack(st) { return JSON.stringify(st, function (k, v) { return typeof v === 'number' && v % 1 !== 0 ? Math.round(v * 100) / 100 : v; }); }
  function onSnap(d) {
    var base = d.j ? JSON.parse(d.j) : d.s;
    hostInp = d.h;
    var r = G.result(base);
    while (hist.length && hist[0].q <= d.a) hist.shift();
    for (var i = 0; i < hist.length; i++) { G.step(base, [hostInp, hist[i].i]); base.ev = []; }
    s = base;
    if (!gotSnap) { gotSnap = true; running = true; last = performance.now(); acc = 0; }
    if (r) endMatch(r);
  }
  function endMatch(r) {
    if (!running) return;
    running = false;
    if (typeof MUSIC !== 'undefined') MUSIC.stop();
    var online = mode === 'host' || mode === 'guest';
    var t, sub = '';
    if (r.label) { t = r.label; sub = '한 판 더 해 볼까요?'; }
    else if (r.winner < 0) { t = '무승부!'; }
    else if (mode === 'local') { t = CHAR[r.winner].name + ' 승리!'; }
    else { var win = r.winner === (online ? me : 0); t = win ? '이겼어요! 🎉' : '아쉽게 졌어요'; sub = win ? '' : '한 판 더 해 볼까요?'; }
    $('resTitle').textContent = t; $('resSub').textContent = sub;
    $('resOther').style.display = mode === 'guest' ? 'none' : '';
    $('resAgain').textContent = '한 판 더';
    modal('result', true);
  }
  $('resAgain').onclick = function () {
    if (mode === 'solo' || mode === 'local') { startMatch((Math.random() * 1e9) | 0); return; }
    myAgain = true; Net.send({ t: 'again' });
    if (mode === 'host' && peerAgain) {
      var seed = (Math.random() * 1e9) | 0; waitingReady = true;
      var pr2 = pairFor(myChar, peerChar); Net.send({ t: 'start', g: G.id, seed: seed, ch: pr2 }); prepareMatch(seed, pr2);
    } else { $('resAgain').textContent = '상대를 기다려요…'; }
  };
  $('resOther').onclick = function () {
    modal('result', false);
    if (mode === 'host') { stopMatch(); Net.send({ t: 'lobby' }); hostRoomView(); }
    else { stopMatch(); show('home'); }
  };
  $('resHome').onclick = function () {
    modal('result', false);
    if (mode === 'host' || mode === 'guest') leaveOnline(); else { stopMatch(); show('home'); }
  };
  // 안드로이드 앱의 뒤로 가기 버튼
  window.__appBack = function () {
    if ($('result').classList.contains('on')) { if ((mode === 'host' || mode === 'guest') && !confirm('방에서 나갈까요?')) return true; $('resHome').click(); return true; }
    var m = document.querySelector('.modal.on'); if (m) { modal(m.id, false); return true; }
    if ($('play').classList.contains('on')) { $('btnQuit').click(); return true; }
    if ($('room').classList.contains('on')) { leaveOnline(); return true; }
    return false;
  };
  $('btnQuit').onclick = function () {
    if (mode === 'host' || mode === 'guest') { if (confirm('방에서 나갈까요?')) leaveOnline(); }
    else { stopMatch(); show('home'); }
  };

  // ---------- 그리기 ----------
  function resize() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    var w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    scale = Math.min(w / W, h / H); offX = (w - W * scale) / 2; offY = (h - H * scale) * 0.22; // 남는 세로 칸은 아래쪽(조작부 자리)으로 몰아 줌
    var hh = h / 2;
    if (G && G.local && G.local.shared && mode === 'local') {
      // 경기장 하나를 세로로 돌려 화면 가득 (1번 쪽이 아래, 2번 쪽이 위)
      var cs = G.local.crop; fld.cx = cs[0]; fld.cy = cs[1]; fld.cw = cs[2]; fld.ch = cs[3];
      fld.sc = Math.min(w / cs[3], h / cs[2]); fld.ox = (w - cs[3] * fld.sc) / 2; fld.oy = (h - cs[2] * fld.sc) / 2; fld.h = h;
    }
    var rgs = splitRegions();
    half.forEach(function (hf, hp) {
      hf.cx = 0; hf.cy = 0; var hh = rgs[hp].h;
      if (G && G.local && !G.local.shared && !G.local.side && mode === 'local') {
        // 세로 폰: 반쪽마다 경기장을 가운데선 쪽에 크게, 조작부는 바깥 끝
        var c = typeof G.local.crop === 'function' ? G.local.crop(hp) : G.local.crop; hf.cx = c[0]; hf.cy = c[1];
        hf.sc = Math.min(w / c[2], (hh - Math.max(G.local.ctrl || 130, hh * 0.3)) / c[3]); hf.ox = (w - c[2] * hf.sc) / 2; hf.oy = 0; hf.cw = c[2]; hf.ch = c[3];
      } else { hf.sc = Math.min(w / W, hh / H); hf.ox = (w - W * hf.sc) / 2; hf.oy = (hh - H * hf.sc) / 2; hf.cw = W; hf.ch = H; }
    });
    Input.relayout();
  }
  window.addEventListener('resize', function () { if ($('play').classList.contains('on')) resize(); });
  function draw() {
    if (!s || !G) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, cv.width, cv.height);
    appShake = Math.max(0, appShake - 0.6);
    flashA *= 0.82; punch *= 0.8; stopCd -= 1 / 60; linesT = Math.max(0, linesT - 1 / 60);
    var shx = appShake ? Math.sin(performance.now() * 0.09) * appShake * dpr : 0, shy = appShake ? Math.cos(performance.now() * 0.07) * appShake * 0.6 * dpr : 0;
    if (split && shared) {
      var rg2 = splitRegions();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (G.local.bg) { ctx.fillStyle = G.local.bg; ctx.fillRect(0, 0, cv.width / dpr, cv.height / dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, shx, shy);
      ctx.translate(fld.ox, fld.h - fld.oy); ctx.rotate(-Math.PI / 2); ctx.scale(fld.sc, fld.sc); ctx.translate(-fld.cx, -fld.cy);
      ctx.save(); ctx.beginPath(); ctx.rect(fld.cx, fld.cy, fld.cw, fld.ch); ctx.clip();
      HUDQ = [];
      G.render(ctx, s, { me: -1, mirror: false, swap: false, field: true });
      var q = HUDQ; HUDQ = null;
      ctx.restore();
      for (var k2 = 0; k2 < 2; k2++) {
        var r2 = rg2[k2], kk = Math.min(r2.w / 700, r2.h / 340);
        q.forEach(function (it) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          if (r2.rot) { ctx.translate(r2.x + r2.w, r2.y + r2.h); ctx.rotate(Math.PI); } else ctx.translate(r2.x, r2.y);
          if (it[0] === 'score') { ctx.translate(r2.w / 2 - W / 2 * kk, Math.min(((G.local.edge != null ? G.local.edge : Math.min(W, fld.cx + fld.cw)) - (fld.cx + fld.cw / 2)) * fld.sc + 4, r2.h - 80 * kk)); ctx.scale(kk, kk); scoreHud(ctx, { me: k2, swap: k2 === 1 }, it[1], it[2], it[3]); }
          else { ctx.translate(r2.w / 2 - W / 2 * kk, r2.h * 0.42 - H / 2 * kk); ctx.scale(kk, kk); banner(ctx, it[1], it[2]); }
        });
      }
    } else if (split) {
      var rg = splitRegions();
      for (var k = 0; k < 2; k++) {
        var r = rg[k];
        ctx.setTransform(dpr, 0, 0, dpr, shx, shy);
        if (r.rot) { ctx.translate(r.x + r.w, r.y + r.h); ctx.rotate(Math.PI); } else ctx.translate(r.x, r.y);
        var hf2 = half[k];
        if (G.local && G.local.bg) { ctx.fillStyle = typeof G.local.bg === 'function' ? G.local.bg(k) : G.local.bg; ctx.fillRect(0, 0, r.w, r.h); }
        ctx.translate(hf2.ox, hf2.oy); ctx.scale(hf2.sc, hf2.sc); ctx.translate(-hf2.cx, -hf2.cy);
        ctx.save(); ctx.beginPath(); ctx.rect(hf2.cx, hf2.cy, hf2.cw, hf2.ch); ctx.clip();
        G.render(ctx, s, views[k]);
        ctx.restore();
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(0, rg[0].y - 1, rg[0].w, 2);
    } else {
      // 화면 비율이 달라 남는 위·아래(또는 옆)는 게임 하늘·땅 색으로 채움
      if (G.bands) { var cw0 = cv.width, ch0 = cv.height; ctx.fillStyle = G.bands[0]; ctx.fillRect(0, 0, cw0, ch0 / 2); ctx.fillStyle = G.bands[1]; ctx.fillRect(0, ch0 / 2, cw0, ch0 / 2); }
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX + shx, dpr * offY + shy);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      if (punch > 0.002) { ctx.translate(W / 2, H / 2); ctx.scale(1 + punch, 1 + punch); ctx.translate(-W / 2, -H / 2); }
      G.render(ctx, s, view);
      ctx.restore();
    }
    if ((mode === 'host' && waitingReady) || (mode === 'guest' && !gotSnap)) banner(ctx, '친구를 기다리는 중…');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFx(ctx, cv.width / dpr, cv.height / dpr);
    Input.draw(ctx);
    if (mode === 'host' || mode === 'guest') $('netInfo').textContent = lat ? '지연 ' + lat + 'ms' : '';
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!$('play').classList.contains('on')) return;
    if (running) {
      acc += Math.min(0.1, (ts - last) / 1000); last = ts;
      var n = 0;
      while (acc >= DT && n < 6) { tick(); acc -= DT; n++; if (!running) break; }
    } else last = ts;
    draw();
  }
  requestAnimationFrame(loop);
  Input.bind(cv);
  document.addEventListener('visibilitychange', function () { last = performance.now(); acc = 0; });

  buildPicks('myPick', myChar, function (i) { myChar = i; localStorage.setItem('hj-char', i); setChars(myChar, opChar); buildHome(); });
  buildPicks('opPick', opChar, function (i) { opChar = i; localStorage.setItem('hj-op', i); });
  setChars(myChar, opChar);
  buildHome();
  // ?room=1234 링크로 들어오면 바로 코드 넣기
  var m = /[?&]room=(\d{4})/.exec(location.search);
  if (m) { $('joinCode').value = m[1]; modal('joinModal', true); $('joinStatus').textContent = '들어가기를 누르세요'; }
  // 새 버전이 올라오면 바로 받아서 다시 불러옴 (앱을 다시 설치할 필요 없음)
  if ('serviceWorker' in navigator) {
    var hadCtrl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadCtrl || reloaded) { hadCtrl = true; return; }
      reloaded = true; toast('새 버전 받는 중…', 1500); setTimeout(function () { location.reload(); }, 400);
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      reg.update().catch(function () { });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () { }); });
    }).catch(function () { });
  }
})();
