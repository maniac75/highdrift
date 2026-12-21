// The side menu. It knows its rows, which one has the focus and what each
// choice changes; drawing it is the screen's job and acting on it the app's.
(function (root) {
  var text = root.text || require('./texts').text;
  var STATIONS = root.STATIONS || require('./radio').STATIONS;
  var CLOSE_AFTER_MS = 10000;
  var SLEEP = [0, 30, 60, 120];
  var LENGTH = [0, 1, 2, 3, 5, 10];
  var PLACE = [true, 'always', false];
  var LANGUAGES = { en: 'English', es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano' };

  // info: { appVersion, serviceVersion(), qualityInUse(), wait(ms, fn) -> cancel }
  // emit: 'next'|'filter'|'quality'|'length'|'repeat'|'sleep'|'music'|'display'|'exit'|'closed'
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
        { id: 'categories', label: say('categories'), value: '›' },
        { id: 'quality', label: say('quality'), value: say(settings.get('quality') === 'hd' ? 'qualityHd' : 'qualityAuto') },
        { id: 'clock', label: say('clock'), value: say(settings.get('clock') ? 'on' : 'off') },
        { id: 'place', label: say('place'), value: placeText(settings.get('place')) },
        { id: 'length', label: say('length'), value: lengthText(settings.get('length')) },
        { id: 'repeat', label: say('repeat'), value: say(settings.get('repeat') ? 'on' : 'off') },
        { id: 'sleep', label: say('sleep'), value: sleepText(settings.get('sleep')) },
        { id: 'music', label: say('music'), value: musicText() },
        { id: 'language', label: say('language'), value: LANGUAGES[settings.get('language')] }
      ];
      rows.push({ id: 'about', label: say('about') }, { id: 'exit', label: say('exit') });
      return rows;
    }

    function categoryRows() {
      var chosen = settings.get('categories');
      var language = settings.get('language');
      return (catalog.categories || []).map(function (category) {
        return { id: category.id, label: category[language] || category.en || category.id,
          value: !chosen.length || chosen.indexOf(category.id) >= 0 };
      });
    }

    function aboutRows() {
      var service = info.serviceVersion();
      return [
        { id: 'appVersion', label: say('appVersion'), value: info.appVersion },
        { id: 'serviceVersion', label: say('serviceVersion'), value: service || say('noService') },
        { id: 'qualityInUse', label: say('qualityInUse'), value: info.qualityInUse() === 'uhd' ? '4K' : '1080p' },
        { id: 'madeBy', label: say('madeBy'), value: 'maniac75' },
        { id: 'website', label: say('website'), value: 'maniac75.com' },
        { id: 'support', label: say('support'), value: 'ko-fi.com/maniac75' }
      ];
    }

    function rows() {
      if (page === 'categories') return categoryRows();
      if (page === 'about') return aboutRows();
      if (page === 'music') return musicRows();
      return mainRows();
    }

    function title() {
      if (page === 'categories') return say('categories');
      if (page === 'about') return say('about');
      if (page === 'music') return say('music');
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

    function chooseMain(id) {
      if (id === 'next' || id === 'exit') {
        close();
        emit(id);
      } else if (id === 'categories' || id === 'about') {
        enter(id);
      } else if (id === 'music') {
        enter(id);
        musicRows().forEach(function (row, i) { if (row.value) focus = i; });
      } else if (id === 'quality') {
        settings.set('quality', settings.get('quality') === 'hd' ? 'auto' : 'hd');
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
      } else if (id === 'language') {
        settings.set('language', after(Object.keys(LANGUAGES), settings.get('language')));
        emit('display');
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
        }
      },
      view: function () {
        if (!open) return null;
        var list = rows();
        clamp(list.length);
        return {
          title: title(),
          picture: page === 'about' ? 'kofi-qr.png' : null,
          rows: list.map(function (row, i) {
            return { id: row.id, label: row.label, value: row.value === undefined ? null : row.value,
              focused: page !== 'about' && i === focus };
          })
        };
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
