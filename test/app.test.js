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

var OK = 13, LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, BACK = 10009, VOLUME_UP = 447;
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
    songs: [],
    genres: [],
    searches: [],
    nearby: [],
    spoken: [],
    typed: '',
    field: null,
    counted: [],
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
      song: function (url, done) { w.songs.push({ url: url, done: done }); },
      stations: function (genre, done, language, fresh) { w.genres.push({ genre: genre, done: done, language: language, fresh: fresh }); },
      search: function (words, done, by) { w.searches.push({ words: words, done: done, by: by }); },
      near: function (country, done, fresh) { w.nearby.push({ country: country, done: done, fresh: fresh }); },
      speaking: function (language, done, fresh) { w.spoken.push({ language: language, done: done, fresh: fresh }); },
      chose: function (id) { w.counted.push(id); },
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
    chosenStation: require('../app/js/radio').chosenStation,
    stationBeside: require('../app/js/radio').stationBeside,
    genreName: require('../app/js/radio').genreName,
    makeRadio: function (events) {
      w.radioEvents = events;
      return {
        play: function (station) { w.radio.push(station.id); w.played = station; },
        stop: function () { w.radio.push('stop'); }
      };
    },
    screen: {
      station: function (text, how, genre) { w.screen.station = text; w.screen.stationHow = how || null; w.screen.genre = genre || null; },
      paused: function (on) { w.screen.paused = on; },
      splash: function (on) { w.screen.splash = on; },
      place: function (text, always, title) { w.screen.place = text; w.screen.placeStays = !!always; w.screen.placeName = title || null; },
      language: function (id, rtl) { w.screen.language = id; w.screen.rtl = !!rtl; },
      clock: function (text) { w.screen.clock = text; },
      menu: function (view) { w.screen.menu = view; },
      asked: function () { return w.typed; },
      typing: function (handlers) { w.field = handlers; },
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
  if (options.country) parts.country = options.country;
  if (options.lists) parts.lists = options.lists;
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
  choose(w, 'earlier');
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
  choose(w, 'earlier');
  choose(w, 'jazz');
  assert.strictEqual(w.settings.get('music'), 'jazz');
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

t('up shows the place name for a moment, even with No', function () {
  [UP].forEach(function (code) {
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
  w.app.key(UP);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz', 'up shows both');
  assert.strictEqual(w.screen.stationHow, null, 'for a moment');
});

t('the place name brings no station before it sounds, nor once it is off', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'earlier');
  choose(w, 'jazz');
  w.app.key(BACK);
  w.app.key(UP);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Cargando…', 'still loading');
  w.radioEvents.started({ id: 'jazz', name: 'Radio Swiss Jazz' });
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'off');
  w.app.key(BACK);
  w.app.key(UP);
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
  choose(w, 'earlier');
  choose(w, 'pop');
  w.app.key(BACK);
  w.app.key(UP);
  assert.strictEqual(w.screen.station, 'Radio Swiss Pop · Cargando…');
});

var PLAYPAUSE = 10252, PLAY = 415, PAUSE = 19;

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

// ── The song on the radio ──

var JAZZ = { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.example/jazz' };
var POP = { id: 'pop', name: 'Radio Swiss Pop', url: 'http://stream.example/pop' };

function lastSong(w) { return w.songs[w.songs.length - 1]; }

t('the song the station says it plays shows after its name, and is asked for again every ten seconds', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  assert.strictEqual(w.songs.length, 0, 'nothing is asked before the station sounds');
  w.radioEvents.started(JAZZ);
  assert.strictEqual(w.songs.length, 1);
  assert.strictEqual(w.songs[0].url, 'http://stream.example/jazz');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz', 'the name does not wait for the song');
  w.songs[0].done('S26 - Martini Bianco');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · S26 - Martini Bianco');
  assert.strictEqual(w.screen.stationHow, 'always');
  w.advance(9000);
  assert.strictEqual(w.songs.length, 1);
  w.advance(1000);
  assert.strictEqual(w.songs.length, 2, 'ten seconds after the answer');
  w.screen.station = 'untouched';
  w.songs[1].done('S26 - Martini Bianco');
  assert.strictEqual(w.screen.station, 'untouched', 'the same song is not drawn again');
  w.advance(10000);
  w.songs[2].done('Lovis - Colorful Life');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Lovis - Colorful Life');
  w.app.key(RIGHT);
  w.starts();
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Lovis - Colorful Life', 'it stays through a change of video');
});

