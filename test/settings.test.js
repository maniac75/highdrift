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
  assert.strictEqual(settings.get('repeat'), false);
  assert.throws(function () { settings.get('hidden'); }, /unknown setting/, 'hiding videos is gone');
  assert.deepStrictEqual(settings.get('seen'), []);
});

t('Repeat video starts off every time the app opens', function () {
  var storage = memoryStorage();
  createSettings(storage, 'es').set('repeat', true);
  assert.strictEqual(createSettings(storage, 'es').get('repeat'), false);
});

t('the language starts as the TV one when the app has it, otherwise English', function () {
  assert.strictEqual(createSettings(memoryStorage(), 'es').get('language'), 'es');
  assert.strictEqual(createSettings(memoryStorage(), 'ES_us').get('language'), 'es');
  assert.strictEqual(createSettings(memoryStorage(), 'en-US').get('language'), 'en');
  assert.strictEqual(createSettings(memoryStorage(), 'pt-BR').get('language'), 'pt');
  assert.strictEqual(createSettings(memoryStorage(), 'fr-FR').get('language'), 'fr');
  assert.strictEqual(createSettings(memoryStorage(), 'de').get('language'), 'de');
  assert.strictEqual(createSettings(memoryStorage(), 'it-IT').get('language'), 'it');
  assert.strictEqual(createSettings(memoryStorage(), 'ja-JP').get('language'), 'ja');
  assert.strictEqual(createSettings(memoryStorage(), 'zh-TW').get('language'), 'zh-TW');
  assert.strictEqual(createSettings(memoryStorage(), 'es-ES').get('language'), 'es-ES');
  assert.strictEqual(createSettings(memoryStorage(), 'et-EE').get('language'), 'en');
  assert.strictEqual(createSettings(memoryStorage(), 'est').get('language'), 'en', 'Estonian is not Spanish');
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
  assert.deepStrictEqual(settings.get('seen'), []);
});

t('an unknown value falls back to its default', function () {
  var stored = {};
  stored[KEY] = JSON.stringify({
    quality: '8k', clock: 'yes', place: 1, language: 'tlh', sleep: 45,
    categories: [1, 'B', null], seen: {}
  });
  var settings = createSettings(memoryStorage(stored), 'es');
  assert.strictEqual(settings.get('quality'), 'auto');
  assert.strictEqual(settings.get('clock'), false);
  assert.strictEqual(settings.get('place'), true);
  assert.strictEqual(settings.get('language'), 'es');
  assert.strictEqual(settings.get('sleep'), 0);
  assert.deepStrictEqual(settings.get('categories'), ['B'], 'only the texts survive');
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
  settings.get('seen').push('X');
  assert.deepStrictEqual(settings.get('seen'), []);
});

t('music is off by default and remembers only stations of the list', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  assert.strictEqual(settings.get('music'), 'off');
  settings.set('music', 'jazz');
  assert.strictEqual(createSettings(storage, 'en').get('music'), 'jazz');
  settings.set('music', 'gone');
  assert.strictEqual(settings.get('music'), 'off');
  assert.strictEqual(createSettings(memoryStorage({ 'highdrift.settings': '{"music":"gone"}' }), 'en').get('music'), 'off');
});

t('each video plays whole by default and only the offered minutes are kept', function () {
  var settings = createSettings(memoryStorage(), 'en');
  assert.strictEqual(settings.get('length'), 0);
  [1, 2, 3, 5, 10, 0].forEach(function (minutes) {
    settings.set('length', minutes);
    assert.strictEqual(settings.get('length'), minutes);
  });
  settings.set('length', 4);
  assert.strictEqual(settings.get('length'), 0);
  assert.strictEqual(createSettings(memoryStorage({ 'highdrift.settings': '{"length":"5"}' }), 'en').get('length'), 0);
});

t('the quality may be 4K, 1080p or the lighter 1080p', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  settings.set('quality', 'light');
  assert.strictEqual(createSettings(storage, 'en').get('quality'), 'light');
  settings.set('quality', 'tiny');
  assert.strictEqual(settings.get('quality'), 'auto');
});

t('a language chosen in an older version is kept, and one of the new ones can be chosen', function () {
  var storage = memoryStorage();
  storage.setItem(KEY, JSON.stringify({ language: 'pt' }));
  var settings = createSettings(storage, 'en');
  assert.strictEqual(settings.get('language'), 'pt');
  settings.set('language', 'zh-HK');
  assert.strictEqual(createSettings(storage, 'en').get('language'), 'zh-HK');
  settings.set('language', 'tlh');
  assert.strictEqual(settings.get('language'), 'en', 'not a language of the app: the TV one');
});

// ── Stations of the directory ──

var RB = 'rb-11111111-2222-3333-4444-555555555555';

t('music also remembers a station of the directory, by its id', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  settings.set('music', RB);
  assert.strictEqual(createSettings(storage, 'en').get('music'), RB);
  settings.set('music', 'rb-nonsense');
  assert.strictEqual(settings.get('music'), 'off');
});

