// Keeps the last catalogue the relay gave, so the first video never waits for
// Apple. A stored copy that is damaged or of another format counts as none.
(function (root) {
  var KEY = 'highdrift.catalog';
  var FORMAT = 4;

  function playable(video) {
    return !!video && ['id', 'uhd', 'hd'].every(function (key) { return typeof video[key] === 'string'; });
  }

  function usable(catalog) {
    return !!catalog && catalog.format === FORMAT && catalog.videos instanceof Array && catalog.videos.length > 0 &&
      catalog.videos.every(playable) && !!catalog.texts && !!catalog.texts.en && typeof catalog.texts.en === 'object' &&
      (catalog.categories === undefined || catalog.categories instanceof Array);
  }

  // fetch(language, done(error, catalog)) asks the relay for /catalog in that
  // language. The catalogue kept is the last one that came.
  root.createCatalogStore = function (storage, fetch) {
    function cached() {
      try {
        var stored = JSON.parse(storage.getItem(KEY));
        return usable(stored) ? stored : null;
      } catch (e) {
        return null;
      }
    }

    return {
      cached: cached,
      refresh: function (language, callback) {
        fetch(language, function (error, catalog) {
          if (error || !usable(catalog)) {
            callback(error || new Error('not a catalogue'), cached());
            return;
          }
          try { storage.setItem(KEY, JSON.stringify(catalog)); } catch (e) {}
          callback(null, catalog);
        });
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
