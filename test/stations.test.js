var assert = require('assert');
var http = require('http');
var t = require('./t');
var createStations = require('../service/stations').createStations;
var fetch = require('../service/stations').fetch;
var service = require('../service/relay');

var ID = '11111111-2222-3333-4444-555555555555';

function id(n) { return ('00000000' + n).slice(-8) + '-2222-3333-4444-555555555555'; }

// One station as the directory lists it.
function listed(n, changes) {
  var one = { stationuuid: id(n), name: 'Station ' + n, url: 'http://playlist.example/' + n + '.m3u',
    url_resolved: 'http://stream.example/' + n, codec: 'MP3', bitrate: 128, hls: 0, lastcheckok: 1, tags: 'jazz' };
  Object.keys(changes || {}).forEach(function (key) { one[key] = changes[key]; });
  return one;
}

// A directory whose servers answer as told: answers(host, path, secure) -> text, or an error to fail with.
function world(answers, found) {
  var w = { asked: [], lookups: 0, time: 1000000, probed: [], waits: [], says: function () { return 'A - B'; } };
  w.stations = createStations({
    // What a station says it plays: a text, '' for nothing, null for no answer, undefined to never answer.
    probe: function (url, done) {
      var said = w.says(url);
      w.probed.push(url);
      if (said !== undefined) setTimeout(function () { done(said); }, 0);
    },
    wait: function (ms, fn) {
      var one = { ms: ms, fn: fn, cancelled: false };
      w.waits.push(one);
      return function () { one.cancelled = true; };
    },
    agent: 'Highdrift/9.9.9',
    now: function () { return w.time; },
    shuffle: function (list) { return list; },
    resolve: function (done) { w.lookups++; setTimeout(function () { done(found === undefined ? ['a.api.radio-browser.info', 'b.api.radio-browser.info'] : found); }, 0); },
    get: function (host, path, secure, done) {
      w.asked.push((secure ? 'https://' : 'http://') + host + path);
      var answer = answers(host, path, secure);
      setTimeout(function () { if (answer instanceof Error) done(answer); else done(null, answer); }, 0);
    }
  });
  return w;
}

function failure(code) { var error = new Error(code || 'down'); error.code = code; return error; }

t('lists the stations of a genre: the most listened that are light and working, with what the app needs', function (done) {
  var all = [];
  for (var n = 1; n <= 40; n++) all.push(listed(n));
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('jazz', function (list) {
    assert.deepEqual(w.asked, ['https://a.api.radio-browser.info/json/stations/search?tag=jazz&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=200']);
    assert.strictEqual(list.length, 30);
    assert.deepEqual(list[0], { id: 'rb-' + id(1), name: 'Station 1', url: 'http://stream.example/1' });
    assert.deepEqual(list[29], { id: 'rb-' + id(30), name: 'Station 30', url: 'http://stream.example/30' });
    done();
  });
});

t('a genre of two words is asked for whole', function (done) {
  var w = world(function () { return '[]'; });
  w.stations.list('hip hop', function (list) {
    assert.ok(w.asked[0].indexOf('tag=hip%20hop&hidebroken') > 0);
    assert.deepEqual(list, []);
    done();
  });
});

t('leaves out what the TV cannot play, what is broken, what repeats and what is not a station', function (done) {
  var w = world(function () {
    return JSON.stringify([
      listed(1, { hls: 1 }),
      listed(2, { codec: 'OGG' }),
      listed(3, { lastcheckok: 0 }),
      listed(4, { url_resolved: 'rtmp://stream.example/4' }),
      listed(5, { url_resolved: '' }),
      listed(6, { name: '   ' }),
      listed(7, { stationuuid: 'not-an-id' }),
      listed(8, { codec: 'AAC+', name: '  \tRadio\u0007  Ocho\n ' }),
      listed(9, { url_resolved: 'http://stream.example/8' }),
      listed(10, { name: 'radio OCHO' }),
      listed(11, { codec: 'aac', url_resolved: 'https://stream.example/11', name: new Array(60).join('a') }),
      // An address longer than the TV keeps: it could be listed and never played.
      listed(12, { url_resolved: 'http://stream.example/12?token=' + new Array(480).join('k') }),
      'rubbish', null, { name: 'no fields' }
    ]);
  });
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list, [
      { id: 'rb-' + id(8), name: 'Radio Ocho', url: 'http://stream.example/8' },
      { id: 'rb-' + id(11), name: new Array(41).join('a'), url: 'https://stream.example/11' }
    ]);
    done();
  });
});

t('a station of every genre is of none, a name is shown without its ornaments, and some names are not for a living room', function (done) {
  var w = world(function () {
    return JSON.stringify([
      listed(1, { tags: 'jazz,pop,rock,blues,soul,funk' }),
      listed(2, { tags: ' jazz, smooth jazz ,, lounge,easy listening,chillout ', name: '- 0 N - Smooth Jazz' }),
      listed(3, { name: '## || Radio Tres ||' }),
      listed(4, { name: 'EROTICA Lounge' }),
      listed(5, { name: '---' }),
      listed(6, { name: 'Sex Radio' }),
      listed(7, { name: 'Essex FM' })
    ]);
  });
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['0 N - Smooth Jazz', 'Radio Tres', 'Essex FM'],
      'a station that says the genre in its name is of it as much as one whose tags are mostly of it');
    done();
  });
});

t('a name does not say how the station is sent', function (done) {
  var w = world(function () {
    return JSON.stringify([
      listed(1, { name: 'SomaFM Space Station Soma (128k AAC)' }),
      listed(2, { name: 'Radio Dos [MP3 192kbps]' }),
      listed(3, { name: 'Radio Tres (aac+ 64 kbps) ' }),
      listed(4, { name: 'Antena 1 Sao Paulo, SP (ZYD823 94,7 MHz)' }),
      listed(5, { name: 'Rock (Classic)' }),
      listed(6, { name: '(128k MP3)' }),
      listed(7, { name: 'SmoothJazz.com 128k mp3' }),
      listed(8, { name: 'a.m. ambient | 128 kbps' }),
      listed(9, { name: 'Radio 105' })
    ]);
  });
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['SomaFM Space Station Soma', 'Radio Dos', 'Radio Tres',
      'Antena 1 Sao Paulo, SP (ZYD823 94,7 MHz)', 'Rock (Classic)', 'SmoothJazz.com', 'a.m. ambient', 'Radio 105']);
    done();
  });
});

t('the stations of Christmas have a genre of their own and are in no other', function (done) {
  var all = [listed(1, { name: 'SomaFM Christmas Rocks!' }), listed(2, { name: '80s80s XMAS' }), listed(3, { name: 'Radio Tres', tags: 'jazz,christmas' }),
    listed(4, { name: 'Radio Weihnachten' }), listed(5, { name: 'Navidad FM' }), listed(6, { name: 'Radio Nacional' }),
    listed(7, { name: 'Noel Jazz' }), listed(8, { name: 'Radio Seis', tags: 'jazz,xmas music' }), listed(9, { name: 'Billie Holiday Radio' })];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Radio Nacional', 'Billie Holiday Radio']);
    w.stations.list('christmas', function (season) {
      assert.deepEqual(season.map(function (each) { return each.name; }), ['SomaFM Christmas Rocks!', '80s80s XMAS', 'Radio Tres',
        'Radio Weihnachten', 'Navidad FM', 'Noel Jazz', 'Radio Seis']);
      done();
    });
  });
});

