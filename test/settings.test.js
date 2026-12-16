var assert = require('assert');
var t = require('./t');
var createSettings = require('../app/js/settings').createSettings;

var KEY = 'highdrift.settings';

function memoryStorage(initial) {
  var items = initial || {};
  return {
    items: items,
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

t('defaults', function () {
  var settings = createSettings(memoryStorage(), 'es-CL');
  assert.deepStrictEqual(settings.get('categories'), []);
  assert.strictEqual(settings.get('quality'), 'auto');
  assert.strictEqual(settings.get('clock'), false);
  assert.strictEqual(settings.get('place'), true);
  assert.strictEqual(settings.get('language'), 'es');
  assert.strictEqual(settings.get('sleep'), 0);
  assert.deepStrictEqual(settings.get('hidden'), []);
  assert.deepStrictEqual(settings.get('seen'), []);
});

t('the language starts as the TV one when it is Spanish, otherwise English', function () {
  assert.strictEqual(createSettings(memoryStorage(), 'es').get('language'), 'es');
  assert.strictEqual(createSettings(memoryStorage(), 'ES_us').get('language'), 'es');
  assert.strictEqual(createSettings(memoryStorage(), 'en-US').get('language'), 'en');
  assert.strictEqual(createSettings(memoryStorage(), 'fr-FR').get('language'), 'en');
  assert.strictEqual(createSettings(memoryStorage(), undefined).get('language'), 'en');
});

t('a chosen value is remembered', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  settings.set('quality', 'hd');
  settings.set('sleep', 60);
  settings.set('categories', ['A', 'B']);
  var again = createSettings(storage, 'en');
  assert.strictEqual(again.get('quality'), 'hd');
  assert.strictEqual(again.get('sleep'), 60);
  assert.deepStrictEqual(again.get('categories'), ['A', 'B']);
});

t('survives damaged storage', function () {
  var settings = createSettings(memoryStorage({ 'highdrift.settings': '{not json' }), 'en');
  assert.strictEqual(settings.get('quality'), 'auto');
  settings = createSettings(memoryStorage({ 'highdrift.settings': '[1,2]' }), 'en');
  assert.strictEqual(settings.get('place'), true);
  settings = createSettings(memoryStorage({ 'highdrift.settings': 'null' }), 'en');
  assert.deepStrictEqual(settings.get('hidden'), []);
});

t('an unknown value falls back to its default', function () {
  var stored = {};
  stored[KEY] = JSON.stringify({
    quality: '8k', clock: 'yes', place: 1, language: 'de', sleep: 45,
    categories: 'A', hidden: [1, 'B', null], seen: {}
  });
  var settings = createSettings(memoryStorage(stored), 'es');
  assert.strictEqual(settings.get('quality'), 'auto');
  assert.strictEqual(settings.get('clock'), false);
  assert.strictEqual(settings.get('place'), true);
  assert.strictEqual(settings.get('language'), 'es');
  assert.strictEqual(settings.get('sleep'), 0);
  assert.deepStrictEqual(settings.get('categories'), []);
  assert.deepStrictEqual(settings.get('hidden'), ['B'], 'only the texts survive');
  assert.deepStrictEqual(settings.get('seen'), []);
  settings.set('sleep', 7);
  assert.strictEqual(settings.get('sleep'), 0);
});

t('storage that throws does not break set', function () {
  var settings = createSettings({
    getItem: function () { throw new Error('denied'); },
    setItem: function () { throw new Error('full'); }
  }, 'en');
  settings.set('clock', true);
  assert.strictEqual(settings.get('clock'), true);
});

t('a list handed out cannot change the settings', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.get('hidden').push('X');
  assert.deepStrictEqual(settings.get('hidden'), []);
});
