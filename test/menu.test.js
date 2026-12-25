var assert = require('assert');
var t = require('./t');
var createSettings = require('../app/js/settings').createSettings;
var createMenu = require('../app/js/menu').createMenu;
var texts = require('../app/js/texts');
var STATIONS = require('../app/js/radio').STATIONS;

function memoryStorage() {
  var items = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

var CATALOG = {
  format: 4,
  categories: [{ id: 'A', name: 'CatA', picture: 'https://sylvan.apple.com/Aerials/tok/snapshots/a.jpg' }, { id: 'B', name: 'CatB' },
    { id: 'C' }],
  videos: [],
  texts: { en: { CatA: 'Cities', CatB: 'Sea' }, es: { CatA: 'Ciudades' } }
};

// A menu with a fake clock and a record of what it asked the app to do.
function setup(language, country) {
  var settings = createSettings(memoryStorage(), language || 'es');
  var emitted = [];
  var timers = [];
  var asked = [];
  var searched = [];
  var nearby = [];
  var nearbyFresh = [];
  var spoken = [];
  var info = {
    stations: function (tag, done, fresh) { asked.push({ tag: tag, done: done, fresh: fresh }); },
    search: function (words, done, by) { searched.push({ words: words, done: done, by: by }); },
    near: country ? function (done, fresh) { nearby.push(done); nearbyFresh.push(fresh); } : null,
    speaking: function (language, done, fresh) { spoken.push({ language: language, done: done, fresh: fresh }); },
    appVersion: '0.2.0',
    serviceVersion: function () { return '0.1.0'; },
    qualityInUse: function () { return 'uhd'; },
    address: function (url) { return url.replace('https://sylvan.apple.com', 'http://relay'); },
    wait: function (ms, fn) {
      var timer = { ms: ms, fn: fn, cancelled: false };
      timers.push(timer);
      return function () { timer.cancelled = true; };
    }
  };
  var menu = createMenu(settings, CATALOG, info, function (what) { emitted.push(what); });
  return {
    settings: settings, menu: menu, emitted: emitted, info: info, asked: asked, searched: searched, nearby: nearby, nearbyFresh: nearbyFresh, spoken: spoken,
    // Runs the timers still waiting, as if their time had passed.
    elapse: function () {
      var due = timers.filter(function (timer) { return !timer.cancelled; });
      timers = [];
      due.forEach(function (timer) { timer.fn(); });
      return due.map(function (timer) { return timer.ms; });
    },
    ids: function () { return menu.view().rows.map(function (row) { return row.id; }); },
    focused: function () { return menu.view().rows.filter(function (row) { return row.focused; })[0]; },
    goTo: function (id) {
      var guard = 0;
      while (this.focused().id !== id) {
        menu.press('down');
        if (++guard > 60) throw new Error('no row ' + id);
      }
    }
  };
}

t('the rows come in the order of the design', function () {
  var s = setup();
  s.menu.open();
  assert.ok(s.menu.isOpen());
  assert.deepStrictEqual(s.ids(), ['next', 'categories', 'quality', 'clock', 'place', 'length', 'repeat', 'sleep', 'music', 'language', 'about', 'exit']);
  assert.strictEqual(s.focused().id, 'next', 'focus starts at the top');
});

t('up and down move the focus and wrap around', function () {
  var s = setup();
  s.menu.open();
  s.menu.press('up');
  assert.strictEqual(s.focused().id, 'exit');
  s.menu.press('down');
  assert.strictEqual(s.focused().id, 'next');
  s.menu.press('down');
  assert.strictEqual(s.focused().id, 'categories');
});

t('choosing cycles quality, clock, place and sleep', function () {
  var s = setup();
  s.menu.open();
  function choose(id) { s.goTo(id); s.menu.press('choose'); return s.focused().value; }
  assert.strictEqual(s.menu.view().rows[2].value, '4K');
  assert.strictEqual(choose('quality'), '1080p');
  assert.strictEqual(s.settings.get('quality'), 'hd');
  assert.strictEqual(choose('quality'), '1080p Light');
  assert.strictEqual(s.settings.get('quality'), 'light');
  assert.strictEqual(choose('quality'), '4K');
  assert.strictEqual(s.settings.get('quality'), 'auto');
  assert.strictEqual(choose('clock'), 'Encendido');
  assert.strictEqual(s.settings.get('clock'), true);
  assert.strictEqual(choose('place'), 'Siempre');
  assert.strictEqual(s.settings.get('place'), 'always');
  assert.strictEqual(choose('place'), 'No');
  assert.strictEqual(s.settings.get('place'), false);
  assert.strictEqual(choose('place'), 'Unos segundos');
  assert.strictEqual(s.settings.get('place'), true);
  assert.deepStrictEqual([choose('sleep'), choose('sleep'), choose('sleep'), choose('sleep')], ['30 min', '1 h', '2 h', 'Nunca']);
  assert.strictEqual(s.settings.get('sleep'), 0);
  assert.deepStrictEqual(s.emitted, ['quality', 'quality', 'quality', 'display', 'display', 'display', 'display', 'sleep', 'sleep', 'sleep', 'sleep']);
  assert.ok(s.menu.isOpen(), 'changing a value keeps the menu open');
});

t('Repeat video turns on and off, tells the app and keeps the menu open', function () {
  var s = setup();
  s.menu.open();
  s.goTo('repeat');
  assert.strictEqual(s.focused().label, 'Repetir video');
  assert.strictEqual(s.focused().value, 'Apagado');
  s.menu.press('choose');
  assert.strictEqual(s.focused().value, 'Encendido');
  assert.strictEqual(s.settings.get('repeat'), true);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('repeat'), false);
  assert.deepStrictEqual(s.emitted, ['repeat', 'repeat']);
  assert.ok(s.menu.isOpen());
});

