var assert = require('assert');
var t = require('./t');
var screen = require('../app/js/screen');

// Just enough of a page for the screen: elements with text, classes and children.
function fakeDocument() {
  var byId = {};
  function element(tag) {
    return {
      tagName: tag, className: '', textContent: '', style: {}, children: [], listeners: {}, value: '', focuses: 0, blurs: 0,
      focus: function () { this.focuses++; },
      blur: function () { this.blurs++; if (this.listeners.blur) this.listeners.blur(); },
      addEventListener: function (type, fn) { this.listeners[type] = fn; },
      setAttribute: function (name, value) { this[name] = value; },
      appendChild: function (child) { this.children.push(child); return child; },
      removeChild: function (child) { this.children.splice(this.children.indexOf(child), 1); },
      get firstChild() { return this.children[0] || null; }
    };
  }
  ['splash', 'place', 'placeName', 'clock', 'menu', 'offline', 'shade', 'station', 'genre', 'paused'].forEach(function (id) { byId[id] = element('div'); });
  var made = [];
  return {
    byId: byId,
    made: made,
    documentElement: element('html'),
    getElementById: function (id) { return byId[id] || null; },
    createElement: function (tag) { var one = element(tag); made.push(one); return one; }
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
  assert.strictEqual(screen.clockText(at(21, 47), 'en-AU'), '9:47 PM');
  ['en-GB', 'fr-CA', 'ja', 'zh-TW', 'ar'].forEach(function (language) {
    assert.strictEqual(screen.clockText(at(21, 47), language), '21:47', language);
  });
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

t('the genre of the station has a line of its own over it, and shows and goes with it', function () {
  var doc = fakeDocument();
  var wait = waits();
  var view = screen.createScreen(doc, wait);
  view.station('Radio Uno · A Song', 'always', 'Jazz');
  assert.strictEqual(doc.byId.genre.textContent, 'Jazz');
  assert.strictEqual(doc.byId.genre.className, 'shown');
  assert.strictEqual(doc.byId.station.textContent, 'Radio Uno · A Song');
  assert.deepStrictEqual(wait.run(), [], 'both stay');
  view.station('Radio Dos', undefined, 'Rock');
  assert.strictEqual(doc.byId.genre.textContent, 'Rock');
  assert.deepStrictEqual(wait.run(), [5000, 5000]);
  assert.strictEqual(doc.byId.genre.className, '');
  assert.strictEqual(doc.byId.station.className, '');
  view.station('Radio Tres · Loading…', 'loading', 'Pop');
  assert.deepStrictEqual(wait.run(), [30000, 30000]);
  view.station('Radio Cuatro', 'always', '');
  assert.strictEqual(doc.byId.genre.textContent, '', 'a station with no genre has no empty line over it');
  assert.strictEqual(doc.byId.station.textContent, 'Radio Cuatro');
  view.station('Radio Uno', 'always', 'Jazz');
  view.station(null);
  assert.strictEqual(doc.byId.genre.className, 'gone');
  assert.strictEqual(doc.byId.station.className, 'gone');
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

t('the pause sign shows and goes', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.paused(true);
  assert.strictEqual(doc.byId.paused.className, 'shown');
  view.paused(false);
  assert.strictEqual(doc.byId.paused.className, '');
});

t('the short name of the place shows over the description and goes with it', function () {
  var doc = fakeDocument();
  var wait = waits();
  var view = screen.createScreen(doc, wait);
  view.place('Over the bridge', false, 'San Francisco');
  assert.deepStrictEqual([doc.byId.placeName.textContent, doc.byId.placeName.className], ['San Francisco', 'shown']);
  assert.deepStrictEqual([doc.byId.place.textContent, doc.byId.place.className], ['Over the bridge', 'shown']);
  view.place('Past the tower', false, 'San Francisco');
  assert.strictEqual(doc.byId.place.textContent, 'Past the tower', 'the description changes under the same name');
  assert.deepStrictEqual(wait.run(), [5000, 5000]);
  assert.deepStrictEqual([doc.byId.placeName.className, doc.byId.place.className], ['', ''], 'both fade together');
  view.place('Over the bridge', true, 'San Francisco');
  assert.deepStrictEqual(wait.run(), [], 'neither fades when they stay');
  view.place(null);
  assert.deepStrictEqual([doc.byId.placeName.className, doc.byId.place.className], ['gone', 'gone']);
});

t('a video with only a name, or only a description, shows what it has', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.place('', false, 'Seals');
  assert.deepStrictEqual([doc.byId.placeName.className, doc.byId.place.className], ['shown', 'gone']);
  view.place('Over the bridge', false, '');
  assert.deepStrictEqual([doc.byId.placeName.className, doc.byId.place.className], ['gone', 'shown']);
  assert.strictEqual(doc.byId.placeName.textContent, '', 'and the old name leaves no gap over it');
  view.place('Seals', false, 'Seals');
  assert.deepStrictEqual([doc.byId.placeName.className, doc.byId.place.className], ['gone', 'shown'], 'the same words are said once');
});

t('a row with a picture is drawn as a card over it, dimmed when it is not chosen', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  var rows = [
    { id: 'A', label: 'Cities', value: true, focused: true, picture: 'http://relay/a.jpg' },
    { id: 'B', label: 'Sea', value: false, focused: false, picture: 'http://relay/b.jpg' },
    { id: 'C', label: 'Space', value: true, focused: false, picture: null }
  ];
  view.menu({ title: 'Categories', rows: rows });
  var drawn = doc.byId.menu.children.slice(1);
  assert.deepStrictEqual(drawn.map(function (row) { return row.className; }), ['row card focused', 'row card off', 'row']);
  assert.ok(drawn[0].style.backgroundImage.indexOf('url("http://relay/a.jpg")') >= 0);
  assert.strictEqual(drawn[2].style.backgroundImage, undefined);
  assert.strictEqual(drawn[0].children[0].textContent, 'Cities');
  var kept = doc.made.filter(function (one) { return one.tagName === 'img'; }).length;
  assert.strictEqual(kept, 2, 'each picture is asked for once and held');
  view.menu({ title: 'Categories', rows: rows });
  assert.strictEqual(doc.made.filter(function (one) { return one.tagName === 'img'; }).length, kept, 'drawing again asks for none');
});

t('a long page marks that more rows are above or below', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  function marks() {
    return doc.byId.menu.children.filter(function (child) { return /^more/.test(child.className); }).map(function (child) { return child.className; });
  }
  view.menu({ title: 'Language', rows: [{ id: 'en', label: 'English', value: true, focused: true }], above: false, below: true });
  assert.deepStrictEqual(marks(), ['more below']);
  view.menu({ title: 'Language', rows: [{ id: 'en', label: 'English', value: true, focused: true }], above: true, below: true });
  assert.deepStrictEqual(marks(), ['more above', 'more below']);
  assert.strictEqual(doc.byId.menu.children[1].className, 'more above', 'over the rows');
  view.menu({ title: 'Highdrift', rows: [] });
  assert.deepStrictEqual(marks(), []);
});