t('a new song shows for a moment; not with the menu open nor with names off, where up shows it', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  w.screen.station = null;
  lastSong(w).done('One - First');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · One - First');
  assert.strictEqual(w.screen.stationHow, null, 'for a moment');
  w.advance(10000);
  w.app.key(OK);
  w.screen.station = null;
  lastSong(w).done('Two - Second');
  assert.strictEqual(w.screen.station, null, 'the menu is open');
  w.app.key(BACK);
  w.app.key(UP);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Two - Second');
  w.settings.set('place', false);
  w.screen.station = null;
  w.advance(10000);
  lastSong(w).done('Three - Third');
  assert.strictEqual(w.screen.station, null, 'names are off');
  w.app.key(UP);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · Three - Third');
});

t('a station that says nothing, or only its own name, shows just its name', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  lastSong(w).done('');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz');
  w.advance(10000);
  lastSong(w).done('radio swiss JAZZ');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz');
  w.advance(10000);
  lastSong(w).done('A - B');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · A - B');
  w.advance(10000);
  lastSong(w).done('');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz', 'a song that ended with nothing after it goes away');
});

t('one failed ask keeps the song; a second in a row drops it', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  lastSong(w).done('A - B');
  w.advance(10000);
  lastSong(w).done(null);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · A - B');
  w.advance(10000);
  lastSong(w).done(null);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz');
  w.advance(10000);
  assert.strictEqual(w.songs.length, 4, 'and it keeps asking');
});

t('the asking ends with the music, and an answer that comes late is dropped', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  lastSong(w).done('A - B');
  w.advance(10000);
  assert.strictEqual(w.songs.length, 2);
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'off');
  assert.strictEqual(w.screen.station, null);
  w.songs[1].done('C - D');
  assert.strictEqual(w.screen.station, null, 'the music is off');
  w.advance(60000);
  assert.strictEqual(w.songs.length, 2, 'nothing more is asked');
});

t('another station starts without the song of the one before', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  lastSong(w).done('A - B');
  w.advance(10000);
  var late = lastSong(w);
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'earlier');
  choose(w, 'pop');
  late.done('C - D');
  assert.ok(String(w.screen.station).indexOf('C - D') === -1, 'the old station no longer speaks');
  var before = w.songs.length;
  w.radioEvents.started(POP);
  assert.strictEqual(w.songs.length, before + 1);
  assert.strictEqual(lastSong(w).url, 'http://stream.example/pop');
  assert.strictEqual(w.screen.station, 'Radio Swiss Pop');
  lastSong(w).done('Lovis - Colorful Life');
  assert.strictEqual(w.screen.station, 'Radio Swiss Pop · Lovis - Colorful Life');
});

t('a station that comes back after a cut keeps its song and is asked once, not twice', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  lastSong(w).done('A - B');
  w.radioEvents.started(JAZZ);
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · A - B');
  var asks = w.songs.length;
  w.advance(10000);
  assert.strictEqual(w.songs.length, asks, 'the earlier round of asking is over');
  lastSong(w).done('A - B');
  w.advance(10000);
  assert.strictEqual(w.songs.length, asks + 1);
});

t('the pause ends the asking and the song comes back with the music', function () {
  var w = world();
  w.settings.set('music', 'jazz');
  w.settings.set('place', 'always');
  w.app.start();
  w.starts();
  w.radioEvents.started(JAZZ);
  lastSong(w).done('A - B');
  w.app.key(PLAYPAUSE);
  var asks = w.songs.length;
  w.advance(60000);
  assert.strictEqual(w.songs.length, asks);
  w.app.key(PLAYPAUSE);
  w.radioEvents.started(JAZZ);
  assert.strictEqual(w.songs.length, asks + 1);
  lastSong(w).done('C - D');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · C - D');
});

