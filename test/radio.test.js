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
  s.radio.play('jazz');
  assert.strictEqual(s.last().src, radio.stationById('jazz').url);
  assert.strictEqual(s.last().plays, 1);
  assert.strictEqual(s.radio.current(), 'jazz');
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
  s.radio.play('jazz');
  s.radio.play('jazz');
  assert.strictEqual(s.audios.length, 1);
});

t('another station closes the one before, whose events no longer count', function () {
  var s = setup();
  s.radio.play('jazz');
  var old = s.last();
  s.radio.play('kexp');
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
    s.radio.play('asp');
    if (how === 'stop') s.radio.stop();
    else s.radio.play(how);
    assert.strictEqual(s.last().pauses, 1);
    assert.strictEqual(s.last().src, '');
    assert.strictEqual(s.radio.current(), null);
    s.last().fire('playing');
    s.advance(120000);
    assert.deepStrictEqual(s.started, []);
    assert.strictEqual(s.audios.length, 1);
  });
});

t('a failed stream is opened again after 10 s, until it is stopped', function () {
  ['error', 'ended'].forEach(function (event) {
    var s = setup();
    s.radio.play('asp');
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
    s.radio.play('asp');
    s.advance(9999);
    assert.strictEqual(s.audios.length, 1);
    s.advance(1);
    assert.strictEqual(s.audios.length, 2);
  });
});

t('a station that takes 14 s to start is not a failure; one silent for 30 s is opened again', function () {
  var s = setup();
  s.radio.play('ichiban');
  s.last().fire('waiting');
  s.advance(14000);
  assert.strictEqual(s.audios.length, 1);
  s.last().fire('playing');
  s.advance(60000);
  assert.strictEqual(s.audios.length, 1);

  s = setup();
  s.radio.play('ichiban');
  s.advance(29999);
  assert.strictEqual(s.audios.length, 1);
  s.advance(1);
  assert.strictEqual(s.audios.length, 2);
});

t('music that runs out for 20 s is opened again', function () {
  var s = setup();
  s.radio.play('asp');
  s.last().fire('playing');
  s.last().fire('waiting');
  s.advance(19999);
  assert.strictEqual(s.audios.length, 1);
  s.advance(1);
  assert.strictEqual(s.audios.length, 2);
});
