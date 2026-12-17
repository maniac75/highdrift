var assert = require('assert');
var t = require('./t');
var app = require('../app/js/app');
var settingsModule = require('../app/js/settings');
var playlistModule = require('../app/js/playlist');
var menuModule = require('../app/js/menu');
var keysModule = require('../app/js/keys');
var texts = require('../app/js/texts');
var screenModule = require('../app/js/screen');
var relayService = require('../service/relay');

var OK = 13, LEFT = 37, RIGHT = 39, DOWN = 40, BACK = 10009, VOLUME_UP = 447;
var MINUTE = 60000;

function memoryStorage() {
  var items = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

function catalog() {
  var videos = [];
  for (var i = 1; i <= 6; i++) {
    videos.push({ id: 'V' + i, category: 'A', en: 'Place ' + i, es: 'Lugar ' + i,
      uhd: 'https://sylvan.apple.com/Aerials/2x/Videos/V' + i + '_4K.mov',
      hd: 'https://sylvan.apple.com/Aerials/2x/Videos/V' + i + '_2K.mov' });
  }
  return { format: 1, categories: [{ id: 'A', en: 'A', es: 'A' }], videos: videos };
}

// Everything the app talks to, faked, with a clock that moves only when asked.
function world(options) {
  options = options || {};
  // Timers run on a clock that stops while the TV is off; the wall clock does not.
  var now = Date.UTC(2026, 11, 16, 12, 0, 0);
  var asleep = 0;
  var timers = [];
  var log = [];
  var w = {
    log: log,
    up: options.up !== false,
    uhd: options.uhd !== false,
    cached: options.cached === undefined ? catalog() : options.cached,
    refreshes: [],
    plays: [],
    prepares: [],
    events: null,
    screen: { offline: null, place: null, clock: null, splash: true, menu: null },
    now: function () { return now + asleep; },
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
    },
    // The TV was off: the wall clock moves, timers do not.
    jump: function (ms) { asleep += ms; },
    lastPlay: function () { return w.plays[w.plays.length - 1]; },
    // The player shows what it was last asked to play.
    starts: function () { w.events.started(w.lastPlay().url); },
    fails: function (reason) { w.events.failed(w.lastPlay().url, reason || 'load'); },
    ends: function () { w.events.ended(w.lastPlay().url); }
  };
  w.settings = settingsModule.createSettings(memoryStorage(), options.language || 'es');
  var seed = 7;
  var parts = {
    appVersion: '0.1.0',
    serviceVersion: '0.1.0',
    settings: w.settings,
    catalogStore: {
      cached: function () { return w.cached; },
      refresh: function (done) { w.refreshes.push(done); }
    },
    relay: {
      ensure: function (done) { log.push('ensure'); done(w.up); },
      urlFor: function (url) {
        return (w.up ? 'http://127.0.0.1:18743/' : 'http://sylvan.apple.com/') + url.slice('https://sylvan.apple.com/'.length);
      }
    },
    makePlayer: function (events) {
      w.events = events;
      return {
        play: function (url, opts) { log.push('play'); w.plays.push({ url: url, uhd: opts.uhd }); },
        prepare: function (url, opts) { log.push('prepare'); w.prepares.push({ url: url, uhd: opts.uhd }); },
        stop: function () { log.push('stop'); }
      };
    },
    screen: {
      splash: function (on) { w.screen.splash = on; },
      place: function (text) { w.screen.place = text; },
      clock: function (text) { w.screen.clock = text; },
      menu: function (view) { w.screen.menu = view; },
      offline: function (text) { w.screen.offline = text; log.push(text ? 'offline' : 'online'); },
      shade: function () {}
    },
    tv: {
      screenSaver: function (on) { log.push(on ? 'saver on' : 'saver off'); },
      isUhd: function () { return w.uhd; },
      exit: function () { log.push('exit'); },
      now: w.now,
      wait: w.wait
    },
    createPlaylist: playlistModule.createPlaylist,
    createMenu: menuModule.createMenu,
    keyAction: keysModule.keyAction,
    text: texts.text,
    clockText: screenModule.clockText,
    random: function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  };
  if (options.tvTime) parts.tv.localTime = options.tvTime;
  w.app = app.createApp(parts);
  return w;
}

