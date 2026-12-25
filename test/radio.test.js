var assert = require('assert');
var t = require('./t');
var radio = require('../app/js/radio');

// A fake clock and fake audio elements that remember what they were asked.
function setup(options) {
  options = options || {};
  var now = 0;
  var timers = [];
  var s = { audios: [], started: [] };
  function makeAudio() {
    var listeners = {};
    var audio = {
      src: '', plays: 0, pauses: 0,
      addEventListener: function (name, fn) { listeners[name] = fn; },
      removeAttribute: function (name) { if (name === 'src') audio.src = ''; },
      load: function () {},
      play: function () {
        audio.plays++;
        if (options.throws) throw new Error('no');
        return options.refuses ? { then: function (ok, no) { no(new Error('refused')); } } : undefined;
      },
      pause: function () { audio.pauses++; },
      fire: function (name) { if (listeners[name]) listeners[name](); }
    };
    s.audios.push(audio);
    return audio;
  }
  function wait(ms, fn) {
    var timer = { at: now + ms, fn: fn, cancelled: false };
    timers.push(timer);
    return function () { timer.cancelled = true; };
  }
  s.advance = function (ms) {
    var end = now + ms;
    for (;;) {
      var due = timers.filter(function (x) { return !x.cancelled && x.at <= end; })
        .sort(function (a, b) { return a.at - b.at; })[0];
      if (!due) break;
      due.cancelled = true;
      now = due.at;
      due.fn();
    }
    now = end;
  };
  s.last = function () { return s.audios[s.audios.length - 1]; };
  s.radio = radio.createRadio(makeAudio, wait, { started: function (station) { s.started.push(station.id); } });
  return s;
}

t('the list is the ten approved stations', function () {
  assert.deepStrictEqual(radio.STATIONS.map(function (s) { return [s.id, s.name, s.url]; }), [
    ['asp', 'Ambient Sleeping Pill', 'http://radio.stereoscenic.com/asp-s'],
    ['ama', 'a.m. ambient', 'http://radio.stereoscenic.com/ama-s'],
    ['modern', 'Ambient Modern', 'http://radio.stereoscenic.com/mod-s'],
    ['chilltrax', 'ChillTrax', 'https://streamssl.chilltrax.com/stream?sid=1'],
    ['pop', 'Radio Swiss Pop', 'http://stream.srg-ssr.ch/srgssr/rsp/aac/96'],
    ['jazz', 'Radio Swiss Jazz', 'http://stream.srg-ssr.ch/srgssr/rsj/aac/96'],
    ['classic', 'Radio Swiss Classic', 'http://stream.srg-ssr.ch/srgssr/rsc_de/aac/96'],
    ['kexp', 'KEXP', 'https://kexp.streamguys1.com/kexp64.aac'],
    ['choice', 'Choice Classic Rock', 'https://streamer.radio.co/s66f2626b4/listen'],
    ['ichiban', 'Rock & Soul Ichiban', 'http://stream0.wfmu.org/rocknsoul']
  ]);
  assert.strictEqual(radio.stationById('jazz').name, 'Radio Swiss Jazz');
  assert.strictEqual(radio.stationById('nope'), null);
  assert.strictEqual(radio.stationById('off'), null);
});

t('play opens the stream and says when it sounds, once', function () {
  var s = setup();
  s.radio.play(radio.stationById('jazz'));
  assert.strictEqual(s.last().src, radio.stationById('jazz').url);
  assert.strictEqual(s.last().plays, 1);
  assert.deepStrictEqual(s.started, []);
  s.last().fire('playing');
  s.last().fire('waiting');
  s.last().fire('playing');
  assert.deepStrictEqual(s.started, ['jazz']);
  s.advance(3600000);
  assert.strictEqual(s.audios.length, 1, 'left alone while it sounds');
});

t('the station already on is not opened again', function () {
  var s = setup();
  s.radio.play(radio.stationById('jazz'));
  s.radio.play(radio.stationById('jazz'));
  assert.strictEqual(s.audios.length, 1);
});

t('another station closes the one before, whose events no longer count', function () {
  var s = setup();
  s.radio.play(radio.stationById('jazz'));
  var old = s.last();
  s.radio.play(radio.stationById('kexp'));
  assert.strictEqual(old.pauses, 1);
  assert.strictEqual(old.src, '', 'its connection is closed');
  old.fire('playing');
  old.fire('error');
  assert.deepStrictEqual(s.started, []);
  s.advance(10000);
  assert.strictEqual(s.audios.length, 2);
});

t('stop silences and forgets; an unknown station does the same', function () {
  ['stop', 'nope'].forEach(function (how) {
    var s = setup();
    s.radio.play(radio.stationById('asp'));
    if (how === 'stop') s.radio.stop();
    else s.radio.play(radio.stationById(how));
    assert.strictEqual(s.last().pauses, 1);
    assert.strictEqual(s.last().src, '');
    s.last().fire('playing');
    s.advance(120000);
    assert.deepStrictEqual(s.started, []);
    assert.strictEqual(s.audios.length, 1);
  });
});

