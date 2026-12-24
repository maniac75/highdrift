// What each remote key does. Volume and mute (null) stay with the TV. With the
// menu closed any key the app does not use leaves, so nobody is ever trapped.
(function (root) {
  var OK = 13, LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, BACK = 10009, EXIT = 10182;
  var PLAY_PAUSE = 10252, PLAY = 415, PAUSE = 19;
  var TV_KEYS = [447, 448, 449];

  root.keyAction = function (code, menuOpen) {
    if (TV_KEYS.indexOf(code) >= 0) return null;
    if (code === PLAY_PAUSE) return 'playpause';
    if (code === PLAY) return 'play';
    if (code === PAUSE) return 'pause';
    if (!menuOpen) {
      if (code === OK) return 'menu';
      if (code === RIGHT) return 'next';
      if (code === LEFT) return 'previous';
      if (code === UP || code === DOWN) return 'name';
      return 'exit';
    }
    if (code === UP) return 'up';
    if (code === DOWN) return 'down';
    if (code === OK) return 'choose';
    if (code === BACK) return 'close';
    if (code === EXIT) return 'exit';
    return 'ignore';
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
