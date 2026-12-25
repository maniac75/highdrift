// What a radio station says it is playing. Stations of the Shoutcast and Icecast kind put the
// title inside the sound, every so many bytes, for whoever asks with Icy-MetaData. This reads up
// to the first title and hangs up. It speaks to the socket itself: old stations answer "ICY 200 OK",
// which Node's own HTTP refuses. Node 4 on Tizen 5.0: ES5 and nothing newer than Buffer.concat.
var dns = require('dns');
var net = require('net');
var tls = require('tls');
var url = require('url');

var TIMEOUT_MS = 10000;
var MAX_HOPS = 3;
var MAX_HEAD_BYTES = 16 * 1024;
var MAX_GAP_BYTES = 256 * 1024;
var MAX_TITLE = 200;
// It asks as the player of a TV does: some servers give the sound to a radio and a page about
// the station to a browser, and what counts is what the TV would get.
var AGENT = 'Mozilla/5.0 (SMART-TV; Linux; Tizen) Highdrift';
var SOUND = /^(audio\/|application\/(ogg|octet-stream))/i;
// An old Node does not know the authorities of today. A title is only ever shown as text, so a
// station whose certificate cannot be traced is read all the same; anything else wrong is not.
var UNKNOWN_AUTHORITY = /^(UNABLE_TO_GET_ISSUER_CERT|UNABLE_TO_GET_ISSUER_CERT_LOCALLY|UNABLE_TO_VERIFY_LEAF_SIGNATURE|SELF_SIGNED_CERT_IN_CHAIN|CERT_HAS_EXPIRED)$/;

// Whether an address is of this machine or of a home network: the reader goes out to the
// stations of the world, and whoever makes it ask must not reach the router or the other
// things of the house through it. What is no address at all counts as one of them.
function isHome(address) {
  var text = String(address).toLowerCase();
  var kind = net.isIP(text);
  var parts;
  var mapped;
  if (kind === 4) {
    parts = text.split('.').map(Number);
    return parts[0] === 0 || parts[0] === 10 || parts[0] === 127 || parts[0] >= 224 ||
      parts[0] === 169 && parts[1] === 254 || parts[0] === 192 && parts[1] === 168 ||
      parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31 || parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127;
  }
  if (kind !== 6) return true;
  // An old number written inside a new one: ::ffff:127.0.0.1, or the same as ::ffff:7f00:1.
  mapped = /^(?:0*:)*:?ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/.exec(text);
  if (mapped && mapped[1]) return isHome(mapped[1]);
  if (mapped) {
    parts = [parseInt(mapped[2], 16), parseInt(mapped[3], 16)];
    return isHome([parts[0] >> 8, parts[0] & 255, parts[1] >> 8, parts[1] & 255].join('.'));
  }
  return /^[0:]+1?$/.test(text) || /^f[cd]/.test(text) || /^fe[89ab]/.test(text) || /^ff/.test(text);
}

function clean(text) {
  return text.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
}

// Some stations send their fields where the title goes: artist - text="song" song_spot="M" and
// many more. M marks music; anything else (the station's own name, a programme, the end of the
// advertisements) is no song.
function song(text) {
  // A mark one station was seen to put before its titles ("ADWTAG_200000 - artist - song").
  text = text.replace(/^ADWTAG_\d+(?:\s+-\s+|\s*$)/, '');
  var found = /^(.*?)\s*-\s+text="([^"]*)"(?:\s+[A-Za-z_]+="|\s*$)/.exec(text);
  if (!found) return text;
  if (!/\ssong_spot="M"/.test(text)) return '';
  return found[1] ? found[1] + ' - ' + found[2] : found[2];
}

// StreamTitle='...';StreamUrl='...'; with nothing escaped: the title ends where the next field begins.
function titleOf(block) {
  var text = block.toString('utf8');
  if (text.indexOf('\ufffd') !== -1) text = block.toString('binary');
  var found = /StreamTitle='([\s\S]*?)';(?=Stream[A-Za-z]*=|\u0000|$)/.exec(text) ||
    /StreamTitle='([\s\S]*?)'(?:;|\u0000|$)/.exec(text);
  return found ? clean(song(clean(found[1]))) : '';
}