t('next and exit tell the app and close the menu', function () {
  ['next', 'exit'].forEach(function (id) {
    var s = setup();
    s.menu.open();
    s.goTo(id);
    s.menu.press('choose');
    assert.deepStrictEqual(s.emitted, [id]);
    assert.ok(!s.menu.isOpen(), id + ' closes');
  });
});

t('categories marks several and unmarking all means all', function () {
  var s = setup();
  s.menu.open();
  s.goTo('categories');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Categorías');
  assert.deepStrictEqual(view.rows.map(function (row) { return [row.id, row.label, row.value]; }), [
    ['A', 'Ciudades', true], ['B', 'Sea', true], ['C', 'C', true]
  ], 'none chosen means all are shown marked; a name missing in Spanish comes in English, and one Apple never gave is the id');
  assert.deepStrictEqual(view.rows.map(function (row) { return row.picture; }), ['http://relay/Aerials/tok/snapshots/a.jpg', null, null],
    'each with the picture Apple gives for it, asked through the relay');
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('categories'), ['B', 'C']);
  s.menu.press('down');
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('categories'), ['C']);
  s.menu.press('down');
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('categories'), [], 'unmarking the last one means all');
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), [true, true, true]);
  s.menu.press('up');
  s.menu.press('choose');
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('categories'), [], 'marking every one again also means all');
  assert.deepStrictEqual(s.emitted, ['filter', 'filter', 'filter', 'filter', 'filter']);
});

t('Back leaves the submenu, then the menu', function () {
  var s = setup();
  s.menu.open();
  s.goTo('categories');
  s.menu.press('choose');
  s.menu.press('close');
  assert.ok(s.menu.isOpen());
  assert.strictEqual(s.focused().id, 'categories', 'back on the row it came from');
  s.menu.press('close');
  assert.ok(!s.menu.isOpen());
  assert.strictEqual(s.menu.view(), null);
  s.menu.open();
  assert.strictEqual(s.focused().id, 'next', 'opens again at the top of the main menu');
});

t('closes after 10 s without keys', function () {
  var s = setup();
  s.menu.open();
  s.menu.press('down');
  assert.deepStrictEqual(s.elapse(), [10000], 'each key restarts the wait');
  assert.ok(!s.menu.isOpen());
  assert.deepStrictEqual(s.emitted, ['closed']);
  s.menu.open();
  s.menu.close();
  assert.deepStrictEqual(s.elapse(), [], 'closing cancels the wait');
});

t('about shows app version, service version, quality in use, who made it and where to support it', function () {
  var s = setup();
  s.menu.open();
  s.goTo('about');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Acerca de');
  assert.deepStrictEqual(view.rows.map(function (row) { return [row.label, row.value]; }), [
    ['Versión de la app', '0.2.0'], ['Versión del servicio', '0.1.0'], ['Calidad en uso', '4K'],
    ['Creada por', 'maniac75'], ['Web', 'maniac75.com'], ['Apoya', 'ko-fi.com/maniac75']
  ]);
  s.info.serviceVersion = function () { return null; };
  s.info.qualityInUse = function () { return 'hd'; };
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), ['0.2.0', 'Sin servicio', '1080p', 'maniac75', 'maniac75.com', 'ko-fi.com/maniac75']);
  assert.strictEqual(view.picture, 'kofi-qr.png', 'a code to scan for the Ko-fi page');
  s.info.qualityInUse = function () { return 'light'; };
  assert.strictEqual(s.menu.view().rows[2].value, '1080p Light');
  s.info.platform = '10.0';
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.label, row.value]; })[3], ['Tizen', '10.0'], 'the TV\'s system, when the app could read it');
  s.info.platform = '';
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'about');
  assert.strictEqual(s.menu.view().picture, null, 'only About shows it');
});

t('about names the maker and where to support it in English too', function () {
  var s = setup('en');
  s.menu.open();
  s.goTo('about');
  s.menu.press('choose');
  assert.deepStrictEqual(s.menu.view().rows.slice(3).map(function (row) { return [row.label, row.value]; }), [
    ['Made by', 'maniac75'], ['Website', 'maniac75.com'], ['Support', 'ko-fi.com/maniac75']
  ]);
});

t('the menu speaks English when the app lacks the TV\'s language', function () {
  var s = setup('et');
  s.menu.open();
  assert.strictEqual(s.menu.view().rows[0].label, 'Next video');
  assert.strictEqual(s.menu.view().rows[2].value, '4K');
});