function only(log, kinds) { return log.filter(function (entry) { return kinds.indexOf(entry) >= 0; }); }

t('a cached catalogue starts the first video without waiting for the refresh', function () {
  var w = world();
  w.app.start();
  assert.strictEqual(w.plays.length, 1);
  assert.strictEqual(w.refreshes.length, 1, 'the refresh still runs, behind');
  w.starts();
  assert.strictEqual(w.screen.splash, false);
  assert.ok(/^Lugar \d$/.test(w.screen.place), 'the place name shows');
});

t('without cache it waits for the catalogue', function () {
  var w = world({ cached: null });
  w.app.start();
  assert.strictEqual(w.plays.length, 0);
  w.refreshes[0](null, catalog());
  assert.strictEqual(w.plays.length, 1);
});

t('without cache and without an answer it says so and asks again every 10 s', function () {
  var w = world({ cached: null });
  w.app.start();
  w.refreshes[0](new Error('offline'), null);
  assert.strictEqual(w.screen.offline, 'Sin conexión. Reintentando…');
  w.advance(10000);
  assert.strictEqual(w.refreshes.length, 2);
  w.refreshes[1](null, catalog());
  assert.strictEqual(w.plays.length, 1);
  w.starts();
  assert.strictEqual(w.screen.offline, null);
});

t('auto uses 4K only when isUhd and the service is up; otherwise 1080 H.264', function () {
  function first(options, quality) {
    var w = world(options);
    if (quality) w.settings.set('quality', quality);
    w.app.start();
    return w.lastPlay();
  }
  var play = first({});
  assert.ok(/_4K\.mov$/.test(play.url) && play.uhd === true);
  assert.ok(play.url.indexOf('http://127.0.0.1:18743/') === 0, 'through the service');
  play = first({ uhd: false });
  assert.ok(/_2K\.mov$/.test(play.url) && play.uhd === false);
  play = first({ up: false });
  assert.ok(/_2K\.mov$/.test(play.url) && play.uhd === false);
  play = first({}, 'hd');
  assert.ok(/_2K\.mov$/.test(play.url) && play.uhd === false);
});

t('prepares the next video once the current one starts', function () {
  var w = world();
  w.app.start();
  assert.strictEqual(w.prepares.length, 0);
  w.starts();
  assert.strictEqual(w.prepares.length, 1);
  assert.notStrictEqual(w.prepares[0].url, w.plays[0].url);
  w.ends();
  assert.strictEqual(w.lastPlay().url, w.prepares[0].url, 'the end plays what was prepared');
});

t('checks the service before every open', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(RIGHT);
  w.advance(1);
  var opens = w.log.filter(function (entry) { return entry === 'play' || entry === 'prepare'; }).length;
  var checks = w.log.filter(function (entry) { return entry === 'ensure'; }).length;
  assert.strictEqual(opens, 3);
  assert.strictEqual(checks, 3);
  assert.deepStrictEqual(w.log.slice(0, 2), ['ensure', 'play']);
});

t('one failure skips; three in a row show offline and retry every 10 s', function () {
  var w = world();
  w.app.start();
  var first = w.lastPlay().url;
  w.fails();
  assert.strictEqual(w.plays.length, 2);
  assert.notStrictEqual(w.lastPlay().url, first, 'skips to another');
  assert.strictEqual(w.screen.offline, null);
  w.fails();
  w.fails();
  assert.strictEqual(w.plays.length, 3, 'no fourth try at once');
  assert.strictEqual(w.screen.offline, 'Sin conexión. Reintentando…');
  w.advance(9999);
  assert.strictEqual(w.plays.length, 3);
  w.advance(1);
  assert.strictEqual(w.plays.length, 4);
  w.fails();
  w.advance(10000);
  assert.strictEqual(w.plays.length, 5, 'and again 10 s later');
  w.starts();
  assert.strictEqual(w.screen.offline, null);
  w.fails();
  assert.strictEqual(w.screen.offline, null, 'a success resets the count');
});

