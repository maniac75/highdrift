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
      { id: 'CAT-A', localizedNameKey: 'CategoryA', preferredOrder: 0 }
    ],
    assets: assets || [
      {
        id: 'V1', categories: ['CAT-A'], accessibilityLabel: 'Label one', pointsOfInterest: { 0: 'V1_0', 30: 'V1_30' },
        'url-4K-SDR': 'https://sylvan.apple.com/Aerials/2x/Videos/V1_4K.mov',
        'url-1080-H264': 'https://sylvan.apple.com/Aerials/2x/Videos/V1_2K.mov'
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

t('reads videos, categories and the six languages, English where one is missing', function () {
  var catalog = parseCatalog(archive());
  assert.strictEqual(catalog.format, 2);
  assert.deepStrictEqual(catalog.categories, [
    { id: 'CAT-A', en: 'Cities', es: 'Ciudades', pt: 'Cidades', fr: 'Villes', de: 'Städte', it: 'Cities' },
    { id: 'CAT-B', en: 'Sea', es: 'Océano', pt: 'Sea', fr: 'Sea', de: 'Sea', it: 'Sea' }
  ]);
  assert.deepStrictEqual(catalog.videos[0], {
    id: 'V1', category: 'CAT-A',
    uhd: 'https://sylvan.apple.com/Aerials/2x/Videos/V1_4K.mov',
    hd: 'https://sylvan.apple.com/Aerials/2x/Videos/V1_2K.mov',
    en: 'Over the bridge', es: 'Sobre el puente', pt: 'Sobre a ponte', fr: 'Au-dessus du pont', de: 'Über der Brücke',
    it: 'Over the bridge'
  });
  assert.strictEqual(catalog.videos[1].en, 'Label two', 'no point of interest: the label');
  assert.strictEqual(catalog.videos[1].es, 'Label two');
});

t('takes Spanish from es when es_419 is missing', function () {
  var catalog = parseCatalog(archive({ noLatin: true }));
  assert.strictEqual(catalog.categories[0].es, 'Ciudades (es)');
  assert.strictEqual(catalog.videos[0].es, 'Sobre el puente (es)');
});

t('reads ASCII and UTF-16 strings', function () {
  var catalog = parseCatalog(archive());
  assert.strictEqual(catalog.categories[0].es, 'Ciudades');
  assert.strictEqual(catalog.categories[1].es, 'Océano');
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
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': '{"format":3,"videos":[]}' }), never).cached(), null);
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': '{"format":2,"videos":[]}' }), never).cached(), null);
  var good = parseCatalog(archive());
  var older = JSON.parse(JSON.stringify(good));
  older.format = 1;
  assert.strictEqual(createCatalogStore(memoryStorage({ 'highdrift.catalog': JSON.stringify(older) }), never).cached(), null, 'from 0.1.1');
  var store = createCatalogStore(memoryStorage({ 'highdrift.catalog': JSON.stringify(good) }), never);
  assert.deepStrictEqual(store.cached(), good);
});

t('a refresh keeps the new catalogue', function () {
  var good = parseCatalog(archive());
  var storage = memoryStorage();
  var answer = null;
  createCatalogStore(storage, function (done) { done(null, good); }).refresh(function (error, catalog) {
    answer = [error, catalog];
  });
  assert.deepStrictEqual(answer, [null, good]);
  assert.deepStrictEqual(createCatalogStore(storage).cached(), good);
});

t('a failed refresh keeps the cached catalog', function () {
  var good = parseCatalog(archive());
  var storage = memoryStorage({ 'highdrift.catalog': JSON.stringify(good) });
  var answers = [];
  var store = createCatalogStore(storage, function (done) { done(new Error('offline')); });
  store.refresh(function (error, catalog) { answers.push([error && error.message, catalog]); });
  var bad = createCatalogStore(storage, function (done) { done(null, { format: 2, videos: [] }); });
  bad.refresh(function (error, catalog) { answers.push([error && error.message, catalog]); });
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
  var store = createCatalogStore(storage, function (done) { done(null, good); });
  assert.strictEqual(store.cached(), null);
  store.refresh(function (error, catalog) { answer = [error, catalog]; });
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