t('Language opens a page with every language, each with its own name, on the one in use', function () {
  var s = setup('en');
  s.menu.open();
  s.goTo('language');
  assert.strictEqual(s.focused().value, 'English');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().title, 'Language');
  assert.strictEqual(s.menu.view().total, 39);
  assert.deepStrictEqual([s.focused().id, s.focused().label, s.focused().value], ['en', 'English', true]);
  assert.strictEqual(s.menu.view().rows.filter(function (row) { return row.value; }).length, 1, 'one mark only');
  s.goTo('es');
  assert.strictEqual(s.focused().label, 'Español (Latinoamérica)');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('language'), 'es');
  assert.deepStrictEqual(s.emitted, ['language']);
  assert.strictEqual(s.menu.view().title, 'Highdrift', 'back on the main page');
  assert.deepStrictEqual([s.focused().id, s.focused().label, s.focused().value], ['language', 'Idioma', 'Español'],
    'in the new language, with the short name');
  s.menu.press('choose');
  assert.strictEqual(s.focused().id, 'es', 'the page opens on the language in use');
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'language');
  assert.strictEqual(s.settings.get('language'), 'es', 'Back changes nothing');
});

t('a long page shows thirteen rows around the focus and says when more are above or below', function () {
  var s = setup('en');
  s.menu.open();
  assert.deepStrictEqual([s.menu.view().rows.length, s.menu.view().above, s.menu.view().below], [12, false, false], 'the main page fits');
  s.goTo('language');
  s.menu.press('choose');
  var all = texts.LANGUAGES.map(function (language) { return language.id; });
  function shown() { return s.menu.view().rows.map(function (row) { return row.id; }); }
  assert.deepStrictEqual(shown(), all.slice(0, 13));
  assert.deepStrictEqual([s.menu.view().above, s.menu.view().below], [false, true]);
  for (var i = 0; i < 20; i++) s.menu.press('down');
  assert.strictEqual(s.focused().id, all[20]);
  assert.deepStrictEqual(shown(), all.slice(14, 27), 'the focus stays in the middle');
  assert.deepStrictEqual([s.menu.view().above, s.menu.view().below], [true, true]);
  for (var k = 0; k < 18; k++) s.menu.press('down');
  assert.strictEqual(s.focused().id, all[38]);
  assert.deepStrictEqual(shown(), all.slice(26));
  assert.deepStrictEqual([s.menu.view().above, s.menu.view().below], [true, false]);
  s.menu.press('down');
  assert.strictEqual(s.focused().id, 'en', 'and wraps around');
});

t('Arabic and Hebrew read from right to left', function () {
  ['ar', 'he'].forEach(function (language) {
    var s = setup(language);
    s.menu.open();
    assert.strictEqual(s.menu.view().rtl, true, language);
    assert.strictEqual(s.menu.view().rows[1].value, '‹', 'the arrow of Categories points the way the page reads');
  });
  var s = setup('es');
  s.menu.open();
  assert.strictEqual(s.menu.view().rtl, false);
  assert.strictEqual(s.menu.view().rows[1].value, '›');
});

t('the length of each video goes from whole to 10 minutes and back', function () {
  var s = setup();
  s.menu.open();
  s.goTo('length');
  assert.strictEqual(s.focused().label, 'Duración del video');
  assert.strictEqual(s.focused().value, 'Completo');
  function choose() { s.menu.press('choose'); return s.focused().value; }
  assert.deepStrictEqual([choose(), choose(), choose(), choose(), choose(), choose()],
    ['1 min', '2 min', '3 min', '5 min', '10 min', 'Completo']);
  assert.deepStrictEqual(s.emitted, ['length', 'length', 'length', 'length', 'length', 'length']);
});

t('Music opens a page with Off, the genres and, last, the stations of version 1.0', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  assert.strictEqual(s.focused().label, 'Música');
  assert.strictEqual(s.focused().value, 'Apagada');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Música');
  assert.strictEqual(view.total, 31);
  assert.deepStrictEqual(view.rows.map(function (row) { return row.label; }).slice(0, 13), ['Apagada', 'Buscar', 'Favoritas', 'Por idioma', 'Ambient', 'Chillout',
    'Lounge', 'Meditación', 'Jazz', 'Blues', 'Soul', 'Clásica', 'Pop']);
  s.goTo('genre-christmas');
  assert.strictEqual(s.focused().label, 'Navidad');
  s.goTo('earlier');
  assert.strictEqual(s.ids().pop(), 'earlier', 'they are not recommended: they are those the first version had');
  assert.strictEqual(s.focused().label, 'De la versión 1.0');
  s.goTo('off');
  assert.deepStrictEqual(view.rows.map(function (row) { return row.value; }).slice(0, 3), [true, '›', '›']);
  assert.strictEqual(s.focused().id, 'off');
  s.settings.set('language', 'ar');
  assert.strictEqual(s.menu.view().rows[1].value, '‹');
});

t('The page of version 1.0 lists its ten stations; choosing one saves it, tells the app and returns to the main page', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('earlier');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'De la versión 1.0');
  assert.deepStrictEqual(view.rows.map(function (row) { return row.label; }), STATIONS.map(function (station) { return station.name; }));
  s.goTo('jazz');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), 'jazz');
  assert.deepStrictEqual(s.emitted, ['music']);
  assert.ok(s.menu.isOpen());
  assert.strictEqual(s.focused().id, 'music');
  assert.strictEqual(s.focused().value, 'Radio Swiss Jazz');
  s.menu.press('choose');
  assert.strictEqual(s.focused().id, 'earlier', 'the page opens on the list last used');
  s.goTo('earlier');
  s.menu.press('choose');
  assert.strictEqual(s.focused().id, 'asp', 'and its list at its first station');
  s.goTo('jazz');
  assert.strictEqual(s.focused().value, true);
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'earlier', 'Back returns to the page of music');
  s.goTo('off');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), 'off');
  assert.strictEqual(s.focused().id, 'music');
});