t('a station is listed under one genre only: the one most of its tags speak of', function (done) {
  var all = [
    listed(1, { tags: 'pop,rock' }),
    listed(2, { tags: '80s, Pop ,rock' }),
    listed(3, { tags: 'ROCK' }),
    listed(4, { tags: 'classic rock,pop rock' }),
    listed(5, { tags: 'pop,top 40' }),
    listed(6, { tags: 'ambient,chillout,lounge' }),
    listed(7, { tags: 'ambient,space' }),
    listed(8, { tags: '1960s,1970s,1980s,classic rock' }),
    listed(9, { tags: 'news,pop,rock,talk' }),
    listed(10, { tags: '1990s' }),
    listed(11, { tags: '80s rock,hard rock,metal' }),
    listed(12, { tags: '1970s,rock' }),
    listed(13, { tags: 'news,talk' }),
    listed(14, { tags: '' }),
    listed(15, { tags: 'Classic Rock,rock,hard rock' }),
    listed(16, { tags: 'classic rock,hits,pop,top 40' }),
    listed(17, { tags: 'meditation,relaxation,sleep' }),
    listed(18, { tags: 'ambient,meditation' }),
    listed(19, { tags: 'healing,new age,yoga' }),
    listed(20, { tags: 'ambient,drone,sleep' }),
    listed(21, { tags: 'ambient,ambient and relaxation music,zen ambient,meditation' })
  ];
  var w = world(function () { return JSON.stringify(all); });
  var found = {};
  var genres = ['rock', 'classic rock', 'pop', 'top 40', '80s', '90s', 'ambient', 'chillout', 'lounge', 'meditation'];
  (function next() {
    var genre = genres.shift();
    if (genre) {
      w.stations.list(genre, function (list) {
        found[genre] = list.map(function (each) { return Number(each.name.split(' ')[1]); });
        next();
      });
      return;
    }
    assert.deepEqual(found, { rock: [3, 12], 'classic rock': [4, 8, 15], pop: [1, 9], 'top 40': [5, 16], '80s': [2, 11], '90s': [10], ambient: [7, 20, 21],
      chillout: [6], lounge: [], meditation: [17, 18, 19] },
      'one decade makes a station of that decade; several say only that it plays old music; classic rock is rock with that tag');
    done();
  })();
});

t('the genres of today: the hits of the day, hip hop, reggaeton, dance, indie, K-pop and the two decades of this century', function (done) {
  var all = [
    listed(1, { tags: 'hip hop,rap' }),
    listed(2, { tags: 'pop,r&b,rap' }),
    listed(3, { tags: 'reggaeton,latin' }),
    listed(4, { tags: 'salsa,bachata' }),
    listed(5, { tags: 'merengue bachata,reggaeton,urbano' }),
    listed(6, { tags: 'dance,electro,house' }),
    listed(7, { tags: 'techno,house' }),
    listed(8, { tags: 'indie,indie pop,indie rock' }),
    listed(9, { tags: 'alternative rock,classic rock,rock' }),
    listed(10, { tags: '2000s' }),
    listed(11, { tags: '2010s,pop' }),
    listed(12, { tags: '2000s,2010s,pop' }),
    listed(13, { tags: 'k-pop,pop' }),
    listed(14, { tags: 'kpop' }),
    listed(15, { tags: 'hits,pop,top 40' }),
    listed(16, { tags: 'classic hits,pop' }),
    listed(17, { tags: 'charts,hits,pop,top 40' }),
    listed(18, { tags: 'hard rock,metal' }),
    listed(19, { tags: 'hits' }),
    listed(20, { tags: 'latin,latin urban,pop latino' }),
    listed(21, { tags: 'trap' }),
    listed(22, { tags: 'chr,dance,español,latin,latin music,latino,pop,pop latino,reggaeton,top 40,trap' }),
    listed(23, { tags: 'alternative,rock' }),
    listed(24, { name: 'Only Hits K-Pop', tags: 'pop,hits' })
  ];
  var w = world(function () { return JSON.stringify(all); });
  var found = {};
  var genres = ['hip hop', 'soul', 'latin', 'reggaeton', 'electronic', 'dance', 'rock', 'classic rock', 'indie', '2000s', '2010s', 'kpop',
    'top 40', 'pop'];
  (function next() {
    var genre = genres.shift();
    if (genre) {
      w.stations.list(genre, function (list) {
        found[genre] = list.map(function (each) { return /^Station/.test(each.name) ? Number(each.name.split(' ')[1]) : each.name; }).sort();
        next();
      });
      return;
    }
    assert.deepEqual(found, { 'hip hop': [1, 2, 21], soul: [], latin: [4], reggaeton: [20, 22, 3, 5], electronic: [7], dance: [6], rock: [18],
      'classic rock': [9], indie: [23, 8], '2000s': [10], '2010s': [11], kpop: [13, 14, 'Only Hits K-Pop'], 'top 40': [15, 17, 19], pop: [12, 16] },
      'each station under one of them only');
    done();
  })();
});

t('hip hop is asked for as rap too, indie as alternative, and K-pop under its two spellings and by name', function (done) {
  var w = world(function () { return '[]'; });
  function asks() {
    var made = w.asked.map(function (each) { return /[?&]((?:tag|name)=[^&]*)/.exec(each)[1]; }).sort();
    w.asked = [];
    return made;
  }
  w.stations.list('hip hop', function () {
    assert.deepEqual(asks(), ['tag=hip%20hop', 'tag=rap']);
    w.stations.list('indie', function () {
      assert.deepEqual(asks(), ['tag=alternative', 'tag=indie']);
      w.stations.list('kpop', function () {
        assert.deepEqual(asks(), ['name=k-pop', 'name=kpop', 'tag=k-pop', 'tag=kpop']);
        w.stations.list('top 40', function () {
          assert.deepEqual(asks(), ['tag=top%2040']);
          done();
        });
      });
    });
  });
});

t('reggaeton, as the latin genre it is a part of, lists the stations in Spanish and Portuguese with those of the viewer', function (done) {
  var all = [listed(1, { tags: 'reggaeton', language: 'german' }), listed(2, { tags: 'reggaeton', language: 'spanish' }),
    listed(3, { tags: 'reggaeton', language: 'portuguese' }), listed(4, { tags: 'reggaeton', language: 'english' })];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('reggaeton', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Station 2', 'Station 3', 'Station 4', 'Station 1']);
    w.stations.list('reggae', function (reggae) {
      assert.deepEqual(reggae, [], 'reggaeton has the letters of reggae and is not it');
      done();
    });
  }, 'fr');
});

