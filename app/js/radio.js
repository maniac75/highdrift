// The music: a short list of free stations and one audio element that plays
// the chosen one. The videos never wait for it; a stream that fails or goes
// silent is opened again until another station or silence is asked for.
(function (root) {
  var RETRY_MS = 10000;
  var START_MS = 30000;  // some stations need about 14 s on Tizen 5.0
  var SILENT_MS = 20000;

  // Each one was checked by hand: free, light (128 kbps or less) and open to
  // being played in other apps.
  var STATIONS = [
    { id: 'asp', name: 'Ambient Sleeping Pill', url: 'http://radio.stereoscenic.com/asp-s' },
    { id: 'ama', name: 'a.m. ambient', url: 'http://radio.stereoscenic.com/ama-s' },
    { id: 'modern', name: 'Ambient Modern', url: 'http://radio.stereoscenic.com/mod-s' },
    { id: 'chilltrax', name: 'ChillTrax', url: 'https://streamssl.chilltrax.com/stream?sid=1' },
    { id: 'pop', name: 'Radio Swiss Pop', url: 'http://stream.srg-ssr.ch/srgssr/rsp/aac/96' },
    { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.srg-ssr.ch/srgssr/rsj/aac/96' },
    { id: 'classic', name: 'Radio Swiss Classic', url: 'http://stream.srg-ssr.ch/srgssr/rsc_de/aac/96' },
    { id: 'kexp', name: 'KEXP', url: 'https://kexp.streamguys1.com/kexp64.aac' },
    { id: 'choice', name: 'Choice Classic Rock', url: 'https://streamer.radio.co/s66f2626b4/listen' },
    { id: 'ichiban', name: 'Rock & Soul Ichiban', url: 'http://stream0.wfmu.org/rocknsoul' }
  ];

  function stationById(id) {
    return STATIONS.filter(function (station) { return station.id === id; })[0] || null;
  }

  // makeAudio() -> an HTML audio element; wait(ms, fn) -> cancel
  // events: { started(station) } when a station begins to sound
  function createRadio(makeAudio, wait, events) {
    var station = null;
    var audio = null;
    var cancelWait = null;

    function after(ms, fn) {
      if (cancelWait) cancelWait();
      cancelWait = ms === null ? null : wait(ms, function () {
        cancelWait = null;
        fn();
      });
    }

    // Without its address the element closes the connection.
    function close() {
      var old = audio;
      audio = null;
      after(null);
      if (!old) return;
      try {
        old.pause();
        old.removeAttribute('src');
        old.load();
      } catch (e) {}
    }

    function fail() {
      close();
      after(RETRY_MS, open);
    }

    function open() {
      close();
      var mine = makeAudio();
      var sounded = false;
      audio = mine;
      function on(name, fn) {
        mine.addEventListener(name, function () { if (audio === mine) fn(); });
      }
      on('playing', function () {
        after(null);
        if (sounded) return;
        sounded = true;
        events.started(station);
      });
      on('waiting', function () { if (sounded) after(SILENT_MS, open); });
      on('error', fail);
      on('ended', fail);
      after(START_MS, open);
      try {
        mine.src = station.url;
        var promise = mine.play();
        if (promise && promise.then) promise.then(null, function () { if (audio === mine) fail(); });
      } catch (e) { fail(); }
    }

    function stop() {
      station = null;
      close();
    }

    return {
      play: function (id) {
        var wanted = stationById(id);
        if (!wanted) { stop(); return; }
        if (wanted === station) return;
        station = wanted;
        open();
      },
      stop: stop,
      current: function () { return station ? station.id : null; }
    };
  }

  root.STATIONS = STATIONS;
  root.stationById = stationById;
  root.createRadio = createRadio;
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
