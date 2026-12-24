var assert = require('assert');
var http = require('http');
var t = require('./t');
var upstream = require('./upstream');
var files = require('./apple-files');
var service = require('../service/relay');
var parseCatalog = require('../service/catalog').parseCatalog;
var createCatalogStore = require('../app/js/catalog').createCatalogStore;

var TAR_PATH = '/Aerials/resources-16.tar';
var STRINGS = 'TVIdleScreenStrings.bundle/';

function entries(assets) {
  return {
    version: 1,
    categories: [
      { id: 'CAT-B', localizedNameKey: 'CategoryB', preferredOrder: 1 },
      { id: 'CAT-A', localizedNameKey: 'CategoryA', preferredOrder: 0,
        previewImage: 'https://sylvan.apple.com/Aerials/tok-1/snapshots/A_1.jpg' }
    ],
    assets: assets || [
      {
        id: 'V1', categories: ['CAT-A'], accessibilityLabel: 'Label one', pointsOfInterest: { 0: 'V1_0', 30: 'V1_30' },
        'url-4K-SDR': 'https://sylvan.apple.com/Aerials/2x/Videos/V1_4K.mov',
        'url-1080-H264': 'https://sylvan.apple.com/Aerials/2x/Videos/V1_2K.mov',
        'url-1080-SDR': 'https://sylvan.apple.com/Aerials/2x/Videos/V1_2K_HEVC.mov'
      },
      {
        id: 'V2', categories: ['CAT-B'], accessibilityLabel: 'Label two', pointsOfInterest: {},
        'url-4K-SDR': 'https://sylvan.apple.com/Aerials/2x/Videos/V2_4K.mov',
        'url-1080-H264': 'https://sylvan.apple.com/Aerials/2x/Videos/V2_2K.mov'
      }
    ]
  };
}

function archive(options) {
  options = options || {};
  var list = [
    { name: 'entries.json', data: Buffer.from(JSON.stringify(entries(options.assets))) },
    { name: STRINGS, data: Buffer.alloc(0), type: '5' },
    { name: STRINGS + 'en.lproj/Localizable.nocache.strings',
      data: files.stringsPlist({ CategoryA: 'Cities', CategoryB: 'Sea', V1_0: 'Over the bridge' }) },
    { name: STRINGS + 'es.lproj/Localizable.nocache.strings',
      data: files.stringsPlist({ CategoryA: 'Ciudades (es)', CategoryB: 'Mar (es)', V1_0: 'Sobre el puente (es)' }) }
  ];
  [['pt_BR', 'Cidades', 'Sobre a ponte'], ['fr', 'Villes', 'Au-dessus du pont'], ['de', 'Städte', 'Über der Brücke']].forEach(function (row) {
    list.push({ name: STRINGS + row[0] + '.lproj/Localizable.nocache.strings',
      data: files.stringsPlist({ CategoryA: row[1], V1_0: row[2] }) });
  });
  if (!options.noLatin) {
    list.push({ name: STRINGS + 'es_419.lproj/Localizable.nocache.strings',
      data: files.stringsPlist({ CategoryA: 'Ciudades', CategoryB: 'Océano', V1_0: 'Sobre el puente' }) });
  }
  return files.tar(list);
}

