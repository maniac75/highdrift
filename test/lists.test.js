var assert = require('assert');
var t = require('./t');
var createLists = require('../app/js/lists').createLists;

var KEY = 'highdrift.lists';
var HOUR = 3600000;
var DAY = 24 * HOUR;

function memoryStorage(initial) {
  var items = initial || {};
  return {
    items: items,
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

function station(n) { return { id: 'rb-' + n, name: 'Station ' + n, url: 'http://stream.example/' + n, genre: 'rock' }; }

// A relay that answers when the test says: asked holds the answers still owed.
function world(storage) {
  var w = { at: 1000 * DAY, storage: storage || memoryStorage(), asked: [], got: [] };
  w.lists = createLists(w.storage, function () { return w.at; });
  w.again = function () { w.lists = createLists(w.storage, function () { return w.at; }); };
  w.get = function (key) { w.lists.get(key || 'genre rock es', function (answer) { w.asked.push(answer); }, function (list) { w.got.push(list); }); };
  return w;
}

t('a list nobody kept is asked for, handed when it comes and kept', function () {
  var w = world();
  w.get();
  assert.strictEqual(w.asked.length, 1);
  assert.deepStrictEqual(w.got, []);
  w.asked[0]([station(1), station(2)]);
  assert.deepStrictEqual(w.got, [[station(1), station(2)]]);
  w.get();
  assert.strictEqual(w.asked.length, 1, 'kept: nobody is asked');
  assert.deepStrictEqual(w.got[1], [station(1), station(2)], 'and it is handed at once');
  w.got[1].push(station(9));
  w.get();
  assert.strictEqual(w.got[2].length, 2, 'what is handed is a copy');
  w.get('genre jazz es');
  assert.strictEqual(w.asked.length, 2, 'each list by its own name');
});

t('a kept list is still there when the app opens again', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.at += 5 * HOUR;
  w.again();
  w.get();
  assert.strictEqual(w.asked.length, 1);
  assert.deepStrictEqual(w.got[1], [station(1)]);
});

t('a list older than six hours is handed at once and asked for behind: the new one is for the next time', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.at += 7 * HOUR;
  w.get();
  assert.deepStrictEqual(w.got[1], [station(1)], 'the old one, without waiting');
  assert.strictEqual(w.asked.length, 2);
  w.get();
  assert.strictEqual(w.asked.length, 2, 'one asking at a time');
  w.asked[1]([station(2), station(3)]);
  assert.strictEqual(w.got.length, 3, 'the list on screen is not changed under the viewer');
  w.get();
  assert.deepStrictEqual(w.got[3], [station(2), station(3)]);
  assert.strictEqual(w.asked.length, 2);
});

t('a renewal that fails or comes empty leaves the old list, and is tried again the next time', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.at += 7 * HOUR;
  w.get();
  w.asked[1](null);
  w.get();
  assert.deepStrictEqual(w.got[2], [station(1)]);
  assert.strictEqual(w.asked.length, 3);
  w.asked[2]([]);
  w.get();
  assert.deepStrictEqual(w.got[3], [station(1)]);
});

t('a list older than a week is not shown: it is asked for like one nobody kept', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.at += 7 * DAY + HOUR;
  w.get();
  assert.strictEqual(w.got.length, 1);
  assert.strictEqual(w.asked.length, 2);
  w.asked[1]([station(2)]);
  assert.deepStrictEqual(w.got[1], [station(2)]);
});

t('no answer, or an empty one, is handed as it is and not kept', function () {
  var w = world();
  w.get();
  w.asked[0](null);
  w.get();
  w.asked[1]([]);
  assert.deepStrictEqual(w.got, [null, []]);
  w.get();
  assert.strictEqual(w.asked.length, 3);
  assert.strictEqual(w.storage.getItem(KEY), null);
});

t('a clock that went back does not make a list last: it is shown and renewed', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.at -= 400 * DAY;
  w.get();
  assert.deepStrictEqual(w.got[1], [station(1)]);
  assert.strictEqual(w.asked.length, 2);
});

t('twenty-four lists are kept at most: the oldest goes', function () {
  var w = world();
  var n;
  for (n = 0; n < 25; n++) {
    w.at += 1000;
    w.get('genre ' + n + ' es');
    w.asked[n]([station(n)]);
  }
  var kept = JSON.parse(w.storage.getItem(KEY));
  assert.strictEqual(Object.keys(kept).length, 24);
  assert.strictEqual(kept['genre 0 es'], undefined);
  assert.deepStrictEqual(kept['genre 24 es'].stations, [station(24)]);
});

