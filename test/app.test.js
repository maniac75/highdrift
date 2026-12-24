var assert = require('assert');
var t = require('./t');
var app = require('../app/js/app');
var settingsModule = require('../app/js/settings');
var playlistModule = require('../app/js/playlist');
var menuModule = require('../app/js/menu');
var keysModule = require('../app/js/keys');
var texts = require('../app/js/texts');
var places = require('../app/js/places');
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

var SPOTS = ['Grand Canyon', 'Iceland', 'London', 'Hawaii', 'Dubai', 'Greenland'];

// Six videos, each of another place, with their texts in English and Spanish.
function catalog() {
  var videos = [];
  var all = { en: { CatA: 'A' }, es: { CatA: 'A' } };
  for (var i = 1; i <= 6; i++) {
    videos.push({ id: 'V' + i, category: 'A', label: SPOTS[i - 1], text: 'V' + i + '_0',
      uhd: 'https://sylvan.apple.com/Aerials/2x/Videos/V' + i + '_4K.mov',
      hd: 'https://sylvan.apple.com/Aerials/2x/Videos/V' + i + '_2K.mov',
      light: 'https://sylvan.apple.com/Aerials/2x/Videos/V' + i + '_2K_HEVC.mov' });
    all.en['V' + i + '_0'] = 'Place ' + i;
    all.es['V' + i + '_0'] = 'Lugar ' + i;
  }
  return { format: 4, lang: 'es', categories: [{ id: 'A', name: 'CatA' }], videos: videos, texts: all };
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
    asked: [],
    plays: [],
    prepares: [],
    radio: [],
    events: null,
    screen: { offline: null, place: null, clock: null, splash: true, menu: null, station: null, paused: false },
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
    at: function (seconds) { w.events.time(w.lastPlay().url, seconds * 1000); },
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
      refresh: function (language, done) { w.asked.push(language); w.refreshes.push(done); }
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
        pause: function () { if (w.changing) return false; log.push('pause'); return true; },
        resume: function () { log.push('resume'); },
        stop: function () { log.push('stop'); }
      };
    },
    stationById: require('../app/js/radio').stationById,
    makeRadio: function (events) {
      w.radioEvents = events;
      return {
        play: function (id) { w.radio.push(id); },
        stop: function () { w.radio.push('stop'); }
      };
    },
    screen: {
      station: function (text, how) { w.screen.station = text; w.screen.stationHow = how || null; },
      paused: function (on) { w.screen.paused = on; },
      splash: function (on) { w.screen.splash = on; },
      place: function (text, always, title) { w.screen.place = text; w.screen.placeStays = !!always; w.screen.placeName = title || null; },
      language: function (id, rtl) { w.screen.language = id; w.screen.rtl = !!rtl; },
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
    languages: texts.LANGUAGES,
    placeName: places.placeName,
    clockText: screenModule.clockText,
    random: function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  };
  if (options.tvTime) parts.tv.localTime = options.tvTime;
  w.app = app.createApp(parts);
  return w;
}

function goTo(w, id) {
  for (var i = 0; i < 60; i++) {
    if (w.screen.menu.rows.filter(function (row) { return row.focused; })[0].id === id) return;
    w.app.key(DOWN);
  }
  throw new Error('no row ' + id);
}

