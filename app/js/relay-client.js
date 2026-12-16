// Finds our relay, starts it when it is missing and replaces it when it is
// from another version. The TV may end a service at any time, so this is asked
// before every video.
(function (root) {
  var APPLE = 'https://sylvan.apple.com/';
  var LOOK_MS = 300;
  var LAUNCH_MS = 3000;
  var GIVE_UP_MS = 12000;
  var SEARCH_AGAIN_MS = 60000;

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

    return {
      ensure: function (callback) {
        if (callbacks) { callbacks.push(callback); return; }
        callbacks = [callback];
        search();
      },
      urlFor: function (url) {
        if (url.indexOf(APPLE) !== 0) return url;
        return (up ? base + '/' : 'http://sylvan.apple.com/') + url.slice(APPLE.length);
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
