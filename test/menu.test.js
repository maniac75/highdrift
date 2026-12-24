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
function setup(language) {
  var settings = createSettings(memoryStorage(), language || 'es');
  var emitted = [];
  var timers = [];
  var info = {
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
    settings: settings, menu: menu, emitted: emitted, info: info,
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

t('Music opens a page with Off and the ten stations', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  assert.strictEqual(s.focused().label, 'Música');
  assert.strictEqual(s.focused().value, 'Apagada');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Música');
  assert.deepStrictEqual(view.rows.map(function (row) { return row.label; }), ['Apagada'].concat(
    STATIONS.map(function (station) { return station.name; })));
  assert.deepStrictEqual(view.rows.filter(function (row) { return row.value; }).map(function (row) { return row.id; }), ['off']);
});

t('choosing a station saves it, tells the app and returns to the main page', function () {
  var s = setup();
  s.menu.open();
  s.goTo('music');
  s.menu.press('choose');
  s.goTo('jazz');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), 'jazz');
  assert.deepStrictEqual(s.emitted, ['music']);
  assert.ok(s.menu.isOpen());
  assert.strictEqual(s.focused().id, 'music');
  assert.strictEqual(s.focused().value, 'Radio Swiss Jazz');
  s.menu.press('choose');
  assert.strictEqual(s.focused().id, 'jazz', 'the page opens on the chosen station');
  assert.strictEqual(s.focused().value, true);
  s.goTo('off');
  s.menu.press('choose');
  assert.strictEqual(s.settings.get('music'), 'off');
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