t('what is kept is read with care: rubbish, a list that is not one, a station without its address', function () {
  var good = { at: 1000 * DAY - HOUR, stations: [station(1), { id: 'rb-2', name: 'No address' }, 'x', null, { id: 3, name: 'n', url: 'u' }] };
  var w = world(memoryStorage({ 'highdrift.lists': JSON.stringify({ 'genre rock es': good, 'genre jazz es': { at: 'x', stations: [station(2)] },
    'genre pop es': { at: 1000 * DAY - HOUR, stations: 'none' }, 'genre soul es': { at: 1000 * DAY - HOUR, stations: [{ name: 'x' }] } }) }));
  w.get();
  assert.deepStrictEqual(w.got, [[station(1)]], 'the stations that are whole');
  ['genre jazz es', 'genre pop es', 'genre soul es'].forEach(function (key, i) {
    w.get(key);
    assert.strictEqual(w.asked.length, i + 1, key);
  });
  var broken = world(memoryStorage({ 'highdrift.lists': '{not json' }));
  broken.get();
  assert.strictEqual(broken.asked.length, 1);
  var list = world(memoryStorage({ 'highdrift.lists': '[1,2]' }));
  list.get();
  assert.strictEqual(list.asked.length, 1);
});

t('a TV that will not keep anything still gets its lists', function () {
  var w = world({ getItem: function () { throw new Error('no'); }, setItem: function () { throw new Error('full'); } });
  w.get();
  w.asked[0]([station(1)]);
  assert.deepStrictEqual(w.got, [[station(1)]]);
  w.get();
  assert.deepStrictEqual(w.got[1], [station(1)], 'kept while the app is open');
});

t('a list asked for anew is made again though one is kept, and takes its place', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.lists.get('genre rock es', function (answer) { w.asked.push(answer); }, function (list) { w.got.push(list); }, true);
  assert.strictEqual(w.asked.length, 2, 'the relay is asked');
  assert.strictEqual(w.got.length, 1, 'and the viewer waits for it');
  w.asked[1]([station(2)]);
  assert.deepStrictEqual(w.got[1], [station(2)]);
  w.get();
  assert.deepStrictEqual(w.got[2], [station(2)]);
  assert.strictEqual(w.asked.length, 2);
});

t('a list asked for anew that does not come leaves the kept one, and hands it', function () {
  var w = world();
  w.get();
  w.asked[0]([station(1)]);
  w.lists.get('genre rock es', function (answer) { w.asked.push(answer); }, function (list) { w.got.push(list); }, true);
  w.asked[1](null);
  assert.deepStrictEqual(w.got[1], [station(1)]);
  w.lists.get('genre jazz es', function (answer) { w.asked.push(answer); }, function (list) { w.got.push(list); }, true);
  w.asked[2](null);
  assert.strictEqual(w.got[2], null, 'with none kept there is nothing to hand');
});

// The app of another version made its lists by other rules: what it kept is not shown.
function versioned(storage, version) {
  var w = { at: 1000 * DAY, storage: storage, asked: [], got: [] };
  w.lists = createLists(w.storage, function () { return w.at; }, version);
  w.get = function () { w.lists.get('genre rock es', function (answer) { w.asked.push(answer); }, function (list) { w.got.push(list); }); };
  return w;
}

t('a list kept by another version of the app is not shown: it is asked for like one nobody kept', function () {
  var storage = memoryStorage();
  var old = versioned(storage, '1.1.11');
  old.get();
  old.asked[0]([station(1)]);
  var same = versioned(storage, '1.1.11');
  same.get();
  assert.strictEqual(same.asked.length, 0, 'the same version shows what it kept');
  assert.deepStrictEqual(same.got, [[station(1)]]);
  var next = versioned(storage, '1.1.12');
  next.get();
  assert.strictEqual(next.asked.length, 1, 'the next one asks');
  assert.deepStrictEqual(next.got, [], 'and shows nothing of the old');
  next.asked[0]([station(2)]);
  assert.deepStrictEqual(next.got, [[station(2)]]);
  var after = versioned(storage, '1.1.12');
  after.get();
  assert.deepStrictEqual(after.got, [[station(2)]], 'and keeps its own');
  assert.strictEqual(JSON.stringify(storage.items).indexOf('Station 1'), -1, 'the old list is not kept any more');
});

t('a list kept before the lists said who made them is not shown either', function () {
  var storage = memoryStorage();
  storage.setItem(KEY, JSON.stringify({ 'genre rock es': { at: 1000 * DAY - HOUR, stations: [station(1)] } }));
  var w = versioned(storage, '1.1.12');
  w.get();
  assert.strictEqual(w.asked.length, 1);
  assert.deepStrictEqual(w.got, []);
});
