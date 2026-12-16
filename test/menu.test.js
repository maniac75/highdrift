var assert = require('assert');
var t = require('./t');
var createSettings = require('../app/js/settings').createSettings;
var createMenu = require('../app/js/menu').createMenu;
var texts = require('../app/js/texts');

function memoryStorage() {
  var items = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

var CATALOG = {
  format: 1,
  categories: [{ id: 'A', en: 'Cities', es: 'Ciudades' }, { id: 'B', en: 'Sea', es: 'Mar' }, { id: 'C', en: 'Space', es: 'Espacio' }],
  videos: []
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
        if (++guard > 30) throw new Error('no row ' + id);
      }
    }
  };
}

t('the rows come in the order of the design', function () {
  var s = setup();
  s.menu.open();
  assert.ok(s.menu.isOpen());
  assert.deepStrictEqual(s.ids(), ['next', 'hide', 'categories', 'quality', 'clock', 'place', 'sleep', 'language', 'about', 'exit']);
  assert.strictEqual(s.focused().id, 'next', 'focus starts at the top');
});

t('showHidden only appears with hidden videos, with their count', function () {
  var s = setup();
  s.settings.set('hidden', ['X', 'Y', 'Z']);
  s.menu.open();
  assert.deepStrictEqual(s.ids(), ['next', 'hide', 'categories', 'quality', 'clock', 'place', 'sleep', 'language', 'showHidden', 'about', 'exit']);
  var row = s.menu.view().rows[8];
  assert.strictEqual(row.label, 'Mostrar ocultos (3)');
  s.goTo('showHidden');
  s.menu.press('choose');
  assert.deepStrictEqual(s.emitted, ['showHidden']);
  s.settings.set('hidden', []);
  assert.ok(s.ids().indexOf('showHidden') < 0);
  assert.strictEqual(s.focused().id, 'about', 'the focus stays on a row that exists');
});

t('up and down move the focus and wrap around', function () {
  var s = setup();
  s.menu.open();
  s.menu.press('up');
  assert.strictEqual(s.focused().id, 'exit');
  s.menu.press('down');
  assert.strictEqual(s.focused().id, 'next');
  s.menu.press('down');
  assert.strictEqual(s.focused().id, 'hide');
});

t('choosing cycles quality, clock, place, sleep and language', function () {
  var s = setup();
  s.menu.open();
  function choose(id) { s.goTo(id); s.menu.press('choose'); return s.focused().value; }
  assert.strictEqual(s.menu.view().rows[3].value, 'Automática');
  assert.strictEqual(choose('quality'), 'Normal');
  assert.strictEqual(s.settings.get('quality'), 'hd');
  assert.strictEqual(choose('quality'), 'Automática');
  assert.strictEqual(choose('clock'), 'Encendido');
  assert.strictEqual(s.settings.get('clock'), true);
  assert.strictEqual(choose('place'), 'No');
  assert.strictEqual(s.settings.get('place'), false);
  assert.deepStrictEqual([choose('sleep'), choose('sleep'), choose('sleep'), choose('sleep')], ['30 min', '1 h', '2 h', 'Nunca']);
  assert.strictEqual(s.settings.get('sleep'), 0);
  assert.strictEqual(choose('language'), 'English');
  assert.strictEqual(s.settings.get('language'), 'en');
  assert.strictEqual(s.focused().label, 'Language', 'the menu changes language at once');
  assert.deepStrictEqual(s.emitted, ['quality', 'quality', 'display', 'display', 'sleep', 'sleep', 'sleep', 'sleep', 'display']);
  assert.ok(s.menu.isOpen(), 'changing a value keeps the menu open');
});

t('next, hide and exit tell the app and close the menu', function () {
  ['next', 'hide', 'exit'].forEach(function (id) {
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
    ['A', 'Ciudades', true], ['B', 'Mar', true], ['C', 'Espacio', true]
  ], 'none chosen means all are shown marked');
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

t('about shows app version, service version and quality in use', function () {
  var s = setup();
  s.menu.open();
  s.goTo('about');
  s.menu.press('choose');
  var view = s.menu.view();
  assert.strictEqual(view.title, 'Acerca de');
  assert.deepStrictEqual(view.rows.map(function (row) { return [row.label, row.value]; }), [
    ['Versión de la app', '0.2.0'], ['Versión del servicio', '0.1.0'], ['Calidad en uso', '4K']
  ]);
  s.info.serviceVersion = function () { return null; };
  s.info.qualityInUse = function () { return 'hd'; };
  assert.deepStrictEqual(s.menu.view().rows.map(function (row) { return row.value; }), ['0.2.0', 'Sin servicio', '1080p']);
  s.menu.press('close');
  assert.strictEqual(s.focused().id, 'about');
});

t('the menu speaks English when the TV is not in Spanish', function () {
  var s = setup('fr');
  s.menu.open();
  assert.strictEqual(s.menu.view().rows[0].label, 'Next video');
  assert.strictEqual(s.menu.view().rows[3].value, 'Automatic');
});

t('every text exists in en and es', function () {
  var en = Object.keys(texts.TEXTS.en).sort();
  var es = Object.keys(texts.TEXTS.es).sort();
  assert.deepStrictEqual(es, en);
  en.forEach(function (key) {
    assert.ok(texts.text('en', key) && texts.text('es', key), key);
  });
  assert.strictEqual(texts.text('fr', 'next'), texts.text('en', 'next'), 'another language falls back to English');
});
