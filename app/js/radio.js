// The music: a short list of free stations and one audio element that plays
// the chosen one. The videos never wait for it; a stream that fails or goes
// silent is opened again until another station or silence is asked for.
(function (root) {
  var RETRY_MS = 10000;
  var START_MS = 30000;  // some stations need about 14 s on Tizen 5.0
  var SILENT_MS = 20000;

  // Each one was checked by hand: free, light (128 kbps or less) and open to
  // being played in other apps. Those of one genre say which.
  var STATIONS = [
    { id: 'asp', name: 'Ambient Sleeping Pill', url: 'http://radio.stereoscenic.com/asp-s', genre: 'ambient' },
    { id: 'ama', name: 'a.m. ambient', url: 'http://radio.stereoscenic.com/ama-s', genre: 'ambient' },
    { id: 'modern', name: 'Ambient Modern', url: 'http://radio.stereoscenic.com/mod-s', genre: 'ambient' },
    { id: 'chilltrax', name: 'ChillTrax', url: 'https://streamssl.chilltrax.com/stream?sid=1', genre: 'chillout' },
    { id: 'pop', name: 'Radio Swiss Pop', url: 'http://stream.srg-ssr.ch/srgssr/rsp/aac/96', genre: 'pop' },
    { id: 'jazz', name: 'Radio Swiss Jazz', url: 'http://stream.srg-ssr.ch/srgssr/rsj/aac/96', genre: 'jazz' },
    { id: 'classic', name: 'Radio Swiss Classic', url: 'http://stream.srg-ssr.ch/srgssr/rsc_de/aac/96', genre: 'classical' },
    { id: 'kexp', name: 'KEXP', url: 'https://kexp.streamguys1.com/kexp64.aac' },
    { id: 'choice', name: 'Choice Classic Rock', url: 'https://streamer.radio.co/s66f2626b4/listen', genre: 'classic rock' },
    { id: 'ichiban', name: 'Rock & Soul Ichiban', url: 'http://stream0.wfmu.org/rocknsoul' }
  ];

  // The genres whose stations come from the directory Radio Browser: the id is its tag there.
  // One with a text has a name that changes with the language.
  var GENRES = [
    { id: 'ambient', name: 'Ambient' }, { id: 'chillout', name: 'Chillout' }, { id: 'lounge', name: 'Lounge' },
    { id: 'meditation', text: 'meditation' },
    { id: 'jazz', name: 'Jazz' }, { id: 'blues', name: 'Blues' }, { id: 'soul', name: 'Soul' },
    { id: 'classical', text: 'classical' }, { id: 'pop', name: 'Pop' }, { id: 'top 40', name: 'Hits' }, { id: 'kpop', name: 'K-Pop' },
    { id: 'rock', name: 'Rock' }, { id: 'classic rock', name: 'Classic Rock' }, { id: 'indie', name: 'Indie' },
    { id: 'electronic', text: 'electronic' }, { id: 'dance', name: 'Dance' }, { id: 'hip hop', name: 'Hip Hop' },
    { id: 'reggae', name: 'Reggae' }, { id: 'latin', text: 'latin' }, { id: 'reggaeton', name: 'Reggaeton' },
    { id: 'country', name: 'Country' }, { id: '80s', name: '80s' }, { id: '90s', name: '90s' },
    { id: '2000s', name: '2000s' }, { id: '2010s', name: '2010s' },
    { id: 'christmas', text: 'christmas' }
  ];

  // The station the viewer chose: one of the list, a favourite or the last of the directory.
  // null when the music is off or the station is no longer known.
  function chosenStation(settings) {
    var id = settings.get('music');
    var last = settings.get('station');
    if (id === 'off') return null;
    return stationById(id) ||
      settings.get('favourites').filter(function (station) { return station.id === id; })[0] ||
      (last && last.id === id ? last : null);
  }

  // The station after (step 1) or before (-1) the one playing, in the list it was chosen from,
  // going round; null when there is none. One of the first version chosen before lists were
  // remembered has the others of that version beside it.
  function stationBeside(settings, step) {
    var id = settings.get('music');
    var list = settings.get('around');
    var at = -1;
    function find() {
      at = -1;
      list.forEach(function (station, i) { if (station.id === id) at = i; });
    }
    if (id === 'off') return null;
    find();
    if (at < 0 && stationById(id)) {
      list = STATIONS;
      find();
    }
    if (at < 0 || list.length < 2) return null;
    return list[(at + step + list.length) % list.length];
  }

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
      // A station of the list by its id, or any other whole: { id, name, url }.
      play: function (which) {
        var wanted = typeof which === 'string' ? stationById(which) : which;
        if (!wanted || !wanted.url) { stop(); return; }
        if (station && wanted.id === station.id && wanted.url === station.url) return;
        station = wanted;
        open();
      },
      stop: stop,
      current: function () { return station ? station.id : null; }
    };
  }

  // The country the TV is in, as two capital letters, or '' when it does not say. code is what the TV gives
  // for the country of its services, and locale its regional setting ("es_CL").
  function countryOf(code, locale) {
    var plain = typeof code === 'string' ? code.replace(/^\s+|\s+$/g, '') : '';
    var found = typeof locale === 'string' ? /^[A-Za-z]{2,3}[_-]([A-Za-z]{2})(?![A-Za-z0-9])/.exec(locale) : null;
    if (/^[A-Za-z]{2}$/.test(plain)) return plain.toUpperCase();
    return found ? found[1].toUpperCase() : '';
  }

  // The name of a genre by its id, in the language of say when it changes with it; '' for none.
  function genreName(id, say) {
    var genre = GENRES.filter(function (each) { return each.id === id; })[0];
    return !genre ? '' : genre.text ? say(genre.text) : genre.name;
  }

  root.genreName = genreName;
  root.countryOf = countryOf;
  root.STATIONS = STATIONS;
  root.GENRES = GENRES;
  root.chosenStation = chosenStation;
  root.stationBeside = stationBeside;
  root.stationById = stationById;
  root.createRadio = createRadio;
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