// done(title): '' when the station says nothing, null when it could not be asked.
// options.late: what to answer for a station that has answered (with sound, or by sending the
// asker on to another address) and has not said its song when time is up. A station behind
// several addresses takes a slow TV longer than that, and it is not a dead one.
// options.local: the stations of this machine and of the home network are asked too.
function readSong(address, done, options) {
  options = options || {};
  var finished = false;
  var socket = null;
  var alive = false;
  var turns = 0;     // one for each address opened: an answer to an earlier lookup is not this one's
  var timer = setTimeout(function () { finish(alive && options.late !== undefined ? options.late : null); }, options.timeoutMs || TIMEOUT_MS);

  function finish(title) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    if (socket) socket.destroy();
    done(title);
  }

  // The station is looked up first and asked at the number that came: a name cannot lead to
  // the home network, the first time or when it is looked up again.
  function open(from, hops, strict) {
    var target = null;
    var turn = ++turns;
    // An address Node cannot read is one that cannot be asked.
    try { target = url.parse(String(from)); } catch (e) {}
    if (!target || target.protocol !== 'https:' && target.protocol !== 'http:' || !target.hostname) { finish(null); return; }
    if (socket) socket.destroy();
    socket = null;
    function found(error, address) {
      if (finished || turn !== turns) return;
      if (error || !address || !options.local && isHome(address)) { finish(null); return; }
      connect(target, String(address), from, hops, strict);
    }
    if (net.isIP(target.hostname)) found(null, target.hostname);
    else {
      try { dns.lookup(target.hostname, found); } catch (e) { finish(null); }
    }
  }

  function connect(target, address, from, hops, strict) {
    var secure = target.protocol === 'https:';
    var where = { host: address, port: Number(target.port) || (secure ? 443 : 80) };
    if (secure) {
      where.rejectUnauthorized = strict;
      if (!net.isIP(target.hostname)) where.servername = target.hostname;
    }
    var head = [];
    var headBytes = 0;
    var gap = -1;      // sound before the first title
    var passed = 0;
    var length = -1;   // of the title block
    var block = [];
    var blockBytes = 0;
    var mine = null;
    try { mine = secure ? tls.connect(where) : net.connect(where); } catch (e) { finish(null); return; }
    socket = mine;

    function take(chunk) {
      var at = 0;
      if (passed < gap) {
        at = Math.min(gap - passed, chunk.length);
        passed += at;
      }
      if (at >= chunk.length) return;
      if (length < 0) {
        length = chunk[at] * 16;
        at++;
        if (!length) { finish(''); return; }
      }
      if (at < chunk.length) {
        block.push(chunk.slice(at));
        blockBytes += chunk.length - at;
      }
      if (blockBytes >= length) finish(titleOf(Buffer.concat(block).slice(0, length)));
    }

    function answered(all, end) {
      var lines = all.toString('binary').slice(0, end).split('\r\n');
      var status = /^(?:HTTP\/\d\.\d|ICY) (\d{3})/.exec(lines[0]);
      var headers = {};
      lines.slice(1).forEach(function (line) {
        var colon = line.indexOf(':');
        if (colon > 0) headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
      });
      var code = status ? Number(status[1]) : 0;
      // The old servers say "ICY 200 OK" where the web says HTTP: a title can be read from that,
      // but the player of a TV does not take it for an answer.
      if (options.web && !/^HTTP\//.test(lines[0])) { finish(null); return; }
      if (code >= 300 && code < 400 && headers.location) {
        var onward = null;
        try { onward = url.resolve(String(from), headers.location); } catch (e) {}
        if (hops && onward) { alive = true; open(onward, hops - 1, true); }
        else finish(null);
        return;
      }
      if (code !== 200) { finish(null); return; }
      if (headers['content-type'] && !SOUND.test(headers['content-type'])) { finish(null); return; }
      if (headers['icy-metaint'] === undefined) { finish(''); return; }
      gap = Number(headers['icy-metaint']);
      if (!(gap > 0 && gap <= MAX_GAP_BYTES && gap === Math.floor(gap))) { finish(null); return; }
      alive = true;
      take(all.slice(end + 4));
    }

    mine.on(secure ? 'secureConnect' : 'connect', function () {
      mine.write('GET ' + (target.path || '/') + ' HTTP/1.0\r\nHost: ' + target.host +
        '\r\nIcy-MetaData: 1\r\nUser-Agent: ' + AGENT + '\r\nAccept: */*\r\nConnection: close\r\n\r\n');
    });
    mine.on('data', function (chunk) {
      if (socket !== mine || finished) return;
      if (gap >= 0) { take(chunk); return; }
      head.push(chunk);
      headBytes += chunk.length;
      var all = Buffer.concat(head);
      var end = all.toString('binary').indexOf('\r\n\r\n');
      if (end !== -1) answered(all, end);
      else if (headBytes > MAX_HEAD_BYTES) finish(null);
    });
    mine.on('error', function (error) {
      if (socket !== mine) return;
      if (secure && strict && UNKNOWN_AUTHORITY.test(error && error.code || '')) open(from, hops, false);
      else finish(null);
    });
    mine.on('close', function () { if (socket === mine) finish(null); });
  }

  open(address, MAX_HOPS, true);
}

module.exports = { readSong: readSong, titleOf: titleOf, isHome: isHome };