t('the Music page keeps its order: off, Search, Favourites, then the lists, whatever plays and whatever is kept', function () {
  var s = setup('es', true);
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids().slice(0, 6), ['off', 'search', 'favourites', 'near', 'tongues', 'genre-ambient']);
  assert.strictEqual(s.focused().id, 'off');
  s.settings.set('music', 'jazz');
  s.settings.set('favourites', [{ id: 'jazz', name: 'Radio Swiss Jazz', url: STATIONS[5].url }]);
  assert.deepStrictEqual(s.ids().slice(0, 6), ['off', 'search', 'favourites', 'near', 'tongues', 'genre-ambient'], 'no row comes in or goes out');
  assert.strictEqual(s.menu.view().hint, null, 'nothing to mark on this page');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites').length, 1, 'and the right arrow does nothing here');
});

t('the right arrow makes the station under it a favourite, and takes it out; a star says which are', function () {
  var s = setup();
  openGenre(s, 'jazz');
  assert.strictEqual(s.menu.view().hint, null, 'no stations yet');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), [], 'a list that is loading has nothing to mark');
  s.asked[0].done([ONE, TWO]);
  assert.strictEqual(s.menu.view().hint, '\u2192 \u2605 Favorita');
  s.menu.press('down');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), [{ id: TWO.id, name: TWO.name, url: TWO.url, genre: 'jazz' }], 'with the genre of its list');
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), [false, '\u2605', null]);
  assert.strictEqual(s.focused().id, TWO.id, 'the list stays where it was');
  assert.strictEqual(s.settings.get('music'), 'off', 'and nothing starts to play');
  assert.deepStrictEqual(s.emitted, ['redraw']);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), TWO.id);
  openGenre(s, 'jazz');
  s.asked[1].done([ONE, TWO]);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), [false, '\u2605 \u2713', null],
    'the favourite that plays has both marks');
  s.menu.press('down');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), []);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), [false, true, null]);
  s.menu.press('down');
  assert.strictEqual(s.focused().id, 'reload');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), [], 'the row that reloads is not a station');
});

t('Favourites is always there: it lists them, offers the station that plays, and a favourite taken out stays in sight until the page is left', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('favourites');
  assert.strictEqual(s.focused().label, 'Favoritas');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().title, 'Favoritas');
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label]; }), [['none', 'No hay radios disponibles']]);
  assert.strictEqual(s.menu.view().hint, '\u2192 \u2605 Favorita', 'the way to keep one is said, even with none');
  s.menu.press('choose');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), []);
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'favourites');
  s.settings.set('music', 'jazz');
  s.menu.press('choose');
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label, row.value]; }), [['add', '+ Radio Swiss Jazz', null]]);
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), [], 'the row that adds is chosen, not marked');
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('favourites'), [{ id: 'jazz', name: 'Radio Swiss Jazz', url: STATIONS[5].url, genre: 'jazz' }]);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label, row.value]; }), [['jazz', 'Radio Swiss Jazz', '\u2605 \u2713']]);
  assert.deepStrictEqual(s.emitted, [], 'the music goes on as it was');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), []);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.value]; }), [['jazz', true]], 'still there, without its star');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites').length, 1, 'a slip is undone with the same key');
  s.menu.press('mark');
  s.menu.press('close');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids(), ['add'], 'gone once the page was left');
});

t('fifty favourites are kept and no more: the page says so, and one of the fifty can still be taken out', function () {
  var s = setup();
  var many = [];
  var i;
  for (i = 0; i < 50; i++) {
    many.push({ id: 'rb-' + ('00000000' + i).slice(-8) + '-2222-3333-4444-555555555555', name: 'Station ' + i, url: 'http://stream.example/' + i });
  }
  s.settings.set('favourites', many);
  openGenre(s, 'jazz');
  s.asked[0].done([ONE, many[7]]);
  assert.strictEqual(s.menu.view().hint, '\u2605 50/50', 'full, in place of the way to add');
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), many, 'nothing is added and nothing is lost');
  s.menu.press('down');
  assert.strictEqual(s.focused().value, '\u2605');
  s.menu.press('mark');
  assert.strictEqual(s.settings.get('favourites').length, 49);
  assert.strictEqual(s.menu.view().hint, '\u2192 \u2605 Favorita', 'and there is room again');
  s.menu.press('up');
  s.menu.press('mark');
  assert.strictEqual(s.settings.get('favourites').length, 50);
});

var ONE = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Jazz One', url: 'http://stream.example/1' };
var TWO = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Jazz Two', url: 'http://stream.example/2' };

function openGenre(s, id) {
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('genre-' + id);
  s.menu.press('choose');
}