function memoryStorage(initial) {
  var items = initial || {};
  return {
    items: items,
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

function get(port, path, done) {
  http.get({ host: '127.0.0.1', port: port, path: path, agent: false }, function (res) {
    var chunks = [];
    res.on('data', function (chunk) { chunks.push(chunk); });
    res.on('end', function () { done(res, Buffer.concat(chunks).toString('utf8')); });
  });
}

function withRelay(served, intercept, run, extra) {
  upstream(served, intercept, function (apple) {
    var options = { port: 0, host: '127.0.0.1', upstreamPort: apple.port, ca: [apple.ca] };
    Object.keys(extra || {}).forEach(function (key) { options[key] = extra[key]; });
    var relay = service.createRelay(options);
    relay.start(function (server) {
      run(apple, server.address().port, function (done) { apple.close(); relay.stop(function () { done(); }); });
    });
  });
}

t('reads videos and categories, with their texts in English and in the language asked', function () {
  var catalog = parseCatalog(archive(), 'es');
  assert.strictEqual(catalog.format, 4);
  assert.strictEqual(catalog.lang, 'es');
  assert.deepStrictEqual(catalog.categories, [
    { id: 'CAT-A', name: 'CategoryA', picture: 'https://sylvan.apple.com/Aerials/tok-1/snapshots/A_1.jpg' },
    { id: 'CAT-B', name: 'CategoryB' }
  ]);
  assert.deepStrictEqual(catalog.videos, [
    { id: 'V1', category: 'CAT-A', label: 'Label one', text: 'V1_0',
      uhd: 'https://sylvan.apple.com/Aerials/2x/Videos/V1_4K.mov',
      hd: 'https://sylvan.apple.com/Aerials/2x/Videos/V1_2K.mov',
      light: 'https://sylvan.apple.com/Aerials/2x/Videos/V1_2K_HEVC.mov' },
    { id: 'V2', category: 'CAT-B', label: 'Label two',
      uhd: 'https://sylvan.apple.com/Aerials/2x/Videos/V2_4K.mov',
      hd: 'https://sylvan.apple.com/Aerials/2x/Videos/V2_2K.mov' }
  ]);
  assert.deepStrictEqual(catalog.texts, {
    en: { CategoryA: 'Cities', CategoryB: 'Sea', V1_0: 'Over the bridge' },
    es: { CategoryA: 'Ciudades', CategoryB: 'Océano', V1_0: 'Sobre el puente' }
  });
});

t('English alone when it is asked, when nothing is asked or when Apple has no such language', function () {
  ['en', undefined, 'xx', '../en', 'es_419'].forEach(function (language) {
    var catalog = parseCatalog(archive(), language);
    assert.strictEqual(catalog.lang, 'en', String(language));
    assert.deepStrictEqual(Object.keys(catalog.texts), ['en'], String(language));
  });
});

t('a text missing in a language is left out of it: the app shows the English one', function () {
  var catalog = parseCatalog(archive(), 'fr');
  assert.deepStrictEqual(catalog.texts.fr, { CategoryA: 'Villes', V1_0: 'Au-dessus du pont' });
  assert.strictEqual(catalog.texts.en.CategoryB, 'Sea');
});

t('finds the folder of each language', function () {
  var tables = { pt_BR: 'br', pt_PT: 'eu', es: 'spain', es_419: 'latin', zh_TW: 'taiwan', fr_CA: 'quebec', fr: 'france', no: 'norsk' };
  var list = [{ name: 'entries.json', data: Buffer.from(JSON.stringify(entries())) },
    { name: STRINGS + 'en.lproj/Localizable.nocache.strings', data: files.stringsPlist({ V1_0: 'english' }) }];
  Object.keys(tables).forEach(function (folder) {
    list.push({ name: STRINGS + folder + '.lproj/Localizable.nocache.strings', data: files.stringsPlist({ V1_0: tables[folder] }) });
  });
  var read = require('../service/catalog').openCatalog(files.tar(list));
  [['pt', 'br'], ['pt-PT', 'eu'], ['es', 'latin'], ['es-ES', 'spain'], ['zh-TW', 'taiwan'], ['fr-CA', 'quebec'], ['fr', 'france'],
    ['no', 'norsk'], ['en-GB', undefined]].forEach(function (row) {
    var catalog = read(row[0]);
    assert.strictEqual((catalog.texts[row[0]] || {}).V1_0, row[1], row[0]);
    assert.strictEqual(catalog.texts.en.V1_0, 'english');
  });
});

t('keeps the texts Apple times along the video, in order, and leaves out those without words', function () {
  var assets = entries().assets;
  assets[0].pointsOfInterest = { 100: 'V1_100', 0: 'V1_0', 30: 'V1_30', 45: 'NO_TEXT', bad: 'V1_30' };
  var extra = {
    en: { V1_0: 'Over the bridge', V1_30: 'Past the tower', V1_100: 'Out to sea', UNUSED: 'Nobody asks for this' },
    es_419: { V1_0: 'Sobre el puente', V1_30: 'Junto a la torre', UNUSED: 'Nadie lo pide' }
  };
  var list = [{ name: 'entries.json', data: Buffer.from(JSON.stringify(entries(assets))) }];
  Object.keys(extra).forEach(function (folder) {
    list.push({ name: STRINGS + folder + '.lproj/Localizable.nocache.strings', data: files.stringsPlist(extra[folder]) });
  });
  var catalog = parseCatalog(files.tar(list), 'es');
  assert.strictEqual(catalog.videos[0].text, 'V1_0');
  assert.deepStrictEqual(catalog.videos[0].points, [{ at: 30, text: 'V1_30' }, { at: 100, text: 'V1_100' }]);
  assert.strictEqual(catalog.videos[1].points, undefined, 'a video with one text carries no list');
  assert.deepStrictEqual(catalog.texts.es, { V1_0: 'Sobre el puente', V1_30: 'Junto a la torre' }, 'only the texts in use');
  assert.strictEqual(catalog.texts.en.UNUSED, undefined);
  assert.strictEqual(catalog.categories[0].name, undefined, 'a category Apple gives no name for');
});

t('takes Spanish from es when es_419 is missing', function () {
  var catalog = parseCatalog(archive({ noLatin: true }), 'es');
  assert.strictEqual(catalog.texts.es.CategoryA, 'Ciudades (es)');
  assert.strictEqual(catalog.texts.es.V1_0, 'Sobre el puente (es)');
});

t('reads ASCII and UTF-16 strings', function () {
  var catalog = parseCatalog(archive(), 'es');
  assert.strictEqual(catalog.texts.es.CategoryA, 'Ciudades');
  assert.strictEqual(catalog.texts.es.CategoryB, 'Océano');
});

t('a category picture counts only when it is on Apple\'s server', function () {
  var changed = entries();
  changed.categories[0].previewImage = 'https://elsewhere.example/A.jpg';
  changed.categories[1].previewImage = 'http://sylvan.apple.com/Aerials/tok-1/snapshots/A_1.jpg';
  var list = [{ name: 'entries.json', data: Buffer.from(JSON.stringify(changed)) }];
  var catalog = parseCatalog(files.tar(list));
  assert.deepStrictEqual(catalog.categories.map(function (category) { return category.picture; }), [undefined, undefined]);
});

t('skips a video without urls', function () {
  var assets = entries().assets;
  delete assets[1]['url-1080-H264'];
  var catalog = parseCatalog(archive({ assets: assets }));
  assert.deepStrictEqual(catalog.videos.map(function (video) { return video.id; }), ['V1']);
});

t('a truncated tar throws', function () {
  var whole = archive();
  assert.throws(function () { parseCatalog(whole.slice(0, 700)); });
  assert.throws(function () { parseCatalog(Buffer.from('not a tar at all')); });
});

t('/catalog asks Apple only for /Aerials/resources-16.tar', function (done) {
  var served = {};
  served[TAR_PATH] = archive();
  withRelay(served, null, function (apple, port, end) {
    get(port, '/catalog', function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.headers['access-control-allow-origin'], '*');
      assert.strictEqual(JSON.parse(body).videos.length, 2);
      get(port, '/catalog', function (again) {
        assert.strictEqual(again.statusCode, 200);
        assert.deepStrictEqual(apple.requests.map(function (r) { return r.url; }), [TAR_PATH], 'kept in memory');
        end(done);
      });
    });
  });
});

