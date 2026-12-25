// The side menu. It knows its rows, which one has the focus and what each
// choice changes; drawing it is the screen's job and acting on it the app's.
(function (root) {
  var speech = root.text ? root : require('./texts');
  var text = speech.text;
  var LANGUAGES = speech.LANGUAGES;
  var radio = root.STATIONS ? root : require('./radio');
  var STATIONS = radio.STATIONS;
  var GENRES = radio.GENRES;
  var FAVOURITES_AT_MOST = root.FAVOURITES_AT_MOST || require('./settings').FAVOURITES_AT_MOST;
  var STAR = '\u2605';
  var CLOSE_AFTER_MS = 10000;
  // A name is typed slowly with a remote.
  var TYPING_MS = 60000;
  var MIN_WORDS = 2;
  var SLEEP = [0, 30, 60, 120];
  var LENGTH = [0, 1, 2, 3, 5, 10];
  var PLACE = [true, 'always', false];
  var QUALITY = ['auto', 'hd', 'light'];
  var QUALITY_NAMES = { auto: '4K', uhd: '4K', hd: '1080p', light: '1080p Light' };
  // The rows of a page that fit on the screen.
  var VISIBLE = 13;

  // info: { appVersion, serviceVersion(), qualityInUse(), platform, address(url), wait(ms, fn) -> cancel,
  //   stations(genre, done(list or null), fresh), search(words, done(list or null), 'name' or 'tag'),
  //   near(done(list or null), fresh), or nothing in its place while the TV has not said its country;
  //   speaking(language, done(list or null), fresh), for the stations in a language;
  //   fresh: the list is to be made anew }
  // emit: 'next'|'filter'|'quality'|'length'|'repeat'|'sleep'|'music'|'language'|'display'|'exit'|'closed', and
  //   'redraw' when a page changed by itself
  // The texts of the catalogue are read at each view: the app may change them.
  root.createMenu = function (settings, catalog, info, emit) {
    var open = false;
    var page = 'main';
    var focus = 0;
    var mainFocus = 0;
    var musicFocus = 0;
    var lastList = null;   // the row of Music whose list was last opened
    // The list of stations on the page 'stations': { id: 'earlier'|'favourites'|'search'|'near'|'language'|a genre, words, found },
    // where words is what was searched for, or the code of the language, and found the stations that came: undefined while they are
    // read, null when none came; by is where a search looked, 'name' or 'tag'. The page 'searches' has
    // the two ways of a search and those made before; 'search' is the one the words are typed on.
    var listed = null;
    var way = 'name';      // of the search being typed
    var cancelWait = null;

    function say(key) { return text(settings.get('language'), key); }

    function sleepText(minutes) {
      if (!minutes) return say('never');
      return minutes < 60 ? minutes + ' min' : minutes / 60 + ' h';
    }

    function lengthText(minutes) { return minutes ? minutes + ' min' : say('whole'); }

    function placeText(when) { return say(when === 'always' ? 'always' : when ? 'briefly' : 'no'); }

    function language() {
      var chosen = settings.get('language');
      return LANGUAGES.filter(function (each) { return each.id === chosen; })[0] || LANGUAGES[0];
    }

    function languageRows() {
      var chosen = language().id;
      return LANGUAGES.map(function (each) { return { id: each.id, label: each.name, value: each.id === chosen }; });
    }

    // A name of the catalogue: in the language chosen, else in English.
    function words(key) {
      var all = catalog.texts || {};
      var chosen = settings.get('language');
      return key && (all[chosen] && all[chosen][key] || all.en && all.en[key]) || '';
    }

    function after(list, value) { return list[(list.indexOf(value) + 1) % list.length]; }

    function arrow() { return language().rtl ? '‹' : '›'; }

    function isFavourite(id) {
      return settings.get('favourites').some(function (station) { return station.id === id; });
    }

    function full() { return settings.get('favourites').length >= FAVOURITES_AT_MOST; }

    function genreName(genre) { return genre.text ? say(genre.text) : genre.name; }

    // The rows of Music keep their places, whatever plays and whatever is kept: Off, Search, Favourites, then the lists.
    function musicRows() {
      var playing = radio.chosenStation(settings);
      var rows = [{ id: 'off', label: say('musicOff'), value: !playing }];
      rows.push({ id: 'search', label: say('search'), value: arrow() });
      rows.push({ id: 'favourites', label: say('favourites'), value: arrow() });
      if (info.near) rows.push({ id: 'near', label: say('near'), value: arrow() });
      if (info.speaking) rows.push({ id: 'tongues', label: say('byLanguage'), value: arrow() });
      rows = rows.concat(GENRES.map(function (genre) {
        return { id: 'genre-' + genre.id, label: genreName(genre), value: arrow() };
      }));
      // The ten stations the first version came with: kept for those who had chosen one.
      rows.push({ id: 'earlier', label: say('earlier'), value: arrow() });
      return rows;
    }

    // The languages a station may speak: each of the app's once, without its regions, that of the menu first.
    function tongues() {
      var mine = speech.languageParent(language().id);
      var seen = {};
      var all = [];
      LANGUAGES.forEach(function (each) {
        var code = speech.languageParent(each.id);
        if (seen[code]) return;
        seen[code] = true;
        all.push({ code: code, name: code === 'zh' ? '\u4e2d\u6587' : each.name.replace(/\s*[(\uff08].*$/, '') });
      });
      return all.filter(function (each) { return each.code === mine; }).concat(all.filter(function (each) { return each.code !== mine; }));
    }

    function tongueRows() {
      return tongues().map(function (each) { return { id: 'tongue-' + each.code, label: each.name, value: arrow() }; });
    }

    function musicText() {
      var playing = radio.chosenStation(settings);
      return playing ? playing.name : say('musicOff');
    }

    // The favourites are listed as they were when their page opened: one taken out stays in sight, to be put back.
    function stationsOf(list) {
      if (list.id === 'earlier') return STATIONS;
      return list.found;
    }

    // A favourite has a star and the station that plays a tick; one that is both has both.
    function marks(id, playing) {
      if (isFavourite(id)) return id === playing ? STAR + ' \u2713' : STAR;
      return id === playing;
    }

    // The station that plays, when the page of favourites does not have it: the row that adds it.
    function toAdd() {
      var playing = radio.chosenStation(settings);
      if (!listed || listed.id !== 'favourites' || !playing) return null;
      return listed.found.some(function (station) { return station.id === playing.id; }) ? null : playing;
    }

    function stationRows() {
      var stations = stationsOf(listed);
      var playing = settings.get('music');
      var adding = toAdd();
      var rows;
      if (stations === undefined) return [{ id: 'loading', label: say('loading') }];
      if (!stations || !stations.length) rows = adding ? [] : [{ id: 'none', label: say('noStations') }];
      else rows = stations.map(function (station) { return { id: station.id, label: station.name, value: marks(station.id, playing) }; });
      if (adding) rows.unshift({ id: 'add', label: '+ ' + adding.name });
      // A list the relay made can be made anew: the TV keeps it, and a station may have stopped since.
      if (reloads(listed)) rows.push({ id: 'reload', label: say('reload') });
      return rows;
    }

    function reloads(list) {
      return list.id === 'near' || list.id === 'language' || GENRES.some(function (genre) { return genre.id === list.id; });
    }

    // Search: its two ways, the searches made before, the last first, and the row that forgets them.
    function searchRows() {
      var past = settings.get('searches');
      var rows = [{ id: 'by-name', label: say('byName') }, { id: 'by-tag', label: say('byTag') }];
      past.forEach(function (each, i) {
        rows.push({ id: 'past-' + i, label: each.words, value: say(each.by === 'tag' ? 'byTag' : 'byName') });
      });
      if (past.length) rows.push({ id: 'clear', label: say('clearSearches') });
      return rows;
    }

    function same(one, words, by) { return one.by === by && one.words.toLowerCase() === words.toLowerCase(); }

    // A search that found something goes first in the history, once.
    function remember(words, by) {
      settings.set('searches', [{ words: words, by: by }].concat(settings.get('searches').filter(function (each) {
        return !same(each, words, by);
      })));
    }

    function stationsTitle() {
      var genre = GENRES.filter(function (each) { return each.id === listed.id; })[0];
      if (listed.id === 'search') return listed.words;
      if (listed.id === 'language') return tongues().filter(function (each) { return each.code === listed.words; })[0].name;
      return genre ? genreName(genre) : say(listed.id);
    }

    function openStations(id, words, by) {
      var mine = { id: id, words: words || null, by: by || null, found: undefined };
      if (page === 'music') musicFocus = focus;
      // The list of a language is reached through the row of the languages.
      lastList = id === 'language' ? 'tongues' : id;
      listed = mine;
      // A list opens at its first station; the one playing is marked, wherever it is.
      page = 'stations';
      focus = 0;
      if (id === 'favourites') mine.found = settings.get('favourites');
      if (id === 'earlier' || id === 'favourites') return;
      load(mine);
    }

    // Asks for the stations of a list; fresh: made anew, though the TV or the relay keeps them.
    function load(mine, fresh) {
      var asked = {};
      mine.asked = asked;
      mine.found = undefined;
      function got(found) {
        // An answer to an earlier asking, or to a list the viewer left, is not this one's.
        if (listed !== mine || mine.asked !== asked || page !== 'stations') return;
        mine.found = found || null;
        if (mine.id === 'search' && found && found.length) remember(mine.words, mine.by);
        if (!open) return;
        focus = 0;
        restartWait();
        emit('redraw');
      }
      if (mine.id === 'search') info.search(mine.words, got, mine.by);
      else if (mine.id === 'near') info.near(got, fresh);
      else if (mine.id === 'language') info.speaking(mine.words, got, fresh);
      else info.stations(mine.id, got, fresh);
    }

    // Makes a station a favourite, or takes it out. No more are kept than the TV keeps: the page says so.
    function toggleFavourite(station) {
      var kept = settings.get('favourites');
      if (isFavourite(station.id)) kept = kept.filter(function (each) { return each.id !== station.id; });
      else if (full()) return;
      else kept.push({ id: station.id, name: station.name, url: station.url, genre: station.genre });
      settings.set('favourites', kept);
    }

    // The right arrow, on a station of a list.
    function mark(id) {
      var station = (stationsOf(listed) || []).filter(function (each) { return each.id === id; })[0];
      if (station) toggleFavourite(ofList(station));
    }

    // The row of the favourites that adds the station that plays: it joins the list in sight.
    function addPlaying() {
      var playing = toAdd();
      if (!playing) return;
      toggleFavourite(playing);
      if (isFavourite(playing.id)) listed.found.push({ id: playing.id, name: playing.name, url: playing.url, genre: playing.genre });
    }

    // Under a list of stations: the key that keeps one, or that no more are kept.
    function hint() {
      if (page !== 'stations' || !listed) return null;
      if (listed.id !== 'favourites' && !(stationsOf(listed) || []).length) return null;
      return full() ? STAR + ' ' + FAVOURITES_AT_MOST + '/' + FAVOURITES_AT_MOST : '\u2192 ' + STAR + ' ' + say('favourite');
    }

    function mainRows() {
      var rows = [
        { id: 'next', label: say('next') },
        { id: 'categories', label: say('categories'), value: arrow() },
        { id: 'quality', label: say('quality'), value: QUALITY_NAMES[settings.get('quality')] },
        { id: 'clock', label: say('clock'), value: say(settings.get('clock') ? 'on' : 'off') },
        { id: 'place', label: say('place'), value: placeText(settings.get('place')) },
        { id: 'length', label: say('length'), value: lengthText(settings.get('length')) },
        { id: 'repeat', label: say('repeat'), value: say(settings.get('repeat') ? 'on' : 'off') },
        { id: 'sleep', label: say('sleep'), value: sleepText(settings.get('sleep')) },
        { id: 'music', label: say('music'), value: musicText() },
        // The region stays on the page of languages: here the line is short.
        { id: 'language', label: say('language'), value: language().name.replace(/\s*[(（].*$/, '') }
      ];
      rows.push({ id: 'about', label: say('about') }, { id: 'exit', label: say('exit') });
      return rows;
    }

    function categoryRows() {
      var chosen = settings.get('categories');
      return (catalog.categories || []).map(function (category) {
        return { id: category.id, label: words(category.name) || category.id,
          value: !chosen.length || chosen.indexOf(category.id) >= 0,
          picture: category.picture && info.address ? info.address(category.picture) : null };
      });
    }

    function aboutRows() {
      var service = info.serviceVersion();
      return [
        { id: 'appVersion', label: say('appVersion'), value: info.appVersion },
        { id: 'serviceVersion', label: say('serviceVersion'), value: service || say('noService') },
        { id: 'qualityInUse', label: say('qualityInUse'), value: QUALITY_NAMES[info.qualityInUse()] || QUALITY_NAMES.hd }
      ].concat(info.platform ? [{ id: 'platform', label: 'Tizen', value: info.platform }] : [], [
        { id: 'madeBy', label: say('madeBy'), value: 'maniac75' },
        { id: 'website', label: say('website'), value: 'maniac75.com' },
        { id: 'support', label: say('support'), value: 'ko-fi.com/maniac75' }
      ]);
    }

    function rows() {
      if (page === 'categories') return categoryRows();
      if (page === 'about') return aboutRows();
      if (page === 'music') return musicRows();
      if (page === 'stations') return stationRows();
      if (page === 'searches') return searchRows();
      if (page === 'tongues') return tongueRows();
      if (page === 'search') return [];
      if (page === 'language') return languageRows();
      return mainRows();
    }

    function title() {
      if (page === 'categories') return say('categories');
      if (page === 'about') return say('about');
      if (page === 'music') return say('music');
      if (page === 'stations') return stationsTitle();
      if (page === 'searches') return say('search');
      if (page === 'tongues') return say('byLanguage');
      if (page === 'search') return say(way === 'tag' ? 'byTag' : 'byName');
      if (page === 'language') return say('language');
      return say('title');
    }

    function clamp(count) {
      if (focus > count - 1) focus = Math.max(0, count - 1);
    }

    function restartWait() {
      if (cancelWait) cancelWait();
      cancelWait = info.wait(page === 'search' ? TYPING_MS : CLOSE_AFTER_MS, function () {
        cancelWait = null;
        // A list of stations takes a while to come: the menu waits for it with the viewer.
        if (page === 'stations' && stationsOf(listed) === undefined) { restartWait(); return; }
        close();
        emit('closed');
      });
    }

    function close() {
      open = false;
      if (cancelWait) cancelWait();
      cancelWait = null;
    }

    function enter(newPage) {
      mainFocus = focus;
      page = newPage;
      focus = 0;
    }

    function back() {
      var searched = page === 'stations' && listed.id === 'search' ? listed : null;
      if (searched || page === 'search') {
        // Back to the two ways: on the search just made if it was kept, else on the way it took.
        page = 'searches';
        focus = (searched ? searched.by : way) === 'tag' ? 1 : 0;
        if (searched) searchRows().forEach(function (row, i) {
          if (/^past-/.test(row.id) && same(settings.get('searches')[Number(row.id.slice(5))], searched.words, searched.by)) focus = i;
        });
        listed = null;
        return;
      }
      if (page === 'stations' && listed.id === 'language') {
        // Back to the languages, on the one whose stations were listed.
        page = 'tongues';
        focus = 0;
        tongueRows().forEach(function (row, i) { if (row.id === 'tongue-' + listed.words) focus = i; });
        listed = null;
        return;
      }
      if (page === 'stations' || page === 'searches' || page === 'tongues') {
        page = 'music';
        focus = musicFocus;
        listed = null;
        return;
      }
      page = 'main';
      focus = mainFocus;
    }

    function toggleCategory(id) {
      var all = (catalog.categories || []).map(function (category) { return category.id; });
      var chosen = settings.get('categories');
      if (!chosen.length) chosen = all.slice();
      var at = chosen.indexOf(id);
      if (at >= 0) chosen.splice(at, 1);
      else chosen.push(id);
      var everyOne = all.every(function (each) { return chosen.indexOf(each) >= 0; });
      settings.set('categories', !chosen.length || everyOne ? [] : chosen);
      emit('filter');
    }

    function chooseSearch(id) {
      var past = /^past-/.test(id) ? settings.get('searches')[Number(id.slice(5))] : null;
      if (id === 'by-name' || id === 'by-tag') {
        way = id === 'by-tag' ? 'tag' : 'name';
        page = 'search';
        focus = 0;
      } else if (past) {
        openStations('search', past.words, past.by);
      } else if (id === 'clear') {
        settings.set('searches', []);
        focus = 0;
      }
    }

    function toMain() {
      page = 'main';
      focus = mainFocus;
      listed = null;
    }

    function chooseMusic(id) {
      if (id === 'off') {
        settings.set('music', 'off');
        toMain();
        emit('music');
      } else if (id === 'search') {
        musicFocus = focus;
        lastList = id;
        page = 'searches';
        focus = 0;
      } else if (id === 'tongues') {
        musicFocus = focus;
        lastList = id;
        page = 'tongues';
        focus = 0;
      } else {
        openStations(id.replace(/^genre-/, ''));
      }
    }

    // A station of the directory is kept whole: the app does not have its name or its address.
    // One of the list of a genre is of that genre; elsewhere it is of the one the relay said, if any.
    function ofList(station) {
      if (!GENRES.some(function (genre) { return genre.id === listed.id; })) return station;
      return { id: station.id, name: station.name, url: station.url, genre: listed.id };
    }

    function chooseStation(id) {
      var station = (stationsOf(listed) || []).filter(function (each) { return each.id === id; })[0];
      var before = settings.get('station');
      var kept;
      if (id === 'reload' && reloads(listed)) {
        focus = 0;
        load(listed, true);
        return;
      }
      if (id === 'add') {
        addPlaying();
        return;
      }
      if (!station) return;
      station = ofList(station);
      if (/^rb-/.test(station.id)) {
        settings.set('station', station);
        // One the TV does not keep (a list of an older day may hold an address too long) cannot
        // be played: the music goes on as it was.
        kept = settings.get('station');
        if (!kept || kept.id !== station.id) {
          settings.set('station', before);
          return;
        }
      }
      // The list is remembered: CH+ and CH- go along it.
      settings.set('around', stationsOf(listed).map(ofList));
      settings.set('music', station.id);
      toMain();
      emit('music');
    }

    function chooseLanguage(id) {
      settings.set('language', id);
      back();
      emit('language');
    }

    function chooseMain(id) {
      if (id === 'next' || id === 'exit') {
        close();
        emit(id);
      } else if (id === 'categories' || id === 'about') {
        enter(id);
      } else if (id === 'music') {
        enter(id);
        // On the row of the list last used, as the short way to this page does.
        musicRows().forEach(function (row, i) { if (row.id === lastList || row.id === 'genre-' + lastList) focus = i; });
      } else if (id === 'language') {
        enter(id);
        languageRows().forEach(function (row, i) { if (row.value) focus = i; });
      } else if (id === 'quality') {
        settings.set('quality', after(QUALITY, settings.get('quality')));
        emit('quality');
      } else if (id === 'clock') {
        settings.set('clock', !settings.get('clock'));
        emit('display');
      } else if (id === 'place') {
        settings.set('place', after(PLACE, settings.get('place')));
        emit('display');
      } else if (id === 'sleep') {
        settings.set('sleep', after(SLEEP, settings.get('sleep')));
        emit('sleep');
      } else if (id === 'repeat') {
        settings.set('repeat', !settings.get('repeat'));
        emit('repeat');
      } else if (id === 'length') {
        settings.set('length', after(LENGTH, settings.get('length')));
        emit('length');
      }
    }

    return {
      open: function () {
        open = true;
        page = 'main';
        focus = 0;
        mainFocus = 0;
        restartWait();
      },
      // Straight to the Music page, on the row of the list last used.
      openMusic: function () {
        open = true;
        page = 'music';
        focus = mainFocus = 0;
        mainRows().forEach(function (row, i) { if (row.id === 'music') mainFocus = i; });
        musicRows().forEach(function (row, i) { if (row.id === lastList || row.id === 'genre-' + lastList) focus = i; });
        restartWait();
      },
      close: close,
      isOpen: function () { return open; },
      // A name is being typed: the keys are the keyboard's, not the menu's.
      typing: function () { return open && page === 'search'; },
      // Somebody is still there: the menu stays.
      touch: function () { if (open) restartWait(); },
      // The name typed, or null when the viewer left the field.
      answer: function (words) {
        var name = typeof words === 'string' ? words.replace(/\s+/g, ' ').replace(/^ | $/g, '') : '';
        if (!open || page !== 'search') return;
        if (name.length < MIN_WORDS) back();
        else openStations('search', name, way);
        restartWait();
      },
      press: function (action) {
        if (!open) return;
        var list = rows();
        clamp(list.length);
        if (action === 'close') {
          if (page === 'main') close();
          else back();
        } else if (action === 'up' || action === 'down') {
          if (page !== 'about' && list.length) focus = (focus + (action === 'up' ? list.length - 1 : 1)) % list.length;
        } else if (action === 'mark') {
          if (page === 'stations' && list[focus]) mark(list[focus].id);
        } else if (action === 'choose' && list[focus]) {
          if (page === 'main') chooseMain(list[focus].id);
          else if (page === 'categories') toggleCategory(list[focus].id);
          else if (page === 'music') chooseMusic(list[focus].id);
          else if (page === 'searches') chooseSearch(list[focus].id);
          else if (page === 'tongues') openStations('language', list[focus].id.replace(/^tongue-/, ''));
          else if (page === 'stations') chooseStation(list[focus].id);
          else if (page === 'language') chooseLanguage(list[focus].id);
        }
        // After the choice: how long the menu waits depends on the page it is on now.
        if (open) restartWait();
      },
      view: function () {
        if (!open) return null;
        var list = rows();
        clamp(list.length);
        // A page longer than the screen shows the rows around the focus.
        var first = Math.min(Math.max(0, focus - Math.floor(VISIBLE / 2)), Math.max(0, list.length - VISIBLE));
        return {
          title: title(),
          picture: page === 'about' ? 'kofi-qr.png' : null,
          ask: page === 'search',
          rtl: !!language().rtl,
          // How many rows the page has in all: rows holds only those that fit on the screen.
          total: list.length,
          hint: hint(),
          above: first > 0,
          below: first + VISIBLE < list.length,
          rows: list.slice(first, first + VISIBLE).map(function (row, i) {
            return { id: row.id, label: row.label, value: row.value === undefined ? null : row.value,
              picture: row.picture || null, focused: page !== 'about' && first + i === focus };
          })
        };
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