t('a failed stream is opened again after 10 s, until it is stopped', function () {
  ['error', 'ended'].forEach(function (event) {
    var s = setup();
    s.radio.play(radio.stationById('asp'));
    s.last().fire(event);
    s.advance(9999);
    assert.strictEqual(s.audios.length, 1);
    s.advance(1);
    assert.strictEqual(s.audios.length, 2, event);
    assert.strictEqual(s.last().src, radio.stationById('asp').url);
    s.last().fire(event);
    s.radio.stop();
    s.advance(60000);
    assert.strictEqual(s.audios.length, 2);
  });
});

t('a play that is refused or throws counts as a failure', function () {
  [{ refuses: true }, { throws: true }].forEach(function (options) {
    var s = setup(options);
    s.radio.play(radio.stationById('asp'));
    s.advance(9999);
    assert.strictEqual(s.audios.length, 1);
    s.advance(1);
    assert.strictEqual(s.audios.length, 2);
  });
});

t('a station that takes 14 s to start is not a failure; one silent for 30 s is opened again', function () {
  var s = setup();
  s.radio.play(radio.stationById('ichiban'));
  s.last().fire('waiting');
  s.advance(14000);
  assert.strictEqual(s.audios.length, 1);
  s.last().fire('playing');
  s.advance(60000);
  assert.strictEqual(s.audios.length, 1);

  s = setup();
  s.radio.play(radio.stationById('ichiban'));
  s.advance(29999);
  assert.strictEqual(s.audios.length, 1);
  s.advance(1);
  assert.strictEqual(s.audios.length, 2);
});

t('music that runs out for 20 s is opened again', function () {
  var s = setup();
  s.radio.play(radio.stationById('asp'));
  s.last().fire('playing');
  s.last().fire('waiting');
  s.advance(19999);
  assert.strictEqual(s.audios.length, 1);
  s.advance(1);
  assert.strictEqual(s.audios.length, 2);
});

// ── Stations that are not of the list ──

var createSettings = require('../app/js/settings').createSettings;
var ONE = { id: 'rb-11111111-2222-3333-4444-555555555555', name: 'Jazz One', url: 'http://stream.example/1' };

function settingsWith(values) {
  var settings = createSettings({ getItem: function () { return null; }, setItem: function () {} }, 'en');
  Object.keys(values).forEach(function (key) { settings.set(key, values[key]); });
  return settings;
}

t('a station of the directory plays whole, and is not opened again while it is on', function () {
  var s = setup();
  s.radio.play(ONE);
  assert.strictEqual(s.last().src, 'http://stream.example/1');
  s.last().fire('playing');
  assert.deepStrictEqual(s.started, [ONE.id]);
  s.radio.play({ id: ONE.id, name: 'Jazz One', url: 'http://stream.example/1' });
  assert.strictEqual(s.audios.length, 1);
  s.radio.play({ id: 'rb-none', name: 'No address' });
  assert.strictEqual(s.last().src, '', 'one without an address stops the music');
});

t('the genres are tags of the directory, each with a name or a text', function () {
  assert.strictEqual(radio.GENRES.length, 26);
  assert.deepStrictEqual(radio.GENRES[3], { id: 'meditation', text: 'meditation' }, 'with the other calm ones');
  assert.deepStrictEqual(radio.GENRES[12], { id: 'classic rock', name: 'Classic Rock' });
  assert.deepStrictEqual(radio.GENRES[25], { id: 'christmas', text: 'christmas' });
  assert.deepStrictEqual(radio.GENRES.map(function (genre) { return genre.id; }), ['ambient', 'chillout', 'lounge', 'meditation', 'jazz', 'blues', 'soul',
    'classical', 'pop', 'top 40', 'kpop', 'rock', 'classic rock', 'indie', 'electronic', 'dance', 'hip hop', 'reggae', 'latin', 'reggaeton',
    'country', '80s', '90s', '2000s', '2010s', 'christmas'], 'those of today beside the genre each came out of');
  assert.deepStrictEqual(['top 40', 'kpop', 'indie', 'dance', 'hip hop', 'reggaeton', '2000s', '2010s'].map(function (id) { return radio.genreName(id); }),
    ['Hits', 'K-Pop', 'Indie', 'Dance', 'Hip Hop', 'Reggaeton', '2000s', '2010s'], 'named the same in every language');
  radio.GENRES.forEach(function (genre) {
    assert.ok(/^[a-z0-9][a-z0-9 ]{0,29}$/.test(genre.id), genre.id);
    assert.ok(genre.name ? !genre.text : genre.text, genre.id);
  });
});