t('a genre asks for its stations, says it is loading and lists them when they come', function () {
  var s = setup();
  openGenre(s, 'jazz');
  assert.deepStrictEqual(s.asked.map(function (each) { return each.tag; }), ['jazz']);
  assert.strictEqual(s.menu.view().title, 'Jazz');
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label, row.value]; }), [['loading', 'Cargando…', null]]);
  s.menu.press('choose');
  assert.deepStrictEqual(s.emitted, [], 'there is nothing to choose yet');
  s.asked[0].done([ONE, TWO]);
  assert.deepStrictEqual(s.emitted, ['redraw']);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label, row.value]; }),
    [[ONE.id, 'Jazz One', false], [TWO.id, 'Jazz Two', false], ['reload', 'Recargar lista', null]]);
  s.menu.press('down');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), TWO.id);
  assert.deepStrictEqual(s.settings.get('station'), { id: TWO.id, name: TWO.name, url: TWO.url, genre: 'jazz' }, 'with the genre it was listed under');
  assert.deepStrictEqual(s.emitted, ['redraw', 'music']);
  assert.strictEqual(s.focused().id, 'music');
  assert.strictEqual(s.focused().value, 'Jazz Two');
  s.menu.press('choose');
  assert.strictEqual(s.focused().id, 'genre-jazz', 'the page of music opens on the list last used');
  s.menu.press('choose');
  assert.strictEqual(s.asked.length, 2, 'each visit asks: the relay keeps the list');
  s.asked[1].done([ONE, TWO]);
  assert.strictEqual(s.focused().id, ONE.id, 'the list opens at its first station, wherever the one playing is');
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), [false, true, null], 'which is marked');
});

t('a station whose address is too long for the TV to keep is not chosen: the music goes on as it was', function () {
  var s = setup();
  var long = { id: 'rb-33333333-2222-3333-4444-555555555555', name: 'Long', url: 'http://stream.example/live?token=' + new Array(520).join('k') };
  openGenre(s, 'jazz');
  s.asked[0].done([ONE, long]);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), ONE.id);
  openGenre(s, 'rock');
  s.asked[1].done([long, TWO]);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), ONE.id, 'the station that played is still the one chosen');
  assert.deepStrictEqual(s.settings.get('station'), { id: ONE.id, name: ONE.name, url: ONE.url, genre: 'jazz' }, 'and still known');
  assert.deepStrictEqual(s.settings.get('around').map(function (each) { return each.id; }), [ONE.id], 'with the list it came from');
  assert.deepStrictEqual(s.emitted, ['redraw', 'music', 'redraw'], 'the app is not told of a change');
  assert.strictEqual(s.menu.view().title, 'Rock', 'the list stays open');
});

t('a genre with no answer says so, and Back returns to the genres', function () {
  var s = setup();
  openGenre(s, 'classical');
  assert.strictEqual(s.menu.view().title, 'Clásica');
  s.asked[0].done(null);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label]; }), [['none', 'No hay radios disponibles'], ['reload', 'Recargar lista']]);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), 'off');
  s.menu.press('close');
  assert.strictEqual(s.menu.view().title, 'Música');
  assert.strictEqual(s.focused().id, 'genre-classical');
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'music');
  openGenre(s, 'rock');
  s.asked[1].done([]);
  assert.deepStrictEqual(s.ids(), ['none', 'reload']);
});

t('stations that come after their page was left are not shown', function () {
  var s = setup();
  openGenre(s, 'jazz');
  s.menu.press('close');
  s.goTo('genre-rock');
  s.menu.press('choose');
  s.asked[0].done([ONE]);
  assert.deepStrictEqual(s.ids(), ['loading'], 'those were jazz');
  assert.deepStrictEqual(s.emitted, []);
  s.asked[1].done([TWO]);
  assert.deepStrictEqual(s.ids(), [TWO.id, 'reload']);
  s.menu.close();
  openGenre(s, 'pop');
  s.menu.close();
  s.asked[2].done([ONE]);
  assert.deepStrictEqual(s.emitted, ['redraw'], 'a closed menu is not drawn');
});

t('the menu stays open while a list is read, and ten seconds more once it came', function () {
  var s = setup();
  openGenre(s, 'jazz');
  s.elapse();
  s.elapse();
  assert.ok(s.menu.isOpen(), 'the stations are being asked one by one: the viewer is waiting for them');
  assert.deepStrictEqual(s.emitted, []);
  s.asked[0].done([ONE]);
  assert.deepStrictEqual(s.elapse(), [10000]);
  assert.ok(!s.menu.isOpen());
  assert.deepStrictEqual(s.emitted, ['redraw', 'closed']);
});

t('a favourite of the directory plays from the favourites, with its address', function () {
  var s = setup();
  s.settings.set('favourites', [ONE]);
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids().slice(0, 5), ['off', 'search', 'favourites', 'tongues', 'genre-ambient']);
  s.goTo('favourites');
  s.menu.press('choose');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), ONE.id);
  assert.deepStrictEqual(s.settings.get('station'), ONE);
  assert.strictEqual(s.focused().value, 'Jazz One');
});

t('a station that is no longer known reads as music off', function () {
  var s = setup();
  s.settings.set('music', ONE.id);
  s.menu.open();
  s.goTo('music');
  assert.strictEqual(s.focused().value, 'Apagada');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids().slice(0, 5), ['off', 'search', 'favourites', 'tongues', 'genre-ambient']);
});

t('Back on the music page changes nothing and returns to Music', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.menu.press('down');
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'music');
  assert.strictEqual(s.settings.get('music'), 'off');
  assert.deepStrictEqual(s.emitted, []);
});

// ── Searching for a station by name ──

function toSearch(s) {
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('search');
  s.menu.press('choose');
  s.goTo('by-name');
  s.menu.press('choose');
}

