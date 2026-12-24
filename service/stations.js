// The radio stations of a genre, from Radio Browser (radio-browser.info), an open directory
// whose data is public domain. It asks to be told who is asking, to have its servers looked
// up instead of written down, and to hear of each station a listener starts.
var dns = require('dns');
var http = require('http');
var https = require('https');
var song = require('./song');

var LOOKUP = '_api._tcp.radio-browser.info';
var SERVER = /^[a-z0-9-]+\.api\.radio-browser\.info$/;
// Asked only when the lookup gives nothing.
var KNOWN = ['de1.api.radio-browser.info', 'fi1.api.radio-browser.info'];
var TIMEOUT_MS = 8000;
var MAX_BYTES = 2 * 1024 * 1024;
var SERVERS_AT_MOST = 3;
var SERVERS_MS = 3600000;
var LIST_MS = 6 * 3600000;
var ASKED = 200;       // stations asked for, the most listened of the last day first
var LISTED = 30;       // stations handed to the app
var FOUND = 100;       // stations asked for in a search
var MIN_WORDS = 2;     // letters of a search
var MAX_WORDS = 40;
var KEPT = 40;         // lists kept at a time
// Each station that may be listed is asked what it plays, as the app will ask it: one that says
// it goes before one that says nothing, and one that does not answer in time is left out.
var TRIED = 60;        // stations asked, at most
var TRIED_AT_ONCE = 8;
var TRY_MS = 4000;     // for one station
var ENOUGH = 20;       // stations heard from that make a list by themselves
var TRIES_MS = 6000;   // for all of them: the viewer is waiting
// The genres of the app's menu and, for each, what a tag of that genre has in it. The tags are
// written by whoever lists a station, so a station is listed under one genre only: the one most
// of its tags speak of, the earlier of these when two are even (a station tagged pop and rock
// plays the hits of the day). 80s and 90s are told by the decade and have no words. A station
// of Christmas, by its name or by a tag, is of Christmas and of nothing else.
var GENRES = [
  { id: 'christmas', season: true },
  { id: '80s', decade: '80' },
  { id: '90s', decade: '90' },
  { id: 'reggae', words: /reggae|\bdub\b|\bska\b|dancehall/ },
  { id: 'country', words: /country|americana|bluegrass|honky/ },
  { id: 'latin', words: /latin|salsa|bachata|reggaeton|merengue|cumbia|tropical|bolero/, tongues: ['es', 'pt'] },
  { id: 'blues', words: /blues/ },
  { id: 'soul', words: /soul|r&b|rnb|\bfunk|motown/ },
  { id: 'jazz', words: /jazz|swing|bebop|bossa/ },
  { id: 'classical', words: /classical|klassik|opera|baroque|symphon|orchestra|chamber music/ },
  { id: 'chillout', words: /chill|downtempo|lo-?fi/ },
  { id: 'lounge', words: /lounge|easy listening/ },
  // Before ambient: a station tagged with both is for sitting still, which is the narrower of the two.
  // A tag that names ambient ("ambient and relaxation music") speaks of ambient alone. A station
  // that says meditation or reiki in its name is of meditation whatever its tags, and is asked for
  // by those names too: no station is tagged reiki. The whole word: a Freikirche is a church.
  { id: 'meditation', words: /meditat|relax|sleep|new age|healing|yoga|\bzen\b|\bspa\b|reiki|mindful/, unless: /ambient|drone/,
    named: /meditat|\breiki\b/, names: ['meditation', 'reiki'] },
  { id: 'ambient', words: /ambient|drone/ },
  { id: 'pop', words: /\bpop\b|hits|top ?40|charts?\b|adult contemporary/ },
  { id: 'electronic', words: /electro|house|techno|trance|\bdance\b|\bedm\b|drum and bass|dubstep/ },
  { id: 'rock', words: /\brock\b|metal|punk|grunge|alternative|indie/ },
  // A part of another genre: its stations are those of that genre that carry such a tag.
  { id: 'classic rock', within: 'rock', words: /classic rock|rock classics/ }
];
var GENRE_IDS = GENRES.map(function (genre) { return genre.id; });
// How the directory names the languages the app has. Whoever lists a station writes its
// language as they like, and sometimes its code too.
var TONGUES = {
  en: /english/, es: /spanish|espa[n\u00f1]ol|castellano/, pt: /portugu/, fr: /french|fran[c\u00e7]ais/, de: /german|deutsch/,
  it: /italian/, nl: /dutch|nederlands|flemish/, ca: /catal/, da: /danish|dansk/, no: /norwegian|norsk/, sv: /swedish|svenska/,
  fi: /finnish|suomi/, pl: /polish|polski/, cs: /czech/, sk: /slovak/, hu: /hungarian|magyar/, ro: /romanian/,
  hr: /croatian|hrvatski/, el: /greek/, tr: /turkish/, ru: /russian/, uk: /ukrainian/, he: /hebrew/, ar: /arabic/, hi: /hindi/,
  th: /\bthai\b/, vi: /vietnam/, id: /indonesia/, ms: /\bmalay\b|melayu/, ja: /japanese/, ko: /korean/,
  zh: /chinese|mandarin|cantonese/
};
// An address that is only a server: no path.
var DOOR = /^https?:\/\/[^\/?#]+\/?$/i;
// A tag that speaks of a decade: "80s", "1980s", "80er", "80's hits".
var DECADE = /(?:^|[^0-9])(?:19|20)?(\d0)(?:'?s|er)\b/;
// A station is of a genre when half of its tags or more speak of it; the others only fill a list.
var MOSTLY = 0.5;
// The stations of Christmas, by name or by tag: in December they are the most listened of every genre.
var SEASONAL = /christmas|x-?mas|weihnacht|navidad|navide|\bno[eë]l\b|\bnatale\b/i;
var MAX_KBPS = 192;
var MAX_NAME = 40;
// The names show on a TV in a living room.
var UNFIT = /\b(erotic|porn|sex|xxx)/i;
// What the audio element of a TV plays as it comes.
var CODECS = ['MP3', 'AAC', 'AAC+'];
var TAG = /^[a-z0-9][a-z0-9 ]{0,29}$/;
var COUNTRY = /^[A-Za-z]{2}$/;
var STATION = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
// The Node of Tizen 5.0 dates from 2016 and may not know who signed a certificate of today.
var UNKNOWN_AUTHORITY = ['UNABLE_TO_GET_ISSUER_CERT', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'SELF_SIGNED_CERT_IN_CHAIN', 'CERT_HAS_EXPIRED'];
// Stations that asked to be left out, by their id in the directory.
var EXCLUDED = [];

// asked: { host, port, path, secure, agent }. done(error, text)
function fetch(asked, done) {
  var finished = false;
  var request = null;
  var deadline = setTimeout(function () { finish(new Error('timeout')); }, TIMEOUT_MS);
  function finish(error, text) {
    if (finished) return;
    finished = true;
    clearTimeout(deadline);
    if (error) {
      try { request.abort(); } catch (e) {}
      done(error);
    } else {
      done(null, text);
    }
  }
  try {
    request = (asked.secure ? https : http).get({
      host: asked.host,
      port: asked.port || (asked.secure ? 443 : 80),
      path: asked.path,
      headers: { 'User-Agent': asked.agent, Accept: 'application/json' },
      agent: false
    }, function (answer) {
      var chunks = [];
      var size = 0;
      if (answer.statusCode !== 200) { finish(new Error('status ' + answer.statusCode)); return; }
      answer.on('data', function (chunk) {
        size += chunk.length;
        if (size > MAX_BYTES) finish(new Error('too much'));
        else chunks.push(chunk);
      });
      answer.on('end', function () { finish(null, Buffer.concat(chunks).toString('utf8')); });
      answer.on('aborted', function () { finish(new Error('cut')); });
      answer.on('error', function () {});
    });
    request.on('error', function (error) { finish(error); });
  } catch (error) { finish(error); }
}

function lookUp(done) {
  try {
    dns.resolveSrv(LOOKUP, function (error, found) {
      done(error || !found ? null : found.map(function (each) { return each.name; }));
    });
  } catch (e) { done(null); }
}

function mixed(list) {
  var left = list.slice();
  var made = [];
  while (left.length) made.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
  return made;
}

// The end of many names: "(128k AAC)", "[MP3 192kbps]".
var HOW_SENT = /\s*[(\[][^)\]]*(\d\s*k(bps)?\b|\baac\b|\bmp3\b)[^)\]]*[)\]]?\s*$/i;