function choose(w, id) {
  goTo(w, id);
  w.app.key(OK);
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
  w.app.key(OK);
  assert.strictEqual(w.screen.menu, null, 'Next video closes the menu');
  assert.notStrictEqual(w.lastPlay().url, shown);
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
  goTo(w, 'sleep');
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
  goTo(w, 'exit');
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

t('quick changes of quality play the video on screen again once, in the last choice', function () {
  var w = world();
  w.app.start();
  w.starts();
  var onScreen = w.lastPlay().url.replace(/_4K\.mov$/, '');
  var plays = w.plays.length;
  w.app.key(OK);
  goTo(w, 'quality');
  w.app.key(OK);
  w.advance(200);
  w.app.key(OK);
  w.advance(200);
  w.app.key(OK);
  w.advance(200);
  w.app.key(OK);
  assert.strictEqual(w.plays.length, plays, 'waits for the taps to end');
  w.advance(1000);
  assert.strictEqual(w.plays.length, plays + 1);
  assert.strictEqual(w.lastPlay().uhd, false, '1080p, the last choice');
  assert.strictEqual(w.lastPlay().url.replace(/_2K\.mov$/, ''), onScreen, 'the same video');
  var prepares = w.prepares.length;
  w.starts();
  assert.strictEqual(w.prepares.length, prepares + 1, 'then the next one is prepared');
  assert.strictEqual(w.prepares[prepares].uhd, false);
});

t('taps that end on the quality on screen change nothing', function () {
  var w = world();
  w.app.start();
  w.starts();
  var plays = w.plays.length;
  w.app.key(OK);
  goTo(w, 'quality');
  w.app.key(OK);
  w.app.key(OK);
  w.app.key(OK);
  w.advance(1000);
  assert.strictEqual(w.plays.length, plays);
});

t('quality in use is the one on screen until the new one appears', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  goTo(w, 'quality');
  w.app.key(OK);
  goTo(w, 'about');
  w.app.key(OK);
  function inUse() { return w.screen.menu.rows.filter(function (row) { return row.id === 'qualityInUse'; })[0].value; }
  assert.strictEqual(inUse(), '4K');
  w.advance(1000);
  w.starts();
  w.app.key(BACK);
  goTo(w, 'about');
  w.app.key(OK);
  assert.strictEqual(inUse(), '1080p');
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

t('music off plays nothing; a saved station plays from the start', function () {
  var w = world();
  w.app.start();
  w.starts();
  assert.ok(w.radio.every(function (what) { return what === 'stop'; }));
  w = world({ cached: null });
  w.settings.set('music', 'choice');
  w.app.start();
  assert.deepStrictEqual(w.radio, ['choice'], 'without waiting for the videos');
  w.radioEvents.started({ id: 'choice', name: 'Choice Classic Rock' });
  assert.strictEqual(w.screen.station, 'Choice Classic Rock');
});

t('a station chosen in the menu plays, says it is loading and then its name; Off stops it', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'jazz');
  assert.strictEqual(w.radio.pop(), 'jazz');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Cargando…');
  w.radioEvents.started({ id: 'jazz', name: 'Radio Swiss Jazz' });
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz');
  choose(w, 'music');
  choose(w, 'off');
  assert.strictEqual(w.radio.pop(), 'stop');
  assert.strictEqual(w.screen.station, null);
});

t('choosing the station already on does not say it is loading', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.app.start();
  w.starts();
  w.radioEvents.started({ id: 'jazz', name: 'Radio Swiss Jazz' });
  w.screen.station = null;
  w.app.key(OK);
  choose(w, 'music');
  w.app.key(OK);
  assert.strictEqual(w.screen.station, null);
});

t('a change of video and being offline leave the music alone', function () {
  var w = world();
  w.settings.set('music', 'asp');
  w.app.start();
  w.starts();
  w.app.key(RIGHT);
  w.fails();
  w.fails();
  w.fails();
  assert.ok(w.screen.offline);
  assert.deepStrictEqual(w.radio, ['asp']);
});

t('the music stops while the app is hidden and comes back with it', function () {
  var w = world();
  w.settings.set('music', 'asp');
  w.app.start();
  w.starts();
  w.app.hidden();
  assert.deepStrictEqual(w.radio, ['asp', 'stop']);
  assert.strictEqual(w.screen.station, null);
  w.app.visible();
  assert.deepStrictEqual(w.radio, ['asp', 'stop', 'asp']);
});

t('the music stops on exit and when the sleep timer ends, also while the TV was off', function () {
  var w = world();
  w.settings.set('music', 'asp');
  w.app.start();
  w.starts();
  w.app.key(BACK);
  assert.deepStrictEqual(w.radio, ['asp', 'stop']);

  w = world();
  w.settings.set('music', 'asp');
  w.settings.set('sleep', 30);
  w.app.start();
  w.starts();
  w.advance(30 * MINUTE);
  assert.deepStrictEqual(w.radio, ['asp', 'stop']);

  w = world();
  w.settings.set('music', 'asp');
  w.settings.set('sleep', 30);
  w.app.start();
  w.starts();
  w.app.hidden();
  w.jump(31 * MINUTE);
  w.app.visible();
  assert.strictEqual(w.radio.filter(function (what) { return what === 'asp'; }).length, 1, 'not started again');
});