t('with the country of the TV known, Music has Near me after the favourites: the stations of that country', function () {
  var s = setup('es', true);
  var found = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Radio de Acá', url: 'http://stream.example/here' };
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().total, 32);
  assert.deepStrictEqual(s.ids().slice(0, 6), ['off', 'search', 'favourites', 'near', 'tongues', 'genre-ambient']);
  s.goTo('near');
  assert.strictEqual(s.focused().label, 'Cerca de mí');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().title, 'Cerca de mí');
  assert.deepStrictEqual(s.ids(), ['loading']);
  assert.strictEqual(s.nearby.length, 1);
  assert.deepStrictEqual(s.asked, [], 'no genre is asked for');
  s.nearby[0]([found]);
  assert.deepStrictEqual(s.emitted, ['redraw']);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.label; }), ['Radio de Acá', 'Recargar lista']);
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('station'), found);
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('near');
  s.menu.press('choose');
  s.nearby[1](null);
  assert.deepStrictEqual(s.ids(), ['none', 'reload']);
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'near', 'Back returns to the row it came from');
});

t('the Music page can be opened straight away, on the row of the list last used', function () {
  var s = setup('es', true);
  var found = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Jazz One', url: 'http://stream.example/jazz' };
  s.menu.openMusic();
  assert.strictEqual(s.menu.isOpen(), true);
  assert.strictEqual(s.menu.view().title, 'Música');
  assert.strictEqual(s.focused().id, 'off');
  assert.strictEqual(s.elapse().length, 1);
  assert.strictEqual(s.menu.isOpen(), false, 'it closes by itself like the menu opened with OK');
  s.menu.openMusic();
  s.goTo('genre-jazz');
  s.menu.press('choose');
  s.asked[0].done([found]);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), found.id);
  assert.strictEqual(s.menu.view().title, 'Highdrift');
  assert.strictEqual(s.focused().id, 'music', 'the main page is left on Music');
  s.menu.close();
  s.menu.openMusic();
  assert.strictEqual(s.focused().id, 'genre-jazz', 'the row of the list last used');
  s.menu.press('choose');
  s.asked[1].done([found]);
  assert.strictEqual(s.focused().label, 'Jazz One');
  s.menu.press('close');
  s.menu.press('close');
  assert.strictEqual(s.menu.view().title, 'Highdrift');
  assert.strictEqual(s.focused().id, 'music');
  s.menu.close();
  s.menu.open();
  assert.strictEqual(s.focused().id, 'next', 'OK still opens the menu at its top');
});

t('a station of Near me or of a search keeps the genre the relay gave it, and a favourite keeps its own', function () {
  var s = setup('es', true);
  var rock = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Rock de Acá', url: 'http://stream.example/rock', genre: 'rock' };
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('near');
  s.menu.press('choose');
  s.nearby[0]([rock]);
  s.menu.press('mark');
  assert.deepStrictEqual(s.settings.get('favourites'), [rock]);
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('station'), rock);
});

t('choosing a station remembers the list it was chosen from, each station with its genre', function () {
  var s = setup('es', true);
  var rock = { id: 'rb-33333333-2222-3333-4444-555555555555', name: 'Rock de Acá', url: 'http://stream.example/3', genre: 'rock' };
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('genre-jazz');
  s.menu.press('choose');
  s.asked[0].done([ONE, TWO]);
  s.goTo(TWO.id);
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('around'), [{ id: ONE.id, name: ONE.name, url: ONE.url, genre: 'jazz' },
    { id: TWO.id, name: TWO.name, url: TWO.url, genre: 'jazz' }]);
  s.menu.press('choose');
  s.goTo('near');
  s.menu.press('choose');
  s.nearby[0]([ONE, rock]);
  s.goTo(rock.id);
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('around'), [ONE, rock], 'outside a genre, with the genre the relay said');
  s.menu.press('choose');
  s.goTo('earlier');
  s.menu.press('choose');
  s.goTo('jazz');
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('around').map(function (each) { return each.id; }), STATIONS.map(function (each) { return each.id; }));
});

t('the list of a genre ends with Reload list: it says loading and asks for the list anew', function () {
  var s = setup();
  var one = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Uno', url: 'http://stream.example/1' };
  var two = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Dos', url: 'http://stream.example/2' };
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('genre-rock');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids(), ['loading'], 'nothing to reload while it loads');
  assert.ok(!s.asked[0].fresh);
  s.asked[0].done([one]);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label]; }), [[one.id, 'Uno'], ['reload', 'Recargar lista']]);
  assert.strictEqual(s.focused().id, one.id);
  s.menu.press('up');
  assert.strictEqual(s.focused().id, 'reload', 'one step up from the first station');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids(), ['loading']);
  assert.strictEqual(s.menu.view().title, 'Rock');
  assert.deepStrictEqual([s.asked.length, s.asked[1].tag, s.asked[1].fresh], [2, 'rock', true]);
  s.asked[1].done([two, one]);
  assert.deepStrictEqual(s.ids(), [two.id, one.id, 'reload']);
  assert.strictEqual(s.focused().id, two.id);
  s.goTo('reload');
  s.menu.press('choose');
  s.asked[2].done(null);
  assert.deepStrictEqual(s.ids(), ['none', 'reload'], 'a list that did not come can be asked for again');
  assert.strictEqual(s.settings.get('music'), 'off', 'Reload is no station');
});