// The same without brackets: "128k mp3", "| 128 kbps".
var HOW_SENT_BARE = /[\s|-]+\d+\s*k(bps|bit\/s)?(\s*(mp3|aac\+?))?\s*$/i;

function clean(text) {
  return String(text).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(HOW_SENT, '').replace(HOW_SENT_BARE, '')
    .replace(/^[\s#*_.|>~=+!:-]+|[\s#*_|<~=+:-]+$/g, '').replace(/\s+/g, ' ').slice(0, MAX_NAME).replace(/ $/, '');
}

function createStations(options) {
  options = options || {};
  var agent = options.agent || 'Highdrift';
  var now = options.now || function () { return Date.now(); };
  var shuffle = options.shuffle || mixed;
  var resolve = options.resolve || lookUp;
  var excluded = options.excluded || EXCLUDED;
  var readSong = options.readSong || song.readSong;
  // probe(url, done(what it plays)): a text, '' when it says nothing, null when it does not answer.
  var probe = options.probe || function (url, done) { readSong(url, done, { timeoutMs: TRY_MS, web: true }); };
  var wait = options.wait || function (ms, fn) {
    var timer = setTimeout(fn, ms);
    return function () { clearTimeout(timer); };
  };
  var get = options.get || function (host, path, secure, done) {
    fetch({ host: host, path: path, secure: secure, agent: agent }, done);
  };
  var servers = null;
  var serversAt = 0;
  var lists = {};    // 'tag jazz' or 'name radio uno' -> { at, stations }
  var waiting = {};  // the same -> the callbacks of those who asked while it was read

  function withServers(done) {
    if (servers && now() - serversAt < SERVERS_MS) { done(servers.slice()); return; }
    resolve(function (found) {
      var named = (found || []).filter(function (name) { return SERVER.test(name); });
      servers = shuffle(named.length ? named : KNOWN);
      serversAt = now();
      done(servers.slice());
    });
  }

  // read(text) -> what was asked for, or undefined when the text is not it. done(that, or null)
  function ask(path, read, done) {
    withServers(function (list) {
      list = list.slice(0, SERVERS_AT_MOST);
      (function next() {
        var host = list.shift();
        if (!host) { done(null); return; }
        function take(error, text) {
          var made = error ? undefined : read(text);
          if (made === undefined) next();
          else done(made);
        }
        get(host, path, true, function (error, text) {
          // The directory answers without the lock too, and all it holds is public.
          if (error && UNKNOWN_AUTHORITY.indexOf(error.code) >= 0) get(host, path, false, take);
          else take(error, text);
        });
      })();
    });
  }

  // Whether a station speaks one of the languages wanted: 0 yes, 1 it does not say, 2 another.
  function tongue(each, wanted) {
    var names = String(each.language || '').toLowerCase();
    var codes = String(each.languagecodes || '').toLowerCase().split(',')
      .map(function (code) { return code.replace(/^\s+|\s+$/g, ''); }).filter(function (code) { return code; });
    if (!/[^\s,]/.test(names) && !codes.length) return 1;
    return wanted.some(function (code) { return codes.indexOf(code) >= 0 || TONGUES[code].test(names); }) ? 0 : 2;
  }

  // Some stations give their own name, or a part of it, where the song goes.
  function isName(title, name) {
    var said = title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    var known = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!said || !known) return title.toLowerCase() === name.toLowerCase();  // another alphabet
    return said === known || known.indexOf(said) >= 0;
  }

  // The genre the tags of a station speak of most, and how much of them: { genre, share }, or
  // null when they speak of none. One decade makes a station of that decade; several say only
  // that it plays old music, and then the decades are not counted.
  function genreOf(tags) {
    var decades = {};
    var others = [];
    var best = null;
    tags.forEach(function (tag) {
      var found = DECADE.exec(tag);
      if (found) decades[found[1]] = true;
      else others.push(tag);
    });
    decades = Object.keys(decades);
    GENRES.forEach(function (genre) {
      var share;
      if (genre.season || genre.within) share = 0;
      else if (genre.decade) share = decades.length === 1 && decades[0] === genre.decade ? 1 : 0;
      else share = others.length ? others.filter(function (tag) {
        return genre.words.test(tag) && !(genre.unless && genre.unless.test(tag));
      }).length / others.length : 0;
      if (share > 0 && (!best || share > best.share)) best = { genre: genre.id, share: share };
    });
    GENRES.forEach(function (genre) {
      if (best && genre.within === best.genre && others.some(function (tag) { return genre.words.test(tag); })) {
        best = { genre: genre.id, share: best.share };
      }
    });
    return best;
  }

  // The stations of the answer that may be listed under the genre, the most listened first:
  // those that are mostly of the genre, then the others.
  // The genre a station is of by its name alone, or by its tags.
  function genreBy(name, tags) {
    var by = null;
    if (SEASONAL.test(name) || SEASONAL.test(tags.join(','))) return { genre: 'christmas', share: 1 };
    GENRES.forEach(function (genre) { if (!by && genre.named && genre.named.test(name.toLowerCase())) by = { genre: genre.id, share: 1 }; });
    return by || genreOf(tags);
  }

  // search, for what a search found: { words, by } with the words looked for, in small letters, and
  // where they were looked for: 'name' or 'tag'.
  function pick(text, genre, wanted, search) {
    var all;
    var urls = {};
    var names = {};
    var ranks = [[], [], [], [], [], []];
    var known = GENRE_IDS.indexOf(genre) >= 0;
    // The words as a word of their own: the directory finds their letters anywhere.
    var whole = search && new RegExp('(^|[^a-z0-9])' + search.words.replace(/[^a-z0-9 ]/g, '\\$&') + '($|[^a-z0-9])');
    try { all = JSON.parse(text); } catch (e) { return undefined; }
    if (!(all instanceof Array)) return undefined;
    all.forEach(function (each) {
      if (!each || typeof each !== 'object') return;
      var id = String(each.stationuuid || '').toLowerCase();
      var url = String(each.url_resolved || '');
      var name = clean(each.name || '');
      var lower = name.toLowerCase();
      var tags = String(each.tags || '').toLowerCase().split(',')
        .map(function (tag) { return tag.replace(/^\s+|\s+$/g, ''); }).filter(function (tag) { return tag; });
      var own = !known ? { genre: genre, share: 1 } : genreBy(name, tags);
      if (!STATION.test(id) || excluded.indexOf(id) >= 0) return;
      if (!own || own.genre !== genre || UNFIT.test(name)) return;
      if (!name || !/^https?:\/\/[^\/\s]+/i.test(url) || /\s/.test(url)) return;
      if (each.hls || !each.lastcheckok || CODECS.indexOf(String(each.codec).toUpperCase()) < 0) return;
      if (urls[url] || names[lower]) return;
      urls[url] = names[lower] = true;
      var mostly = own.share >= MOSTLY;
      var far = wanted ? tongue(each, wanted) : 0;
      // Outside the lists of a genre, the station says the one most of its tags are of, if there is one.
      var said = known ? null : genreBy(name, tags);
      // Those in a language of the viewer, then those that do not say theirs; in each, those mostly of
      // the genre first. Those in another language come after all of them.
      // What a search found: by name, the whole word first; by tag, first those most of whose tags
      // have the word.
      if (search) {
        mostly = search.by === 'tag' ? tags.filter(function (tag) { return whole.test(tag); }).length / (tags.length || 1) >= MOSTLY :
          whole.test(lower);
      }
      ranks[far === 2 ? (mostly ? 4 : 5) : (mostly ? 0 : 2) + far].push({ id: 'rb-' + id, name: name, url: url, mostly: mostly,
        far: far === 2, clicks: Number(each.clickcount) || 0, genre: said && said.share >= MOSTLY ? said.genre : '' });
    });
    return [].concat.apply([], ranks).slice(0, TRIED);
  }

  // done(the stations to list): those mostly of the genre, then the others; in each group those
  // that say what they play, then the silent ones, then, if the list would be short, those there
  // was no time to hear from, in the order they came. One that fails is left out. If none answers, the trouble may be
  // here: all are listed. plain: one that answers is as good with a song as without.
  function sort(stations, done, plain) {
    var said = [];
    var next = 0;
    var running = 0;
    var songs = 0;
    var over = false;
    var cancel = wait(TRIES_MS, finish);
    function finish() {
      var groups = [[], [], [], [], [], [], [], [], [], [], [], []];
      var heard = 0;
      if (over) return;
      over = true;
      cancel();
      stations.forEach(function (each, i) {
        var group = said[i] || plain && said[i] === '' ? 0 : said[i] === '' ? 1 : said[i] === undefined ? 2 : -1;
        if (group < 0) return;
        if (group < 2) heard++;
        groups[group + (each.mostly ? 0 : 3) + (each.far ? 6 : 0)].push(each);
      });
      // Those there was no time for may be dead: they only fill a list that would be short.
      if (heard >= ENOUGH) groups[2] = groups[5] = groups[8] = groups[11] = [];
      done((heard ? [].concat.apply([], groups) : stations).slice(0, LISTED));
    }
    function more() {
      if (over) return;
      if (songs >= LISTED || next >= stations.length && !running) { finish(); return; }
      while (!over && running < TRIED_AT_ONCE && next < stations.length) start(next++);
    }
    function start(i) {
      running++;
      probe(stations[i].url, function heard(title, again) {
        if (over) return;
        // The old servers give a browser their page at the door, and the sound at "/;".
        if (title === null && !again && DOOR.test(stations[i].url)) {
          var other = stations[i].url.replace(/\/?$/, '/;');
          probe(other, function (second) {
            if (typeof second === 'string' && !over) stations[i].url = other;
            heard(second, true);
          });
          return;
        }
        running--;
        said[i] = typeof title !== 'string' ? null : isName(title, stations[i].name) ? '' : title;
        if ((said[i] || plain && said[i] === '') && stations[i].mostly && !stations[i].far) songs++;
        more();
      });
    }
    more();
  }

  // Several lists as one: the most listened first, each station once.
  function merge(found) {
    var urls = {};
    var names = {};
    var all = [];
    if (found.length === 1) return found[0];
    found.forEach(function (list) {
      list.forEach(function (each) { all.push({ station: each, at: all.length }); });
    });
    // The sort of an old Node may move equals about: their place settles it.
    all.sort(function (a, b) { return b.station.clicks - a.station.clicks || a.at - b.at; });
    return all.map(function (each) { return each.station; }).filter(function (each) {
      var lower = each.name.toLowerCase();
      if (urls[each.url] || names[lower]) return false;
      urls[each.url] = names[lower] = true;
      return true;
    }).slice(0, TRIED);
  }

  // The stations some paths of the directory give, picked for a genre (null: any) and heard. A
  // list is kept under its key, and those who ask while it is read share the one reading.
  // plain: the stations stay as the directory gave them, the most listened first, with a song or without.
  // fresh: the list is read anew though one is kept.
  function gather(key, paths, genre, wanted, done, plain, search, fresh) {
    var kept = lists[key];
    var answers = [];
    var left = paths.length;
    if (kept && !fresh && now() - kept.at < LIST_MS) { setTimeout(function () { done(copy(kept.stations)); }, 0); return; }
    if (waiting[key]) { waiting[key].push(done); return; }
    waiting[key] = [done];
    function hand(stations) {
      var all = waiting[key];
      var keys;
      delete waiting[key];
      if (stations) {
        lists[key] = { at: now(), stations: stations };
        keys = Object.keys(lists);
        if (keys.length > KEPT) {
          delete lists[keys.sort(function (a, b) { return lists[a].at - lists[b].at; })[0]];
        }
      }
      all.forEach(function (each) { each(stations ? copy(stations) : null); });
    }
    paths.forEach(function (path, i) {
      ask(path, function (text) { return pick(text, genre, wanted, search); }, function (found) {
        var came;
        answers[i] = found;
        if (--left) return;
        came = answers.filter(function (each) { return each; });
        found = came.length ? merge(came) : null;
        if (found && found.length) sort(found, hand, plain);
        else hand(found);
      });
    });
  }

  function copy(list) {
    return list.map(function (each) {
      var one = { id: each.id, name: each.name, url: each.url };
      if (each.genre) one.genre = each.genre;
      return one;
    });
  }

  return {
    // done(stations), each { id, name, url }; null when the directory gave no answer.
    // With the language of the menu ("es", "pt-PT"), the stations in it or in English go first.
    // fresh: read anew, though the list is kept.
    list: function (tag, done, language, fresh) {
      var base = /^[a-z]{2}(-[a-z]{2})?$/i.test(String(language)) ? String(language).slice(0, 2).toLowerCase() : '';
      var wanted = null;
      var asks;
      if (typeof tag !== 'string' || !TAG.test(tag)) { setTimeout(function () { done(null); }, 0); return; }
      asks = ['tag=' + encodeURIComponent(tag)];
      GENRES.forEach(function (genre) {
        if (genre.id === tag && genre.names) genre.names.forEach(function (name) { asks.push('name=' + encodeURIComponent(name)); });
      });
      if (TONGUES[base]) {
        wanted = [base, 'en'];
        GENRES.forEach(function (genre) { if (genre.id === tag && genre.tongues) wanted = wanted.concat(genre.tongues); });
      }
      gather('tag ' + tag + (wanted ? ' in ' + base : ''), asks.map(function (each) {
        return '/json/stations/search?' + each +
          '&hidebroken=true&bitrateMax=' + MAX_KBPS + '&order=clickcount&reverse=true&limit=' + ASKED;
      }), tag, wanted, done, false, null, fresh);
    },
    // The stations whose name holds these words or, with by 'tag', those with such a tag: done as
    // list does. The whole word first: the directory finds its letters anywhere.
    search: function (words, done, by) {
      var name = typeof words === 'string' ? words.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').replace(/^ | $/g, '') : '';
      var where = by === 'tag' ? 'tag' : 'name';
      if (name.length < MIN_WORDS || name.length > MAX_WORDS) { setTimeout(function () { done(null); }, 0); return; }
      gather('search ' + where + ' ' + name.toLowerCase(), ['/json/stations/search?' + where + '=' + encodeURIComponent(name) +
        '&hidebroken=true&bitrateMax=' + MAX_KBPS + '&order=clickcount&reverse=true&limit=' + FOUND], null, null, done, false,
        { words: name.toLowerCase(), by: where });
    },
    // The most listened stations of a country, by its two letters ("CL"): done as list does.
    near: function (country, done, fresh) {
      var code = typeof country === 'string' && COUNTRY.test(country) ? country.toUpperCase() : '';
      if (!code) { setTimeout(function () { done(null); }, 0); return; }
      gather('country ' + code, ['/json/stations/search?countrycode=' + code + '&hidebroken=true&bitrateMax=' + MAX_KBPS +
        '&order=clickcount&reverse=true&limit=' + ASKED], null, null, done, true, null, fresh);
    },
    // Tells the directory that a listener started this station. done(true) when it heard.
    click: function (id, done) {
      var station = /^rb-/.test(String(id)) ? String(id).slice(3) : '';
      done = done || function () {};
      if (!STATION.test(station)) { setTimeout(function () { done(false); }, 0); return; }
      ask('/json/url/' + station, function () { return true; }, function (heard) { done(!!heard); });
    }
  };
}

module.exports = { createStations: createStations, fetch: fetch, GENRES: GENRE_IDS };
