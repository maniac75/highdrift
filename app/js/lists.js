// The lists of stations the TV keeps, so that a genre opened before shows at once. Making one
// takes the relay some seconds: it asks the directory and listens to the stations. A kept list
// is handed as it is; one older than six hours is asked for again behind it, for the next time,
// and one older than a week is not shown. Neither is one kept by another version of the app,
// which made its lists by other rules: an update would go on showing the old ones.
(function (root) {
  var KEY = 'highdrift.lists';
  var FRESH_MS = 6 * 3600000;
  var KEPT_MS = 7 * 24 * 3600000;
  var KEPT = 24;   // lists at most

  function text(value) { return typeof value === 'string' && value.length > 0; }

  // The stations that are whole: an id, a name and an address, and the genre if one was said.
  function stations(value) {
    if (!(value instanceof Array)) return [];
    return value.filter(function (each) {
      return each && text(each.id) && text(each.name) && text(each.url);
    }).map(function (each) {
      var one = { id: each.id, name: each.name, url: each.url };
      if (text(each.genre)) one.genre = each.genre;
      return one;
    });
  }

  // storage: getItem and setItem, as localStorage; now(): the time, in ms; version: that of the app.
  root.createLists = function (storage, now, version) {
    var by = version || '';
    var lists = {};
    var asking = {};
    var stored = null;
    try { stored = JSON.parse(storage.getItem(KEY)); } catch (e) {}
    if (stored && typeof stored === 'object' && !(stored instanceof Array)) {
      Object.keys(stored).forEach(function (key) {
        var each = stored[key];
        var whole = each && typeof each.at === 'number' && (each.by || '') === by ? stations(each.stations) : [];
        if (whole.length) lists[key] = { at: each.at, by: by, stations: whole };
      });
    }

    function keep(key, list) {
      var keys;
      lists[key] = { at: now(), by: by, stations: stations(list) };
      keys = Object.keys(lists);
      if (keys.length > KEPT) delete lists[keys.sort(function (a, b) { return lists[a].at - lists[b].at; })[0]];
      try { storage.setItem(KEY, JSON.stringify(lists)); } catch (e) {}
    }

    return {
      // The list of this name: done(stations), or done(null) when there is none to give.
      // ask(got) asks the relay for it, which answers got(stations or null).
      // fresh: the viewer wants it made anew; if it does not come, the kept one is handed.
      get: function (key, ask, done, fresh) {
        var kept = lists[key];
        var age = kept ? now() - kept.at : 0;
        // A clock that went back: the list is as old as can be shown.
        if (age < 0) age = FRESH_MS;
        if (fresh) {
          ask(function (list) {
            if (stations(list).length) keep(key, list);
            else if (kept) list = stations(kept.stations);
            done(list);
          });
          return;
        }
        if (kept && age < KEPT_MS) {
          done(stations(kept.stations));
          if (age < FRESH_MS || asking[key]) return;
          asking[key] = true;
          ask(function (list) {
            delete asking[key];
            if (stations(list).length) keep(key, list);
          });
          return;
        }
        ask(function (list) {
          if (stations(list).length) keep(key, list);
          done(list);
        });
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
