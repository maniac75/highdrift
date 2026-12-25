// What the viewer chose, remembered between uses. Anything stored that is not a
// value the app knows falls back to its default, so a damaged or older copy
// never stops the videos.
(function (root) {
  var STATIONS = root.STATIONS || require('./radio').STATIONS;
  var speech = root.LANGUAGES ? root : require('./texts');
  var LANGUAGES = speech.LANGUAGES.map(function (language) { return language.id; });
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

  // A station of the directory is known by 'rb-' and its id there.
  var DIRECTORY_ID = /^rb-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  var FAVOURITES_AT_MOST = 50;
  var SEARCHES_AT_MOST = 10;
  var SEARCH_AT_MOST = 40;   // letters of one
  var GENRE = /^[a-z0-9][a-z0-9 ]{0,29}$/;

  function isText(value, longest) { return typeof value === 'string' && value.length > 0 && value.length <= longest; }

  // A station as it is kept: its id, its name, its address and, when it says one, its genre. Anything
  // else is not one.
  function station(value, ids) {
    var kept;
    if (!value || typeof value !== 'object' || value instanceof Array) return null;
    if (!isText(value.id, 60) || !ids(value.id) || !isText(value.name, 80)) return null;
    if (!isText(value.url, 500) || !/^https?:\/\/[^\/\s]+/i.test(value.url)) return null;
    kept = { id: value.id, name: value.name, url: value.url };
    if (typeof value.genre === 'string' && GENRE.test(value.genre)) kept.genre = value.genre;
    return kept;
  }

  function stations(value, ids) {
    var seen = {};
    if (!(value instanceof Array)) return [];
    return value.map(function (each) { return station(each, ids); }).filter(function (each) {
      if (!each || seen[each.id]) return false;
      seen[each.id] = true;
      return true;
    }).slice(0, FAVOURITES_AT_MOST);
  }

  // The searches made: what was looked for and where, 'name' or 'tag'; each once, the first ones kept.
  function searches(value) {
    var seen = {};
    if (!(value instanceof Array)) return [];
    return value.filter(function (each) {
      var key;
      if (!each || typeof each.words !== 'string' || each.by !== 'name' && each.by !== 'tag') return false;
      if (each.words.length < 2 || each.words.length > SEARCH_AT_MOST || each.words !== each.words.replace(/\s+/g, ' ').replace(/^ | $/g, '')) return false;
      key = each.by + ' ' + each.words.toLowerCase();
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    }).map(function (each) { return { words: each.words, by: each.by }; }).slice(0, SEARCHES_AT_MOST);
  }

  root.FAVOURITES_AT_MOST = FAVOURITES_AT_MOST;

  root.createSettings = function (storage, tvLanguage) {
    var language = speech.languageFor(tvLanguage);
    var rules = {
      categories: { list: true, fallback: [] },
      quality: { valid: oneOf(['auto', 'hd', 'light']), fallback: 'auto' },
      clock: { valid: isBoolean, fallback: false },
      place: { valid: oneOf([true, 'always', false]), fallback: true },
      language: { valid: oneOf(LANGUAGES), fallback: language },
      length: { valid: oneOf([0, 1, 2, 3, 5, 10]), fallback: 0 },
      sleep: { valid: oneOf([0, 30, 60, 120]), fallback: 0 },
      // Starts off every time: it is for the video on screen, not for the next visit.
      repeat: { valid: isBoolean, fallback: false, fresh: true },
      music: { valid: function (value) { return isStation(value); }, fallback: 'off' },
      // The station of the directory chosen last: its name and address are not in the app.
      station: { clean: function (value) { return station(value, function (id) { return DIRECTORY_ID.test(id); }); } },
      favourites: { clean: function (value) { return stations(value, isStation); } },
      searches: { clean: searches },
      // The list the station playing was chosen from: CH+ and CH- go along it.
      around: { clean: function (value) { return stations(value, isStation); } },
      seen: { list: true, fallback: [] }
    };
    var values = {};
    var listed = STATIONS.map(function (each) { return each.id; });

    function isStation(id) { return typeof id === 'string' && (listed.indexOf(id) >= 0 || DIRECTORY_ID.test(id)); }

    function clean(key, value) {
      var rule = rules[key];
      if (rule.clean) return rule.clean(value);
      if (rule.list) return texts(value) || rule.fallback.slice();
      return rule.valid(value) ? value : rule.fallback;
    }

    var stored = null;
    try { stored = JSON.parse(storage.getItem(KEY)); } catch (e) {}
    if (!stored || typeof stored !== 'object' || stored instanceof Array) stored = {};
    Object.keys(rules).forEach(function (key) {
      values[key] = rules[key].fresh ? rules[key].fallback : clean(key, stored[key]);
    });

    function copy(value) {
      if (value instanceof Array) return value.map(copy);
      if (value && typeof value === 'object' && typeof value.words === 'string') return { words: value.words, by: value.by };
      if (value && typeof value === 'object') return station(value, function () { return true; });
      return value;
    }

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
