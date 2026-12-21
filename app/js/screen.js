// Everything drawn over the video: the opening title, the place name, the
// radio station, the clock, the menu panel, the offline message and the shade
// used between videos.
(function (root) {
  var PLACE_MS = 5000;
  var LOADING_MS = 30000;

  function two(n) { return (n < 10 ? '0' : '') + n; }

  root.clockText = function (date, language) {
    var h = date.getHours();
    var m = two(date.getMinutes());
    if (language !== 'en') return two(h) + ':' + m;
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

    return {
      splash: function (on) { show('splash', on); },
      shade: function (on) { show('shade', on); },
      place: function (text, always) { name('place', text, always ? 0 : PLACE_MS); },
      // how: 'loading', 'always' or nothing for a moment
      station: function (text, how) { name('station', text, how === 'always' ? 0 : how === 'loading' ? LOADING_MS : PLACE_MS); },
      clock: function (text) {
        if (text) $('clock').textContent = text;
        show('clock', !!text);
      },
      offline: function (text) {
        if (text) $('offline').textContent = text;
        show('offline', !!text);
      },
      menu: function (view) {
        var panel = $('menu');
        if (!view) { show('menu', false); return; }
        while (panel.firstChild) panel.removeChild(panel.firstChild);
        panel.appendChild(cell('title', view.title));
        view.rows.forEach(function (row) {
          var line = document.createElement('div');
          line.className = row.focused ? 'row focused' : 'row';
          var value = row.value === true ? '✓' : row.value === false || row.value === null ? '' : row.value;
          line.appendChild(cell('label', row.label));
          line.appendChild(cell('value', value));
          panel.appendChild(line);
        });
        if (view.picture) {
          var picture = document.createElement('img');
          picture.className = 'picture';
          picture.src = view.picture;
          panel.appendChild(picture);
        }
        show('menu', true);
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
