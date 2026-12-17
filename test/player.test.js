var assert = require('assert');
var t = require('./t');
var player = require('../app/js/player');

// A clock that moves only when a test says so.
function clock() {
  var now = 0;
  var timers = [];
  return {
    now: function () { return now; },
    wait: function (ms, fn) {
      var timer = { at: now + ms, fn: fn, cancelled: false };
      timers.push(timer);
      return function () { timer.cancelled = true; };
    },
    advance: function (ms) {
      var end = now + ms;
      for (;;) {
        var due = timers.filter(function (timer) { return !timer.cancelled && timer.at <= end; })
          .sort(function (a, b) { return a.at - b.at; })[0];
        if (!due) break;
        due.cancelled = true;
        now = due.at;
        due.fn();
      }
      now = end;
    }
  };
}

// A TV whose players do only what the test makes them do.
function fakeTv(twoPlayers) {
  var time = clock();
  var tv = {
    twoPlayers: twoPlayers !== false,
    handles: [],
    shades: [],
    wait: time.wait,
    shade: function (on) { tv.shades.push(on); },
    open: function (quiet) {
      var handle = {
        quiet: quiet, url: null, uhd: null, played: 0, closed: false, listener: null, ready: null,
        load: function (url, options, listener, ready) {
          handle.url = url;
          handle.uhd = !!options.uhd;
          handle.listener = listener;
          handle.ready = ready;
        },
        play: function () { handle.played++; },
        close: function () { handle.closed = true; },
        // What the TV would report:
        loaded: function (error) { handle.ready(error || null); },
        moves: function () { handle.listener.progress(); },
        ends: function () { handle.listener.ended(); },
        breaks: function (reason) { handle.listener.error(reason); }
      };
      tv.handles.push(handle);
      return handle;
    },
    advance: time.advance,
    open_: function () { return tv.handles.filter(function (h) { return !h.closed; }); }
  };
  return tv;
}

function recorder() {
  var log = [];
  return {
    log: log,
    started: function (url) { log.push('started ' + url); },
    ended: function (url) { log.push('ended ' + url); },
    failed: function (url, reason) { log.push('failed ' + url + ' ' + reason); }
  };
}

// Plays A to its first frame.
function playing(tv, events, url) {
  var p = player.createPlayer(tv, events);
  p.play(url || 'A');
  tv.advance(player.FADE_MS);
  var handle = tv.handles[tv.handles.length - 1];
  handle.loaded();
  handle.moves();
  return p;
}

t('the first video opens, plays and lifts the shade on its first frame', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = player.createPlayer(tv, events);
  p.play('A', { uhd: true });
  assert.deepStrictEqual(tv.shades, [true]);
  assert.strictEqual(tv.handles.length, 0, 'waits for the shade first');
  tv.advance(player.FADE_MS);
  var a = tv.handles[0];
  assert.strictEqual(a.url, 'A');
  assert.strictEqual(a.uhd, true);
  assert.strictEqual(a.played, 0, 'not before it is ready');
  a.loaded();
  assert.strictEqual(a.played, 1);
  a.moves();
  a.moves();
  assert.deepStrictEqual(tv.shades, [true, false]);
  assert.deepStrictEqual(events.log, ['started A']);
});

t('prepared video starts without reopening', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  var b = tv.handles[1];
  assert.strictEqual(b.url, 'B');
  b.loaded();
  assert.strictEqual(b.played, 0, 'a prepared video waits');
  p.play('B');
  tv.advance(player.FADE_MS);
  assert.strictEqual(tv.handles.length, 2, 'nothing new opened');
  assert.strictEqual(b.played, 1);
  b.moves();
  assert.deepStrictEqual(events.log, ['started A', 'started B']);
});

t('the old video stays until the new one starts', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  var a = tv.handles[0];
  p.prepare('B');
  var b = tv.handles[1];
  b.loaded();
  p.play('B');
  assert.deepStrictEqual(tv.shades, [true, false, true], 'the shade comes down first');
  tv.advance(player.FADE_MS);
  assert.ok(!a.closed, 'still there while B has not moved');
  b.moves();
  assert.ok(a.closed, 'closed with the first frame of B');
  assert.deepStrictEqual(tv.shades, [true, false, true, false], 'the shade lifts with B');
});

t('a prepared video that is still loading starts as soon as it is ready', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  var b = tv.handles[1];
  p.play('B');
  tv.advance(player.FADE_MS);
  assert.strictEqual(b.played, 0);
  b.loaded();
  assert.strictEqual(b.played, 1);
});

