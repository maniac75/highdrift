var assert = require('assert');
var t = require('./t');
var screen = require('../app/js/screen');

// Just enough of a page for the screen: elements with text, classes and children.
function fakeDocument() {
  var byId = {};
  function element(tag) {
    return {
      tagName: tag, className: '', textContent: '', style: {}, children: [],
      appendChild: function (child) { this.children.push(child); return child; },
      removeChild: function (child) { this.children.splice(this.children.indexOf(child), 1); },
      get firstChild() { return this.children[0] || null; }
    };
  }
  ['splash', 'place', 'clock', 'menu', 'offline', 'shade', 'station'].forEach(function (id) { byId[id] = element('div'); });
  return {
    byId: byId,
    getElementById: function (id) { return byId[id] || null; },
    createElement: element
  };
}

function waits() {
  var list = [];
  var wait = function (ms, fn) {
    var timer = { ms: ms, fn: fn, cancelled: false };
    list.push(timer);
    return function () { timer.cancelled = true; };
  };
  wait.run = function () {
    var due = list.filter(function (timer) { return !timer.cancelled; });
    list = [];
    due.forEach(function (timer) { timer.fn(); });
    return due.map(function (timer) { return timer.ms; });
  };
  return wait;
}

t('clockText at midnight, noon and 21:47 in both languages', function () {
  function at(h, m) { return new Date(2026, 11, 16, h, m, 0); }
  assert.strictEqual(screen.clockText(at(0, 0), 'es'), '00:00');
  assert.strictEqual(screen.clockText(at(12, 0), 'es'), '12:00');
  assert.strictEqual(screen.clockText(at(21, 47), 'es'), '21:47');
  assert.strictEqual(screen.clockText(at(9, 5), 'es'), '09:05');
  ['pt', 'fr', 'de', 'it'].forEach(function (language) {
    assert.strictEqual(screen.clockText(at(21, 47), language), '21:47');
  });
  assert.strictEqual(screen.clockText(at(0, 0), 'en'), '12:00 AM');
  assert.strictEqual(screen.clockText(at(12, 0), 'en'), '12:00 PM');
  assert.strictEqual(screen.clockText(at(21, 47), 'en'), '9:47 PM');
  assert.strictEqual(screen.clockText(at(9, 5), 'en'), '9:05 AM');
});

t('the place name shows for 5 s and then fades', function () {
  var doc = fakeDocument();
  var wait = waits();
  var view = screen.createScreen(doc, wait);
  view.place('Over the bridge');
  assert.strictEqual(doc.byId.place.textContent, 'Over the bridge');
  assert.strictEqual(doc.byId.place.className, 'shown');
  view.place('Another one');
  assert.deepStrictEqual(wait.run(), [5000], 'a new name restarts the 5 s');
  assert.strictEqual(doc.byId.place.className, '');
  view.place(null);
  assert.strictEqual(doc.byId.place.className, 'gone');
});

t('splash, clock, offline and shade switch on and off', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.splash(true);
  assert.strictEqual(doc.byId.splash.className, 'shown');
  view.splash(false);
  assert.strictEqual(doc.byId.splash.className, '');
  view.clock('21:47');
  assert.strictEqual(doc.byId.clock.textContent, '21:47');
  assert.strictEqual(doc.byId.clock.className, 'shown');
  view.clock(null);
  assert.strictEqual(doc.byId.clock.className, '');
  view.offline('Sin conexión. Reintentando…');
  assert.strictEqual(doc.byId.offline.className, 'shown');
  view.offline(null);
  assert.strictEqual(doc.byId.offline.className, '');
  view.shade(true);
  assert.strictEqual(doc.byId.shade.className, 'shown');
  view.shade(false);
  assert.strictEqual(doc.byId.shade.className, '');
});

t('the menu panel shows a picture under the rows when the view has one', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.menu({ title: 'Acerca de', rows: [{ id: 'support', label: 'Apoya', value: 'ko-fi.com/maniac75', focused: false }],
    picture: 'kofi-qr.png' });
  var last = doc.byId.menu.children[doc.byId.menu.children.length - 1];
  assert.strictEqual(last.tagName, 'img');
  assert.strictEqual(last.className, 'picture');
  assert.strictEqual(last.src, 'kofi-qr.png');
  view.menu({ title: 'Highdrift', rows: [], picture: null });
  assert.strictEqual(doc.byId.menu.children.length, 1, 'no picture, nothing under the title');
});