t('a station that says meditation or reiki in its name is of meditation, whatever its tags, and is looked for by name too', function (done) {
  var named = listed(1, { name: 'Radio Calm - Meditation', tags: 'ambient,chillout' });
  // The directory finds the letters anywhere: a free church (Freikirche) is no reiki.
  var reiki = [listed(4, { name: 'Radio Uno - Reiki', tags: 'instrumental,piano' }), listed(5, { name: 'Livestream Freikirche', tags: 'christian' })];
  var w = world(function (host, path) {
    return JSON.stringify(/[?&]name=meditation/.test(path) ? [named] : /[?&]name=reiki/.test(path) ? reiki :
      /[?&]tag=meditation/.test(path) ? [listed(2, { tags: 'meditation' })] : [named, listed(3, { tags: 'ambient' })]);
  });
  w.stations.list('meditation', function (list) {
    assert.deepEqual(w.asked.sort(), [
      'https://a.api.radio-browser.info/json/stations/search?name=meditation&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=200',
      'https://a.api.radio-browser.info/json/stations/search?name=reiki&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=200',
      'https://a.api.radio-browser.info/json/stations/search?tag=meditation&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=200']);
    assert.deepEqual(list.map(function (each) { return each.name; }).sort(), ['Radio Calm - Meditation', 'Radio Uno - Reiki', 'Station 2']);
    w.stations.list('ambient', function (ambient) {
      assert.deepEqual(ambient.map(function (each) { return each.name; }), ['Station 3'], 'and of no other genre');
      assert.strictEqual(w.asked.length, 4, 'the other genres are asked for by tag alone');
      done();
    });
  });
});

t('those whose tags mostly speak of the genre go first, whatever they say; the others only fill the list', function (done) {
  var all = [listed(1, { tags: 'jazz,news,talk,sports' }), listed(2), listed(3, { tags: 'smooth jazz' }), listed(4, { tags: 'jazz,swing' }),
    listed(5, { tags: 'jazz,hits,oldies' })];
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return /[25]$/.test(url) ? '' : /4$/.test(url) ? null : 'A - B'; };
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Station 3', 'Station 2', 'Station 1', 'Station 5']);
    done();
  });
});

t('the genres are those of the menu of the app, each once', function () {
  var mine = require('../service/stations').GENRES.slice().sort();
  var menu = require('../app/js/radio').GENRES.map(function (genre) { return genre.id; }).sort();
  assert.deepEqual(mine, menu);
});

t('each station is asked what it plays: those that say it come first, the silent after, the dead are left out', function (done) {
  var all = [];
  for (var n = 1; n <= 8; n++) all.push(listed(n));
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) {
    var n = Number(url.split('/').pop());
    return n === 1 || n === 6 ? '' : n === 2 || n === 7 ? null : 'Song ' + n;
  };
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }),
      ['Station 3', 'Station 4', 'Station 5', 'Station 8', 'Station 1', 'Station 6']);
    assert.strictEqual(w.probed.length, 8);
    assert.strictEqual(w.probed[0], 'http://stream.example/1');
    w.stations.list('jazz', function () {
      assert.strictEqual(w.probed.length, 8, 'the list that is kept is the one already sorted');
      done();
    });
  });
});

t('a station that gives its own name as the song says nothing', function (done) {
  var all = [listed(1, { name: 'ROCK FM Classic Rock' }), listed(2, { name: 'Radio Dos' }), listed(3, { name: 'Radio Tres' }),
    listed(4, { name: 'Jazz' })];
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) {
    return /1$/.test(url) ? 'rock fm - Classic Rock' : /2$/.test(url) ? 'RADIO DOS' : /3$/.test(url) ? 'Tres' : 'Miles Davis - Jazz Track';
  };
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Jazz', 'ROCK FM Classic Rock', 'Radio Dos', 'Radio Tres']);
    done();
  });
});

t('a station at the door of its server is asked again as the old servers want it, and listed with that address', function (done) {
  var all = [listed(1, { url_resolved: 'http://old.example:8000/' }), listed(2, { url_resolved: 'https://old.example:9000' }),
    listed(3, { url_resolved: 'http://gone.example:8000/' }), listed(4, { url_resolved: 'http://stream.example/live' })];
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return /old\.example:\d+\/;$/.test(url) ? 'A - B' : null; };
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.url; }), ['http://old.example:8000/;', 'https://old.example:9000/;']);
    assert.deepEqual(w.probed, ['http://old.example:8000/', 'https://old.example:9000', 'http://gone.example:8000/', 'http://stream.example/live',
      'http://old.example:8000/;', 'https://old.example:9000/;', 'http://gone.example:8000/;']);
    done();
  });
});

t('eight stations are asked at a time, sixty at most, and thirty that say their song are enough', function (done) {
  var all = [];
  for (var n = 1; n <= 150; n++) all.push(listed(n));
  var w = world(function () { return JSON.stringify(all); });
  var pending = [];
  w.says = function () { return undefined; };
  var real = createStations({
    resolve: function (found) { found(['a.api.radio-browser.info']); },
    get: function (host, path, secure, got) { got(null, JSON.stringify(all)); },
    wait: function () { return function () {}; },
    probe: function (url, said) { pending.push(said); }
  });
  var silent = createStations({
    resolve: function (found) { found(['a.api.radio-browser.info']); },
    get: function (host, path, secure, got) { got(null, JSON.stringify(all)); },
    wait: function () { return function () {}; },
    probe: function (url, said) { w.probed.push(url); setTimeout(function () { said(''); }, 0); }
  });
  real.list('jazz', function (list) {
    assert.strictEqual(list.length, 30);
    assert.strictEqual(pending.length, 7, 'no more were started once thirty had answered');
    silent.list('jazz', function (quiet) {
      assert.strictEqual(w.probed.length, 60);
      assert.strictEqual(quiet.length, 30);
      done();
    });
  });
  assert.strictEqual(pending.length, 8);
  (function answer(n) {
    if (n > 30) return;
    assert.strictEqual(pending.length, 8, 'never more than eight wait');
    pending.shift()('Song');
    setTimeout(function () { answer(n + 1); }, 0);
  })(1);
});

t('the asking ends at six seconds: those not heard from go last; with none that answers, the list comes as the directory gave it', function (done) {
  var all = [];
  for (var n = 1; n <= 5; n++) all.push(listed(n));
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return /\/[24]$/.test(url) ? 'Song' : undefined; };
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Station 2', 'Station 4', 'Station 1', 'Station 3', 'Station 5'],
      'a slow TV still gets a whole list: those it had no time to ask go last');
    var none = world(function () { return JSON.stringify(all); });
    none.says = function () { return null; };
    none.stations.list('jazz', function (whole) {
      assert.strictEqual(whole.length, 5, 'the stations may be fine and this TV cut off from them');
      done();
    });
  });
  setTimeout(function () {
    var limit = w.waits.filter(function (one) { return !one.cancelled; })[0];
    assert.strictEqual(limit.ms, 6000);
    limit.fn();
  }, 20);
});

t('with twenty stations heard from, those not heard from are not listed: they may be dead', function (done) {
  var all = [];
  for (var n = 1; n <= 40; n++) all.push(listed(n));
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return Number(url.split('/').pop()) <= 22 ? 'Song' : undefined; };
  w.stations.list('jazz', function (list) {
    assert.strictEqual(list.length, 22);
    assert.strictEqual(list[21].name, 'Station 22');
    done();
  });
  setTimeout(function () {
    w.waits.filter(function (one) { return !one.cancelled; })[0].fn();
  }, 30);
});

