// Ties the pieces together: catalogue, order of videos, player, menu, keys,
// screen saver and sleep timer. createApp takes every part from outside, so it
// runs the same on the TV and in the tests; boot() at the end builds the TV parts.
(function (root) {
  var APP_VERSION = '1.0.0';
  var SERVICE_VERSION = '1.0.0';
  var SERVICE_PORT = 18743;
  var RETRY_MS = 10000;
  var FAILURES_BEFORE_OFFLINE = 3;
  var PREPARE_AFTER_MS = 600;
  var LENGTH_SETTLE_MS = 3000;
  var MINUTE = 60000;

  function createApp(parts) {
    var settings = parts.settings;
    var tv = parts.tv;
    var screen = parts.screen;
    var relay = parts.relay;
    var playlist = null;
    var menu = null;
    var catalog = null;    // the one in use; its texts change with the language
    var textsToken = 0;
    var serviceUp = false;
    var failures = 0;
    var offlineShown = false;
    var hiddenNow = false;
    var exiting = false;
    var playToken = 0;
    var cancelRetry = null;
    var cancelPrepare = null;
    var cancelClock = null;
    var cancelSleep = null;
    var sleepDeadline = null;
    var cancelLength = null;
    var startedAt = null;  // when the video on screen began; null while it changes
    var pausedAt = null;   // when the viewer paused; null while it plays
    var silenced = false;  // the pause stopped the music: it comes back with the video
    var point = null;      // the timed text on screen; null for the video's first one
    var onScreen = null;   // the last video that appeared: the next is chosen before it leaves
    var asked = null;      // the address the player was last asked for
    var askedQuality = 'hd'; // the quality of that address: 'uhd', 'hd' or 'light'
    var qualityOnScreen = null; // the quality of the video that appeared last; null before the first
    var cancelQuality = null;
    var station = 'off';
    var sounding = null;   // the name of the station that is heard

    var player = parts.makePlayer({ started: started, time: time, ended: ended, failed: failed });
    var radio = parts.makeRadio({ started: function (playing) { sounding = playing.name; showStation(); } });

    function say(key) { return parts.text(settings.get('language'), key); }

    function cancel(which) {
      if (which) which();
      return null;
    }

    // ── Videos ──

    // 'uhd', 'hd' or 'light' for this video: 4K needs the service and a 4K TV,
    // and the lighter 1080p a video that Apple gives in it.
    function qualityFor(video) {
      var chosen = settings.get('quality');
      if (chosen === 'auto') return serviceUp && !!tv.isUhd() ? 'uhd' : 'hd';
      return chosen === 'light' && video.light ? 'light' : 'hd';
    }

    function address(video, quality) {
      return relay.urlFor(quality === 'uhd' ? video.uhd : quality === 'light' ? video.light : video.hd);
    }

    function show(video) {
      var token = ++playToken;
      leaveVideo();
      if (silenced) playMusic();
      asked = null;
      // The name belongs to the video that is leaving: it goes with it.
      screen.place(null);
      relay.ensure(function (up) {
        if (token !== playToken || exiting || hiddenNow) return;
        serviceUp = up;
        var quality = qualityFor(video);
        asked = address(video, quality);
        askedQuality = quality;
        player.play(asked, { uhd: quality === 'uhd' });
      });
    }

    function prepareNext() {
      var token = playToken;
      var video = playlist.peekNext();
      relay.ensure(function (up) {
        if (token !== playToken || exiting || hiddenNow) return;
        serviceUp = up;
        var quality = qualityFor(video);
        player.prepare(address(video, quality), { uhd: quality === 'uhd' });
      });
    }

    // Choices in the menu come in quick taps; only the last one is worth preparing.
    // The quality shows at once: once the taps end, the video on screen plays
    // again in the quality chosen, unless it is already in it.
    function changeQualitySoon() {
      var token = playToken;
      cancelQuality = cancel(cancelQuality);
      cancelQuality = tv.wait(PREPARE_AFTER_MS, function () {
        cancelQuality = null;
        if (token !== playToken || offlineShown) return;
        if (startedAt !== null && qualityFor(playlist.current()) !== qualityOnScreen) show(playlist.current());
        else prepareNext();
      });
    }

    function prepareSoon() {
      var token = playToken;
      cancelPrepare = cancel(cancelPrepare);
      cancelPrepare = tv.wait(PREPARE_AFTER_MS, function () {
        cancelPrepare = null;
        if (token === playToken && !offlineShown) prepareNext();
      });
    }

    function started(url) {
      if (url !== asked) return;
      qualityOnScreen = askedQuality;
      failures = 0;
      playlist.shown();
      cancelRetry = cancel(cancelRetry);
      if (offlineShown) {
        offlineShown = false;
        screen.offline(null);
      }
      screen.splash(false);
      tv.screenSaver(false);
      startedAt = tv.now();
      armLength(0);
      onScreen = playlist.current();
      point = null;
      if (alwaysNamed() || settings.get('place') && !menu.isOpen()) showName();
      prepareNext();
    }

    function alwaysNamed() { return settings.get('place') === 'always'; }

    function showName() {
      if (startedAt === null) return;
      showPlace();
      showStation();
    }

    // A text of the catalogue: in the language chosen, else in English.
    function words(key) {
      var all = catalog.texts;
      var chosen = settings.get('language');
      return key && (all[chosen] && all[chosen][key] || all.en[key]) || '';
    }

    // The short name of the place over what Apple says of this moment.
    function showPlace() {
      var said = point || onScreen;
      screen.place(words(said.text), alwaysNamed(), parts.placeName(settings.get('language'), onScreen.label));
    }

    // Apple's texts follow the video: each one shows when its moment comes.
    function time(url, ms) {
      if (startedAt === null || url !== asked) return;
      var now = null;
      (onScreen.points || []).forEach(function (each) { if (each.at * 1000 <= ms) now = each; });
      if (now === point) return;
      point = now;
      if (alwaysNamed() || settings.get('place') && !menu.isOpen()) showPlace();
    }

    // ── Pause ──

    // The screen saver may come during a pause: a still picture can mark the screen.
    function pause() {
      if (startedAt === null || pausedAt !== null || !player.pause()) return;
      pausedAt = tv.now();
      cancelLength = cancel(cancelLength);
      if (station !== 'off') { stopMusic(); silenced = true; }
      screen.paused(true);
      tv.screenSaver(true);
    }

    function resume() {
      if (pausedAt === null) return;
      startedAt += tv.now() - pausedAt;
      endPause();
      tv.screenSaver(false);
      player.resume();
      if (silenced) playMusic();
      armLength(0);
    }

    function endPause() {
      pausedAt = null;
      screen.paused(false);
    }

    // Goes wherever the place name goes.
    function showStation() {
      if (sounding) screen.station(sounding, alwaysNamed() ? 'always' : undefined);
    }

    // A video already on its way out may still reach its end: that is not another change.
    function ended() {
      if (startedAt === null) return;
      show(settings.get('repeat') ? playlist.current() : playlist.next());
    }

    function leaveVideo() {
      startedAt = null;
      if (pausedAt !== null) endPause();
      cancelLength = cancel(cancelLength);
    }

    // The minutes chosen for each video, counted from when it appeared.
    function armLength(atLeast) {
      var minutes = settings.get('length');
      cancelLength = cancel(cancelLength);
      if (!minutes || startedAt === null || pausedAt !== null || settings.get('repeat')) return;
      cancelLength = tv.wait(Math.max(atLeast, startedAt + minutes * MINUTE - tv.now()), function () {
        cancelLength = null;
        show(playlist.next());
      });
    }

    function failed() {
      failures++;
      if (failures < FAILURES_BEFORE_OFFLINE) {
        show(playlist.next());
        return;
      }
      goOffline(function () { show(playlist.current()); });
    }

    function goOffline(retry) {
      leaveVideo();
      player.stop();
      screen.place(null);
      tv.screenSaver(true);
      offlineShown = true;
      screen.offline(say('offline'));
      cancelRetry = cancel(cancelRetry);
      cancelRetry = tv.wait(RETRY_MS, function () {
        cancelRetry = null;
        retry();
      });
    }

    // ── Music ──

    // Plays what the settings say. The videos never wait for it.
    function playMusic() {
      var chosenStation = settings.get('music');
      silenced = false;
      if (chosenStation === 'off') stopMusic();
      else radio.play(chosenStation);
      station = chosenStation;
    }

    function stopMusic() {
      station = 'off';
      sounding = null;
      radio.stop();
      screen.station(null);
    }

    function changeMusic() {
      var before = station;
      playMusic();
      if (station !== 'off' && station !== before) {
        sounding = null;
        screen.station(parts.stationById(station).name + ' · ' + say('loading'), 'loading');
      }
    }

    // ── Catalogue ──

    function begin(first) {
      catalog = first;
      playlist = parts.createPlaylist(catalog, settings, parts.random);
      menu = parts.createMenu(settings, catalog, {
        appVersion: parts.appVersion,
        platform: parts.platform || '',
        serviceVersion: function () { return serviceUp ? parts.serviceVersion : null; },
        qualityInUse: function () { return qualityOnScreen === null ? qualityFor(playlist.current()) : qualityOnScreen; },
        address: relay.urlFor,
        wait: tv.wait
      }, chosen);
      show(playlist.current());
    }

    function loadCatalog() {
      var token = ++textsToken;
      parts.catalogStore.refresh(settings.get('language'), function (error, fresh) {
        if (exiting || playlist || token !== textsToken) return;
        if (fresh) begin(fresh);
        else goOffline(loadCatalog);
      });
    }

    // ── Language ──

    function speak() {
      var chosen = settings.get('language');
      var known = (parts.languages || []).filter(function (each) { return each.id === chosen; })[0];
      screen.language(chosen, !!(known && known.rtl));
    }

    // The catalogue in use keeps its videos; only the texts change, when they
    // come and unless another language was chosen meanwhile. Until then the
    // texts it lacks show in English.
    function fetchTexts() {
      var token = ++textsToken;
      parts.catalogStore.refresh(settings.get('language'), function (error, fresh) {
        if (exiting || error || !fresh || !catalog || token !== textsToken) return;
        catalog.texts = fresh.texts;
        if (startedAt !== null && alwaysNamed()) showPlace();
        drawMenu();
      });
    }

    // ── Menu and keys ──

    function drawMenu() { screen.menu(menu && menu.isOpen() ? menu.view() : null); }

    function chosen(what) {
      if (what === 'next') show(playlist.next());
      else if (what === 'filter') { playlist.refilter(); prepareSoon(); }
      else if (what === 'quality') changeQualitySoon();
      else if (what === 'length' || what === 'repeat') armLength(LENGTH_SETTLE_MS);
      else if (what === 'sleep') armSleep();
      else if (what === 'music') changeMusic();
      else if (what === 'display' || what === 'language') {
        if (what === 'language') { speak(); fetchTexts(); }
        drawClock();
        if (alwaysNamed()) showName();
        else {
          screen.place(null);
          if (sounding) screen.station(null);
        }
      }
      else if (what === 'exit') leave();
      drawMenu();
    }

    function key(code) {
      if (exiting) return true;
      var action = parts.keyAction(code, !!(menu && menu.isOpen()));
      if (action === null) return false;
      if (!playlist) {
        if (action === 'exit') leave();
        return true;
      }
      if (action === 'menu') {
        menu.open();
        if (!alwaysNamed()) screen.place(null);
      } else if (action === 'name') {
        showName();
      } else if (action === 'pause' || action === 'playpause' && pausedAt === null) {
        pause();
      } else if (action === 'play' || action === 'playpause') {
        resume();
      } else if (action === 'next') {
        show(playlist.next());
      } else if (action === 'previous') {
        var leaving = playlist.current();
        var before = playlist.previous();
        if (before !== leaving) show(before);
      } else if (action === 'exit') {
        leave();
        return true;
      } else if (action !== 'ignore') {
        menu.press(action);
      }
      drawMenu();
      return true;
    }

    // ── Clock and sleep timer ──

    function drawClock() {
      cancelClock = cancel(cancelClock);
      if (!settings.get('clock')) { screen.clock(null); return; }
      var now = tv.now();
      // The TV's own time when it gives one: an old browser can get the time zone wrong.
      var time = (tv.localTime && tv.localTime()) || new Date(now);
      screen.clock(parts.clockText(time, settings.get('language')));
      cancelClock = tv.wait(MINUTE - now % MINUTE, drawClock);
    }

    function armSleep() {
      var minutes = settings.get('sleep');
      sleepDeadline = minutes ? tv.now() + minutes * MINUTE : null;
      waitForSleep();
    }

    // Timers stop while the TV is off, so the wait is measured again from the deadline.
    function waitForSleep() {
      cancelSleep = cancel(cancelSleep);
      if (sleepDeadline !== null) cancelSleep = tv.wait(Math.max(0, sleepDeadline - tv.now()), leave);
    }

    // ── Leaving ──

    function leave() {
      if (exiting) return;
      exiting = true;
      cancelRetry = cancel(cancelRetry);
      cancelPrepare = cancel(cancelPrepare);
      cancelQuality = cancel(cancelQuality);
      cancelClock = cancel(cancelClock);
      cancelSleep = cancel(cancelSleep);
      leaveVideo();
      stopMusic();
      if (menu) menu.close();
      player.stop();
      tv.screenSaver(true);
      tv.exit();
    }

    return {
      start: function () {
        speak();
        drawClock();
        armSleep();
        if (settings.get('music') !== 'off') playMusic();
        var cached = parts.catalogStore.cached();
        if (cached) {
          begin(cached);
          fetchTexts();
        } else {
          loadCatalog();
        }
      },
      key: key,
      hidden: function () {
        if (exiting) return;
        hiddenNow = true;
        playToken++;
        cancelRetry = cancel(cancelRetry);
        leaveVideo();
        stopMusic();
        if (menu) menu.close();
        screen.menu(null);
        screen.place(null);
        player.stop();
        tv.screenSaver(true);
      },
      visible: function () {
        if (exiting || !hiddenNow) return;
        hiddenNow = false;
        if (sleepDeadline !== null && tv.now() >= sleepDeadline) { leave(); return; }
        waitForSleep();
        drawClock();
        playMusic();
        if (playlist) show(playlist.current());
        else loadCatalog();
      }
    };
  }

  // ── On the TV ──

  function boot() {
    var HD = root;
    function quietly(run) { try { return run(); } catch (e) { return undefined; } }
    function wait(ms, fn) {
      var id = setTimeout(fn, ms);
      return function () { clearTimeout(id); };
    }
    function request(method, url, done, timeoutMs) {
      var xhr = new XMLHttpRequest();
      var answered = false;
      function answer(status, body) { if (!answered) { answered = true; done(status, body); } }
      xhr.onload = function () { answer(xhr.status, xhr.responseText); };
      xhr.onerror = xhr.ontimeout = xhr.onabort = function () { answer(0, ''); };
      xhr.open(method, url, true);
      xhr.timeout = timeoutMs || 1000;
      xhr.send();
    }
    var webapis = window.webapis || {};
    var base = 'http://127.0.0.1:' + SERVICE_PORT;
    var storage = quietly(function () { return window.localStorage; }) ||
      { getItem: function () { return null; }, setItem: function () {} };

    var relay = HD.createRelayClient({
      port: SERVICE_PORT, name: 'highdrift', version: SERVICE_VERSION, serviceId: 'HghDrift01.Relay',
      now: function () { return Date.now(); },
      wait: function (ms, fn) { setTimeout(fn, ms); },
      request: request,
      // Tizen 10 starts a service through the Service class of wrt:service.
      launchNew: window.wrtService && window.wrtService.Service ? function (id) {
        var started = new window.wrtService.Service(id).start();
        if (started && started.then) started.then(null, function () {});
      } : null,
      launchOld: function (id) {
        tizen.application.launchAppControl(
          new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), id,
          function () {}, function () {});
      }
    });

    var catalogStore = HD.createCatalogStore(storage, function (language, done) {
      relay.ensure(function (up) {
        if (!up) { done(new Error('no relay')); return; }
        request('GET', base + '/catalog?lang=' + encodeURIComponent(language), function (status, body) {
          if (status !== 200) { done(new Error('catalogue ' + status)); return; }
          var catalog = null;
          try { catalog = JSON.parse(body); } catch (e) { done(e); return; }
          done(null, catalog);
        }, 30000);
      });
    });

    var screen = HD.createScreen(document);
    var platform = HD.platformVersion(String(quietly(function () { return tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version'); }) || '')) ||
      HD.platformVersion(String(quietly(function () { return navigator.userAgent; }) || ''));
    var samsung = HD.samsungTv(webapis, document, document.getElementById('players'), screen.shade, wait, HD.looksFirst(platform));
    var language = quietly(function () { return navigator.language; }) || '';

    var app = createApp({
      appVersion: APP_VERSION,
      platform: platform,
      serviceVersion: SERVICE_VERSION,
      settings: HD.createSettings(storage, language),
      catalogStore: catalogStore,
      relay: relay,
      makePlayer: function (events) { return HD.createPlayer(samsung, events); },
      makeRadio: function (events) { return HD.createRadio(function () { return new Audio(); }, wait, events); },
      stationById: HD.stationById,
      screen: screen,
      tv: {
        screenSaver: function (on) {
          quietly(function () {
            var states = webapis.appcommon.AppCommonScreenSaverState;
            webapis.appcommon.setScreenSaver(on ? states.SCREEN_SAVER_ON : states.SCREEN_SAVER_OFF,
              function () {}, function () {});
          });
        },
        isUhd: function () { return quietly(function () { return webapis.productinfo.isUdPanelSupported(); }) === true; },
        exit: function () { quietly(function () { tizen.application.getCurrentApplication().exit(); }); },
        now: function () { return Date.now(); },
        // The TV's wall time, in the TV's time zone (Tizen 5.0's browser misreads it).
        localTime: function () { return quietly(function () { return HD.wallTime(Date.now(), tizen.time.getCurrentDateTime().toString()); }) || null; },
        wait: wait
      },
      createPlaylist: HD.createPlaylist,
      createMenu: HD.createMenu,
      keyAction: HD.keyAction,
      text: HD.text,
      languages: HD.LANGUAGES,
      placeName: HD.placeName,
      clockText: HD.clockText,
      random: Math.random
    });

    // Every key the TV offers comes here, except the ones the TV keeps.
    quietly(function () {
      var kept = ['VolumeUp', 'VolumeDown', 'VolumeMute', 'Exit'];
      tizen.tvinputdevice.getSupportedKeys().forEach(function (key) {
        if (kept.indexOf(key.name) < 0) quietly(function () { tizen.tvinputdevice.registerKey(key.name); });
      });
    });
    document.addEventListener('keydown', function (event) {
      if (app.key(event.keyCode)) event.preventDefault();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) app.hidden();
      else app.visible();
    });
    app.start();
  }

  root.APP_VERSION = APP_VERSION;
  root.SERVICE_VERSION = SERVICE_VERSION;
  root.SERVICE_PORT = SERVICE_PORT;
  root.createApp = createApp;
  root.boot = boot;
  if (typeof window !== 'undefined' && typeof module === 'undefined') {
    window.addEventListener('load', boot);
  }
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