t('with Repeat video on, the video that ends plays again; the arrows still change it', function () {
  var w = world();
  w.app.start();
  w.starts();
  var first = w.lastPlay().url;
  w.app.key(OK);
  choose(w, 'repeat');
  w.advance(10000);
  assert.strictEqual(w.screen.menu, null, 'the menu closed by itself');
  w.ends();
  assert.strictEqual(w.plays.length, 2);
  assert.strictEqual(w.lastPlay().url, first, 'the same video again');
  w.starts();
  w.app.key(RIGHT);
  var second = w.lastPlay().url;
  assert.notStrictEqual(second, first);
  w.starts();
  w.ends();
  assert.strictEqual(w.lastPlay().url, second, 'the new one repeats too');
});

t('Repeat video keeps the video past its minutes; turning it off counts them again', function () {
  var w = world();
  w.settings.set('length', 2);
  w.app.start();
  w.starts();
  var first = w.lastPlay().url;
  w.app.key(OK);
  choose(w, 'repeat');
  w.advance(5 * MINUTE);
  assert.strictEqual(w.plays.length, 1, 'the minutes do not move it on');
  w.app.key(OK);
  choose(w, 'repeat');
  w.advance(10000);
  assert.strictEqual(w.plays.length, 2, 'its minutes had passed: it moves on');
  assert.notStrictEqual(w.lastPlay().url, first);
});

t('after the chosen minutes the next video plays, each counted from its own start', function () {
  var w = world();
  w.settings.set('length', 2);
  w.app.start();
  w.advance(MINUTE);
  w.starts();
  w.advance(2 * MINUTE - 1);
  assert.strictEqual(w.plays.length, 1);
  w.advance(1);
  assert.strictEqual(w.plays.length, 2);
  w.advance(5 * MINUTE);
  assert.strictEqual(w.plays.length, 2, 'nothing until the new one is on screen');
  w.starts();
  w.advance(2 * MINUTE);
  assert.strictEqual(w.plays.length, 3);
});

t('whole videos are never cut', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.advance(60 * MINUTE);
  assert.strictEqual(w.plays.length, 1);
});

t('a video that ends as its minutes run out moves on only once', function () {
  var w = world();
  w.settings.set('length', 1);
  w.app.start();
  w.starts();
  w.advance(MINUTE);
  w.ends();
  assert.strictEqual(w.plays.length, 2, 'the end of the video that is leaving does not count');
  w.starts();
  w.advance(30000);
  w.ends();
  assert.strictEqual(w.plays.length, 3);
  w.advance(MINUTE);
  assert.strictEqual(w.plays.length, 3, 'its minutes were cancelled');
});

t('changing the minutes counts from when this video started', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.advance(90000);
  w.app.key(OK);
  choose(w, 'length');
  w.advance(2999);
  assert.strictEqual(w.plays.length, 1, 'there may be more taps');
  w.advance(1);
  assert.strictEqual(w.plays.length, 2, 'one minute had already passed');

  w = world();
  w.settings.set('length', 1);
  w.app.start();
  w.starts();
  w.advance(50000);
  w.app.key(OK);
  choose(w, 'length');
  w.advance(69999);
  assert.strictEqual(w.plays.length, 1);
  w.advance(1);
  assert.strictEqual(w.plays.length, 2, 'two minutes after it started');
});

t('passing quickly over short lengths in the menu does not change the video', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.advance(4 * MINUTE);
  w.app.key(OK);
  for (var i = 0; i < 4; i++) { choose(w, 'length'); w.advance(300); }
  assert.strictEqual(w.settings.get('length'), 5);
  assert.strictEqual(w.plays.length, 1);
});