t('by itself it asks with the reader of songs, four seconds each, and one that answered but was slow to say its song says nothing', function (done) {
  var asked = [];
  var real = createStations({
    resolve: function (found) { found(['a.api.radio-browser.info']); },
    get: function (host, path, secure, got) { got(null, JSON.stringify([listed(1), listed(2), listed(3)])); },
    readSong: function (url, said, options) {
      asked.push(url + ' ' + options.timeoutMs + ' ' + options.web + ' ' + JSON.stringify(options.late));
      said(/1$/.test(url) ? null : /2$/.test(url) ? '' : 'A - B');
    }
  });
  real.list('jazz', function (list) {
    assert.deepEqual(asked, ['http://stream.example/1 4000 true ""', 'http://stream.example/2 4000 true ""', 'http://stream.example/3 4000 true ""'],
      'four seconds each, and only an answer a TV can play counts');
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Station 3', 'Station 2']);
    done();
  });
});

t('a station that asked to be left out is not listed', function (done) {
  var plain = createStations({ excluded: [id(1)], probe: function (url, said) { said('A - B'); }, resolve: function (found) { found(['a.api.radio-browser.info']); },
    get: function (host, path, secure, got) { got(null, JSON.stringify([listed(1), listed(2)])); } });
  plain.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Station 2']);
    done();
  });
});

t('a server that fails or sends rubbish is passed over, three at most', function (done) {
  var w = world(function (host) {
    if (host === 'a.api.radio-browser.info') return failure('ECONNREFUSED');
    if (host === 'b.api.radio-browser.info') return '<html>busy</html>';
    if (host === 'c.api.radio-browser.info') return JSON.stringify([listed(1)]);
    return '[]';
  }, ['a.api.radio-browser.info', 'b.api.radio-browser.info', 'c.api.radio-browser.info', 'd.api.radio-browser.info']);
  w.stations.list('jazz', function (list) {
    assert.strictEqual(list.length, 1);
    assert.deepEqual(w.asked.map(function (url) { return url.split('/json')[0]; }),
      ['https://a.api.radio-browser.info', 'https://b.api.radio-browser.info', 'https://c.api.radio-browser.info']);
    var none = world(function () { return failure('ETIMEDOUT'); },
      ['a.api.radio-browser.info', 'b.api.radio-browser.info', 'c.api.radio-browser.info', 'd.api.radio-browser.info']);
    none.stations.list('jazz', function (nothing) {
      assert.strictEqual(nothing, null);
      assert.strictEqual(none.asked.length, 3);
      done();
    });
  });
});

t('a server whose certificate this Node cannot place is asked again without the lock', function (done) {
  var w = world(function (host, path, secure) {
    return secure ? failure('UNABLE_TO_GET_ISSUER_CERT_LOCALLY') : JSON.stringify([listed(1)]);
  });
  w.stations.list('jazz', function (list) {
    assert.strictEqual(list.length, 1);
    assert.deepEqual(w.asked.map(function (url) { return url.split('/json')[0]; }),
      ['https://a.api.radio-browser.info', 'http://a.api.radio-browser.info']);
    done();
  });
});

t('a lookup that does not answer is waited for four seconds, then the servers it knows are asked', function (done) {
  var asked = [];
  var waits = [];
  var late = null;
  var silent = createStations({
    resolve: function (found) { late = found; },
    wait: function (ms, fn) {
      var one = { ms: ms, fn: fn, cancelled: false };
      waits.push(one);
      return function () { one.cancelled = true; };
    },
    shuffle: function (list) { return list; },
    probe: function (url, said) { said('A - B'); },
    get: function (host, path, secure, got) { asked.push(host); got(null, JSON.stringify([listed(1)])); }
  });
  silent.list('jazz', function (list) {
    assert.deepEqual(asked, ['de1.api.radio-browser.info']);
    assert.strictEqual(list.length, 1);
    // The answer that comes after all is not taken twice.
    late(['a.api.radio-browser.info']);
    silent.list('rock', function () {
      assert.deepEqual(asked, ['de1.api.radio-browser.info', 'de1.api.radio-browser.info'], 'what was settled stays for its hour');
      done();
    });
  });
  assert.strictEqual(asked.length, 0, 'it waits for the lookup first');
  assert.deepEqual(waits.map(function (one) { return one.ms; }), [4000]);
  waits[0].fn();
});

t('a lookup that answers in time ends its wait', function (done) {
  var w = world(function () { return JSON.stringify([listed(1)]); });
  w.stations.list('jazz', function () {
    assert.strictEqual(w.waits[0].ms, 4000);
    assert.strictEqual(w.waits[0].cancelled, true);
    done();
  });
});

t('a long name is cut between two words, not inside one', function (done) {
  var w = world(function () {
    return JSON.stringify([
      listed(1, { name: 'Blue Lake - Smooth Evening Music, Saturday Sessions' }),
      listed(2, { name: 'Radio Uno Dos Tres Cuatro Cinco Seis SieteOchoNueve' }),
      listed(3, { name: 'Abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz and more' }),
      listed(4, { name: 'Exactly forty letters long, this name is' }),
      listed(5, { name: 'FM Abcdefghijklmnopqrstuvwxyzabcdefghijklmnop' })
    ]);
  });
  w.stations.list('jazz', function (list) {
    var names = {};
    list.forEach(function (each) { names[each.id.slice(3, 11)] = each.name; });
    assert.deepEqual(names, {
      '00000001': 'Blue Lake - Smooth Evening Music',
      '00000002': 'Radio Uno Dos Tres Cuatro Cinco Seis',
      '00000003': 'Abcdefghijklmnopqrstuvwxyzabcdefghijklmn',
      '00000004': 'Exactly forty letters long, this name is',
      // A cut at the only space would leave two letters.
      '00000005': 'FM Abcdefghijklmnopqrstuvwxyzabcdefghijk'
    });
    done();
  });
});

