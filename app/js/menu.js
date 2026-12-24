// The side menu. It knows its rows, which one has the focus and what each
// choice changes; drawing it is the screen's job and acting on it the app's.
(function (root) {
  var speech = root.text ? root : require('./texts');
  var text = speech.text;
  var LANGUAGES = speech.LANGUAGES;
  var STATIONS = root.STATIONS || require('./radio').STATIONS;
  var CLOSE_AFTER_MS = 10000;
  var SLEEP = [0, 30, 60, 120];
  var LENGTH = [0, 1, 2, 3, 5, 10];
  var PLACE = [true, 'always', false];
  var QUALITY = ['auto', 'hd', 'light'];
  var QUALITY_NAMES = { auto: '4K', uhd: '4K', hd: '1080p', light: '1080p Light' };
  // The rows of a page that fit on the screen.
  var VISIBLE = 13;

  // info: { appVersion, serviceVersion(), qualityInUse(), platform, address(url), wait(ms, fn) -> cancel }
  // emit: 'next'|'filter'|'quality'|'length'|'repeat'|'sleep'|'music'|'language'|'display'|'exit'|'closed'
  // The texts of the catalogue are read at each view: the app may change them.
  root.createMenu = function (settings, catalog, info, emit) {
    var open = false;
    var page = 'main';
    var focus = 0;
    var mainFocus = 0;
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

    function musicRows() {
      var chosen = settings.get('music');
      return [{ id: 'off', label: say('musicOff'), value: chosen === 'off' }].concat(STATIONS.map(function (station) {
        return { id: station.id, label: station.name, value: station.id === chosen };
      }));
    }

    function musicText() {
      var chosen = musicRows().filter(function (row) { return row.value; })[0];
      return chosen.label;
    }

    function mainRows() {
      var rows = [
        { id: 'next', label: say('next') },
        { id: 'categories', label: say('categories'), value: language().rtl ? '‹' : '›' },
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
      if (page === 'language') return languageRows();
      return mainRows();
    }

    function title() {
      if (page === 'categories') return say('categories');
      if (page === 'about') return say('about');
      if (page === 'music') return say('music');
      if (page === 'language') return say('language');
      return say('title');
    }

    function clamp(count) {
      if (focus > count - 1) focus = Math.max(0, count - 1);
    }

    function restartWait() {
      if (cancelWait) cancelWait();
      cancelWait = info.wait(CLOSE_AFTER_MS, function () {
        cancelWait = null;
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

    function chooseStation(id) {
      settings.set('music', id);
      back();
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
        musicRows().forEach(function (row, i) { if (row.value) focus = i; });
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
      close: close,
      isOpen: function () { return open; },
      press: function (action) {
        if (!open) return;
        restartWait();
        var list = rows();
        clamp(list.length);
        if (action === 'close') {
          if (page === 'main') close();
          else back();
        } else if (action === 'up' || action === 'down') {
          if (page !== 'about' && list.length) focus = (focus + (action === 'up' ? list.length - 1 : 1)) % list.length;
        } else if (action === 'choose' && list[focus]) {
          if (page === 'main') chooseMain(list[focus].id);
          else if (page === 'categories') toggleCategory(list[focus].id);
          else if (page === 'music') chooseStation(list[focus].id);
          else if (page === 'language') chooseLanguage(list[focus].id);
        }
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
          rtl: !!language().rtl,
          total: list.length,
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