t('connection lost mid-video shows offline, turns the saver on and recovers', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.fails('stalled');
  w.fails();
  w.fails();
  assert.strictEqual(w.screen.offline, 'Sin conexión. Reintentando…');
  assert.deepStrictEqual(only(w.log, ['saver on', 'saver off', 'stop', 'offline', 'online']),
    ['saver off', 'stop', 'saver on', 'offline']);
  w.advance(10000);
  w.starts();
  assert.strictEqual(w.screen.offline, null);
  assert.strictEqual(only(w.log, ['saver on', 'saver off']).pop(), 'saver off');
});

t('saver is off only after started and on after stop, offline, hidden and exit', function () {
  var w = world();
  w.app.start();
  assert.deepStrictEqual(only(w.log, ['saver on', 'saver off']), [], 'nothing before a frame');
  w.starts();
  assert.deepStrictEqual(only(w.log, ['saver on', 'saver off']), ['saver off']);
  w.app.hidden();
  assert.deepStrictEqual(only(w.log, ['saver on', 'saver off']), ['saver off', 'saver on']);
  w.app.visible();
  w.starts();
  w.app.key(BACK);
  assert.deepStrictEqual(only(w.log, ['saver on', 'saver off', 'exit']), ['saver off', 'saver on', 'saver off', 'saver on', 'exit']);
});

t('hidden stops; visible restarts the current video', function () {
  var w = world();
  w.app.start();
  w.starts();
  var url = w.lastPlay().url;
  w.app.key(OK);
  w.app.hidden();
  assert.strictEqual(w.log[w.log.length - 2], 'stop');
  assert.strictEqual(w.screen.menu, null, 'the menu closes');
  w.advance(MINUTE);
  w.app.visible();
  assert.strictEqual(w.lastPlay().url, url);
});

t('the arrows change video and come back', function () {
  var w = world();
  w.app.start();
  w.starts();
  var first = w.lastPlay().url;
  w.app.key(RIGHT);
  var second = w.lastPlay().url;
  assert.notStrictEqual(second, first);
  w.starts();
  w.app.key(LEFT);
  assert.strictEqual(w.lastPlay().url, first);
});

t('OK opens the menu; its choices reach the app; volume stays with the TV', function () {
  var w = world();
  w.app.start();
  w.starts();
  assert.strictEqual(w.app.key(VOLUME_UP), false, 'left to the TV');
  assert.strictEqual(w.app.key(OK), true);
  assert.strictEqual(w.screen.menu.rows[0].focused, true);
  var shown = w.lastPlay().url;
  w.app.key(DOWN);
  w.app.key(OK);
  assert.strictEqual(w.screen.menu, null, 'hiding closes the menu');
  assert.notStrictEqual(w.lastPlay().url, shown);
  assert.strictEqual(w.settings.get('hidden').length, 1);
  w.app.key(OK);
  w.advance(10000);
  assert.strictEqual(w.screen.menu, null, 'closes by itself');
});

t('the clock shows when chosen and follows the minutes', function () {
  var w = world();
  w.settings.set('clock', true);
  w.app.start();
  var first = w.screen.clock;
  assert.ok(/^\d\d:\d\d$/.test(first));
  w.advance(MINUTE);
  assert.notStrictEqual(w.screen.clock, first);
});

t('sleep counts from opening or from the change, and exits if it expired while the TV was off', function () {
  var w = world();
  w.settings.set('sleep', 30);
  w.app.start();
  w.starts();
  w.advance(29 * MINUTE);
  assert.ok(w.log.indexOf('exit') < 0);
  w.advance(MINUTE);
  assert.strictEqual(w.log[w.log.length - 1], 'exit');

  w = world();
  w.app.start();
  w.starts();
  w.advance(20 * MINUTE);
  w.settings.set('sleep', 30);
  w.app.key(OK);
  for (var i = 0; i < 6; i++) w.app.key(DOWN);
  w.app.key(OK);
  assert.strictEqual(w.settings.get('sleep'), 60, 'set to one hour from the menu');
  w.advance(59 * MINUTE);
  assert.ok(w.log.indexOf('exit') < 0, 'counts from the change');

  w = world();
  w.settings.set('sleep', 30);
  w.app.start();
  w.starts();
  w.app.hidden();
  w.jump(31 * MINUTE);
  var plays = w.plays.length;
  w.app.visible();
  assert.strictEqual(w.log[w.log.length - 1], 'exit');
  assert.strictEqual(w.plays.length, plays, 'no video when it expired');
});