t('with no answer to the lookup it asks the servers it knows; the lookup is kept an hour', function (done) {
  var w = world(function () { return '[]'; }, null);
  w.stations.list('jazz', function () {
    assert.ok(/^https:\/\/(de1|fi1)\.api\.radio-browser\.info\//.test(w.asked[0]), w.asked[0]);
    w.stations.list('rock', function () {
      assert.strictEqual(w.lookups, 1);
      w.time += 3600001;
      w.stations.list('pop', function () {
        assert.strictEqual(w.lookups, 2);
        done();
      });
    });
  });
});

t('a list is kept six hours, two asks at once make one, and a failure is not kept', function (done) {
  var fail = true;
  var w = world(function () { return fail ? failure('down') : JSON.stringify([listed(1)]); }, ['a.api.radio-browser.info']);
  w.stations.list('jazz', function (nothing) {
    assert.strictEqual(nothing, null);
    fail = false;
    var got = [];
    function both(list) {
      got.push(list);
      if (got.length < 2) return;
      assert.strictEqual(w.asked.length, 2, 'one for the failure, one for the two asks');
      assert.strictEqual(got[0].length, 1);
      got[0].push('changed');
      w.time += 6 * 3600000 - 1;
      w.stations.list('jazz', function (kept) {
        assert.strictEqual(w.asked.length, 2);
        assert.strictEqual(kept.length, 1, 'what a caller does to its list stays there');
        w.time += 2;
        w.stations.list('jazz', function () {
          assert.strictEqual(w.asked.length, 3);
          done();
        });
      });
    }
    w.stations.list('jazz', both);
    w.stations.list('jazz', both);
  });
});

t('searches the directory by name: stations of any genre, the most listened first, heard like the others', function (done) {
  var all = [listed(1, { name: 'Radio Uno', tags: 'news,talk' }), listed(2, { name: 'Uno Christmas', tags: 'christmas' }),
    listed(3, { name: 'Sex Uno' }), listed(4, { name: 'Uno Mudo' }), listed(5, { name: 'Uno Muerto' })];
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return /4$/.test(url) ? '' : /5$/.test(url) ? null : 'A - B'; };
  w.stations.search('  Radio   Uno ', function (list) {
    assert.strictEqual(w.asked.length, 1);
    assert.ok(w.asked.indexOf('https://a.api.radio-browser.info/json/stations/search?name=Radio%20Uno&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=100') >= 0);
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Radio Uno', 'Uno Christmas', 'Uno Mudo']);
    assert.deepEqual(list[0], { id: 'rb-' + id(1), name: 'Radio Uno', url: 'http://stream.example/1' });
    w.stations.search('radio uno', function (again) {
      assert.strictEqual(again.length, 3);
      assert.strictEqual(w.asked.length, 1, 'the same words are not asked twice');
      w.stations.search('u', function (short) {
        assert.strictEqual(short, null, 'one letter is no search');
        w.stations.search(new Array(60).join('x'), function (long) {
          assert.strictEqual(long, null);
          w.stations.search(null, function (none) {
            assert.strictEqual(none, null);
            assert.strictEqual(w.asked.length, 1);
            done();
          });
        });
      });
    });
  });
});

t('a search by name asks the directory for the names alone, and one by tag for the tags alone', function (done) {
  var named = [listed(1, { name: 'Metal Uno', clickcount: 50 }), listed(2, { name: 'Radio Metal', clickcount: 10 })];
  var tagged = [listed(3, { name: 'Hard FM', tags: 'metal', clickcount: 30 }), listed(1, { name: 'Metal Uno', clickcount: 50 }),
    listed(4, { name: 'Heavy', tags: 'metal', clickcount: 5 })];
  var w = world(function (host, path) { return JSON.stringify(/[?&]name=/.test(path) ? named : tagged); });
  w.stations.search('metal', function (list) {
    assert.deepEqual(w.asked, [
      'https://a.api.radio-browser.info/json/stations/search?name=metal&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=100']);
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Metal Uno', 'Radio Metal']);
    assert.deepEqual(Object.keys(list[0]), ['id', 'name', 'url', 'genre']);
    assert.strictEqual(list[0].genre, 'jazz');
    w.stations.search('metal', function (byTag) {
      assert.strictEqual(w.asked[1],
        'https://a.api.radio-browser.info/json/stations/search?tag=metal&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=100');
      assert.deepEqual(byTag.map(function (each) { return each.name; }), ['Hard FM', 'Heavy', 'Metal Uno'],
        'those whose tags are mostly the word, then the others');
      w.stations.search('METAL', function (again) {
        assert.deepEqual(again.map(function (each) { return each.name; }), ['Metal Uno', 'Radio Metal']);
        assert.strictEqual(w.asked.length, 2, 'each is kept apart, and not asked twice');
        done();
      }, 'name');
    }, 'tag');
  });
});

t('in a search the whole word goes before the same letters inside another, in a name as in a tag', function (done) {
  // The directory finds the letters anywhere: a free church (Freikirche) for reiki.
  var named = [listed(1, { name: 'Livestream Freikirche', tags: 'christian', clickcount: 90 }), listed(2, { name: 'Radio Uno - Reiki', clickcount: 10 })];
  var tagged = [listed(3, { name: 'Mixed', tags: 'news,pop,reiki,talk', clickcount: 80 }), listed(4, { name: 'Healing', tags: 'reiki music', clickcount: 5 }),
    listed(5, { name: 'Church', tags: 'freikirche', clickcount: 70 })];
  var w = world(function (host, path) { return JSON.stringify(/[?&]name=/.test(path) ? named : tagged); });
  w.stations.search('Reiki', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Radio Uno - Reiki', 'Livestream Freikirche']);
    w.stations.search('Reiki', function (byTag) {
      assert.deepEqual(byTag.map(function (each) { return each.name; }), ['Healing', 'Mixed', 'Church']);
      done();
    }, 'tag');
  }, 'name');
});

t('a search the directory does not answer lists nothing, and is asked again the next time', function (done) {
  var none = world(function () { return failure(); });
  none.stations.search('metal', function (nothing) {
    assert.strictEqual(nothing, null);
    none.stations.search('metal', function (again) {
      assert.strictEqual(again, null);
      assert.strictEqual(none.asked.length, 4, 'a failure is not kept: one question to two servers, twice');
      done();
    });
  });
});

function numbered(list) { return list.map(function (each) { return /^Station \d+$/.test(each.name) ? Number(each.name.split(' ')[1]) : each.name; }); }

t('a station in the language of the viewer goes before one that does not say its language, whether it says its song or not', function (done) {
  var all = [listed(1, { tags: 'rock', language: 'english' }), listed(2, { tags: 'rock' }), listed(3, { tags: 'rock', language: 'english' }),
    listed(4, { tags: 'rock,news,talk', language: 'english' })];
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return /[14]$/.test(url) ? '' : 'A - B'; };
  w.stations.list('rock', function (list) {
    assert.deepEqual(numbered(list), [3, 1, 2, 4], 'those that say their song first among their like');
    done();
  }, 'es');
});

t('what a station does not say of its language, its country and the letters of its name do', function (done) {
  var all = [
    listed(1, { tags: 'rock', countrycode: 'TR' }),
    listed(2, { tags: 'rock', countrycode: 'US' }),
    listed(3, { tags: 'rock', countrycode: 'KE' }),
    listed(4, { tags: 'rock', language: 'english,japanese', countrycode: 'JP' }),
    listed(5, { tags: 'rock', language: 'english,french', countrycode: 'us' }),
    listed(6, { name: '\u0420\u0410\u0414\u0418\u041e \u0412\u0410\u041d\u042f', tags: 'rock', language: 'english' }),
    listed(7, { tags: 'rock', language: 'english', countrycode: 'RU' }),
    listed(8, { tags: 'rock', language: 'english,hindi' }),
    listed(9, { tags: 'rock', countrycode: 'BG' }),
    listed(10, { tags: 'rock', countrycode: 'CL' }),
    listed(11, { name: '\u65e5\u672c\u306e\u30b7\u30c6\u30a3\u30dd\u30c3\u30d7', tags: 'rock', countrycode: 'US' })
  ];
  var w = world(function () { return JSON.stringify(all); });
  var cyrillic = '\u0420\u0410\u0414\u0418\u041e \u0412\u0410\u041d\u042f';
  var kana = '\u65e5\u672c\u306e\u30b7\u30c6\u30a3\u30dd\u30c3\u30d7';
  w.stations.list('rock', function (spanish) {
    assert.deepEqual(numbered(spanish), [2, 5, 7, 10, 3, 8, 1, 4, cyrillic, 9, kana],
      'the country says it for one that is silent or names two; a name in other letters is of another language');
    w.stations.list('rock', function (russian) {
      assert.deepEqual(numbered(russian), [2, 5, cyrillic, 7, 3, 8, 1, 4, 9, 10, kana]);
      w.stations.list('rock', function (plain) {
        assert.deepEqual(numbered(plain).length, 11, 'asked without a language, none is set apart');
        done();
      });
    }, 'ru');
  }, 'es');
});