t('Near me can be reloaded too; the favourites, the stations of 1.0 and what a search found cannot', function () {
  var s = setup('es', true);
  var one = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Uno', url: 'http://stream.example/1' };
  s.settings.set('favourites', [one]);
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('near');
  s.menu.press('choose');
  s.nearby[0]([one]);
  assert.deepStrictEqual(s.ids(), [one.id, 'reload']);
  s.goTo('reload');
  s.menu.press('choose');
  assert.deepStrictEqual(s.nearbyFresh, [undefined, true]);
  s.nearby[1]([one]);
  s.menu.press('close');
  ['favourites', 'earlier'].forEach(function (id) {
    s.goTo(id);
    s.menu.press('choose');
    assert.strictEqual(s.ids().indexOf('reload'), -1, id);
    s.menu.press('close');
  });
  s.goTo('search');
  s.menu.press('choose');
  s.menu.press('choose');
  s.menu.answer('uno');
  s.searched[0].done([one]);
  assert.deepStrictEqual(s.ids(), [one.id]);
});

t('Music has By language: the languages, that of the menu first, and the most listened stations of the one chosen', function () {
  var s = setup('es', true);
  var found = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Radio en Español', url: 'http://stream.example/es' };
  var other = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Otra Radio', url: 'http://stream.example/otra' };
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids().slice(0, 6), ['off', 'search', 'favourites', 'near', 'tongues', 'genre-ambient']);
  s.goTo('tongues');
  assert.strictEqual(s.focused().label, 'Por idioma');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Por idioma');
  assert.strictEqual(view.total, 32, 'each language once, whatever its regions');
  assert.deepStrictEqual(view.rows.slice(0, 4).map(function (row) { return [row.id, row.label]; }),
    [['tongue-es', 'Español'], ['tongue-en', 'English'], ['tongue-pt', 'Português'], ['tongue-fr', 'Français']],
    'the language of the menu first; no region in a name');
  assert.strictEqual(s.focused().id, 'tongue-es');
  s.menu.press('up');
  assert.deepStrictEqual([s.focused().id, s.focused().label], ['tongue-zh', '中文']);
  s.menu.press('down');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().title, 'Español');
  assert.deepStrictEqual(s.ids(), ['loading']);
  assert.deepStrictEqual(s.spoken.map(function (each) { return [each.language, each.fresh]; }), [['es', undefined]]);
  assert.deepStrictEqual(s.asked, [], 'no genre is asked for');
  s.spoken[0].done([found, other]);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.label; }), ['Radio en Español', 'Otra Radio', 'Recargar lista']);
  s.goTo('reload');
  s.menu.press('choose');
  assert.deepStrictEqual(s.spoken.map(function (each) { return [each.language, each.fresh]; }), [['es', undefined], ['es', true]]);
  s.spoken[1].done([found, other]);
  s.menu.press('close');
  assert.strictEqual(s.menu.view().title, 'Por idioma', 'Back returns to the languages');
  assert.strictEqual(s.focused().id, 'tongue-es');
  s.menu.press('down');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().title, 'English');
  assert.strictEqual(s.spoken[2].language, 'en');
  s.spoken[2].done([other]);
  s.menu.press('choose');
  assert.deepStrictEqual(s.settings.get('station'), other);
  assert.deepStrictEqual(s.settings.get('around'), [other], 'CH+ and CH- go along the list of the language');
  s.menu.openMusic();
  assert.strictEqual(s.focused().id, 'tongues', 'Music opens on the row of the list last used');
  s.menu.press('choose');
  assert.strictEqual(s.focused().id, 'tongue-es');
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'tongues', 'Back from the languages returns to their row');
});

t('the languages of By language follow the language of the menu', function () {
  var s = setup('pt-PT');
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids().slice(0, 5), ['off', 'search', 'favourites', 'tongues', 'genre-ambient'], 'with no country, after the favourites');
  s.goTo('tongues');
  assert.strictEqual(s.focused().label, 'Por idioma');
  s.menu.press('choose');
  assert.deepStrictEqual(s.menu.view().rows.slice(0, 3).map(function (row) { return row.id; }), ['tongue-pt', 'tongue-en', 'tongue-es']);
  s.menu.press('choose');
  assert.strictEqual(s.spoken[0].language, 'pt');
  assert.strictEqual(s.menu.view().title, 'Português');
});

t('without the country of the TV there is no Near me', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  assert.strictEqual(s.ids().indexOf('near'), -1);
});

t('Search asks for a name on a page of its own, and lists the stations found under that name', function () {
  var s = setup();
  var found = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Rock FM', url: 'http://stream.example/rock' };
  s.menu.open();
  assert.strictEqual(s.menu.typing(), false);
  toSearch(s);
  assert.strictEqual(s.menu.typing(), true);
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Por nombre');
  assert.strictEqual(view.ask, true);
  assert.deepStrictEqual(view.rows, []);
  s.menu.press('down');
  s.menu.press('choose');
  assert.strictEqual(s.menu.typing(), true, 'the keys of the menu do nothing here');
  s.menu.answer('  rock   fm ');
  assert.strictEqual(s.menu.typing(), false);
  assert.deepStrictEqual(s.searched.map(function (each) { return each.words; }), ['rock fm']);
  assert.strictEqual(s.menu.view().title, 'rock fm');
  assert.strictEqual(s.menu.view().ask, false);
  assert.deepStrictEqual(s.ids(), ['loading']);
  s.searched[0].done([found]);
  assert.deepStrictEqual(s.emitted, ['redraw']);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.label; }), ['Rock FM']);
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), found.id);
  assert.deepStrictEqual(s.settings.get('station'), found);
  assert.deepStrictEqual(s.emitted, ['redraw', 'music']);
});