t('/catalog answers 502 when Apple fails', function (done) {
  withRelay({}, function (req, res) { res.writeHead(500); res.end(); return true; }, function (apple, port, end) {
    get(port, '/catalog', function (res, body) {
      assert.strictEqual(res.statusCode, 502);
      assert.strictEqual(body, '');
      end(done);
    });
  });
});

t('/catalog gives up on a download that goes silent, and asks again later', function (done) {
  var served = {};
  served[TAR_PATH] = archive();
  var tries = 0;
  withRelay(served, function (req, res) {
    if (++tries > 1) return false;
    res.writeHead(200, { 'content-length': 100000 });
    res.write(Buffer.alloc(10));
    return true;
  }, function (apple, port, end) {
    get(port, '/catalog', function (res) {
      assert.strictEqual(res.statusCode, 502);
      get(port, '/catalog', function (again) {
        assert.strictEqual(again.statusCode, 200);
        assert.strictEqual(tries, 2);
        end(done);
      });
    });
  }, { readTimeoutMs: 300 });
});

t('/catalog answers 502 for a damaged archive', function (done) {
  var served = {};
  served[TAR_PATH] = Buffer.from('broken');
  withRelay(served, null, function (apple, port, end) {
    get(port, '/catalog', function (res) {
      assert.strictEqual(res.statusCode, 502);
      end(done);
    });
  });
});