// ── Stations of the directory ──

var DIRECT = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Jazz One', url: 'http://stream.example/one' };

t('a genre of the menu asks the relay for its stations, and the menu is drawn again when they come', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'genre-jazz');
  assert.deepStrictEqual(w.genres.map(function (each) { return each.genre; }), ['jazz']);
  assert.strictEqual(w.genres[0].language, 'es', 'in the language of the menu');
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.id; }), ['loading']);
  w.genres[0].done([DIRECT]);
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.label; }), ['Jazz One', 'Recargar lista']);
  w.app.key(OK);
  assert.deepStrictEqual(w.played, { id: DIRECT.id, name: DIRECT.name, url: DIRECT.url, genre: 'jazz' }, 'it plays with the address the directory gave');
  assert.strictEqual(w.screen.station, 'Jazz One · Cargando…');
  assert.deepStrictEqual(w.counted, [DIRECT.id], 'and the directory hears of it');
  w.radioEvents.started(DIRECT);
  assert.strictEqual(w.screen.station, 'Jazz One');
  assert.strictEqual(lastSong(w).url, 'http://stream.example/one');
});

t('the stations in a language come through the lists the TV keeps, each language under its own name', function () {
  var keys = [];
  var w = world({ country: 'CL', lists: { get: function (key, ask, done, fresh) {
    keys.push(fresh ? key + ' anew' : key);
    ask(done);
  } } });
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'tongues');
  choose(w, 'tongue-es');
  assert.deepStrictEqual(keys, ['language es']);
  assert.deepStrictEqual(w.spoken.map(function (each) { return [each.language, each.fresh]; }), [['es', undefined]]);
  w.spoken[0].done([DIRECT]);
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.label; }), ['Jazz One', 'Recargar lista']);
  choose(w, 'reload');
  assert.strictEqual(keys[1], 'language es anew');
  assert.strictEqual(w.spoken[1].fresh, true, 'Reload asks the relay for a list made now');
});

t('the stations of a genre and of Near me come through the lists the TV keeps, each under its own name', function () {
  var keys = [];
  var w = world({ country: 'CL', lists: { get: function (key, ask, done, fresh) {
    keys.push(fresh ? key + ' anew' : key);
    if (key === 'genre jazz es') done([DIRECT]);
    else ask(done);
  } } });
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'genre-jazz');
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.label; }), ['Jazz One', 'Recargar lista'], 'a kept list shows at once');
  assert.strictEqual(w.genres.length, 0);
  w.app.key(BACK);
  choose(w, 'near');
  assert.deepStrictEqual(keys, ['genre jazz es', 'near CL']);
  assert.deepStrictEqual(w.nearby.map(function (each) { return each.country; }), ['CL'], 'one that is not kept is asked for');
  w.nearby[0].done([DIRECT]);
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.label; }), ['Jazz One', 'Recargar lista']);
  choose(w, 'reload');
  assert.strictEqual(keys[2], 'near CL anew');
  assert.strictEqual(w.nearby[1].fresh, true, 'Reload asks the relay for a list made now');
  w.nearby[1].done([DIRECT]);
  w.app.key(BACK);
  w.app.key(UP);
  choose(w, 'genre-rock');
  w.genres[0].done([DIRECT]);
  choose(w, 'reload');
  assert.deepStrictEqual(keys.slice(3), ['genre rock es', 'genre rock es anew']);
  assert.deepStrictEqual([w.genres[1].genre, w.genres[1].language, w.genres[1].fresh], ['rock', 'es', true]);
});

