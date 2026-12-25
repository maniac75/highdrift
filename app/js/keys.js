// What each remote key does. Volume and mute (null) stay with the TV. With the
// menu closed any key the app does not use leaves, so nobody is ever trapped.
(function (root) {
  var OK = 13, LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, BACK = 10009, EXIT = 10182;
  var PLAY_PAUSE = 10252, PLAY = 415, PAUSE = 19;
  var CHANNEL_UP = 427, CHANNEL_DOWN = 428;
  var TV_KEYS = [447, 448, 449];
  // The two keys the TV's own keyboard ends with.
  var DONE = 65376, CANCEL = 65385;

  root.keyAction = function (code, menuOpen, typing) {
    if (TV_KEYS.indexOf(code) >= 0) return null;
    // While a name is typed the keys belong to the TV's keyboard, but for those that end it.
    if (typing) {
      if (code === DONE || code === OK) return 'done';
      if (code === CANCEL || code === BACK) return 'cancel';
      return code === EXIT ? 'exit' : null;
    }
    // The stations change as the channels of the TV do.
    if (code === CHANNEL_UP) return 'stationNext';
    if (code === CHANNEL_DOWN) return 'stationPrevious';
    if (code === PLAY_PAUSE) return 'playpause';
    if (code === PLAY) return 'play';
    if (code === PAUSE) return 'pause';
    if (!menuOpen) {
      if (code === OK) return 'menu';
      if (code === RIGHT) return 'next';
      if (code === LEFT) return 'previous';
      if (code === UP) return 'name';
      // The way to another station is short: no walk down the menu.
      if (code === DOWN) return 'music';
      return 'exit';
    }
    if (code === UP) return 'up';
    if (code === DOWN) return 'down';
    if (code === OK) return 'choose';
    // The right arrow marks the row it is on: a station of a list becomes a favourite, or stops being one.
    if (code === RIGHT) return 'mark';
    if (code === BACK) return 'close';
    if (code === EXIT) return 'exit';
    return 'ignore';
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
