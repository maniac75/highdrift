var assert = require('assert');
var t = require('./t');
var texts = require('../app/js/texts');
var places = require('../app/js/places');

function ids() { return texts.LANGUAGES.map(function (language) { return language.id; }); }

t('the app speaks every language Apple writes its texts in', function () {
  assert.strictEqual(ids().length, 39);
  assert.strictEqual(ids().filter(function (id, i, all) { return all.indexOf(id) !== i; }).length, 0, 'none twice');
  ['en', 'en-GB', 'en-AU', 'es', 'es-ES', 'pt', 'pt-PT', 'fr', 'fr-CA', 'de', 'it', 'nl', 'ca', 'da', 'no', 'sv', 'fi', 'pl',
    'cs', 'sk', 'hu', 'ro', 'hr', 'el', 'tr', 'ru', 'uk', 'he', 'ar', 'hi', 'th', 'vi', 'id', 'ms', 'ja', 'ko', 'zh-CN', 'zh-TW',
    'zh-HK'].forEach(function (id) { assert.ok(ids().indexOf(id) >= 0, id); });
  texts.LANGUAGES.forEach(function (language) {
    assert.ok(typeof language.name === 'string' && language.name, language.id + ' has its own name');
    assert.ok(/^[a-z]{2,3}(-[A-Z]{2})?$/.test(language.id), language.id + ' is a code the relay takes');
  });
  assert.deepStrictEqual(texts.LANGUAGES.filter(function (language) { return language.rtl; }).map(function (language) { return language.id; }).sort(),
    ['ar', 'he']);
});

t('every language has every word of the menu, and no other', function () {
  var keys = Object.keys(texts.TEXTS.en).sort();
  var sharing = { 'en-GB': 'en', 'en-AU': 'en', 'fr-CA': 'fr' };
  ids().forEach(function (id) {
    if (sharing[id]) { assert.strictEqual(texts.TEXTS[id], undefined, id + ' shares its words'); return; }
    assert.ok(texts.TEXTS[id], id);
    assert.deepStrictEqual(Object.keys(texts.TEXTS[id]).sort(), keys, id);
    keys.forEach(function (key) {
      var word = texts.TEXTS[id][key];
      assert.ok(typeof word === 'string' && word && word === word.trim(), id + ' ' + key);
      assert.ok(word.length <= 40, id + ' ' + key + ' fits its line: ' + word);
    });
    ['offline', 'loading'].forEach(function (key) {
      assert.ok(/…/.test(texts.TEXTS[id][key]), id + ' ' + key + ' keeps its dots');
    });
  });
  assert.deepStrictEqual(Object.keys(texts.TEXTS).sort(), ids().filter(function (id) { return !sharing[id]; }).sort());
});

t('a language without its own words takes those of the language it comes from, then English', function () {
  assert.strictEqual(texts.text('fr-CA', 'exit'), 'Quitter');
  assert.strictEqual(texts.text('en-GB', 'exit'), 'Exit');
  assert.strictEqual(texts.text('es-ES', 'next'), texts.TEXTS['es-ES'].next);
  assert.strictEqual(texts.text('xx', 'exit'), 'Exit');
  assert.strictEqual(texts.text('es', 'nothing'), 'nothing');
});

t('the language of the TV picks the closest one the app has', function () {
  [['es-CL', 'es'], ['es', 'es'], ['ES_us', 'es'], ['es-ES', 'es-ES'], ['es_ES', 'es-ES'], ['pt-BR', 'pt'], ['pt', 'pt'], ['pt-PT', 'pt-PT'],
    ['en-US', 'en'], ['en-GB', 'en-GB'], ['en-AU', 'en-AU'], ['en-NZ', 'en'], ['fr-FR', 'fr'], ['fr-CA', 'fr-CA'], ['de', 'de'], ['it-IT', 'it'],
    ['ja-JP', 'ja'], ['ko-KR', 'ko'], ['zh-CN', 'zh-CN'], ['zh', 'zh-CN'], ['zh-SG', 'zh-CN'], ['zh-TW', 'zh-TW'], ['zh-HK', 'zh-HK'],
    ['zh-MO', 'zh-HK'], ['zh-Hant', 'zh-TW'], ['zh-Hant-HK', 'zh-HK'], ['zh-Hans-CN', 'zh-CN'], ['nb-NO', 'no'], ['nn', 'no'], ['no', 'no'],
    ['iw-IL', 'he'], ['he', 'he'], ['in-ID', 'id'], ['id', 'id'], ['ar-SA', 'ar'], ['hi-IN', 'hi'], ['uk-UA', 'uk'],
    ['est', 'en'], ['et-EE', 'en'], ['', 'en'], [undefined, 'en'], [null, 'en'], ['xx-YY', 'en']].forEach(function (row) {
    assert.strictEqual(texts.languageFor(row[0]), row[1], String(row[0]));
  });
});

t('every place has its name in every language', function () {
  var labels = Object.keys(places.PLACES.es).sort();
  assert.strictEqual(labels.length, 52);
  var sharing = { en: true, 'en-GB': true, 'en-AU': true, 'fr-CA': true };
  ids().forEach(function (id) {
    if (sharing[id]) { assert.strictEqual(places.PLACES[id], undefined, id); return; }
    assert.ok(places.PLACES[id], id);
    assert.deepStrictEqual(Object.keys(places.PLACES[id]).sort(), labels, id);
    labels.forEach(function (label) {
      var name = places.PLACES[id][label];
      assert.ok(typeof name === 'string' && name && name === name.trim(), id + ' ' + label);
    });
  });
});

t('a place is named in the language chosen; one the app does not know keeps Apple\'s name', function () {
  assert.strictEqual(places.placeName('es', 'Grand Canyon'), places.PLACES.es['Grand Canyon']);
  assert.notStrictEqual(places.placeName('es', 'Grand Canyon'), 'Grand Canyon');
  assert.strictEqual(places.placeName('en', 'Grand Canyon'), 'Grand Canyon');
  assert.strictEqual(places.placeName('en-GB', 'Grand Canyon'), 'Grand Canyon');
  assert.strictEqual(places.placeName('fr-CA', 'Iceland'), places.PLACES.fr.Iceland);
  assert.strictEqual(places.placeName('es', 'A place Apple adds next year'), 'A place Apple adds next year');
  assert.strictEqual(places.placeName('es', undefined), '');
});

t('the genre of meditation has its name in the language of the menu', function () {
  assert.strictEqual(texts.text('en', 'meditation'), 'Meditation');
  assert.strictEqual(texts.text('es', 'meditation'), 'Meditación');
  assert.strictEqual(texts.text('ja', 'meditation'), '瞑想');
});

t('the two groups of a search have their names in the language of the menu', function () {
  assert.strictEqual(texts.text('en', 'byName'), 'By name');
  assert.strictEqual(texts.text('en', 'byTag'), 'By tag');
  assert.strictEqual(texts.text('es', 'byName'), 'Por nombre');
  assert.strictEqual(texts.text('es', 'byTag'), 'Por etiqueta');
});

t('the history of searches can be cleared, in the language of the menu', function () {
  assert.strictEqual(texts.text('en', 'clearSearches'), 'Clear history');
  assert.strictEqual(texts.text('es', 'clearSearches'), 'Borrar historial');
});

t('a list can be reloaded, in the language of the menu', function () {
  assert.strictEqual(texts.text('en', 'reload'), 'Reload list');
  assert.strictEqual(texts.text('es', 'reload'), 'Recargar lista');
});