t('the station chosen is one of the list, a favourite or the last of the directory', function () {
  assert.strictEqual(radio.chosenStation(settingsWith({})), null);
  assert.strictEqual(radio.chosenStation(settingsWith({ music: 'jazz' })).name, 'Radio Swiss Jazz');
  assert.deepStrictEqual(radio.chosenStation(settingsWith({ music: ONE.id, station: ONE })), ONE);
  assert.deepStrictEqual(radio.chosenStation(settingsWith({ music: ONE.id, favourites: [ONE] })), ONE);
  assert.strictEqual(radio.chosenStation(settingsWith({ music: ONE.id })), null, 'its address is not known');
  assert.strictEqual(radio.chosenStation(settingsWith({ music: 'off', station: ONE })), null);
});

t('the country of the TV is the two letters it gives for it, or those its regional setting ends in', function () {
  assert.strictEqual(radio.countryOf('CL', 'es_ES'), 'CL');
  assert.strictEqual(radio.countryOf('cl'), 'CL');
  assert.strictEqual(radio.countryOf(' US '), 'US');
  assert.strictEqual(radio.countryOf('', 'es_CL'), 'CL');
  assert.strictEqual(radio.countryOf(undefined, 'pt-BR'), 'BR');
  assert.strictEqual(radio.countryOf(null, 'en_GB.UTF-8'), 'GB');
  assert.strictEqual(radio.countryOf('CHL', 'es_CL'), 'CL', 'three letters are not a code the directory knows');
  assert.strictEqual(radio.countryOf('Chile'), '');
  assert.strictEqual(radio.countryOf('', 'es'), '', 'a language alone is no country');
  assert.strictEqual(radio.countryOf('', 'es-419'), '');
  assert.strictEqual(radio.countryOf({}, 42), '');
  assert.strictEqual(radio.countryOf(), '');
});

t('a genre has a name, in the language of the menu when it changes with it', function () {
  function say(key) { return 'say:' + key; }
  assert.strictEqual(radio.genreName('jazz', say), 'Jazz');
  assert.strictEqual(radio.genreName('classic rock', say), 'Classic Rock');
  assert.strictEqual(radio.genreName('classical', say), 'say:classical');
  assert.strictEqual(radio.genreName('polka', say), '');
  assert.strictEqual(radio.genreName(undefined, say), '');
});

t('the stations of the first version say their genre, but those of many', function () {
  assert.strictEqual(radio.stationById('choice').genre, 'classic rock');
  assert.strictEqual(radio.stationById('classic').genre, 'classical');
  assert.strictEqual(radio.stationById('asp').genre, 'ambient');
  assert.strictEqual(radio.stationById('kexp').genre, undefined);
  radio.STATIONS.forEach(function (station) {
    if (station.genre) assert.ok(radio.genreName(station.genre, function () { return 'x'; }), station.id);
  });
});

t('the station beside the one playing is the next or the one before in the list it was chosen from, going round', function () {
  var two = { id: 'rb-22222222-2222-3333-4444-555555555555', name: 'Jazz Two', url: 'http://stream.example/2', genre: 'jazz' };
  var three = { id: 'rb-33333333-2222-3333-4444-555555555555', name: 'Jazz Three', url: 'http://stream.example/3' };
  var s = settingsWith({ music: two.id, station: two, around: [ONE, two, three] });
  assert.deepStrictEqual(radio.stationBeside(s, 1), three);
  assert.deepStrictEqual(radio.stationBeside(s, -1), ONE);
  s.set('music', three.id);
  assert.deepStrictEqual(radio.stationBeside(s, 1), ONE, 'after the last comes the first');
  s.set('music', ONE.id);
  assert.deepStrictEqual(radio.stationBeside(s, -1), three, 'and before the first, the last');
  s.set('music', 'off');
  assert.strictEqual(radio.stationBeside(s, 1), null, 'with the music off there is none');
  assert.strictEqual(radio.stationBeside(settingsWith({ music: ONE.id, station: ONE, around: [ONE] }), 1), null, 'nor in a list of one');
  assert.strictEqual(radio.stationBeside(settingsWith({ music: ONE.id, station: ONE, around: [two, three] }), 1), null,
    'nor when the one playing is not of the list');
  assert.strictEqual(radio.stationBeside(settingsWith({ music: ONE.id, station: ONE }), 1), null);
});

t('a station of version 1.0 chosen before lists were remembered has the others of 1.0 beside it', function () {
  var s = settingsWith({ music: 'jazz' });
  var ids = radio.STATIONS.map(function (each) { return each.id; });
  var at = ids.indexOf('jazz');
  assert.strictEqual(radio.stationBeside(s, 1).id, ids[(at + 1) % ids.length]);
  assert.strictEqual(radio.stationBeside(s, -1).id, ids[(at + ids.length - 1) % ids.length]);
});
