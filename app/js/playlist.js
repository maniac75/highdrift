// The order of the videos: shuffled, with no repeats until every video of the
// chosen categories was seen, even across uses. Seen means shown: a video only
// passed over gets its turn at the end of the round. The arrows walk the history.
(function (root) {
  var HISTORY_KEPT = 100;

  function lookup(ids) {
    var found = {};
    ids.forEach(function (id) { found[id] = true; });
    return found;
  }

  root.createPlaylist = function (catalog, settings, random) {
    var videos = catalog.videos;
    if (!videos.length) throw new Error('no videos');
    var history = [];
    var at = -1;
    var upcoming = null;
    var passed = {};

    // The videos that may come next. If hiding emptied the chosen categories,
    // the other visible ones, and if everything is hidden, all of them.
    function pool() {
      var hidden = lookup(settings.get('hidden'));
      var chosen = settings.get('categories');
      var visible = videos.filter(function (video) { return !hidden[video.id]; });
      var inChosen = chosen.length ? visible.filter(function (video) { return chosen.indexOf(video.category) >= 0; }) : visible;
      if (inChosen.length) return inChosen;
      return visible.length ? visible : videos;
    }

    function current() { return history[at]; }

    function pick() {
      var list = pool();
      var last = current();
      var seen = lookup(settings.get('seen'));
      var unseen = list.filter(function (video) { return !seen[video.id] && video !== last; });
      var fresh = unseen.filter(function (video) { return !passed[video.id]; });
      if (!fresh.length) {
        passed = {};
        fresh = unseen;
      }
      if (!fresh.length) {
        var inList = lookup(list.map(function (video) { return video.id; }));
        settings.set('seen', settings.get('seen').filter(function (id) { return !inList[id]; }));
        fresh = list.length > 1 ? list.filter(function (video) { return video !== last; }) : list;
      }
      return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
    }

    function shown() {
      var seen = settings.get('seen');
      if (seen.indexOf(current().id) < 0) settings.set('seen', seen.concat(current().id));
    }

    function stillAllowed(video) { return pool().indexOf(video) >= 0; }

    function next() {
      if (at < history.length - 1) return history[++at];
      var video = upcoming && stillAllowed(upcoming) ? upcoming : pick();
      upcoming = null;
      history.push(video);
      if (history.length > HISTORY_KEPT) history.shift();
      at = history.length - 1;
      passed[video.id] = true;
      return video;
    }

    var known = lookup(videos.map(function (video) { return video.id; }));
    settings.set('seen', settings.get('seen').filter(function (id) { return known[id]; }));
    var offered = lookup((catalog.categories || []).map(function (category) { return category.id; }));
    settings.set('categories', settings.get('categories').filter(function (id) { return offered[id]; }));
    next();

    return {
      current: current,
      next: next,
      // The current video reached the screen.
      shown: shown,
      peekNext: function () {
        if (at < history.length - 1) return history[at + 1];
        if (!upcoming || !stillAllowed(upcoming)) upcoming = pick();
        return upcoming;
      },
      previous: function () {
        if (at > 0) at--;
        return history[at];
      },
      // Returns the video to be on: the next one if the current was hidden.
      hide: function (video) {
        var id = video.id;
        var now = current();
        var hidden = settings.get('hidden');
        if (hidden.indexOf(id) < 0) settings.set('hidden', hidden.concat(id));
        function other(video) { return video.id !== id; }
        var before = history.slice(0, at).filter(other);
        history = before.concat(history.slice(at).filter(other));
        upcoming = null;
        if (now.id !== id) {
          at = before.length;
          return now;
        }
        at = before.length - 1;
        return next();
      },
      showHidden: function () {
        settings.set('hidden', []);
        upcoming = null;
      },
      refilter: function () { upcoming = null; }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