t('Search offers two ways, by name and by tag: each has its own field and asks only its own', function () {
  var s = setup();
  var one = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Hard', url: 'http://stream.example/1', genre: 'rock' };
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('search');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Buscar');
  assert.strictEqual(s.menu.typing(), false);
  assert.deepStrictEqual(view.rows.map(function (row) { return [row.id, row.label]; }), [['by-name', 'Por nombre'], ['by-tag', 'Por etiqueta']]);
  s.goTo('by-tag');
  s.menu.press('choose');
  assert.strictEqual(s.menu.typing(), true);
  assert.strictEqual(s.menu.view().title, 'Por etiqueta', 'the field says what is looked for');
  s.menu.answer('rock');
  assert.deepStrictEqual(s.searched.map(function (each) { return [each.words, each.by]; }), [['rock', 'tag']]);
  s.searched[0].done([one]);
  assert.deepStrictEqual(s.ids(), [one.id]);
  s.menu.press('close');
  assert.strictEqual(s.menu.view().title, 'Buscar', 'Back returns to the two ways');
  s.goTo('by-name');
  s.menu.press('choose');
  assert.strictEqual(s.menu.view().title, 'Por nombre');
  s.menu.answer('rock');
  assert.deepStrictEqual([s.searched[1].words, s.searched[1].by], ['rock', 'name']);
});

t('what was searched for and found is kept under the two ways, the last first; choosing one searches again', function () {
  var s = setup();
  var one = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Hard', url: 'http://stream.example/1' };
  function search(way, words, found) {
    s.goTo(way);
    s.menu.press('choose');
    s.menu.answer(words);
    s.searched[s.searched.length - 1].done(found);
    s.menu.press('close');
  }
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('search');
  s.menu.press('choose');
  search('by-tag', 'rock', [one]);
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return [row.id, row.label, row.value]; }), [
    ['by-name', 'Por nombre', null], ['by-tag', 'Por etiqueta', null], ['past-0', 'rock', 'Por etiqueta'], ['clear', 'Borrar historial', null]]);
  assert.strictEqual(s.focused().id, 'past-0', 'Back returns to the search just made');
  search('by-name', 'zzzz', null);
  search('by-name', 'yyyy', []);
  assert.deepStrictEqual(s.settings.get('searches'), [{ words: 'rock', by: 'tag' }], 'one that found nothing is not kept');
  search('by-name', 'Radio Uno', [one]);
  search('by-name', 'rock', [one]);
  assert.deepStrictEqual(s.settings.get('searches'), [{ words: 'rock', by: 'name' }, { words: 'Radio Uno', by: 'name' }, { words: 'rock', by: 'tag' }]);
  search('by-tag', 'ROCK', [one]);
  assert.deepStrictEqual(s.settings.get('searches'), [{ words: 'ROCK', by: 'tag' }, { words: 'rock', by: 'name' }, { words: 'Radio Uno', by: 'name' }],
    'the same search again goes first, once');
  var asked = s.searched.length;
  s.goTo('past-2');
  s.menu.press('choose');
  assert.strictEqual(s.menu.typing(), false, 'nothing to type');
  assert.strictEqual(s.menu.view().title, 'Radio Uno');
  assert.deepStrictEqual([s.searched[asked].words, s.searched[asked].by], ['Radio Uno', 'name']);
  s.searched[asked].done([one]);
  s.menu.press('close');
  assert.strictEqual(s.focused().label, 'Radio Uno');
  assert.strictEqual(s.focused().id, 'past-0');
  s.goTo('clear');
  s.menu.press('choose');
  assert.deepStrictEqual(s.ids(), ['by-name', 'by-tag']);
  assert.strictEqual(s.focused().id, 'by-name');
  assert.deepStrictEqual(s.settings.get('searches'), []);
});

t('a search with nothing found says so, and Back returns to Search and then to Music', function () {
  var s = setup();
  toSearch(s);
  s.menu.answer('zzzz');
  s.searched[0].done(null);
  assert.deepStrictEqual(s.ids(), ['none']);
  s.menu.press('close');
  assert.strictEqual(s.menu.view().title, 'Buscar');
  assert.strictEqual(s.focused().id, 'by-name');
  s.menu.press('close');
  assert.strictEqual(s.menu.view().title, 'Música');
  assert.strictEqual(s.focused().id, 'search');
});

t('leaving the field, or one letter alone, returns to the two ways without asking anybody', function () {
  var s = setup();
  toSearch(s);
  s.menu.answer(null);
  assert.strictEqual(s.menu.typing(), false);
  assert.strictEqual(s.focused().id, 'by-name');
  s.menu.press('choose');
  s.menu.answer(' a ');
  assert.strictEqual(s.focused().id, 'by-name');
  s.menu.press('choose');
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'by-name', 'Back leaves the field too');
  assert.strictEqual(s.searched.length, 0);
  s.menu.answer('rock');
  assert.strictEqual(s.searched.length, 0, 'an answer nobody asked for is not taken');
});

t('the menu waits a minute for a name, from the last letter, and then closes', function () {
  var s = setup();
  toSearch(s);
  s.menu.touch();
  assert.deepStrictEqual(s.elapse(), [60000]);
  assert.strictEqual(s.menu.isOpen(), false);
  assert.strictEqual(s.menu.typing(), false);
  assert.deepStrictEqual(s.emitted, ['closed']);
  s.menu.touch();
  assert.deepStrictEqual(s.elapse(), [], 'a closed menu waits for nothing');
});