t('the station chosen from the directory is kept whole, and nothing else passes for one', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  assert.strictEqual(settings.get('station'), null);
  settings.set('station', { id: RB, name: 'Jazz One', url: 'http://stream.example/1', votes: 9 });
  assert.deepStrictEqual(createSettings(storage, 'en').get('station'), { id: RB, name: 'Jazz One', url: 'http://stream.example/1' });
  var got = settings.get('station');
  got.name = 'changed';
  assert.strictEqual(settings.get('station').name, 'Jazz One', 'a copy is handed out');
  [{ id: RB, name: 'No address' }, { id: RB, name: '', url: 'http://stream.example/1' },
    { id: 'jazz', name: 'Not of the directory', url: 'http://stream.example/1' },
    { id: RB, name: 'A file', url: 'file:///etc/passwd' }, 'jazz', 7, [1]].forEach(function (bad) {
    settings.set('station', bad);
    assert.strictEqual(settings.get('station'), null, JSON.stringify(bad));
  });
});

t('a station keeps the genre it was listed under, when it is a plain one', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  var one = { id: RB, name: 'Jazz One', url: 'http://stream.example/1', genre: 'classic rock' };
  settings.set('station', one);
  settings.set('favourites', [one]);
  assert.deepStrictEqual(createSettings(storage, 'en').get('station'), one);
  assert.deepStrictEqual(createSettings(storage, 'en').get('favourites'), [one]);
  ['<b>', '', 7, new Array(40).join('a')].forEach(function (genre) {
    settings.set('station', { id: RB, name: 'Jazz One', url: 'http://stream.example/1', genre: genre });
    assert.deepStrictEqual(settings.get('station'), { id: RB, name: 'Jazz One', url: 'http://stream.example/1' }, String(genre));
  });
});

t('favourites are stations kept in the order they were added, fifty at most', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  assert.deepStrictEqual(settings.get('favourites'), []);
  settings.set('favourites', [
    { id: RB, name: 'Jazz One', url: 'http://stream.example/1' },
    { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.srg-ssr.ch/srgssr/rsj/aac/96' },
    { id: RB, name: 'Twice', url: 'http://stream.example/2' },
    { name: 'No id', url: 'http://stream.example/3' }, null, 'jazz'
  ]);
  var kept = createSettings(storage, 'en').get('favourites');
  assert.deepStrictEqual(kept, [
    { id: RB, name: 'Jazz One', url: 'http://stream.example/1' },
    { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.srg-ssr.ch/srgssr/rsj/aac/96' }
  ]);
  var many = [];
  for (var n = 10; n < 80; n++) many.push({ id: 'rb-000000' + n + '-2222-3333-4444-555555555555', name: 'S' + n, url: 'http://stream.example/' + n });
  settings.set('favourites', many);
  assert.strictEqual(settings.get('favourites').length, 50);
  assert.deepStrictEqual(createSettings(memoryStorage({ 'highdrift.settings': '{"favourites":"jazz"}' }), 'en').get('favourites'), []);
});

t('the searches made are kept: their words and where they looked, ten at most, each once', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  assert.deepStrictEqual(settings.get('searches'), []);
  settings.set('searches', [{ words: 'rock', by: 'tag', more: 1 }, { words: 'Radio Uno', by: 'name' }, { words: 'x', by: 'name' },
    { words: 'jazz', by: 'both' }, 'pop', null, { words: 'ROCK', by: 'tag' }, { words: 7, by: 'name' },
    { words: new Array(50).join('a'), by: 'name' }, { words: 'rock', by: 'name' }]);
  var kept = [{ words: 'rock', by: 'tag' }, { words: 'Radio Uno', by: 'name' }, { words: 'rock', by: 'name' }];
  assert.deepStrictEqual(settings.get('searches'), kept);
  assert.deepStrictEqual(createSettings(storage, 'en').get('searches'), kept);
  var many = [];
  for (var n = 10; n < 30; n++) many.push({ words: 'radio ' + n, by: 'name' });
  settings.set('searches', many);
  assert.strictEqual(settings.get('searches').length, 10);
  assert.strictEqual(settings.get('searches')[0].words, 'radio 10');
  settings.set('searches', 'none');
  assert.deepStrictEqual(settings.get('searches'), []);
});

t('the list the station playing was chosen from is kept: stations as the favourites are', function () {
  var storage = memoryStorage();
  var settings = createSettings(storage, 'en');
  var one = { id: RB, name: 'Jazz One', url: 'http://stream.example/1', genre: 'jazz' };
  assert.deepStrictEqual(settings.get('around'), []);
  settings.set('around', [one, { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.example/j', more: 1 }, { id: 'x' }, null, one]);
  var kept = [one, { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.example/j' }];
  assert.deepStrictEqual(settings.get('around'), kept);
  assert.deepStrictEqual(createSettings(storage, 'en').get('around'), kept);
  settings.set('around', 'none');
  assert.deepStrictEqual(settings.get('around'), []);
});