t('cached() is null for damaged JSON or another format', function () {
  var never = function () { throw new Error('not asked'); };
  assert.strictEqual(createCatalogStore(memoryStorage(), never).cached(), null);
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': '{broken' }), never).cached(), null);
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': '{"format":5,"videos":[]}' }), never).cached(), null);
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': '{"format":4,"videos":[]}' }), never).cached(), null);
  var good = parseCatalog(archive());
  var older = JSON.parse(JSON.stringify(good));
  older.format = 3;
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': JSON.stringify(older) }), never).cached(), null, 'from 0.2');
  var store = createCatalogStore(memoryStorage({ 'highdrift.catalog': JSON.stringify(good) }), never);
  assert.deepStrictEqual(store.cached(), good);
});

t('a refresh keeps the new catalogue', function () {
  var good = parseCatalog(archive());
  var storage = memoryStorage();
  var answer = null;
  createCatalogStore(storage, function (language, done) { done(null, good); }).refresh('es', function (error, catalog) {
    answer = [error, catalog];
  });
  assert.deepStrictEqual(answer, [null, good]);
  assert.deepStrictEqual(createCatalogStore(storage).cached(), good);
});

t('a failed refresh keeps the cached catalog', function () {
  var good = parseCatalog(archive());
  var storage = memoryStorage({ 'highdrift.catalog': JSON.stringify(good) });
  var answers = [];
  var store = createCatalogStore(storage, function (language, done) { done(new Error('offline')); });
  store.refresh('es', function (error, catalog) { answers.push([error && error.message, catalog]); });
  var bad = createCatalogStore(storage, function (language, done) { done(null, { format: 4, videos: [] }); });
  bad.refresh('es', function (error, catalog) { answers.push([error && error.message, catalog]); });
  assert.deepStrictEqual(answers, [['offline', good], ['not a catalogue', good]]);
  assert.deepStrictEqual(store.cached(), good);
});

t('a storage that throws does not stop the refresh', function () {
  var good = parseCatalog(archive());
  var storage = {
    getItem: function () { throw new Error('denied'); },
    setItem: function () { throw new Error('full'); }
  };
  var answer = null;
  var store = createCatalogStore(storage, function (language, done) { done(null, good); });
  assert.strictEqual(store.cached(), null);
  store.refresh('es', function (error, catalog) { answer = [error, catalog]; });
  assert.deepStrictEqual(answer, [null, good]);
});

t('a stored catalogue with a damaged video counts as none', function () {
  var never = function () { throw new Error('not asked'); };
  [null, 'text', {}, { id: 'X', uhd: 'u' }, { id: 7, uhd: 'u', hd: 'h' }].forEach(function (damaged) {
    var stored = parseCatalog(archive());
    stored.videos.push(damaged);
    var storage = memoryStorage({ 'highdrift.catalog': JSON.stringify(stored) });
    assert.strictEqual(createCatalogStore(storage, never).cached(), null, JSON.stringify(damaged));
  });
});

t('a refresh asks for the catalogue in the language given', function () {
  var asked = [];
  var store = createCatalogStore(memoryStorage(), function (language, done) {
    asked.push(language);
    done(null, parseCatalog(archive(), language));
  });
  var got = [];
  store.refresh('fr', function (error, catalog) { got.push(catalog.lang); });
  store.refresh('es', function (error, catalog) { got.push(catalog.lang); });
  assert.deepStrictEqual(asked, ['fr', 'es']);
  assert.deepStrictEqual(got, ['fr', 'es']);
  assert.strictEqual(store.cached().lang, 'es', 'the last one is the one kept');
});

t('a stored catalogue without English texts counts as none', function () {
  var never = function () { throw new Error('not asked'); };
  [undefined, null, 'text', {}, { es: {} }, { en: 'text' }].forEach(function (texts) {
    var stored = parseCatalog(archive());
    stored.texts = texts;
    var storage = memoryStorage({ 'highdrift.catalog': JSON.stringify(stored) });
    assert.strictEqual(createCatalogStore(storage, never).cached(), null, JSON.stringify(texts));
  });
});

t('/catalog?lang= gives that language, from one download for all of them', function (done) {
  var served = {};
  served[TAR_PATH] = archive();
  withRelay(served, null, function (apple, port, end) {
    get(port, '/catalog?lang=es', function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(JSON.parse(body).lang, 'es');
      assert.strictEqual(JSON.parse(body).texts.es.V1_0, 'Sobre el puente');
      get(port, '/catalog?lang=fr', function (french, frenchBody) {
        assert.strictEqual(JSON.parse(frenchBody).texts.fr.V1_0, 'Au-dessus du pont');
        get(port, '/catalog?lang=%2e%2e/en&x=1', function (odd, oddBody) {
          assert.strictEqual(odd.statusCode, 200);
          assert.strictEqual(JSON.parse(oddBody).lang, 'en', 'anything that is no language: English');
          assert.deepStrictEqual(apple.requests.map(function (r) { return r.url; }), [TAR_PATH]);
          end(done);
        });
      });
    });
  });
});

t('a category picture passes through, and only from the folder of pictures', function (done) {
  var served = {};
  var picture = '/Aerials/tok-1/snapshots/A_1.jpg';
  served[picture] = Buffer.from('a picture');
  served['/Aerials/tok-1/other/A_1.jpg'] = Buffer.from('not for the app');
  served['/Aerials/tok-1/snapshots/A_1.png'] = Buffer.from('not for the app');
  withRelay(served, null, function (apple, port, end) {
    get(port, picture, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(body, 'a picture');
      assert.ok(/max-age=\d+/.test(res.headers['cache-control']), 'the browser may keep it');
      get(port, '/Aerials/tok-1/other/A_1.jpg', function (other) {
        assert.strictEqual(other.statusCode, 404);
        get(port, '/Aerials/tok-1/snapshots/A_1.png', function (png) {
          assert.strictEqual(png.statusCode, 404);
          get(port, '/Aerials/tok-1/snapshots/..%2f..%2fVideos/x.jpg', function (climb) {
            assert.strictEqual(climb.statusCode, 404);
            assert.deepStrictEqual(apple.requests.map(function (r) { return r.url; }), [picture]);
            end(done);
          });
        });
      });
    });
  });
});