t('hidden, offline and exit forget the minutes', function () {
  [function (w) { w.app.hidden(); }, function (w) { w.fails(); w.fails(); w.fails(); }, function (w) { w.app.key(BACK); }].forEach(function (act, i) {
    var w = world();
    w.settings.set('length', 1);
    w.app.start();
    w.starts();
    act(w);
    var plays = w.plays.length;
    w.advance(9000);
    w.jump(MINUTE);
    if (i !== 1) w.advance(5 * MINUTE);
    assert.strictEqual(w.plays.length, plays);
  });
});

t('a video that starts when another was already asked for does not show its name', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(RIGHT);
  var late = w.lastPlay().url;
  w.app.key(RIGHT);
  w.events.started(late);
  assert.strictEqual(w.screen.place, null);
  w.starts();
  assert.ok(w.screen.place);
});

t('the place name stays on with Always, also with the menu open, and goes with its video', function () {
  var w = world();
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  var first = w.screen.place;
  assert.ok(first);
  assert.strictEqual(w.screen.placeStays, true);
  w.app.key(OK);
  assert.strictEqual(w.screen.place, first);
  choose(w, 'next');
  assert.strictEqual(w.screen.place, null);
  w.starts();
  assert.ok(w.screen.place && w.screen.place !== first);
});

t('the place row acts at once: Always shows the name, No takes it away, a new language rewrites it', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'place');
  assert.ok(/^Lugar \d$/.test(w.screen.place));
  assert.strictEqual(w.screen.placeStays, true);
  choose(w, 'language');
  choose(w, 'en');
  assert.strictEqual(w.settings.get('language'), 'en');
  assert.ok(/^Place \d$/.test(w.screen.place));
  choose(w, 'place');
  assert.strictEqual(w.screen.place, null);
});

t('up or down shows the place name for a moment, even with No', function () {
  [38, DOWN].forEach(function (code) {
    var w = world();
    w.settings.set('place', false);
    w.app.start();
    w.app.key(code);
    assert.strictEqual(w.screen.place, null, 'nothing on screen yet');
    w.starts();
    assert.strictEqual(w.screen.place, null);
    w.app.key(code);
    assert.ok(/^Lugar \d$/.test(w.screen.place));
    assert.strictEqual(w.screen.placeStays, false);
    w.app.key(RIGHT);
    w.app.key(code);
    assert.strictEqual(w.screen.place, null, 'not while the video changes');
  });
});

t('up with Always does not make the name leave', function () {
  var w = world();
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.app.key(38);
  assert.strictEqual(w.screen.placeStays, true);
});

t('the station name comes with the place name, and stays with it', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started({ id: 'jazz', name: 'Radio Swiss Jazz' });
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz');
  assert.strictEqual(w.screen.stationHow, 'always');
  w.app.key(RIGHT);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz', 'the music goes on through the change');
  w.starts();
  w.app.key(OK);
  choose(w, 'place');
  assert.strictEqual(w.screen.station, null, 'No takes both away');
  w.app.key(BACK);
  w.app.key(DOWN);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz', 'down shows both');
  assert.strictEqual(w.screen.stationHow, null, 'for a moment');
});

t('the place name brings no station before it sounds, nor once it is off', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'jazz');
  w.app.key(BACK);
  w.app.key(DOWN);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Cargando…', 'still loading');
  w.radioEvents.started({ id: 'jazz', name: 'Radio Swiss Jazz' });
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'off');
  w.app.key(BACK);
  w.app.key(DOWN);
  assert.strictEqual(w.screen.station, null);
});

t('a new station does not show the name of the one before while it loads', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.app.start();
  w.starts();
  w.radioEvents.started({ id: 'jazz', name: 'Radio Swiss Jazz' });
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'pop');
  w.app.key(BACK);
  w.app.key(DOWN);
  assert.strictEqual(w.screen.station, 'Radio Swiss Pop · Cargando…');
});

var PLAYPAUSE = 10252, PLAY = 415, PAUSE = 19, UP = 38;

