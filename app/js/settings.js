// What the viewer chose, remembered between uses. Anything stored that is not a
// value the app knows falls back to its default, so a damaged or older copy
// never stops the videos.
(function (root) {
  var STATIONS = root.STATIONS || require('./radio').STATIONS;
  var LANGUAGES = Object.keys(root.TEXTS || require('./texts').TEXTS);
  var KEY = 'highdrift.settings';

  function oneOf(values) {
    return function (value) { return values.indexOf(value) >= 0; };
  }
  function isBoolean(value) { return value === true || value === false; }

  // Lists keep only their texts; anything else in them is dropped.
  function texts(value) {
    if (!(value instanceof Array)) return null;
    return value.filter(function (item) { return typeof item === 'string'; });
  }

  root.createSettings = function (storage, tvLanguage) {
    var spoken = (/^[a-z]+/i.exec(tvLanguage || '') || [''])[0].toLowerCase();
    var language = LANGUAGES.indexOf(spoken) >= 0 ? spoken : 'en';
    var rules = {
      categories: { list: true, fallback: [] },
      quality: { valid: oneOf(['auto', 'hd']), fallback: 'auto' },
      clock: { valid: isBoolean, fallback: false },
      place: { valid: oneOf([true, 'always', false]), fallback: true },
      language: { valid: oneOf(LANGUAGES), fallback: language },
      length: { valid: oneOf([0, 1, 2, 3, 5, 10]), fallback: 0 },
      sleep: { valid: oneOf([0, 30, 60, 120]), fallback: 0 },
      // Starts off every time: it is for the video on screen, not for the next visit.
      repeat: { valid: isBoolean, fallback: false, fresh: true },
      music: { valid: oneOf(STATIONS.map(function (station) { return station.id; })), fallback: 'off' },
      seen: { list: true, fallback: [] }
    };
    var values = {};

    function clean(key, value) {
      var rule = rules[key];
      if (rule.list) return texts(value) || rule.fallback.slice();
      return rule.valid(value) ? value : rule.fallback;
    }

    var stored = null;
    try { stored = JSON.parse(storage.getItem(KEY)); } catch (e) {}
    if (!stored || typeof stored !== 'object' || stored instanceof Array) stored = {};
    Object.keys(rules).forEach(function (key) {
      values[key] = rules[key].fresh ? rules[key].fallback : clean(key, stored[key]);
    });

    function copy(value) { return value instanceof Array ? value.slice() : value; }

    return {
      get: function (key) {
        if (!rules[key]) throw new Error('unknown setting ' + key);
        return copy(values[key]);
      },
      set: function (key, value) {
        if (!rules[key]) throw new Error('unknown setting ' + key);
        values[key] = clean(key, copy(value));
        try { storage.setItem(KEY, JSON.stringify(values)); } catch (e) {}
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