t('the sleep timer keeps its deadline across a TV that was off', function () {
  var w = world();
  w.settings.set('sleep', 30);
  w.app.start();
  w.starts();
  w.advance(10 * MINUTE);
  w.app.hidden();
  w.jump(15 * MINUTE);
  w.app.visible();
  w.starts();
  w.advance(5 * MINUTE);
  assert.strictEqual(w.log[w.log.length - 1], 'exit', 'at 30 minutes of real time');
});

t('every exit path stops the player and turns the saver on before exit', function () {
  function tail(w) { return w.log.slice(-3); }
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(BACK);
  assert.deepStrictEqual(tail(w), ['stop', 'saver on', 'exit']);

  w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  for (var i = 0; i < 9; i++) w.app.key(DOWN);
  assert.strictEqual(w.screen.menu.rows.filter(function (r) { return r.focused; })[0].id, 'exit');
  w.app.key(OK);
  assert.deepStrictEqual(tail(w), ['stop', 'saver on', 'exit']);

  w = world();
  w.settings.set('sleep', 30);
  w.app.start();
  w.advance(30 * MINUTE);
  assert.deepStrictEqual(tail(w), ['stop', 'saver on', 'exit']);
  w.app.key(RIGHT);
  assert.strictEqual(w.log.filter(function (e) { return e === 'exit'; }).length, 1, 'only once');
});

t('the app expects the relay version it ships with', function () {
  assert.strictEqual(app.SERVICE_VERSION, relayService.VERSION);
  assert.strictEqual(app.SERVICE_PORT, relayService.PORT);
});

t('the place name leaves as soon as the change to another video begins', function () {
  var w = world();
  w.app.start();
  w.starts();
  assert.ok(w.screen.place, 'shown for the first video');
  w.app.key(RIGHT);
  w.advance(1);
  assert.strictEqual(w.screen.place, null, 'gone before the shade comes down');
});

t('the clock reads the hour from the TV, whose time zone is right, not from the browser', function () {
  var w = world({ tvTime: function () { return { getHours: function () { return 21; }, getMinutes: function () { return 37; } }; } });
  w.settings.set('clock', true);
  w.app.start();
  w.starts();
  assert.strictEqual(w.screen.clock, '21:37');
});

t('the left arrow on the first video leaves it playing', function () {
  var w = world();
  w.app.start();
  w.starts();
  var place = w.screen.place;
  assert.strictEqual(w.app.key(LEFT), true);
  assert.strictEqual(w.plays.length, 1, 'not opened again');
  assert.strictEqual(w.screen.place, place, 'its name stays');
});

t('holding the right arrow marks as seen only what was shown', function () {
  var w = world();
  w.app.start();
  assert.strictEqual(w.settings.get('seen').length, 0, 'nothing shown yet');
  w.starts();
  assert.strictEqual(w.settings.get('seen').length, 1);
  w.app.key(RIGHT);
  w.app.key(RIGHT);
  w.app.key(RIGHT);
  assert.strictEqual(w.settings.get('seen').length, 1);
  w.starts();
  assert.strictEqual(w.settings.get('seen').length, 2);
});

t('quick changes of quality prepare the next video once, with the last choice', function () {
  var w = world();
  w.app.start();
  w.starts();
  var before = w.prepares.length;
  w.app.key(OK);
  for (var i = 0; i < 3; i++) w.app.key(DOWN);
  w.app.key(OK);
  w.advance(200);
  w.app.key(OK);
  w.advance(200);
  w.app.key(OK);
  assert.strictEqual(w.prepares.length, before, 'waits for the taps to end');
  w.advance(1000);
  assert.strictEqual(w.prepares.length, before + 1);
  assert.strictEqual(w.prepares[before].uhd, false, 'HD, the last choice');
});

t('a change of video or leaving drops the preparation that was waiting', function () {
  [function (w) { w.app.key(BACK); w.app.key(RIGHT); }, function (w) { w.app.hidden(); }].forEach(function (act) {
    var w = world();
    w.app.start();
    w.starts();
    w.app.key(OK);
    for (var i = 0; i < 3; i++) w.app.key(DOWN);
    w.app.key(OK);
    act(w);
    var before = w.prepares.length;
    w.advance(5000);
    assert.strictEqual(w.prepares.length, before);
  });
});