t('ten quick plays open only the last one', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  for (var i = 1; i <= 10; i++) {
    p.play('V' + i);
    tv.advance(100);
  }
  tv.advance(player.FADE_MS);
  var opened = tv.handles.slice(2).map(function (h) { return h.url; });
  assert.deepStrictEqual(opened, ['V10']);
  assert.ok(tv.handles[0].closed && tv.handles[1].closed, 'the old and the prepared one are let go');
  assert.strictEqual(tv.handles[2].quiet, false, 'nothing plays in front of it');
});

t('a video not prepared waits at least 250 ms before opening', function () {
  assert.ok(player.FADE_MS >= 250);
});

t('a late answer from a dropped video is ignored', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  var b = tv.handles[1];
  p.prepare('C');
  assert.ok(b.closed, 'B is let go');
  b.loaded();
  b.loaded(new Error('late'));
  b.moves();
  b.breaks('late');
  assert.strictEqual(b.played, 0);
  assert.deepStrictEqual(events.log, ['started A']);
  p.play('C');
  tv.advance(player.FADE_MS);
  tv.handles[2].loaded();
  tv.handles[2].moves();
  assert.deepStrictEqual(events.log, ['started A', 'started C']);
});

t('no progress for 15 s reports failed', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  var a = tv.handles[0];
  tv.advance(14000);
  a.moves();
  tv.advance(14000);
  assert.deepStrictEqual(events.log, ['started A'], 'each frame restarts the 15 s');
  tv.advance(1000);
  assert.deepStrictEqual(events.log, ['started A', 'failed A stalled']);
  assert.ok(a.closed);
  assert.ok(p);
});

t('a video that never starts reports failed after 15 s', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = player.createPlayer(tv, events);
  p.play('A');
  tv.advance(player.FADE_MS + player.STALL_MS);
  assert.deepStrictEqual(events.log, ['failed A stalled']);
});

t('a paused prepared video never counts as stalled', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  tv.handles[1].loaded();
  for (var i = 0; i < 60; i++) {
    tv.advance(10000);
    tv.handles[0].moves();
  }
  assert.deepStrictEqual(events.log, ['started A']);
  assert.ok(!tv.handles[1].closed);
});

t('errors: the playing video reports failed, a prepared one is quietly let go', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  tv.handles[1].loaded(new Error('no such video'));
  assert.ok(tv.handles[1].closed);
  assert.deepStrictEqual(events.log, ['started A']);
  p.play('B');
  tv.advance(player.FADE_MS);
  assert.strictEqual(tv.handles.length, 3, 'B is opened again');
  tv.handles[2].breaks('network');
  assert.deepStrictEqual(events.log, ['started A', 'failed B network']);
});

t('the end of the playing video is reported', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  tv.handles[0].ends();
  assert.deepStrictEqual(events.log, ['started A', 'ended A']);
  assert.ok(p);
});

t('the old video is not watched or heard once the next one is on its way', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  tv.advance(10000);
  p.play('B');
  tv.advance(player.FADE_MS);
  tv.handles[1].loaded();
  tv.handles[0].ends();
  tv.advance(6000);
  assert.deepStrictEqual(events.log, ['started A'], 'A neither stalls nor ends while B starts');
});

t('stop releases every player', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  p.play('B');
  p.stop();
  tv.advance(60000);
  assert.ok(tv.handles.every(function (h) { return h.closed; }));
  assert.strictEqual(tv.handles[1].played, 0, 'a play waiting for the shade is dropped too');
  assert.deepStrictEqual(events.log, ['started A'], 'and nothing reports afterwards');
});

t('only the video prepared behind another gets PREBUFFER_MODE 0', function () {
  var tv = fakeTv();
  var p = playing(tv, recorder());
  p.prepare('B');
  assert.deepStrictEqual(tv.handles.map(function (h) { return h.quiet; }), [false, true]);
  p.stop();
  p.prepare('C');
  assert.strictEqual(tv.handles[2].quiet, false, 'nothing playing in front of it');
});

t('with one player, prepare does nothing and play closes the old one first', function () {
  var tv = fakeTv(false);
  var events = recorder();
  var p = playing(tv, events);
  p.prepare('B');
  assert.strictEqual(tv.handles.length, 1);
  p.play('B');
  tv.advance(player.FADE_MS);
  assert.ok(tv.handles[0].closed, 'closed before B opens');
  assert.strictEqual(tv.handles[1].url, 'B');
  assert.strictEqual(tv.handles[1].quiet, false);
});

// ── The adapter over Samsung's player ──

