// Finds our relay, starts it when it is missing and replaces it when it is
// from another version. The TV may end a service at any time, so this is asked
// before every video.
(function (root) {
  var APPLE = 'https://sylvan.apple.com/';
  var LOOK_MS = 300;
  var LAUNCH_MS = 3000;
  var GIVE_UP_MS = 12000;
  var SEARCH_AGAIN_MS = 60000;
  var SONG_MS = 12000;  // the relay gives a station ten seconds
  var STATIONS_MS = 40000;  // and tries up to three servers of the directory, then asks each station what it plays

  root.createRelayClient = function (env) {
    var base = 'http://127.0.0.1:' + env.port;
    var up = false;
    var gaveUp = false;
    var gaveUpAt = 0;
    var callbacks = null;

    // 'ready', 'old' for ours from another version, 'foreign' or 'silent'.
    function look(done) {
      env.request('GET', base + '/ready?' + env.now(), function (status, body) {
        var found = null;
        if (!status) { done('silent'); return; }
        try { found = JSON.parse(body); } catch (e) {}
        if (!found || found.name !== env.name) done('foreign');
        else done(found.version === env.version ? 'ready' : 'old');
      });
    }

    // Neither way says whether it worked, so they take turns.
    function launch(attempt) {
      try {
        if (env.launchNew && attempt % 2 === 0) env.launchNew(env.serviceId);
        else env.launchOld(env.serviceId);
      } catch (e) {}
    }

    function finish(result) {
      var waiting = callbacks;
      callbacks = null;
      up = result;
      if (up) gaveUp = false;
      waiting.forEach(function (callback) { callback(up); });
    }

    // Time is counted in looks, not by the clock, which jumps when the TV sleeps.
    function search() {
      var looks = 0;
      var launches = 0;
      if (gaveUp && env.now() - gaveUpAt >= SEARCH_AGAIN_MS) gaveUp = false;
      (function check() {
        look(function (state) {
          var waited = looks++ * LOOK_MS;
          if (state === 'ready') { finish(true); return; }
          if (state === 'foreign' || gaveUp) { finish(false); return; }
          if (waited >= GIVE_UP_MS) { gaveUp = true; gaveUpAt = env.now(); finish(false); return; }
          if (state === 'old') env.request('POST', base + '/stop', function () {});
          else if (waited >= launches * LAUNCH_MS) launch(launches++);
          env.wait(LOOK_MS, check);
        });
      })();
    }

    function ensure(callback) {
      if (callbacks) { callbacks.push(callback); return; }
      callbacks = [callback];
      search();
    }

    function stations(by, what, done, language, fresh) {
      ensure(function (found) {
        if (!found) { done(null); return; }
        env.request('GET', base + '/stations?' + by + '=' + encodeURIComponent(what) +
            (language ? '&lang=' + encodeURIComponent(language) : '') + (fresh ? '&fresh=1' : ''), function (status, body) {
          var said = null;
          try { said = JSON.parse(body); } catch (e) {}
          done(status === 200 && said && said.stations instanceof Array ? said.stations : null);
        }, STATIONS_MS);
      });
    }

    return {
      ensure: ensure,
      // What a radio station says it is playing: done(title), '' for nothing said, null for no answer.
      song: function (url, done) {
        if (!url) { env.wait(0, function () { done(null); }); return; }
        ensure(function (found) {
          if (!found) { done(null); return; }
          env.request('GET', base + '/song?url=' + encodeURIComponent(url), function (status, body) {
            var said = null;
            try { said = JSON.parse(body); } catch (e) {}
            done(status === 200 && said && typeof said.title === 'string' ? said.title : null);
          }, SONG_MS);
        });
      },
      // The stations of a genre, from the directory: done(list), or null with no answer.
      // With the language of the menu, the relay puts first the stations in it or in English.
      // fresh: the relay makes the list anew, though it keeps one.
      stations: function (genre, done, language, fresh) { stations('tag', genre, done, language, fresh); },
      // The stations whose name holds these words.
      // by 'tag': the stations with such a tag, in place of those with such a name.
      search: function (words, done, by) { stations(by === 'tag' ? 'tagged' : 'name', words, done); },
      // The most listened stations of a country, by its two letters.
      near: function (country, done, fresh) { stations('country', country, done, null, fresh); },
      // The most listened stations in a language, by its code.
      speaking: function (language, done, fresh) { stations('language', language, done, null, fresh); },
      // The directory asks to hear of each station a listener starts.
      chose: function (id) {
        if (!/^rb-/.test(String(id))) return;
        ensure(function (found) {
          if (found) env.request('GET', base + '/stations/click?id=' + encodeURIComponent(id), function () {});
        });
      },
      urlFor: function (url) {
        if (url.indexOf(APPLE) !== 0) return url;
        return (up ? base + '/' : 'http://sylvan.apple.com/') + url.slice(APPLE.length);
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