t('a station that says a part of its genre in its name is of that part: Classic Rock, Dance, Indie', function (done) {
  var all = [listed(1, { name: 'ROCK FM Classic Rock', tags: 'hard rock,metal,rock' }), listed(2, { name: 'LOS 40 DANCE', tags: 'electronic' }),
    listed(3, { name: 'The Indie Radio', tags: 'rock' }), listed(4, { name: 'Radio Cuatro', tags: 'electronic' }), listed(5, { name: 'Radio Cinco', tags: 'rock' }),
    listed(6, { name: 'Dance Jazz', tags: 'jazz' }),
    listed(7, { name: 'DropZone', tags: 'dnb,drill,dubstep,edm,hardstyle,riddim,trap,various' })];
  var w = world(function () { return JSON.stringify(all); });
  var found = {};
  var genres = ['rock', 'classic rock', 'indie', 'electronic', 'dance', 'jazz', 'hip hop'];
  (function next() {
    var genre = genres.shift();
    if (genre) { w.stations.list(genre, function (list) { found[genre] = numbered(list); next(); }); return; }
    assert.deepEqual(found, { rock: ['Radio Cinco'], 'classic rock': ['ROCK FM Classic Rock'], indie: ['The Indie Radio'], electronic: ['Radio Cuatro'],
      dance: ['LOS 40 DANCE', 'DropZone'], jazz: ['Dance Jazz'], 'hip hop': [] }, 'a name moves a station inside its genre, never out of it');
    done();
  })();
});

t('the hits of the day are not those of a decade, nor of a station that calls itself classic, gold or oldies', function (done) {
  var all = [listed(1, { tags: '1970s,top 40' }), listed(2, { name: 'Classic American Top 40', tags: 'top 40' }),
    listed(3, { name: 'Gem Radio Gold', tags: 'hits,pop,top 40' }), listed(4, { tags: 'top 40' }), listed(5, { name: '100hitz - Top 40', tags: 'top 40,us' }),
    listed(6, { name: 'All-Star Radio 70s', tags: 'hits' })];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('top 40', function (hits) {
    assert.deepEqual(numbered(hits), [4, '100hitz - Top 40']);
    w.stations.list('pop', function (pop) {
      assert.deepEqual(numbered(pop), ['Gem Radio Gold']);
      done();
    });
  });
});

t('a station that only names the genre among many other things is left out, but when its name says the genre', function (done) {
  var all = [listed(1, { name: '88.9 Noticias', tags: 'am,fm,news,talk,sports,rock,mexico,cdmx,radio,live' }),
    listed(2, { name: 'Rock en Espa\u00f1ol', tags: 'am,fm,news,talk,sports,rock,mexico,cdmx,radio,live' }),
    listed(3, { tags: 'rock,news,talk' }), listed(4, { tags: 'rock' })];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('rock', function (list) {
    assert.deepEqual(numbered(list), ['Rock en Espa\u00f1ol', 4, 3]);
    done();
  });
});

t('a station listed twice under names that differ in spaces or in how it is sent is listed once', function (done) {
  var all = [listed(1, { name: 'FM4 | ORF | HQ' }), listed(2, { name: 'FM4 | ORF' }), listed(3, { name: 'Cuban Flow Radio' }),
    listed(4, { name: 'CubanFlow Radio' }), listed(5, { name: 'Radio HD' })];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('jazz', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['FM4 | ORF', 'Cuban Flow Radio', 'Radio HD']);
    done();
  });
});

t('K-pop is Korean for every viewer', function (done) {
  var all = [listed(1, { tags: 'kpop', language: 'german' }), listed(2, { tags: 'kpop', language: 'korean' }), listed(3, { tags: 'kpop', countrycode: 'KR' })];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('kpop', function (list) {
    assert.deepEqual(numbered(list), [2, 3, 1]);
    done();
  }, 'es');
});

t('with the language of the menu, stations in it or in English alone go first, those that do not say or name another too next, the others only fill', function (done) {
  var all = [
    listed(1, { tags: 'rock', language: 'german', languagecodes: 'de' }),
    listed(2, { tags: 'rock', language: 'hindi', languagecodes: 'hi' }),
    listed(3, { tags: 'rock', language: '', languagecodes: '' }),
    listed(4, { tags: 'rock', language: 'english', languagecodes: 'en' }),
    listed(5, { tags: 'rock', language: 'Español - Latinoamerica', languagecodes: '' }),
    listed(6, { tags: 'rock,news,talk', language: 'spanish', languagecodes: 'es' }),
    listed(7, { tags: 'rock', language: 'american english', languagecodes: '' }),
    listed(8, { tags: 'rock', language: 'german,english', languagecodes: 'de,en' }),
    listed(9, { tags: 'rock', language: 'malayalam', languagecodes: '' }),
    listed(10, { tags: 'rock', language: 'english,hindi', languagecodes: 'en,hi' }),
    listed(11, { tags: 'rock', language: '', languagecodes: 'en,hi' })
  ];
  var w = world(function () { return JSON.stringify(all); });
  function numbers(list) { return list.map(function (each) { return Number(each.name.split(' ')[1]); }); }
  w.stations.list('rock', function (spanish) {
    assert.deepEqual(numbers(spanish), [4, 5, 7, 3, 8, 10, 11, 6, 1, 2, 9],
      'its own and English, then the unsaid and those that name another language too, then those less of the genre, and last the other languages');
    assert.deepEqual(Object.keys(spanish[0]), ['id', 'name', 'url']);
    w.stations.list('rock', function (german) {
      assert.deepEqual(numbers(german), [1, 4, 7, 8, 3, 10, 11, 2, 5, 9, 6]);
      w.stations.list('rock', function (plain) {
        assert.deepEqual(numbers(plain), [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 6], 'asked without a language, none goes first');
        w.stations.list('rock', function (unknown) {
          assert.deepEqual(numbers(unknown), [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 6], 'nor with one the app does not have');
          assert.strictEqual(w.asked.length, 3, 'a list is kept for each language');
          w.stations.list('rock', function (again) {
            assert.deepEqual(numbers(again), numbers(spanish));
            assert.strictEqual(w.asked.length, 3);
            done();
          }, 'es-ES');
        }, 'xx');
      });
    }, 'de');
  }, 'es');
});

t('Latin takes Spanish and Portuguese for its own, whatever the language of the menu', function (done) {
  var all = [
    listed(1, { tags: 'latin', language: 'german', languagecodes: 'de' }),
    listed(2, { tags: 'salsa', language: 'spanish', languagecodes: 'es' }),
    listed(3, { tags: 'latin', language: 'brazilian portuguese', languagecodes: '' })
  ];
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('latin', function (list) {
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Station 2', 'Station 3', 'Station 1']);
    done();
  }, 'en');
});