function fakeWebapis(store) {
  var calls = [];
  function avplay(name) {
    var listener = null;
    return {
      calls: calls,
      open: function (url) { calls.push(name + ' open ' + url); },
      setDisplayRect: function () { calls.push(name + ' rect'); },
      setDisplayMethod: function () { calls.push(name + ' method'); },
      setStreamingProperty: function (key, value) { calls.push(name + ' ' + key + '=' + value); },
      setListener: function (l) { listener = l; },
      prepareAsync: function (ok) { calls.push(name + ' prepare'); ok(); },
      play: function () { calls.push(name + ' play'); },
      stop: function () { calls.push(name + ' stop'); },
      close: function () { calls.push(name + ' close'); },
      tick: function (ms) { listener.oncurrentplaytime(ms); },
      finish: function () { listener.onstreamcompleted(); },
      fail: function (type) { listener.onerror(type); }
    };
  }
  var made = 0;
  var api = { calls: calls, avplay: avplay('single'), made: [] };
  if (store) {
    api.avplaystore = { getPlayer: function () { var one = avplay('p' + (++made)); api.made.push(one); return one; } };
  }
  return api;
}

function fakePage() {
  var children = [];
  return {
    children: children,
    document: { createElement: function (tag) { return { tag: tag, type: '' }; } },
    container: {
      appendChild: function (child) { children.push(child); },
      removeChild: function (child) { children.splice(children.indexOf(child), 1); }
    }
  };
}

t('the Samsung adapter sets 4K and PREBUFFER_MODE after open, only when asked', function () {
  var api = fakeWebapis(true);
  var page = fakePage();
  var tv = player.samsungTv(api, page.document, page.container, function () {}, clock().wait);
  assert.strictEqual(tv.twoPlayers, true);
  var events = [];
  var listener = {
    progress: function () { events.push('progress'); },
    ended: function () { events.push('ended'); },
    error: function (reason) { events.push('error ' + reason); }
  };
  var front = tv.open(false);
  front.load('http://x/A', { uhd: true }, listener, function (error) { events.push('ready ' + error); });
  var back = tv.open(true);
  back.load('http://x/B', {}, listener, function () {});
  assert.deepStrictEqual(api.calls, [
    'p1 open http://x/A', 'p1 rect', 'p1 method', 'p1 ADAPTIVE_INFO=FIXED_MAX_RESOLUTION=3840X2160', 'p1 prepare',
    'p2 open http://x/B', 'p2 rect', 'p2 method', 'p2 PREBUFFER_MODE=0', 'p2 prepare'
  ]);
  assert.strictEqual(page.children.length, 2, 'one object each');
  api.made[0].tick(0);
  api.made[0].tick(40);
  api.made[0].finish();
  api.made[0].fail('PLAYER_ERROR_CONNECTION_FAILED');
  assert.deepStrictEqual(events, ['ready null', 'progress', 'ended', 'error PLAYER_ERROR_CONNECTION_FAILED']);
  front.close();
  assert.deepStrictEqual(api.calls.slice(-2), ['p1 stop', 'p1 close']);
  assert.strictEqual(page.children.length, 1);
});

t('without AVPlayStore the adapter uses the single player', function () {
  var api = fakeWebapis(false);
  var page = fakePage();
  var tv = player.samsungTv(api, page.document, page.container, function () {}, clock().wait);
  assert.strictEqual(tv.twoPlayers, false);
  var handle = tv.open(false);
  handle.load('http://x/A', {}, { progress: function () {}, ended: function () {}, error: function () {} }, function () {});
  assert.strictEqual(api.calls[0], 'single open http://x/A');
});

t('a player that throws while opening reports an error instead of breaking', function () {
  var api = fakeWebapis(true);
  var page = fakePage();
  var tv = player.samsungTv(api, page.document, page.container, function () {}, clock().wait);
  var getPlayer = api.avplaystore.getPlayer;
  api.avplaystore.getPlayer = function () {
    var one = getPlayer();
    one.open = function () { throw new Error('PLAYER_ERROR_INVALID_STATE'); };
    return one;
  };
  var handle = tv.open(false);
  var answer = null;
  handle.load('http://x/A', {}, { progress: function () {}, ended: function () {}, error: function () {} },
    function (error) { answer = error; });
  assert.ok(answer instanceof Error);
});

t('a video that moves while the shade comes down for another stays behind it', function () {
  var tv = fakeTv();
  var events = recorder();
  var p = playing(tv, events);
  p.play('B');
  tv.advance(player.FADE_MS);
  var b = tv.handles[tv.handles.length - 1];
  b.loaded();
  p.play('C');
  b.moves();
  assert.strictEqual(tv.shades[tv.shades.length - 1], true);
  assert.deepStrictEqual(events.log, ['started A']);
  tv.advance(player.FADE_MS);
  var c = tv.handles[tv.handles.length - 1];
  c.loaded();
  c.moves();
  assert.deepStrictEqual(events.log, ['started A', 'started C']);
  assert.strictEqual(tv.open_().length, 1);
});
