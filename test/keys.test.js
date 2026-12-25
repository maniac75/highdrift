var assert = require('assert');
var t = require('./t');
var keyAction = require('../app/js/keys').keyAction;

var OK = 13, LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, BACK = 10009, EXIT = 10182;
var VOLUME = [447, 448, 449];

t('with the menu closed: OK opens it and the arrows change video', function () {
  assert.strictEqual(keyAction(OK, false), 'menu');
  assert.strictEqual(keyAction(RIGHT, false), 'next');
  assert.strictEqual(keyAction(LEFT, false), 'previous');
});

t('with the menu closed: up shows the place name and down opens the music', function () {
  assert.strictEqual(keyAction(UP, false), 'name');
  assert.strictEqual(keyAction(DOWN, false), 'music', 'Down goes straight to the Music page');
});

t('with the menu closed: Back, Exit and any other key leave', function () {
  [BACK, EXIT, 403, 413, 65, 0].forEach(function (code) {
    assert.strictEqual(keyAction(code, false), 'exit', 'key ' + code);
  });
});

t('play and pause keys work with the menu open or closed', function () {
  [true, false].forEach(function (menuOpen) {
    assert.strictEqual(keyAction(10252, menuOpen), 'playpause');
    assert.strictEqual(keyAction(415, menuOpen), 'play');
    assert.strictEqual(keyAction(19, menuOpen), 'pause');
  });
});

t('volume and mute stay with the TV, menu open or closed', function () {
  VOLUME.forEach(function (code) {
    assert.strictEqual(keyAction(code, false), null);
    assert.strictEqual(keyAction(code, true), null);
  });
});

t('with the menu open: arrows move, OK chooses, Back closes, Exit leaves', function () {
  assert.strictEqual(keyAction(UP, true), 'up');
  assert.strictEqual(keyAction(DOWN, true), 'down');
  assert.strictEqual(keyAction(OK, true), 'choose');
  assert.strictEqual(keyAction(BACK, true), 'close');
  assert.strictEqual(keyAction(EXIT, true), 'exit');
});

t('with the menu open: the right arrow marks the row, a station as a favourite', function () {
  assert.strictEqual(keyAction(RIGHT, true), 'mark');
});

t('with the menu open: any other key is ignored', function () {
  [LEFT, 403, 65].forEach(function (code) {
    assert.strictEqual(keyAction(code, true), 'ignore', 'key ' + code);
  });
});

t('while a name is typed: Done and OK end it, Cancel and Back leave it, the rest stays with the keyboard', function () {
  assert.strictEqual(keyAction(65376, true, true), 'done');
  assert.strictEqual(keyAction(13, true, true), 'done');
  assert.strictEqual(keyAction(65385, true, true), 'cancel');
  assert.strictEqual(keyAction(10009, true, true), 'cancel');
  assert.strictEqual(keyAction(10182, true, true), 'exit');
  [65, 229, 8, 32, 46, 37, 38, 39, 40, 447, 10252, 415, 19].forEach(function (code) {
    assert.strictEqual(keyAction(code, true, true), null, 'key ' + code);
  });
});

t('CH+ and CH- change the station, with the menu closed or open; while a name is typed they stay with the keyboard', function () {
  assert.strictEqual(keyAction(427, false), 'stationNext');
  assert.strictEqual(keyAction(428, false), 'stationPrevious');
  assert.strictEqual(keyAction(427, true), 'stationNext');
  assert.strictEqual(keyAction(428, true), 'stationPrevious');
  assert.strictEqual(keyAction(427, true, true), null);
  assert.strictEqual(keyAction(428, true, true), null);
});
