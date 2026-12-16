// The side menu. It knows its rows, which one has the focus and what each
// choice changes; drawing it is the screen's job and acting on it the app's.
(function (root) {
  var text = root.text || require('./texts').text;
  var CLOSE_AFTER_MS = 10000;
  var SLEEP = [0, 30, 60, 120];
  var LANGUAGES = { es: 'Español', en: 'English' };

  // info: { appVersion, serviceVersion(), qualityInUse(), wait(ms, fn) -> cancel }
  // emit: 'next'|'hide'|'showHidden'|'filter'|'quality'|'sleep'|'display'|'exit'|'closed'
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

    function mainRows() {
      var hidden = settings.get('hidden').length;
      var rows = [
        { id: 'next', label: say('next') },
        { id: 'hide', label: say('hide') },
        { id: 'categories', label: say('categories'), value: '›' },
        { id: 'quality', label: say('quality'), value: say(settings.get('quality') === 'hd' ? 'qualityHd' : 'qualityAuto') },
        { id: 'clock', label: say('clock'), value: say(settings.get('clock') ? 'on' : 'off') },
        { id: 'place', label: say('place'), value: say(settings.get('place') ? 'yes' : 'no') },
        { id: 'sleep', label: say('sleep'), value: sleepText(settings.get('sleep')) },
        { id: 'language', label: say('language'), value: LANGUAGES[settings.get('language')] }
      ];
      if (hidden) rows.push({ id: 'showHidden', label: say('showHidden') + ' (' + hidden + ')' });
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
        { id: 'qualityInUse', label: say('qualityInUse'), value: info.qualityInUse() === 'uhd' ? '4K' : '1080p' }
      ];
    }

    function rows() {
      if (page === 'categories') return categoryRows();
      if (page === 'about') return aboutRows();
      return mainRows();
    }

    function title() {
      if (page === 'categories') return say('categories');
      if (page === 'about') return say('about');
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

    function chooseMain(id) {
      var value;
      if (id === 'next' || id === 'hide' || id === 'exit') {
        close();
        emit(id);
      } else if (id === 'categories' || id === 'about') {
        enter(id);
      } else if (id === 'quality') {
        settings.set('quality', settings.get('quality') === 'hd' ? 'auto' : 'hd');
        emit('quality');
      } else if (id === 'clock' || id === 'place') {
        settings.set(id, !settings.get(id));
        emit('display');
      } else if (id === 'sleep') {
        value = SLEEP[(SLEEP.indexOf(settings.get('sleep')) + 1) % SLEEP.length];
        settings.set('sleep', value);
        emit('sleep');
      } else if (id === 'language') {
        settings.set('language', settings.get('language') === 'es' ? 'en' : 'es');
        emit('display');
      } else if (id === 'showHidden') {
        emit('showHidden');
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
        }
      },
      view: function () {
        if (!open) return null;
        var list = rows();
        clamp(list.length);
        return {
          title: title(),
          rows: list.map(function (row, i) {
            return { id: row.id, label: row.label, value: row.value === undefined ? null : row.value,
              focused: page !== 'about' && i === focus };
          })
        };
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
