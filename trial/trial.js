// Throwaway: tries three ways of going from one video to the next.
// Up/down: technique. Left/right: quality. OK: five changes in a row.
// Play/pause: the long wait. Back: leave.
(function () {
  var VIDEOS = {
    '4K': [
      'https://sylvan.apple.com/Aerials/2x/Videos/comp_LA_A006_C008_PSNK_ALL_LOGOS_v10_SDR_PS_FINAL_20180801_SDR_4K_HEVC.mov',
      'https://sylvan.apple.com/Aerials/2x/Videos/SE_A016_C009_SDR_20190717_SDR_4K_HEVC.mov'
    ],
    '1080': [
      'https://sylvan.apple.com/Videos/comp_LA_A006_C008_PSNK_ALL_LOGOS_v10_SDR_PS_FINAL_20180801_SDR_2K_AVC.mov',
      'https://sylvan.apple.com/Videos/SE_A016_C009_SDR_20190717_SDR_2K_AVC.mov'
    ]
  };
  var CHANGES = 5;
  var WATCH_MS = 12000;
  var PREPARE_AFTER_MS = 3000;
  var LONG_WAIT_MS = 510000;
  var LATE_CLOSE_MS = 1000;

  var stage = document.getElementById('stage');
  var lines = [];
  var openedAt = Date.now();

  function log(text) {
    lines.push(((Date.now() - openedAt) / 1000).toFixed(1) + '  ' + text);
    document.getElementById('log').textContent = lines.slice(-14).join('\n');
    try { localStorage.setItem('trial', lines.slice(-400).join('\n')); } catch (e) {}
  }
  function describe(error) { return error && (error.name || '') + ' ' + (error.message || error); }
  function attempt(name, run) {
    try { return run(); } catch (e) { log(name + ': ' + describe(e)); }
  }
  function screenSaver(on) {
    attempt('screen saver', function () {
      var states = webapis.appcommon.AppCommonScreenSaverState;
      webapis.appcommon.setScreenSaver(on ? states.SCREEN_SAVER_ON : states.SCREEN_SAVER_OFF);
    });
  }

  // ── Techniques. Each makes players: { prepare(url, ready), start(progress), pause, resume, close } ──

  function setUpAvplay(player, url, quality, progress) {
    player.open(url);
    player.setDisplayRect(0, 0, 1920, 1080);
    attempt('display', function () { player.setDisplayMethod('PLAYER_DISPLAY_MODE_FULL_SCREEN'); });
    if (quality === '4K') {
      attempt('4K', function () { player.setStreamingProperty('ADAPTIVE_INFO', 'FIXED_MAX_RESOLUTION=3840X2160'); });
    }
    player.setListener({
      oncurrentplaytime: function (ms) { if (ms > 0) progress(); },
      onerror: function (type) { log('player error: ' + type); },
      onstreamcompleted: function () { log('the video ended'); }
    });
  }

  function avplayObject() {
    var object = document.createElement('object');
    object.type = 'application/avplayer';
    stage.appendChild(object);
    return object;
  }

  function storePlayer(quality, progress, noPrebuffer) {
    var object = avplayObject();
    var player = webapis.avplaystore.getPlayer();
    return {
      prepare: function (url, ready) {
        setUpAvplay(player, url, quality, progress);
        if (noPrebuffer) {
          attempt('PREBUFFER_MODE', function () {
            player.setStreamingProperty('PREBUFFER_MODE', '0');
            log('PREBUFFER_MODE 0 accepted');
          });
        }
        player.prepareAsync(ready, function (e) { log('prepare failed: ' + describe(e)); });
      },
      start: function () { player.play(); },
      pause: function () { player.pause(); },
      resume: function () { player.play(); },
      close: function () {
        attempt('stop', function () { player.stop(); });
        attempt('close', function () { player.close(); });
        stage.removeChild(object);
      }
    };
  }

  function elementPlayer(quality, progress) {
    var video = document.createElement('video');
    var ready = null;
    video.muted = true;
    video.preload = 'auto';
    video.style.visibility = 'hidden';
    video.addEventListener('canplay', function () { if (ready) ready(); ready = null; });
    video.addEventListener('timeupdate', function () {
      if (video.currentTime > 0 && !video.paused) { video.style.visibility = 'visible'; progress(); }
    });
    video.addEventListener('error', function () { log('video error: ' + (video.error && video.error.code)); });
    stage.appendChild(video);
    function play() {
      var started = video.play();
      if (started && started['catch']) started['catch'](function (e) { log('play: ' + describe(e)); });
    }
    return {
      prepare: function (url, done) { ready = done; video.src = url; video.load(); },
      start: play,
      pause: function () { video.pause(); },
      resume: play,
      close: function () {
        video.pause();
        video.removeAttribute('src');
        video.load();
        stage.removeChild(video);
      }
    };
  }

  // One player: what is "prepared" is only remembered, and opened on the change.
  var single = null;
  function frozenPlayer(quality, progress) {
    var wanted = '';
    var player = webapis.avplay;
    return {
      prepare: function (url, ready) { wanted = url; setTimeout(ready, 0); },
      start: function () {
        if (!single) single = avplayObject();
        attempt('still on', function () { player.setVideoStillMode('true'); });
        attempt('stop', function () { player.stop(); });
        setUpAvplay(player, wanted, quality, function () {
          attempt('still off', function () { player.setVideoStillMode('false'); });
          progress();
        });
        player.prepareAsync(function () { player.play(); }, function (e) { log('prepare failed: ' + describe(e)); });
      },
      pause: function () { player.pause(); },
      resume: function () { player.play(); },
      close: function () {}
    };
  }
  function closeSingle() {
    if (!single) return;
    attempt('still off', function () { webapis.avplay.setVideoStillMode('false'); });
    attempt('stop', function () { webapis.avplay.stop(); });
    attempt('close', function () { webapis.avplay.close(); });
    stage.removeChild(single);
    single = null;
  }

  // fast: the next one is prepared at the change itself, and starts as soon as it is ready.
  // Technique 1 plus one Samsung setting, on every player prepared behind another.
  function quietStorePlayer(quality, progress) { return storePlayer(quality, progress, run.now !== null); }

  // late: the old player stays open for a while under the one that has just started.
  var TECHNIQUES = [
    { name: '7 like 6, old one closed late', make: quietStorePlayer, waits: true, late: true },
    { name: '6 two AVPlay, PREBUFFER_MODE 0', make: quietStorePlayer, waits: true },
    { name: '5 two AVPlay, fast change', make: storePlayer, fast: true },
    { name: '1 two AVPlay players', make: storePlayer, waits: true },
    { name: '2 two video elements', make: elementPlayer, waits: true },
    { name: '3 one AVPlay, frozen frame', make: frozenPlayer },
    { name: '4 stop and restart the relay', make: null }
  ];

  // ── A run ──

  var technique = 0;
  var quality = '4K';
  var run = null;

  function heading() {
    document.getElementById('head').textContent = 'Highdrift trial   ' + TECHNIQUES[technique].name + '   ' + quality +
      (run ? '   RUNNING' : '   OK: five changes, play: long wait');
  }

  function endRun(text) {
    var old = run;
    if (!old) return;
    run = null;
    old.timers.forEach(clearTimeout);
    [old.now, old.next, old.leaving].forEach(function (slot) {
      if (slot) attempt('close', function () { slot.player.close(); });
    });
    closeSingle();
    screenSaver(true);
    log(text);
    heading();
  }

  function later(ms, action) {
    var mine = run;
    run.timers.push(setTimeout(function () {
      if (run === mine) attempt('step', action);
    }, ms));
  }

  function makeSlot() {
    var mine = run;
    var slot = { url: relay.urlFor(VIDEOS[quality][mine.count++ % 2]), ready: false, lastProgress: 0, onFirst: null };
    slot.player = TECHNIQUES[technique].make(quality, function () {
      slot.lastProgress = Date.now();
      if (slot.onFirst && run === mine) {
        var first = slot.onFirst;
        slot.onFirst = null;
        first();
      }
    });
    return slot;
  }

  function prepareNext(then) {
    var mine = run;
    var slot = makeSlot();
    var asked = Date.now();
    mine.next = slot;
    slot.player.prepare(slot.url, function () {
      if (run !== mine) return;
      slot.ready = true;
      log('prepared in ' + (Date.now() - asked) + ' ms');
      if (then) then();
    });
  }

  function change(then) {
    var old = run.now;
    var slot = run.next;
    var asked = Date.now();
    if (!slot.ready) log('the next video was NOT ready');
    run.now = slot;
    run.next = null;
    slot.onFirst = function () {
      var gap = old ? ', ' + (Date.now() - old.lastProgress) + ' ms since the old one moved' : '';
      log('playing ' + (Date.now() - asked) + ' ms after asking' + gap);
      if (old && TECHNIQUES[technique].late) {
        run.leaving = old;
        later(LATE_CLOSE_MS, function () { run.leaving = null; old.player.close(); log('old one closed'); });
      } else if (old) attempt('close old', function () { old.player.close(); });
      then();
    };
    slot.player.start();
  }

  function begin(after) {
    run = { timers: [], count: 0, now: null, next: null, leaving: null };
    var mine = run;
    heading();
    log('--- ' + TECHNIQUES[technique].name + ', ' + quality);
    screenSaver(false);
    relay.ensure(function (up) {
      if (run !== mine) return;
      log('relay ' + (up ? 'up' : 'NOT AVAILABLE, direct links'));
      attempt('start', function () {
        prepareNext(function () { change(after); });
      });
    });
  }

  function fiveChanges() {
    var left = CHANGES;
    var fast = TECHNIQUES[technique].fast;
    function step() {
      if (!fast) later(PREPARE_AFTER_MS, function () { prepareNext(); });
      later(WATCH_MS, function () {
        if (left-- === 0) { endRun('done: ' + CHANGES + ' changes'); return; }
        log('CHANGE ' + (CHANGES - left));
        if (fast) prepareNext(function () { change(step); }); else change(step);
      });
    }
    begin(step);
  }

  function longWait() {
    begin(function () {
      later(PREPARE_AFTER_MS, function () { prepareNext(); });
      later(20000, function () { run.now.player.pause(); log('waiting 8 min 30 s with the next one prepared'); });
      later(20000 + LONG_WAIT_MS, function () { run.now.player.resume(); log('resumed'); });
      later(30000 + LONG_WAIT_MS, function () {
        log('CHANGE');
        change(function () { later(WATCH_MS, function () { endRun('done: long wait'); }); });
      });
    });
  }

  function restartRelay() {
    log('--- relay restart');
    send('POST', 'http://127.0.0.1:18753/stop', function (status) {
      log('stop answered ' + status);
      setTimeout(function () {
        send('GET', 'http://127.0.0.1:18753/ready', function (after) {
          log('after the stop: ' + (after ? 'STILL ALIVE' : 'gone'));
          var asked = Date.now();
          relay.ensure(function (up) { log('relay ' + (up ? 'back' : 'NOT back') + ' in ' + (Date.now() - asked) + ' ms'); });
        });
      }, 1500);
    });
  }

  // ── Relay ──

  function send(method, url, done) {
    var xhr = new XMLHttpRequest();
    xhr.onloadend = function () { done(xhr.status, xhr.responseText); };
    xhr.open(method, url, true);
    xhr.timeout = 1000;
    xhr.send();
  }

  var relay = HD.createRelayClient({
    port: 18753, name: 'highdrift-trial', version: '0.1.0', serviceId: 'HghDriftT1.Relay',
    now: function () { return Date.now(); },
    wait: function (ms, action) { setTimeout(action, ms); },
    request: send,
    launchNew: function (id) {
      if (!window.wrtService) { this.launchOld(id); return; }
      log('launch: wrt:service');
      attempt('wrt:service', function () {
        // Tizen 10 exports a Service class and no startService function.
        var api = window.wrtService;
        var starting = api.Service ? new api.Service(id).start() : api.startService(id);
        Promise.resolve(starting).then(function () { log('wrt:service: started'); },
          function (e) { log('wrt:service: ' + describe(e)); });
      });
    },
    launchOld: function (id) {
      log('launch: launchAppControl');
      tizen.application.launchAppControl(
        new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/service'), id,
        function () { log('launchAppControl: started'); },
        function (e) { log('launchAppControl: ' + describe(e)); });
    }
  });

  // ── Keys ──

  function leave() {
    endRun('left');
    screenSaver(true);
    attempt('exit', function () { tizen.application.getCurrentApplication().exit(); });
  }

  document.addEventListener('keydown', function (event) {
    var code = event.keyCode;
    if (code === 10009 || code === 27) { if (run) endRun('stopped'); else leave(); return; }
    if (run) return;
    if (code === 38 || code === 40) technique = (technique + (code === 40 ? 1 : TECHNIQUES.length - 1)) % TECHNIQUES.length;
    else if (code === 37 || code === 39) quality = quality === '4K' ? '1080' : '4K';
    else if (code === 13) { if (TECHNIQUES[technique].make) fiveChanges(); else restartRelay(); }
    else if (code === 10252 || code === 415 || code === 19 || code === 80) {
      if (TECHNIQUES[technique].waits) longWait();
      else log('the long wait does not apply: nothing is prepared');
    }
    heading();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) endRun('hidden'); });

  window.addEventListener('load', function () {
    attempt('keys', function () {
      ['MediaPlayPause', 'MediaPlay', 'MediaPause'].forEach(function (key) { tizen.tvinputdevice.registerKey(key); });
    });
    heading();
    log(navigator.userAgent);
    attempt('panel', function () { log('4K panel: ' + webapis.productinfo.isUdPanelSupported()); });
    log('wrt:service: ' + (window.wrtService ? Object.keys(window.wrtService).join(', ') : 'missing'));
    relay.ensure(function (up) { log('relay ' + (up ? 'up' : 'NOT AVAILABLE')); });
  });
})();