t('the pause key stops the video, says so and lets the screen saver come', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.log.length = 0;
  assert.strictEqual(w.app.key(PLAYPAUSE), true);
  assert.deepStrictEqual(only(w.log, ['pause', 'saver on', 'exit']), ['pause', 'saver on']);
  assert.strictEqual(w.screen.paused, true);
  w.app.key(PLAYPAUSE);
  assert.deepStrictEqual(only(w.log, ['resume', 'saver off']), ['saver off', 'resume']);
  assert.strictEqual(w.screen.paused, false);
  assert.strictEqual(w.plays.length, 1, 'the same video goes on');
});

t('remotes with separate keys: play only resumes, pause only pauses', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.log.length = 0;
  w.app.key(PLAY);
  assert.deepStrictEqual(only(w.log, ['pause', 'resume', 'exit']), []);
  w.app.key(PAUSE);
  w.app.key(PAUSE);
  w.app.key(PLAY);
  assert.deepStrictEqual(only(w.log, ['pause', 'resume', 'exit']), ['pause', 'resume']);
});

t('no pause before the first video or while it changes, and the key does not leave', function () {
  var w = world({ cached: null });
  w.app.start();
  assert.strictEqual(w.app.key(PLAYPAUSE), true);
  w.refreshes[0](null, catalog());
  w.changing = true;
  w.app.key(PLAYPAUSE);
  assert.strictEqual(w.screen.paused, false);
  assert.deepStrictEqual(only(w.log, ['pause', 'exit']), []);
});

t('a pause does not use up the minutes of the video', function () {
  var w = world();
  w.settings.set('length', 1);
  w.app.start();
  w.starts();
  w.advance(40000);
  w.app.key(PLAYPAUSE);
  w.advance(10 * MINUTE);
  assert.strictEqual(w.plays.length, 1);
  w.app.key(PLAYPAUSE);
  w.advance(19000);
  assert.strictEqual(w.plays.length, 1);
  w.advance(1000);
  assert.strictEqual(w.plays.length, 2);
});

t('changing the length during a pause waits for the video to go on', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(PLAYPAUSE);
  w.app.key(OK);
  choose(w, 'length');
  w.advance(5 * MINUTE);
  assert.strictEqual(w.plays.length, 1);
  w.app.key(PLAYPAUSE);
  w.advance(MINUTE);
  assert.strictEqual(w.plays.length, 2);
});

t('the music stops with the pause and comes back with the video', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.app.start();
  w.starts();
  w.app.key(PLAYPAUSE);
  assert.strictEqual(w.radio[w.radio.length - 1], 'stop');
  w.app.key(PLAYPAUSE);
  assert.strictEqual(w.radio[w.radio.length - 1], 'jazz');
});

t('another video, or the TV going off, ends the pause', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.app.start();
  w.starts();
  w.app.key(PLAYPAUSE);
  w.app.key(RIGHT);
  assert.strictEqual(w.screen.paused, false);
  assert.strictEqual(w.radio[w.radio.length - 1], 'jazz', 'the music comes back too');
  w.starts();
  w.app.key(PLAYPAUSE);
  w.app.hidden();
  assert.strictEqual(w.screen.paused, false);
  assert.strictEqual(w.radio[w.radio.length - 1], 'stop');
});

function described() {
  var made = catalog();
  made.videos.forEach(function (video) {
    video.points = [{ at: 30, text: video.id + '_30' }, { at: 100, text: video.id + '_100' }];
    made.texts.en[video.id + '_30'] = video.id + ' tower';
    made.texts.es[video.id + '_30'] = video.id + ' torre';
    made.texts.en[video.id + '_100'] = video.id + ' sea';
    made.texts.es[video.id + '_100'] = video.id + ' mar';
  });
  return made;
}

t('the text follows the video', function () {
  var w = world({ cached: described() });
  w.app.start();
  w.starts();
  assert.ok(/^Lugar \d$/.test(w.screen.place));
  w.screen.place = null;
  w.at(29);
  assert.strictEqual(w.screen.place, null, 'nothing new to say');
  w.at(30);
  assert.ok(/^V\d torre$/.test(w.screen.place));
  w.screen.place = null;
  w.at(31);
  assert.strictEqual(w.screen.place, null, 'said once');
  w.app.key(UP);
  assert.ok(/ torre$/.test(w.screen.place), 'the arrow shows the text of this moment');
  w.at(100);
  assert.ok(/ mar$/.test(w.screen.place));
  w.app.key(RIGHT);
  w.starts();
  assert.ok(/^Lugar \d$/.test(w.screen.place), 'the next video begins with its first text');
});