t('CH+ and CH- play the station after and before in the list the one playing was chosen from, without the menu', function () {
  var two = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Jazz Two', url: 'http://stream.example/two' };
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'genre-jazz');
  w.genres[0].done([DIRECT, two]);
  w.app.key(OK);
  w.radioEvents.started(DIRECT);
  w.app.key(BACK);
  assert.strictEqual(w.screen.menu, null, 'the menu is closed');
  assert.strictEqual(w.app.key(427), true);
  assert.deepStrictEqual(w.played, { id: two.id, name: two.name, url: two.url, genre: 'jazz' });
  assert.strictEqual(w.screen.station, 'Jazz Two · Cargando…');
  assert.strictEqual(w.settings.get('music'), two.id);
  assert.deepStrictEqual(w.counted, [DIRECT.id, two.id], 'the directory hears of it, as of one chosen in the menu');
  assert.strictEqual(w.screen.menu, null, 'and no menu opens');
  w.app.key(427);
  assert.strictEqual(w.played.id, DIRECT.id, 'after the last, the first');
  w.app.key(428);
  assert.strictEqual(w.played.id, two.id);
  assert.strictEqual(w.log.indexOf('exit'), -1, 'the keys no longer leave the app');
});

t('with the music off CH+ and CH- do nothing, and do not leave the app', function () {
  var w = world();
  w.app.start();
  w.starts();
  assert.strictEqual(w.app.key(427), true);
  assert.strictEqual(w.app.key(428), true);
  assert.strictEqual(w.settings.get('music'), 'off');
  assert.strictEqual(w.log.indexOf('exit'), -1);
  assert.strictEqual(w.played, undefined);
});

t('Near me asks the relay for the stations of the country of the TV; a TV that does not say its country has no such row', function () {
  var w = world({ country: 'CL' });
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'near');
  assert.deepStrictEqual(w.nearby.map(function (each) { return each.country; }), ['CL']);
  w.nearby[0].done([DIRECT]);
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.label; }), ['Jazz One', 'Recargar lista']);
  var nowhere = world();
  nowhere.app.start();
  nowhere.starts();
  nowhere.app.key(OK);
  choose(nowhere, 'music');
  assert.strictEqual(nowhere.screen.menu.rows.filter(function (row) { return row.id === 'near'; }).length, 0);
});

t('Down, with the menu closed, opens the Music page; Up shows the name of the place', function () {
  var w = world();
  w.app.start();
  w.starts();
  assert.strictEqual(w.app.key(DOWN), true);
  assert.strictEqual(w.screen.menu.title, 'Música');
  assert.strictEqual(w.screen.menu.rows[0].id, 'off');
  w.app.key(BACK);
  assert.strictEqual(w.screen.menu.title, 'Highdrift');
  assert.strictEqual(w.screen.menu.rows.filter(function (row) { return row.focused; })[0].id, 'music');
  w.app.key(BACK);
  assert.strictEqual(w.screen.menu, null);
  w.app.key(UP);
  assert.strictEqual(w.screen.menu, null, 'Up opens nothing');
});

t('the genre of the station goes to the screen with its name, while it loads and while it sounds', function () {
  var w = world();
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'genre-classical');
  w.genres[0].done([DIRECT]);
  w.app.key(OK);
  assert.strictEqual(w.screen.station, 'Jazz One · Cargando…');
  assert.strictEqual(w.screen.genre, 'Clásica', 'the genre of the list it was chosen from, in the language of the menu');
  w.radioEvents.started(DIRECT);
  assert.strictEqual(w.screen.station, 'Jazz One');
  assert.strictEqual(w.screen.genre, 'Clásica');
  w.settings.set('music', 'kexp');
  w.settings.set('place', true);
  w.app.key(BACK);
  w.radioEvents.started({ id: 'kexp', name: 'KEXP' });
  assert.strictEqual(w.screen.genre, null, 'a station of many genres says none');
});

t('a TV that says its country after the start has Near me from then on', function () {
  var w = world();
  w.app.located('BR');
  w.app.start();
  w.starts();
  w.app.located('');
  w.app.located('CL');
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'near');
  assert.deepStrictEqual(w.nearby.map(function (each) { return each.country; }), ['CL']);
});

var DONE = 65376, CANCEL = 65385;

function toSearch(w) {
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'search');
  choose(w, 'by-name');
}

