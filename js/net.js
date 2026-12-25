'use strict';
// 친구와 대결: PeerJS로 폰끼리 바로 연결 (방 코드 4자리)
var Net = (function () {
  var PREFIX = 'hyeopjae-arcade-v1-';
  var peer = null, conn = null, role = null, code = null, handlers = {};
  function on(name, fn) { handlers[name] = fn; }
  function emit(name, a) { if (handlers[name]) handlers[name](a); }
  function available() { return typeof window.Peer === 'function'; }
  function newCode() { return String(Math.floor(1000 + Math.random() * 9000)); }
  function host(tries) {
    close();
    tries = tries || 0;
    role = 'host'; code = newCode();
    peer = new window.Peer(PREFIX + code, { debug: 0 });
    peer.on('open', function () { emit('open', code); });
    peer.on('connection', function (c) {
      if (conn && conn.open) { c.on('open', function () { c.send({ t: 'full' }); setTimeout(function () { c.close(); }, 300); }); return; }
      attach(c);
    });
    peer.on('error', function (e) {
      if (e.type === 'unavailable-id' && tries < 5) { host(tries + 1); return; }
      emit('error', errText(e));
    });
    peer.on('disconnected', function () { try { peer.reconnect(); } catch (er) { } });
  }
  function join(c) {
    close();
    role = 'guest'; code = c;
    peer = new window.Peer({ debug: 0 });
    peer.on('open', function () {
      var cc = peer.connect(PREFIX + c, { reliable: true, serialization: 'json' });
      attach(cc);
      setTimeout(function () { if (!conn || !conn.open) { if (cc === conn || !conn) emit('error', '방에 연결하지 못했어요. 코드를 다시 확인해 주세요.'); } }, 12000);
    });
    peer.on('error', function (e) { emit('error', errText(e)); });
  }
  function attach(c) {
    conn = c;
    c.on('open', function () { emit('connect'); });
    c.on('data', function (d) { if (d && d.t === 'full') { emit('error', '이미 두 사람이 들어간 방이에요.'); return; } emit('data', d); });
    c.on('close', function () { if (conn === c) { conn = null; emit('close'); } });
    c.on('error', function () { });
  }
  function errText(e) {
    var t = e && e.type;
    if (t === 'peer-unavailable') return '그 코드의 방을 찾지 못했어요. 코드를 다시 확인해 주세요.';
    if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return '연결 서버에 닿지 못했어요. 인터넷 연결을 확인해 주세요.';
    if (t === 'browser-incompatible') return '이 브라우저는 친구 대결을 지원하지 않아요.';
    return '연결에 문제가 생겼어요 (' + (t || '알 수 없음') + ').';
  }
  function send(d) { if (conn && conn.open) { try { conn.send(d); } catch (e) { } } }
  function close() {
    try { if (conn) conn.close(); } catch (e) { }
    try { if (peer) peer.destroy(); } catch (e) { }
    conn = null; peer = null; role = null;
  }
  return {
    on: on, host: host, join: join, send: send, close: close, available: available,
    get role() { return role; }, get code() { return code; }, get connected() { return !!(conn && conn.open); }
  };
})();
