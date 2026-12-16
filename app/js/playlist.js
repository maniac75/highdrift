// The order of the videos: shuffled, with no repeats until every video of the
// chosen categories was seen, even across uses. The arrows walk the history.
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
      var seen = lookup(settings.get('seen'));
      var fresh = list.filter(function (video) { return !seen[video.id]; });
      if (!fresh.length) {
        var inList = lookup(list.map(function (video) { return video.id; }));
        settings.set('seen', settings.get('seen').filter(function (id) { return !inList[id]; }));
        var last = current();
        fresh = list.length > 1 ? list.filter(function (video) { return video !== last; }) : list;
      }
      return fresh[Math.min(fresh.length - 1, Math.floor(random() * fresh.length))];
    }

    function markSeen(video) {
      var seen = settings.get('seen');
      if (seen.indexOf(video.id) < 0) settings.set('seen', seen.concat(video.id));
    }

    function stillAllowed(video) { return pool().indexOf(video) >= 0; }

    function next() {
      if (at < history.length - 1) return history[++at];
      var video = upcoming && stillAllowed(upcoming) ? upcoming : pick();
      upcoming = null;
      history.push(video);
      if (history.length > HISTORY_KEPT) history.shift();
      at = history.length - 1;
      markSeen(video);
      return video;
    }

    var known = lookup(videos.map(function (video) { return video.id; }));
    settings.set('seen', settings.get('seen').filter(function (id) { return known[id]; }));
    next();

    return {
      current: current,
      next: next,
      peekNext: function () {
        if (at < history.length - 1) return history[at + 1];
        if (!upcoming || !stillAllowed(upcoming)) upcoming = pick();
        return upcoming;
      },
      previous: function () {
        if (at > 0) at--;
        return history[at];
      },
      hideCurrent: function () {
        var id = current().id;
        var hidden = settings.get('hidden');
        if (hidden.indexOf(id) < 0) settings.set('hidden', hidden.concat(id));
        function other(video) { return video.id !== id; }
        var before = history.slice(0, at).filter(other);
        history = before.concat(history.slice(at + 1).filter(other));
        at = before.length - 1;
        upcoming = null;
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