t('the Ko-fi code ships with the app as a PNG', function () {
  var data = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'kofi-qr.png'));
  assert.strictEqual(data.slice(0, 8).toString('hex'), '89504e470d0a1a0a');
});

t('the menu panel draws its rows as plain text, with the focus marked', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.menu({ title: 'Highdrift', rows: [
    { id: 'next', label: '<b>Siguiente</b>', value: null, focused: true },
    { id: 'A', label: 'Mar', value: true, focused: false },
    { id: 'B', label: 'Tierra', value: false, focused: false },
    { id: 'quality', label: 'Calidad', value: 'Normal', focused: false }
  ] });
  var panel = doc.byId.menu;
  assert.strictEqual(panel.className, 'shown');
  assert.strictEqual(panel.children[0].textContent, 'Highdrift');
  var rows = panel.children.slice(1);
  assert.strictEqual(rows.length, 4);
  assert.strictEqual(rows[0].className, 'row focused');
  assert.strictEqual(rows[0].children[0].textContent, '<b>Siguiente</b>', 'never read as markup');
  assert.strictEqual(rows[1].children[1].textContent, '✓');
  assert.strictEqual(rows[2].children[1].textContent, '');
  assert.strictEqual(rows[3].children[1].textContent, 'Normal');
  view.menu({ title: 'x', rows: [] });
  assert.strictEqual(panel.children.length, 1, 'drawing again replaces the rows');
  view.menu(null);
  assert.strictEqual(panel.className, '');
});

t('a place name taken away leaves quickly, unlike the slow fade after 5 s', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.place('Over the bridge');
  view.place(null);
  assert.strictEqual(doc.byId.place.className, 'gone');
});

t('wallTime takes the offset from the TV\'s own time text, since Tizen 5.0 gets hours wrong', function () {
  var at = Date.UTC(2026, 11, 17, 0, 43, 11);
  var chile = screen.wallTime(at, 'Wednesday, December 16, 2026, 9:43:11 PM GMT-0300 Chile Time');
  assert.strictEqual(chile.getHours(), 21);
  assert.strictEqual(chile.getMinutes(), 43);
  var india = screen.wallTime(at, 'Thursday, December 17, 2026, 6:13:11 AM GMT+0530 India Time');
  assert.strictEqual(india.getHours(), 6);
  assert.strictEqual(india.getMinutes(), 13);
  assert.strictEqual(screen.wallTime(at, 'no offset here'), null);
});

t('the station shows for 5 s, or for 30 s while it loads', function () {
  var doc = fakeDocument();
  var wait = waits();
  var view = screen.createScreen(doc, wait);
  view.station('Jazz · Loading…', 'loading');
  assert.strictEqual(doc.byId.station.textContent, 'Jazz · Loading…');
  assert.strictEqual(doc.byId.station.className, 'shown');
  view.station('Jazz');
  assert.strictEqual(doc.byId.station.textContent, 'Jazz');
  assert.deepStrictEqual(wait.run(), [5000], 'the name replaces the loading text');
  assert.strictEqual(doc.byId.station.className, '');
  view.station('Rock · Loading…', 'loading');
  assert.deepStrictEqual(wait.run(), [30000]);
  view.station('Rock', 'always');
  assert.deepStrictEqual(wait.run(), [], 'stays');
  view.station('Rock');
  view.station(null);
  assert.strictEqual(doc.byId.station.className, 'gone');
  assert.deepStrictEqual(wait.run(), []);
});

t('a place name that stays never fades by itself', function () {
  var doc = fakeDocument();
  var wait = waits();
  var view = screen.createScreen(doc, wait);
  view.place('Over the bridge');
  view.place('Over the bridge', true);
  assert.deepStrictEqual(wait.run(), []);
  assert.strictEqual(doc.byId.place.className, 'shown');
  view.place(null);
  assert.strictEqual(doc.byId.place.className, 'gone');
});