t('the text that follows the video respects the setting and the open menu', function () {
  var w = world({ cached: described() });
  w.settings.set('place', false);
  w.app.start();
  w.starts();
  w.at(30);
  assert.strictEqual(w.screen.place, null, 'No means no');
  w.settings.set('place', true);
  w.app.key(OK);
  w.at(100);
  assert.strictEqual(w.screen.place, null, 'not under the menu');
  w.settings.set('place', 'always');
  w.app.key(BACK);
  w.app.key(RIGHT);
  w.starts();
  w.at(30);
  assert.ok(/ torre$/.test(w.screen.place));
  assert.strictEqual(w.screen.placeStays, true);
});

t('a late report from the video that is leaving says nothing', function () {
  var w = world({ cached: described() });
  w.app.start();
  w.starts();
  w.app.key(RIGHT);
  w.at(30);
  assert.strictEqual(w.screen.place, null);
});

function onScreen(w) { return Number(/V(\d)_/.exec(w.lastPlay().url)[1]); }

t('the short name of the place comes with the description, in the language chosen', function () {
  var w = world();
  w.app.start();
  w.starts();
  var spot = SPOTS[onScreen(w) - 1];
  assert.strictEqual(w.screen.place, 'Lugar ' + onScreen(w));
  assert.strictEqual(w.screen.placeName, places.PLACES.es[spot]);
  var english = world({ language: 'en' });
  english.app.start();
  english.starts();
  assert.strictEqual(english.screen.placeName, SPOTS[onScreen(english) - 1], 'Apple\'s own label in English');
});

t('the name stays while the description follows the video', function () {
  var w = world({ cached: described() });
  w.app.start();
  w.starts();
  var name = w.screen.placeName;
  assert.ok(name);
  w.at(30);
  assert.ok(/^V\d torre$/.test(w.screen.place));
  assert.strictEqual(w.screen.placeName, name);
});

t('a video without a description shows its name alone', function () {
  var made = catalog();
  made.videos.forEach(function (video) { delete video.text; });
  var w = world({ cached: made });
  w.app.start();
  w.starts();
  assert.strictEqual(w.screen.place, '');
  assert.strictEqual(w.screen.placeName, places.PLACES.es[SPOTS[onScreen(w) - 1]]);
});

t('the app starts in the language kept and asks for the catalogue in it', function () {
  var w = world({ language: 'ar' });
  w.app.start();
  assert.deepStrictEqual([w.screen.language, w.screen.rtl], ['ar', true]);
  assert.deepStrictEqual(w.asked, ['ar']);
  var spanish = world({ cached: null });
  spanish.app.start();
  assert.deepStrictEqual([spanish.screen.language, spanish.screen.rtl], ['es', false]);
  assert.deepStrictEqual(spanish.asked, ['es']);
});

t('the texts that come later replace those of the stored catalogue', function () {
  var w = world({ language: 'fr' });
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  var n = onScreen(w);
  assert.strictEqual(w.screen.place, 'Place ' + n, 'the stored catalogue has no French: English');
  var fresh = catalog();
  fresh.lang = 'fr';
  fresh.texts = { en: fresh.texts.en, fr: {} };
  fresh.texts.fr['V' + n + '_0'] = 'Lieu ' + n;
  w.refreshes[0](null, fresh);
  assert.strictEqual(w.screen.place, 'Lieu ' + n, 'said again at once, since the name stays on screen');
  assert.strictEqual(w.plays.length, 1, 'the video goes on');
});

t('a failed refresh leaves the texts as they were', function () {
  var w = world();
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  var said = w.screen.place;
  w.refreshes[0](new Error('offline'), catalog());
  w.refreshes[0](new Error('offline'), null);
  assert.strictEqual(w.screen.place, said);
});