t('thirty with a song in a language of the viewer are enough; one in another language is not counted', function (done) {
  var all = [];
  for (var n = 1; n <= 60; n++) all.push(listed(n, n <= 10 ? { language: 'hindi', languagecodes: 'hi' } : { language: 'english', languagecodes: 'en' }));
  var w = world(function () { return JSON.stringify(all); });
  w.stations.list('jazz', function (list) {
    assert.strictEqual(list.length, 30);
    assert.strictEqual(list[0].name, 'Station 11');
    assert.strictEqual(list[29].name, 'Station 40');
    assert.ok(w.probed.indexOf('http://stream.example/1') < 0, 'those of another language were not even asked');
    done();
  }, 'es');
});

t('lists the stations of a country: the most listened there, of any genre and in any language', function (done) {
  var all = [listed(1, { name: 'Noticias Uno', tags: 'news', language: 'spanish', languagecodes: 'es' }),
    listed(2, { name: 'Rock Dos', tags: 'rock' }), listed(3, { name: 'Tres Muerta', tags: 'pop' })];
  var w = world(function () { return JSON.stringify(all); });
  // The big stations of a country seldom say their song: here the most listened go first, song or not.
  w.says = function (url) { return /3$/.test(url) ? null : /1$/.test(url) ? '' : 'A - B'; };
  w.stations.near('cl', function (list) {
    assert.deepEqual(w.asked, ['https://a.api.radio-browser.info/json/stations/search?countrycode=CL&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=200']);
    assert.deepEqual(list, [{ id: 'rb-' + id(1), name: 'Noticias Uno', url: 'http://stream.example/1' },
      { id: 'rb-' + id(2), name: 'Rock Dos', url: 'http://stream.example/2', genre: 'rock' }],
      'outside the lists of a genre, a station says the genre most of its tags are of');
    w.stations.near('CL', function (again) {
      assert.strictEqual(again.length, 2);
      assert.strictEqual(w.asked.length, 1, 'the same country is not asked twice');
      var left = 5;
      ['', 'chile', 'c1', 'CL&limit=9', null].forEach(function (country) {
        w.stations.near(country, function (none) {
          assert.strictEqual(none, null);
          if (--left) return;
          assert.strictEqual(w.asked.length, 1, 'only the two letters of a country are asked about');
          done();
        });
      });
    });
  });
});

t('only a plain genre is asked about', function (done) {
  var w = world(function () { return '[]'; });
  var left = 4;
  ['', 'jazz&limit=9', 'JAZZ/../x', new Array(40).join('a')].forEach(function (tag) {
    w.stations.list(tag, function (list) {
      assert.strictEqual(list, null);
      if (--left) return;
      assert.deepEqual(w.asked, []);
      done();
    });
  });
});

t('a station the viewer chose is counted in the directory', function (done) {
  var w = world(function () { return '{"ok":true}'; });
  w.stations.click('rb-' + ID, function (counted) {
    assert.strictEqual(counted, true);
    assert.deepEqual(w.asked, ['https://a.api.radio-browser.info/json/url/' + ID]);
    w.stations.click('jazz', function (not) {
      assert.strictEqual(not, false);
      assert.strictEqual(w.asked.length, 1, 'only stations of the directory');
      done();
    });
  });
});

t('asks a real server by name, says who it is and gives up on a refusal or too much', function (done) {
  var seen = [];
  var server = http.createServer(function (req, res) {
    seen.push(req.headers['user-agent'] + ' ' + req.url);
    if (req.url.indexOf('tagList=big') > 0) {
      res.writeHead(200);
      var piece = new Buffer(65536);
      piece.fill(0x20);
      for (var i = 0; i < 40; i++) res.write(piece);
      res.end();
    } else if (req.url.indexOf('tagList=gone') > 0) {
      res.writeHead(503);
      res.end();
    } else {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify([listed(1)]));
    }
  });
  server.listen(0, '127.0.0.1', function () {
    function ask(tag, got) {
      fetch({ host: '127.0.0.1', port: server.address().port, path: '/json/stations/search?tagList=' + tag,
        secure: false, agent: 'Highdrift/9.9.9' }, got);
    }
    ask('jazz', function (error, body) {
      assert.strictEqual(error, null);
      assert.strictEqual(JSON.parse(body).length, 1);
      assert.strictEqual(seen[0], 'Highdrift/9.9.9 /json/stations/search?tagList=jazz');
      ask('gone', function (refused) {
        assert.ok(refused instanceof Error);
        ask('big', function (tooMuch, nothing) {
          assert.ok(tooMuch instanceof Error);
          assert.strictEqual(nothing, undefined);
          server.close();
          done();
        });
      });
    });
  });
});

// ── Through the relay ──

function relayWith(stations, run) {
  var relay = service.createRelay({ port: 0, stations: stations });
  relay.start(function (server) {
    run(function (path, headers, done) {
      http.get({ host: '127.0.0.1', port: server.address().port, path: path, headers: headers || {}, agent: false }, function (res) {
        var body = '';
        res.on('data', function (chunk) { body += chunk; });
        res.on('end', function () { done(res, body); });
      });
    }, function (after) { relay.stop(after); });
  });
}

t('a list asked for anew is read from the directory again, though one is kept', function (done) {
  var w = world(function () { return JSON.stringify([listed(1, { tags: 'rock' })]); });
  w.stations.list('rock', function () {
    w.stations.list('rock', function () {
      assert.strictEqual(w.asked.length, 1);
      w.stations.list('rock', function (anew) {
        assert.strictEqual(w.asked.length, 2);
        assert.deepEqual(anew.map(function (each) { return each.name; }), ['Station 1']);
        w.stations.list('rock', function () {
          assert.strictEqual(w.asked.length, 2, 'and the one made anew is the one kept');
          w.stations.near('CL', function () {
            w.stations.near('CL', function () {
              assert.strictEqual(w.asked.length, 4);
              done();
            }, true);
          });
        });
      }, null, true);
    });
  });
});

t('the relay passes on that a list is wanted anew', function (done) {
  var asked = [];
  relayWith({
    list: function (tag, got, language, fresh) { asked.push([tag, language, fresh]); got([]); },
    near: function (country, got, fresh) { asked.push([country, fresh]); got([]); },
    search: function (words, got, by) { asked.push([words, by]); got([]); },
    click: function () {}
  }, function (get, stop) {
    get('/stations?tag=rock&lang=es&fresh=1', null, function () {
      get('/stations?tag=rock&fresh=1', null, function () {
        get('/stations?tag=rock&fresh=0', null, function () {
          get('/stations?country=CL&fresh=1', null, function () {
            get('/stations?country=CL', null, function () {
              get('/stations?name=uno&fresh=1', null, function () {
                assert.deepEqual(asked, [['rock', 'es', true], ['rock', null, true], ['rock', null, false], ['CL', true], ['CL', false], ['uno', 'name']]);
                stop(done);
              });
            });
          });
        });
      });
    });
  });
});