t('a station is searched for by name: the letters go to the field and Done asks the relay', function () {
  var w = world();
  toSearch(w);
  assert.strictEqual(w.screen.menu.ask, true);
  assert.strictEqual(w.app.key(82), false, 'a letter is left to the field');
  assert.strictEqual(w.app.key(229), false);
  assert.strictEqual(w.app.key(DOWN), false, 'and so are the arrows: they move over the keyboard');
  assert.strictEqual(w.screen.menu.ask, true);
  w.typed = 'r';
  assert.strictEqual(w.app.key(DONE), false, 'one letter is no search: the field stays');
  assert.strictEqual(w.screen.menu.ask, true);
  w.typed = 'jazz one';
  assert.strictEqual(w.app.key(DONE), true);
  assert.deepStrictEqual(w.searches.map(function (each) { return [each.words, each.by]; }), [['jazz one', 'name']]);
  assert.strictEqual(w.screen.menu.ask, false);
  assert.strictEqual(w.screen.menu.title, 'jazz one');
  w.searches[0].done([DIRECT]);
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.label; }), ['Jazz One']);
  w.app.key(OK);
  assert.deepStrictEqual(w.played, DIRECT);
  assert.deepStrictEqual(w.counted, [DIRECT.id]);
});

t('Cancel and Back leave the search, and so does a field that lost the cursor', function () {
  var w = world();
  toSearch(w);
  w.typed = 'jazz';
  assert.strictEqual(w.app.key(CANCEL), true);
  assert.strictEqual(w.screen.menu.ask, false);
  assert.strictEqual(w.screen.menu.title, 'Buscar');
  w.app.key(OK);
  assert.strictEqual(w.screen.menu.ask, true);
  assert.strictEqual(w.app.key(BACK), true);
  assert.strictEqual(w.screen.menu.title, 'Buscar');
  w.app.key(OK);
  w.field.left();
  assert.strictEqual(w.screen.menu.ask, true, 'the key that ends the typing may come just after');
  w.advance(600);
  assert.strictEqual(w.screen.menu.ask, false);
  assert.strictEqual(w.screen.menu.title, 'Buscar');
  assert.strictEqual(w.searches.length, 0);
  w.app.key(OK);
  w.field.left();
  w.app.key(DONE);
  w.advance(600);
  assert.strictEqual(w.searches.length, 1, 'Done after the cursor left still searches');
  assert.strictEqual(w.screen.menu.title, 'jazz');
});

t('a name being typed keeps the menu open a minute from the last letter', function () {
  var w = world();
  toSearch(w);
  w.advance(50000);
  w.field.typed();
  w.advance(50000);
  assert.strictEqual(w.screen.menu.ask, true);
  w.advance(11000);
  assert.strictEqual(w.screen.menu, null);
});

t('the station of the directory chosen before plays at the start, and is counted once', function () {
  var w = world();
  w.settings.set('station', DIRECT);
  w.settings.set('music', DIRECT.id);
  w.app.start();
  w.starts();
  assert.deepStrictEqual(w.played, DIRECT);
  assert.deepStrictEqual(w.counted, [DIRECT.id]);
  w.app.key(PLAYPAUSE);
  w.app.key(PLAYPAUSE);
  assert.deepStrictEqual(w.counted, [DIRECT.id], 'a pause is not another listener');
});

t('a station whose address is not known leaves the music off', function () {
  var w = world();
  w.settings.set('music', DIRECT.id);
  w.app.start();
  w.starts();
  assert.deepStrictEqual(w.radio.filter(function (each) { return each !== 'stop'; }), []);
  assert.deepStrictEqual(w.counted, []);
});

t('a song that comes before the catalogue does not trip the app', function () {
  var w = world({ cached: null });
  w.settings.set('music', 'jazz');
  w.app.start();
  w.radioEvents.started(JAZZ);
  w.songs[0].done('S26 - Martini Bianco');
  assert.strictEqual(w.screen.station, 'Radio Swiss Jazz · S26 - Martini Bianco');
});

