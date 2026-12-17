// Everything drawn over the video: the opening title, the place name, the
// clock, the menu panel, the offline message and the shade used between videos.
(function (root) {
  var PLACE_MS = 5000;

  function two(n) { return (n < 10 ? '0' : '') + n; }

  root.clockText = function (date, language) {
    var h = date.getHours();
    var m = two(date.getMinutes());
    if (language === 'es') return two(h) + ':' + m;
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
    var cancelPlace = null;

    function cell(className, text) {
      var span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      return span;
    }

    return {
      splash: function (on) { show('splash', on); },
      shade: function (on) { show('shade', on); },
      place: function (text) {
        if (cancelPlace) cancelPlace();
        cancelPlace = null;
        // Taken away (a change of video, the menu): quick, unlike the slow fade.
        if (!text) { $('place').className = 'gone'; return; }
        $('place').textContent = text;
        show('place', true);
        cancelPlace = wait(PLACE_MS, function () {
          cancelPlace = null;
          show('place', false);
        });
      },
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
        show('menu', true);
      }
    };
  };
})(typeof module !== 'undefined' ? module.exports : (window.HD = window.HD || {}));