t('choosing a language asks for its texts and shows them when they come', function () {
  var w = world();
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  var n = onScreen(w);
  w.app.key(OK);
  choose(w, 'language');
  choose(w, 'ja');
  assert.deepStrictEqual([w.screen.language, w.screen.rtl], ['ja', false]);
  assert.deepStrictEqual(w.asked, ['es', 'ja']);
  assert.strictEqual(w.screen.place, 'Place ' + n, 'English until the Japanese texts come');
  assert.strictEqual(w.screen.placeName, places.PLACES.ja[SPOTS[n - 1]], 'the name is in the app and changes at once');
  assert.strictEqual(w.screen.menu.rows.filter(function (row) { return row.focused; })[0].label, texts.TEXTS.ja.language);
  var japanese = catalog();
  japanese.texts = { en: japanese.texts.en, ja: {} };
  japanese.texts.ja['V' + n + '_0'] = '場所 ' + n;
  japanese.texts.ja.CatA = '都市';
  w.refreshes[1](null, japanese);
  assert.strictEqual(w.screen.place, '場所 ' + n);
  goTo(w, 'categories');
  w.app.key(OK);
  assert.strictEqual(w.screen.menu.rows[0].label, '都市', 'the menu has them too');
});

t('texts that come for a language already left are not used', function () {
  var w = world();
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  var n = onScreen(w);
  w.app.key(OK);
  choose(w, 'language');
  choose(w, 'ja');
  choose(w, 'language');
  choose(w, 'es');
  assert.deepStrictEqual(w.asked, ['es', 'ja', 'es']);
  var japanese = catalog();
  japanese.texts = { en: japanese.texts.en };
  w.refreshes[1](null, japanese);
  assert.strictEqual(w.screen.place, 'Lugar ' + n, 'the late answer is dropped');
  w.refreshes[2](null, catalog());
  assert.strictEqual(w.screen.place, 'Lugar ' + n);
});

t('the lighter 1080p plays Apple\'s smaller file, or the usual one where there is none', function () {
  var w = world();
  w.settings.set('quality', 'light');
  w.app.start();
  assert.ok(/_2K_HEVC\.mov$/.test(w.lastPlay().url) && w.lastPlay().uhd === false);
  assert.ok(w.lastPlay().url.indexOf('http://127.0.0.1:18743/') === 0, 'through the service');
  w.starts();
  assert.ok(/_2K_HEVC\.mov$/.test(w.prepares[w.prepares.length - 1].url), 'the next one is prepared in it too');
  w.app.key(OK);
  goTo(w, 'about');
  w.app.key(OK);
  assert.strictEqual(w.screen.menu.rows.filter(function (row) { return row.id === 'qualityInUse'; })[0].value, '1080p Light');
  var made = catalog();
  made.videos.forEach(function (video) { delete video.light; });
  var plain = world({ cached: made });
  plain.settings.set('quality', 'light');
  plain.app.start();
  assert.ok(/_2K\.mov$/.test(plain.lastPlay().url));
  plain.starts();
  var plays = plain.plays.length;
  plain.app.key(OK);
  goTo(plain, 'about');
  plain.app.key(OK);
  assert.strictEqual(plain.screen.menu.rows.filter(function (row) { return row.id === 'qualityInUse'; })[0].value, '1080p');
  assert.strictEqual(plain.plays.length, plays);
});

t('going from 1080p to the lighter one plays the video on screen again', function () {
  var w = world();
  w.settings.set('quality', 'hd');
  w.app.start();
  w.starts();
  var video = onScreen(w);
  var plays = w.plays.length;
  w.app.key(OK);
  goTo(w, 'quality');
  w.app.key(OK);
  w.advance(1000);
  assert.strictEqual(w.plays.length, plays + 1);
  assert.ok(/_2K_HEVC\.mov$/.test(w.lastPlay().url));
  assert.strictEqual(onScreen(w), video, 'the same video');
});

t('the category pictures are asked through the relay', function () {
  var made = catalog();
  made.categories[0].picture = 'https://sylvan.apple.com/Aerials/tok/snapshots/a.jpg';
  var w = world({ cached: made });
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'categories');
  assert.strictEqual(w.screen.menu.rows[0].picture, 'http://127.0.0.1:18743/Aerials/tok/snapshots/a.jpg');
});