t('a station chosen during a pause is named and waits for the video, as the one before it does', function () {
  var two = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Jazz Two', url: 'http://stream.example/two' };
  var w = world();
  var before;
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'genre-jazz');
  w.genres[0].done([DIRECT, two]);
  w.app.key(OK);
  w.radioEvents.started(DIRECT);
  w.app.key(BACK);
  w.app.key(PLAYPAUSE);
  assert.strictEqual(w.radio[w.radio.length - 1], 'stop');
  before = w.radio.length;
  w.app.key(427);
  assert.strictEqual(w.settings.get('music'), two.id, 'the choice is kept');
  assert.deepStrictEqual(w.radio.slice(before).filter(function (each) { return each !== 'stop'; }), [], 'and nothing sounds over the still picture');
  assert.strictEqual(w.screen.station, 'Jazz Two', 'its name shows');
  assert.deepStrictEqual(w.counted, [DIRECT.id], 'the directory hears of a station when it starts');
  w.app.key(PLAYPAUSE);
  assert.strictEqual(w.radio[w.radio.length - 1], two.id);
  assert.deepStrictEqual(w.counted, [DIRECT.id, two.id]);
  w.app.key(PLAYPAUSE);
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'off');
  w.app.key(BACK);
  before = w.radio.length;
  w.app.key(PLAYPAUSE);
  assert.deepStrictEqual(w.radio.slice(before).filter(function (each) { return each !== 'stop'; }), [], 'music turned off in a pause stays off');
});

t('hidden before the catalogue came, the app asks for nothing and plays nothing until it is back', function () {
  var w = world({ cached: null });
  w.app.start();
  w.app.hidden();
  w.refreshes[0](new Error('offline'), null);
  w.advance(MINUTE);
  assert.strictEqual(w.refreshes.length, 1, 'no asking again while hidden');
  w.app.visible();
  assert.strictEqual(w.refreshes.length, 2, 'it asks when it is back');
  w.app.hidden();
  w.refreshes[1](null, catalog());
  assert.strictEqual(w.plays.length, 0, 'a catalogue that comes while hidden starts no video');
  assert.strictEqual(w.log.indexOf('saver off'), -1);
  w.app.visible();
  assert.strictEqual(w.plays.length, 1, 'and is there when the app is back');
  assert.strictEqual(w.refreshes.length, 2);
});

t('the clock is not drawn while the app is hidden, and is right when it is back', function () {
  var w = world();
  var shown;
  w.settings.set('clock', true);
  w.app.start();
  w.starts();
  shown = w.screen.clock;
  assert.ok(shown);
  w.app.hidden();
  w.advance(3 * MINUTE);
  assert.strictEqual(w.screen.clock, shown, 'no minute was drawn');
  w.app.visible();
  assert.notStrictEqual(w.screen.clock, shown);
});

t('the version is the same wherever it is written', function () {
  var fs = require('fs');
  var path = require('path');
  var widget = /<widget[^>]*\sversion="([^"]+)"/.exec(fs.readFileSync(path.join(__dirname, '../app/config.xml'), 'utf8'));
  assert.strictEqual(widget && widget[1], app.APP_VERSION, 'config.xml');
  assert.strictEqual(require('../package.json').version, app.APP_VERSION, 'package.json');
});

t('the right arrow keeps the station under it as a favourite while a list is open, and changes video when the menu is closed', function () {
  var two = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Jazz Two', url: 'http://stream.example/two' };
  var w = world();
  var plays;
  w.app.start();
  w.starts();
  w.app.key(OK);
  choose(w, 'music');
  choose(w, 'genre-jazz');
  w.genres[0].done([DIRECT, two]);
  plays = w.plays.length;
  assert.strictEqual(w.screen.menu.hint, '\u2192 \u2605 Favorita');
  w.app.key(DOWN);
  assert.strictEqual(w.app.key(RIGHT), true);
  assert.deepStrictEqual(w.settings.get('favourites'), [{ id: two.id, name: two.name, url: two.url, genre: 'jazz' }]);
  assert.deepStrictEqual(w.screen.menu.rows.map(function (row) { return row.value; }), [false, '\u2605', null], 'the star is drawn at once');
  assert.strictEqual(w.plays.length, plays, 'the video stays');
  assert.deepStrictEqual(w.radio, [], 'and no station starts');
  w.app.key(BACK);
  w.app.key(BACK);
  w.app.key(BACK);
  assert.strictEqual(w.screen.menu, null);
  w.app.key(RIGHT);
  assert.strictEqual(w.plays.length, plays + 1, 'with the menu closed the arrow is the next video');
});
