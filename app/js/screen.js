// Everything drawn over the video: the opening title, the place and what is said of it, the
// radio station, the clock, the pause sign, the menu panel, the offline message and the shade
// used between videos.
(function (root) {
  var PLACE_MS = 5000;
  var LOADING_MS = 30000;

  function two(n) { return (n < 10 ? '0' : '') + n; }

  root.clockText = function (date, language) {
    var h = date.getHours();
    var m = two(date.getMinutes());
    if (language !== 'en' && language !== 'en-AU') return two(h) + ':' + m;
    return (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM');
  };

  // The wall time from UTC and the offset written in the TV's own time text
  // ("... GMT-0300 ..."). On Tizen 5.0 both the browser and the TV's getHours()
  // use an old rule for Chile and come out an hour behind; that text does not.
  root.wallTime = function (utcMs, tvText) {
    var m = /GMT([+-])(\d\d)(\d\d)/.exec(tvText || '');
    if (!m) return null;
    var minutes = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
    var d = new Date(utcMs + minutes * 60000);
    return { getHours: function () { return d.getUTCHours(); }, getMinutes: function () { return d.getUTCMinutes(); } };
  };

  root.createScreen = function (document, wait) {
    wait = wait || function (ms, fn) {
      var id = setTimeout(fn, ms);
      return function () { clearTimeout(id); };
    };
    function $(id) { return document.getElementById(id); }
    function show(id, on) { $(id).className = on ? 'shown' : ''; }
    var cancelName = {};
    var pictures = {};

    function cell(className, text) {
      var span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      return span;
    }

    // A name that shows for a while and fades; without ms it stays.
    function name(id, text, ms) {
      if (cancelName[id]) cancelName[id]();
      cancelName[id] = null;
      // Taken away (a change of video, the menu): quick, unlike the slow fade.
      if (!text) { $(id).className = 'gone'; return; }
      $(id).textContent = text;
      show(id, true);
      if (ms) cancelName[id] = wait(ms, function () {
        cancelName[id] = null;
        show(id, false);
      });
    }

    // The field a name is typed in: made once, put on the menu panel while a page asks.
    var field = null;
    var asking = false;
    var heard = {};

    function makeField() {
      var made = document.createElement('input');
      made.type = 'text';
      made.className = 'field';
      made.maxLength = 40;
      made.setAttribute('autocomplete', 'off');
      made.setAttribute('autocapitalize', 'off');
      made.setAttribute('spellcheck', 'false');
      made.addEventListener('input', function () { if (asking && heard.typed) heard.typed(); });
      made.addEventListener('blur', function () { if (asking && heard.left) heard.left(); });
      return made;
    }

    // Taking the cursor away sends the TV's keyboard away too.
    function stopAsking() {
      if (!asking) return;
      asking = false;
      field.blur();
    }

    return {
      splash: function (on) { show('splash', on); },
      shade: function (on) { show('shade', on); },
      paused: function (on) { show('paused', on); },
      // title is the short name of the place, drawn over the text; either may be missing.
      place: function (text, always, title) {
        var over = title && title !== text ? title : null;
        name('placeName', over, always ? 0 : PLACE_MS);
        // A text with no name over it: the name of the video before leaves no gap.
        if (text && !over) $('placeName').textContent = '';
        name('place', text, always ? 0 : PLACE_MS);
      },
      // The language of what is drawn: the TV picks its letters by it.
      language: function (id, rtl) {
        if (document.documentElement) document.documentElement.lang = id;
        ['place', 'placeName', 'offline'].forEach(function (each) { $(each).dir = rtl ? 'rtl' : 'ltr'; });
      },
      // how: 'loading', 'always' or nothing for a moment
      // genre, when the station has one, has a line of its own over it.
      station: function (text, how, genre) {
        var ms = how === 'always' ? 0 : how === 'loading' ? LOADING_MS : PLACE_MS;
        // A station with no genre has no empty line over it.
        if (text && !genre) $('genre').textContent = '';
        name('genre', text && genre ? genre : null, ms);
        name('station', text, ms);
      },
      clock: function (text) {
        if (text) $('clock').textContent = text;
        show('clock', !!text);
      },
      offline: function (text) {
        if (text) $('offline').textContent = text;
        show('offline', !!text);
      },
      // What was typed in the field of a page that asks for a name.
      asked: function () { return field ? field.value : ''; },
      // heard: { typed(), left() }: a letter came, or the cursor left the field by itself.
      typing: function (handlers) { heard = handlers || {}; },
      menu: function (view) {
        var panel = $('menu');
        if (!view) { stopAsking(); show('menu', false); return; }
        // The field is on the screen: drawing the page again would take the TV's keyboard away.
        if (view.ask && asking) return;
        stopAsking();
        while (panel.firstChild) panel.removeChild(panel.firstChild);
        panel.dir = view.rtl ? 'rtl' : 'ltr';
        panel.appendChild(cell('title', view.title));
        if (view.above) panel.appendChild(cell('more above', ''));
        view.rows.forEach(function (row) {
          var line = document.createElement('div');
          var value = row.value === true ? '✓' : row.value === false || row.value === null ? '' : row.value;
          line.className = 'row' + (row.picture ? ' card' + (row.value === false ? ' off' : '') : '') + (row.focused ? ' focused' : '');
          if (row.picture) {
            // Held from the first time, so that drawing the page again does not ask for it again.
            if (!pictures[row.picture]) {
              pictures[row.picture] = document.createElement('img');
              pictures[row.picture].src = row.picture;
            }
            line.style.backgroundImage = 'linear-gradient(to top, rgba(0, 0, 0, 0.75), rgba(0, 0, 0, 0) 70%), url("' + row.picture + '")';
          }
          line.appendChild(cell('label', row.label));
          line.appendChild(cell('value', value));
          panel.appendChild(line);
        });
        if (view.below) panel.appendChild(cell('more below', ''));
        // What a key does on this page, at the foot of the panel.
        if (view.hint) panel.appendChild(cell('hint', view.hint));
        if (view.picture) {
          var picture = document.createElement('img');
          picture.className = 'picture';
          picture.src = view.picture;
          panel.appendChild(picture);
        }
        show('menu', true);
        if (view.ask) {
          if (!field) field = makeField();
          field.value = '';
          panel.appendChild(field);
          asking = true;
          // The cursor in a field brings the TV's keyboard up.
          field.focus();
        }
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