t('the relay hands the app the stations of a genre', function (done) {
  var asked = [];
  relayWith({
    list: function (tag, got, language) { asked.push(language ? tag + ' in ' + language : tag); got(tag === 'none' ? null : [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }]); },
    click: function () {}
  }, function (get, stop) {
    get('/stations?tag=hip%20hop', null, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.headers['content-type'], 'application/json');
      assert.strictEqual(res.headers['access-control-allow-origin'], '*');
      assert.deepEqual(JSON.parse(body), { stations: [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }] });
      assert.deepEqual(asked, ['hip hop']);
      get('/stations?tag=none', null, function (failed) {
        assert.strictEqual(failed.statusCode, 502);
        get('/stations', null, function (bad) {
          assert.strictEqual(bad.statusCode, 400);
          get('/stations?tag=jazz', { origin: 'https://page.example' }, function (page) {
            assert.strictEqual(page.statusCode, 403, 'a web page is not the app');
            get('/stations?tag=jazz', { referer: 'https://page.example/a' }, function (pictured) {
              assert.strictEqual(pictured.statusCode, 403, 'nor is a picture on one');
              assert.strictEqual(asked.length, 2);
              stop(done);
            });
          });
        });
      });
    });
  });
});

t('the relay passes on the language the app asks a genre in', function (done) {
  var asked = [];
  relayWith({
    list: function (tag, got, language) { asked.push([tag, language]); got([]); },
    click: function () {}
  }, function (get, stop) {
    get('/stations?tag=rock&lang=es-ES', null, function (res) {
      assert.strictEqual(res.statusCode, 200);
      get('/stations?tag=rock&lang=%3Cscript%3E', null, function () {
        get('/stations?lang=pt&tag=classic%20rock', null, function () {
          assert.deepEqual(asked, [['rock', 'es-ES'], ['rock', null], ['classic rock', 'pt']]);
          stop(done);
        });
      });
    });
  });
});

t('lists the stations in a language: the most listened that speak it, asked by the name the directory gives it', function (done) {
  var all = [listed(1, { name: 'Uno', tags: 'news', language: 'spanish', countrycode: 'ES' }),
    listed(2, { name: 'Dos', tags: 'rock', language: 'english,spanish', countrycode: 'US' }),
    listed(3, { name: 'Tres', tags: 'pop', language: 'spanish', countrycode: 'MX' }),
    listed(4, { name: 'Cuatro Muerta', tags: 'pop', language: 'spanish', countrycode: 'CL' })];
  var w = world(function () { return JSON.stringify(all); });
  w.says = function (url) { return /4$/.test(url) ? null : /1$/.test(url) ? '' : 'A - B'; };
  w.stations.speaking('es', function (list) {
    assert.deepEqual(w.asked, ['https://a.api.radio-browser.info/json/stations/search?language=spanish&languageExact=true&hidebroken=true&bitrateMax=192&order=clickcount&reverse=true&limit=200']);
    assert.deepEqual(list.map(function (each) { return each.name; }), ['Uno', 'Tres', 'Dos'],
      'the most listened first, song or not; one that speaks another language too, in a country of that other, goes last');
    w.stations.speaking('es-ES', function (again) {
      assert.strictEqual(again.length, 3);
      assert.strictEqual(w.asked.length, 1, 'the same language is not asked twice, whatever its region');
      w.stations.speaking('zh-TW', function () {
        assert.ok(w.asked[1].indexOf('?language=chinese&languageExact=true&') > 0, w.asked[1]);
        var left = 5;
        ['', 'xx', 'spanish', 'es&limit=9', null].forEach(function (language) {
          w.stations.speaking(language, function (none) {
            assert.strictEqual(none, null);
            if (--left) return;
            assert.strictEqual(w.asked.length, 2, 'only a language the app has is asked about');
            done();
          });
        });
      });
    });
  });
});

t('the relay hands the app the stations in a language, and anew when asked so', function (done) {
  var asked = [];
  relayWith({
    list: function (tag, got, language) { asked.push(['list', tag, language]); got([]); },
    near: function (country, got) { got([]); },
    speaking: function (language, got, fresh) { asked.push([language, fresh]); got(language === 'xx' ? null : [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }]); },
    click: function () {}
  }, function (get, stop) {
    get('/stations?language=es', null, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.deepEqual(JSON.parse(body), { stations: [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }] });
      get('/stations?language=pt-PT&fresh=1', null, function () {
        get('/stations?language=xx', null, function (failed) {
          assert.strictEqual(failed.statusCode, 502);
          get('/stations?tag=jazz&lang=es', null, function () {
            assert.deepEqual(asked, [['es', false], ['pt-PT', true], ['xx', false], ['list', 'jazz', 'es']],
              'the language of the menu, sent with a genre, is not a list by language');
            stop(done);
          });
        });
      });
    });
  });
});

t('the relay hands the app the stations of a country', function (done) {
  var asked = [];
  relayWith({
    list: function (tag, got) { got([]); },
    near: function (country, got) { asked.push(country); got(country === 'xx' ? null : [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }]); },
    click: function () {}
  }, function (get, stop) {
    get('/stations?country=CL', null, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.deepEqual(JSON.parse(body), { stations: [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }] });
      get('/stations?country=xx', null, function (failed) {
        assert.strictEqual(failed.statusCode, 502);
        assert.deepEqual(asked, ['CL', 'xx']);
        stop(done);
      });
    });
  });
});

t('the relay hands the app the stations found by name, or by tag', function (done) {
  var asked = [];
  relayWith({
    list: function (tag, got) { got([]); },
    search: function (words, got, by) {
      asked.push(by === 'name' ? words : [words, by]);
      got(words === 'none' ? null : [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }]);
    },
    click: function () {}
  }, function (get, stop) {
    get('/stations?name=radio%20uno', null, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.deepEqual(JSON.parse(body), { stations: [{ id: 'rb-' + ID, name: 'One', url: 'http://stream.example/1' }] });
      assert.deepEqual(asked, ['radio uno']);
      get('/stations?name=none', null, function (failed) {
        assert.strictEqual(failed.statusCode, 502);
        get('/stations?name=uno', { origin: 'https://page.example' }, function (page) {
          assert.strictEqual(page.statusCode, 403);
          assert.strictEqual(asked.length, 2);
          get('/stations?tagged=hard%20rock', null, function (tagged) {
            assert.strictEqual(tagged.statusCode, 200);
            assert.deepEqual(asked[2], ['hard rock', 'tag']);
            stop(done);
          });
        });
      });
    });
  });
});

t('the relay passes on that a station was chosen', function (done) {
  var counted = [];
  relayWith({
    list: function (tag, got) { got([]); },
    click: function (station) { counted.push(station); }
  }, function (get, stop) {
    get('/stations/click?id=rb-' + ID, null, function (res) {
      assert.strictEqual(res.statusCode, 204);
      assert.deepEqual(counted, ['rb-' + ID]);
      get('/stations/click?id=rb-' + ID, { origin: 'http://page.example' }, function (page) {
        assert.strictEqual(page.statusCode, 403);
        get('/stations/click?id=rb-' + ID, { referer: 'http://page.example/a' }, function (pictured) {
          assert.strictEqual(pictured.statusCode, 403);
          assert.strictEqual(counted.length, 1);
          stop(done);
        });
      });
    });
  });
});
