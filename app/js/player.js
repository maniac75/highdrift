// Plays one video after another. The next one is opened and loaded behind the
// one on screen (a second Samsung player, told not to buffer ahead while it
// waits), so the change is a short dip to black: the shade comes down quickly,
// the new video starts, and the shade lifts with its first frame. The TV blanks
// the old picture the moment the new one starts, so that waits for full black. A TV with only one
// player closes the old video first and opens the new one under the shade.
(function (root) {
  var FADE_MS = 450;
  var STALL_MS = 15000;
  var DOWN_MS = 200;        // the shade's fall, as in style.css; a prepared video starts then
  var LOOK_MS = 50;
  var END_LEAD_MS = 1000;   // the end is told this early, so the shade falls on a moving picture

  // tv: { twoPlayers, open(quiet) -> handle, shade(on), wait(ms, fn) -> cancel }
  // handle: { load(url, options, listener, ready(error)), play(), pause(), close() }
  // events: { started(url), time(url, ms), ended(url), failed(url, reason) }
  function createPlayer(tv, events) {
    var current = null;   // on screen
    var incoming = null;  // asked to play, not yet moving
    var next = null;      // prepared behind the others
    var cancelPending = null;

    function drop(slot) {
      if (!slot || slot.dropped) return;
      slot.dropped = true;
      unwatch(slot);
      slot.handle.close();
    }

    function unwatch(slot) {
      if (slot.cancelStall) slot.cancelStall();
      slot.cancelStall = null;
    }

    function watch(slot) {
      unwatch(slot);
      slot.cancelStall = tv.wait(STALL_MS, function () {
        slot.cancelStall = null;
        fail(slot, 'stalled');
      });
    }

    function forget(slot) {
      if (slot === current) current = null;
      if (slot === incoming) incoming = null;
      if (slot === next) next = null;
      drop(slot);
    }

    function fail(slot, reason) {
      if (slot.dropped) return;
      forget(slot);
      events.failed(slot.url, reason);
    }

    function begin(slot) {
      slot.started = true;
      slot.handle.play();
    }

    function onReady(slot, error) {
      if (slot.dropped) return;
      if (error) {
        if (slot === next) forget(slot);
        else fail(slot, 'load');
        return;
      }
      slot.ready = true;
      if (slot.startWhenReady && !slot.started) begin(slot);
    }

    function arrive(slot, ms) {
      var old = current;
      incoming = null;
      current = slot;
      if (old && old !== slot) drop(old);
      tv.shade(false);
      events.started(slot.url);
      if (slot === current) follow(slot, ms);
    }

    // left: how much of the video remains, or null when the TV does not say.
    function follow(slot, ms, left) {
      if (!slot.paused) watch(slot);
      events.time(slot.url, ms);
      if (left === null || left === undefined || left > END_LEAD_MS || slot.ending || slot !== current || incoming) return;
      slot.ending = true;
      events.ended(slot.url);
    }

    function onProgress(slot, ms, left) {
      if (slot.dropped) return;
      if (slot === incoming) {
        // Another was asked for and the shade is coming down: this one is not shown.
        if (cancelPending) return;
        arrive(slot, ms);
      } else if (slot === current && !incoming) {
        follow(slot, ms, left);
      }
    }

    function onError(slot, reason) {
      if (slot.dropped) return;
      if (slot === next) forget(slot);
      else fail(slot, reason);
    }

    function open(url, quiet) {
      return { url: url, handle: tv.open(quiet), ready: false, started: false, startWhenReady: false,
        dropped: false, paused: false, ending: false, cancelStall: null };
    }

    function load(slot, options) {
      slot.handle.load(slot.url, options || {}, {
        progress: function (ms, left) { onProgress(slot, ms, left); },
        ended: function () { if (!slot.dropped && !slot.ending && slot === current && !incoming) events.ended(slot.url); },
        error: function (reason) { onError(slot, reason); }
      }, function (error) { onReady(slot, error); });
    }

    function go(url, options) {
      drop(incoming);
      incoming = null;
      var slot;
      if (next && next.url === url) {
        // The old video stays on screen until the new one moves; it is no longer watched.
        if (current) unwatch(current);
        slot = next;
        next = null;
        incoming = slot;
        slot.startWhenReady = true;
        watch(slot);
        if (slot.ready) begin(slot);
        return;
      }
      drop(next);
      next = null;
      drop(current);
      current = null;
      slot = open(url, false);
      slot.startWhenReady = true;
      incoming = slot;
      watch(slot);
      load(slot, options);
    }

    return {
      // options: { uhd }
      play: function (url, options) {
        if (cancelPending) cancelPending();
        tv.shade(true);
        cancelPending = tv.wait(DOWN_MS, function () {
          if (next && next.url === url && next.ready) {
            cancelPending = null;
            go(url, options);
            return;
          }
          // Not prepared: quick key presses pass before anything is opened.
          cancelPending = tv.wait(FADE_MS - DOWN_MS, function () {
            cancelPending = null;
            go(url, options);
          });
        });
      },
      prepare: function (url, options) {
        if (!tv.twoPlayers) return;
        if (next && next.url === url) return;
        drop(next);
        next = null;
        var slot = open(url, !!(current || incoming));
        next = slot;
        load(slot, options);
      },
      // Holds the video on screen. False when there is none to hold: still loading, or changing.
      pause: function () {
        if (!current || incoming || cancelPending || current.paused) return false;
        current.paused = true;
        unwatch(current);
        current.handle.pause();
        return true;
      },
      resume: function () {
        if (!current || !current.paused) return;
        current.paused = false;
        watch(current);
        current.handle.play();
      },
      stop: function () {
        if (cancelPending) cancelPending();
        cancelPending = null;
        [incoming, current, next].forEach(drop);
        incoming = current = next = null;
      }
    };
  }

  // Whether to look at the player's clock for the first movement instead of
  // waiting for its report. Measured on two TVs: on Tizen 5.0 the first report
  // comes about half a second after the picture; on Tizen 10 the clock runs
  // before the picture shows. Other versions keep to the reports.
  // platform: the platform version ("5.0.0") or the browser's user agent.
  function looksFirst(platform) {
    var version = platformVersion(platform);
    return !!version && parseInt(version, 10) <= 5;
  }

  // "5.0.0" from the platform version, "10.0" from "... Tizen 10.0) ...", or "".
  function platformVersion(platform) {
    var found = /Tizen (\d+(\.\d+)*)/.exec(platform || '') || /^(\d+(\.\d+)*)$/.exec(platform || '');
    return found ? found[1] : '';
  }

  // The TV side: Samsung's AVPlay. With AVPlayStore each video gets its own
  // player; without it there is the single webapis.avplay.
  function samsungTv(webapis, document, container, shade, wait, look) {
    var store = webapis.avplaystore && typeof webapis.avplaystore.getPlayer === 'function';

    function quietly(run) {
      try { run(); } catch (e) {}
    }

    return {
      twoPlayers: !!store,
      shade: shade,
      wait: wait,
      open: function (quiet) {
        var object = null;
        var tell = null;
        var av = null;
        var closed = false;
        var duration = 0;
        var moved = false;
        return {
          load: function (url, options, listener, ready) {
            tell = function (ms) {
              if (closed || !(ms > 0)) return;
              moved = true;
              listener.progress(ms, duration > 0 ? duration - ms : null);
            };
            try {
              av = store ? webapis.avplaystore.getPlayer() : webapis.avplay;
              object = document.createElement('object');
              object.type = 'application/avplayer';
              container.appendChild(object);
              av.open(url);
              av.setDisplayRect(0, 0, 1920, 1080);
              quietly(function () { av.setDisplayMethod('PLAYER_DISPLAY_MODE_FULL_SCREEN'); });
              if (options.uhd) {
                quietly(function () { av.setStreamingProperty('ADAPTIVE_INFO', 'FIXED_MAX_RESOLUTION=3840X2160'); });
              }
              // Only after open, and only behind another video: otherwise it would hold back the one on screen.
              if (quiet) quietly(function () { av.setStreamingProperty('PREBUFFER_MODE', '0'); });
              av.setListener({
                oncurrentplaytime: tell,
                onstreamcompleted: function () { if (!closed) listener.ended(); },
                onerror: function (type) { if (!closed) listener.error(String(type)); }
              });
              av.prepareAsync(function () {
                if (closed) return;
                quietly(function () { duration = av.getDuration(); });
                ready(null);
              }, function (error) {
                if (!closed) ready(error || new Error('prepare failed'));
              });
            } catch (error) {
              ready(error);
            }
          },
          play: function () {
            if (closed) return;
            try { av.play(); } catch (e) { /* reported as a stall if it never moves */ }
            if (look) {
              (function again() {
                if (closed || moved) return;
                quietly(function () { tell(av.getCurrentTime()); });
                if (!closed && !moved) wait(LOOK_MS, again);
              })();
            }
          },
          pause: function () { quietly(function () { av.pause(); }); },
          close: function () {
            if (closed) return;
            closed = true;
            if (av) {
              quietly(function () { av.stop(); });
              quietly(function () { av.close(); });
            }
            if (object) quietly(function () { container.removeChild(object); });
          }
        };
      }
    };
  }

  root.FADE_MS = FADE_MS;
  root.STALL_MS = STALL_MS;
  root.DOWN_MS = DOWN_MS;
  root.END_LEAD_MS = END_LEAD_MS;
  root.LOOK_MS = LOOK_MS;
  root.looksFirst = looksFirst;
  root.platformVersion = platformVersion;
  root.createPlayer = createPlayer;
  root.samsungTv = samsungTv;
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
