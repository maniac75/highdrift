var assert = require('assert');
var t = require('./t');
var createSettings = require('../app/js/settings').createSettings;
var createPlaylist = require('../app/js/playlist').createPlaylist;

function memoryStorage() {
  var items = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(items, key) ? items[key] : null; },
    setItem: function (key, value) { items[key] = String(value); }
  };
}

// Six videos: A1..A3 in category A, B1..B3 in category B.
function catalog() {
  var videos = [];
  ['A', 'B'].forEach(function (category) {
    for (var i = 1; i <= 3; i++) {
      videos.push({ id: category + i, category: category, uhd: 'u', hd: 'h', en: category + i, es: category + i });
    }
  });
  return { format: 2, categories: [{ id: 'A' }, { id: 'B' }], videos: videos };
}

// A repeatable random sequence.
function seeded(seed) {
  return function () {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

function ids(list) { return list.map(function (video) { return video.id; }); }

function take(playlist, count) {
  var taken = [playlist.current()];
  playlist.shown();
  for (var i = 1; i < count; i++) {
    taken.push(playlist.next());
    playlist.shown();
  }
  return ids(taken);
}

t('no repeats until all were seen', function () {
  for (var seed = 1; seed < 40; seed++) {
    var playlist = createPlaylist(catalog(), createSettings(memoryStorage(), 'en'), seeded(seed));
    var round = take(playlist, 6);
    assert.deepStrictEqual(round.slice().sort(), ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'], 'seed ' + seed);
  }
});

t('the seen list survives a restart', function () {
  var settings = createSettings(memoryStorage(), 'en');
  var first = take(createPlaylist(catalog(), settings, seeded(3)), 4);
  var after = take(createPlaylist(catalog(), settings, seeded(5)), 2);
  assert.deepStrictEqual(first.concat(after).sort(), ['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
});

t('the first of a new round is not the last of the previous', function () {
  for (var seed = 1; seed < 40; seed++) {
    var playlist = createPlaylist(catalog(), createSettings(memoryStorage(), 'en'), seeded(seed));
    var round = take(playlist, 6);
    assert.notStrictEqual(playlist.next().id, round[5], 'seed ' + seed);
  }
});

t('peekNext equals the following next', function () {
  var playlist = createPlaylist(catalog(), createSettings(memoryStorage(), 'en'), seeded(7));
  for (var i = 0; i < 15; i++) {
    var peeked = playlist.peekNext();
    assert.strictEqual(playlist.peekNext(), peeked, 'asking twice gives the same');
    assert.strictEqual(playlist.next(), peeked);
  }
});

t('previous returns the last one watched and stays at the oldest', function () {
  var playlist = createPlaylist(catalog(), createSettings(memoryStorage(), 'en'), seeded(11));
  var watched = take(playlist, 3);
  assert.strictEqual(playlist.previous().id, watched[1]);
  assert.strictEqual(playlist.previous().id, watched[0]);
  assert.strictEqual(playlist.previous().id, watched[0]);
  assert.strictEqual(playlist.current().id, watched[0]);
});

t('next after previous goes forward again', function () {
  var playlist = createPlaylist(catalog(), createSettings(memoryStorage(), 'en'), seeded(13));
  var watched = take(playlist, 3);
  playlist.previous();
  playlist.previous();
  assert.strictEqual(playlist.peekNext().id, watched[1]);
  assert.strictEqual(playlist.next().id, watched[1]);
  assert.strictEqual(playlist.next().id, watched[2]);
  var fresh = playlist.next().id;
  assert.ok(watched.indexOf(fresh) < 0, 'then a new one');
});

t('hiding the current video moves on and never shows it again', function () {
  var settings = createSettings(memoryStorage(), 'en');
  var playlist = createPlaylist(catalog(), settings, seeded(17));
  playlist.next();
  var hidden = playlist.current().id;
  var after = playlist.hide(playlist.current());
  assert.notStrictEqual(after.id, hidden);
  assert.strictEqual(playlist.current(), after);
  assert.deepStrictEqual(settings.get('hidden'), [hidden]);
  for (var i = 0; i < 30; i++) assert.notStrictEqual(playlist.next().id, hidden);
  for (var k = 0; k < 40; k++) assert.notStrictEqual(playlist.previous().id, hidden);
  var restarted = createPlaylist(catalog(), settings, seeded(19));
  assert.ok(take(restarted, 20).indexOf(hidden) < 0);
});

t('categories filter', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.set('categories', ['B']);
  var playlist = createPlaylist(catalog(), settings, seeded(23));
  take(playlist, 12).forEach(function (id) { assert.strictEqual(id.charAt(0), 'B'); });
  settings.set('categories', ['A']);
  playlist.refilter();
  for (var i = 0; i < 12; i++) assert.strictEqual(playlist.next().id.charAt(0), 'A');
});

t('a refilter changes what peekNext promised', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.set('categories', ['B']);
  var playlist = createPlaylist(catalog(), settings, seeded(29));
  assert.strictEqual(playlist.peekNext().id.charAt(0), 'B');
  settings.set('categories', ['A']);
  playlist.refilter();
  assert.strictEqual(playlist.peekNext().id.charAt(0), 'A');
});

t('all hidden in the chosen categories falls back to other visible videos, then to all', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.set('categories', ['A']);
  settings.set('hidden', ['A1', 'A2', 'A3']);
  var playlist = createPlaylist(catalog(), settings, seeded(31));
  take(playlist, 8).forEach(function (id) { assert.strictEqual(id.charAt(0), 'B'); });
  settings.set('hidden', ['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
  playlist.refilter();
  var all = [];
  for (var i = 0; i < 6; i++) all.push(playlist.next().id);
  assert.strictEqual(all.length, 6, 'still plays');
});

t('hiding the last visible video still leaves something to play', function () {
  var one = { format: 2, categories: [], videos: [{ id: 'X', category: 'A', uhd: 'u', hd: 'h', en: 'X', es: 'X' }] };
  var playlist = createPlaylist(one, createSettings(memoryStorage(), 'en'), seeded(37));
  assert.strictEqual(playlist.hide(playlist.current()).id, 'X');
  assert.strictEqual(playlist.next().id, 'X');
});

t('showHidden restores all', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.set('hidden', ['A1', 'B2']);
  var playlist = createPlaylist(catalog(), settings, seeded(41));
  playlist.showHidden();
  assert.deepStrictEqual(settings.get('hidden'), []);
  assert.deepStrictEqual(take(playlist, 6).sort(), ['A1', 'A2', 'A3', 'B1', 'B2', 'B3']);
});

t('seen ids no longer in the catalogue are forgotten', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.set('seen', ['GONE1', 'GONE2', 'A1']);
  createPlaylist(catalog(), settings, seeded(43));
  assert.ok(settings.get('seen').indexOf('GONE1') < 0);
});

t('a video passed over without being shown is not seen, and still gets its turn', function () {
  for (var seed = 1; seed < 40; seed++) {
    var settings = createSettings(memoryStorage(), 'en');
    var playlist = createPlaylist(catalog(), settings, seeded(seed));
    playlist.shown();
    var first = playlist.current().id;
    var skipped = [playlist.next().id, playlist.next().id];
    var rest = [];
    for (var i = 0; i < 3; i++) { rest.push(playlist.next().id); playlist.shown(); }
    assert.deepStrictEqual(settings.get('seen').sort(), [first].concat(rest).sort(), 'seed ' + seed);
    assert.strictEqual([first].concat(skipped, rest).sort().join(), 'A1,A2,A3,B1,B2,B3', 'the new ones come first');
    var later = [];
    for (var k = 0; k < 2; k++) { later.push(playlist.next().id); playlist.shown(); }
    assert.deepStrictEqual(later.sort(), skipped.sort(), 'then the ones passed over');
  }
});

t('chosen categories no longer in the catalogue are forgotten', function () {
  var settings = createSettings(memoryStorage(), 'en');
  settings.set('categories', ['GONE', 'B']);
  createPlaylist(catalog(), settings, seeded(47));
  assert.deepStrictEqual(settings.get('categories'), ['B']);
  settings.set('categories', ['GONE']);
  createPlaylist(catalog(), settings, seeded(47));
  assert.deepStrictEqual(settings.get('categories'), [], 'none left means all');
});

t('hiding the video just left keeps the one that is coming', function () {
  var settings = require('../app/js/settings').createSettings({ getItem: function () { return null; }, setItem: function () {} }, 'en');
  var videos = ['A', 'B', 'C'].map(function (id) { return { id: id, category: 'X' }; });
  var playlist = require('../app/js/playlist').createPlaylist({ videos: videos, categories: [] }, settings, function () { return 0; });
  var left = playlist.current();
  var coming = playlist.next();
  assert.strictEqual(playlist.hide(left), coming);
  assert.strictEqual(playlist.current(), coming);
  assert.deepStrictEqual(settings.get('hidden'), [left.id]);
  assert.strictEqual(playlist.previous(), coming, 'it is gone from the history too');
});