t('a page that has a hint shows it under its rows, and one that has none does not', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  function hints() {
    return doc.byId.menu.children.filter(function (child) { return child.className === 'hint'; }).map(function (child) { return child.textContent; });
  }
  view.menu({ title: 'Jazz', rows: [{ id: 'a', label: 'Jazz One', value: '\u2605', focused: true }], hint: '\u2192 \u2605 Favorita' });
  assert.deepStrictEqual(hints(), ['\u2192 \u2605 Favorita']);
  assert.strictEqual(doc.byId.menu.children[1].children[1].textContent, '\u2605', 'the star of a favourite is drawn as it comes');
  view.menu({ title: 'Highdrift', rows: [], hint: null });
  assert.deepStrictEqual(hints(), []);
});

t('the page takes the language chosen, and reads from right to left when it does', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  view.language('ar', true);
  assert.strictEqual(doc.documentElement.lang, 'ar', 'the TV picks the letters of that language');
  ['place', 'placeName', 'offline'].forEach(function (id) { assert.strictEqual(doc.byId[id].dir, 'rtl', id); });
  view.menu({ title: 'x', rows: [], rtl: true });
  assert.strictEqual(doc.byId.menu.dir, 'rtl');
  view.language('zh-TW', false);
  assert.strictEqual(doc.documentElement.lang, 'zh-TW');
  assert.strictEqual(doc.byId.place.dir, 'ltr');
  view.menu({ title: 'x', rows: [], rtl: false });
  assert.strictEqual(doc.byId.menu.dir, 'ltr');
});

t('a page that asks for a name gets a field with the cursor in it, left alone while it is drawn again', function () {
  var doc = fakeDocument();
  var view = screen.createScreen(doc, waits());
  var heard = [];
  view.typing({ typed: function () { heard.push('typed'); }, left: function () { heard.push('left'); } });
  assert.strictEqual(view.asked(), '');
  view.menu({ title: 'Buscar', rows: [], ask: true });
  var panel = doc.byId.menu;
  assert.strictEqual(panel.children.length, 2);
  var field = panel.children[1];
  assert.strictEqual(field.tagName, 'input');
  assert.strictEqual(field.className, 'field');
  assert.strictEqual(field.type, 'text');
  assert.strictEqual(field.maxLength, 40);
  assert.strictEqual(field.focuses, 1, 'the cursor brings the keyboard of the TV');
  view.menu({ title: 'Buscar', rows: [], ask: true });
  assert.strictEqual(panel.children[1], field);
  assert.strictEqual(field.focuses, 1, 'drawing it again would take the keyboard away');
  field.value = 'rock fm';
  field.listeners.input();
  assert.strictEqual(view.asked(), 'rock fm');
  field.listeners.blur();
  assert.deepStrictEqual(heard, ['typed', 'left']);
  view.menu({ title: 'rock fm', rows: [{ id: 'loading', label: 'Cargando…', focused: true }], ask: false });
  assert.strictEqual(field.blurs, 1, 'the keyboard goes with the field');
  assert.deepStrictEqual(heard, ['typed', 'left'], 'taking the field away is not the viewer leaving it');
  assert.strictEqual(panel.children.indexOf(field), -1);
  view.menu({ title: 'Buscar', rows: [], ask: true });
  assert.strictEqual(field.value, '', 'a new search starts empty');
  assert.strictEqual(field.focuses, 2);
  view.menu(null);
  assert.strictEqual(field.blurs, 2);
});
