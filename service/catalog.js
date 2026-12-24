// Reads the catalogue Apple publishes for its aerial videos: a tar archive with
// entries.json and one binary plist of texts per language. Only what the app
// needs comes out: categories, three addresses per video and its texts in English
// and in one more language, the one the app asks for.
//
// Tizen 5.0 runs this on Node 4: ES5 only.

var FORMAT = 4;
var APPLE = 'https://sylvan.apple.com/';
var STRINGS = 'TVIdleScreenStrings.bundle/';
var STRINGS_FILE = '/Localizable.nocache.strings';

function fail(what) {
  throw new Error('catalogue: ' + what);
}

// ── tar ──

function field(block, from, length) {
  var end = from;
  while (end < from + length && block[end] !== 0) end++;
  return block.toString('utf8', from, end);
}

// Returns { name: Buffer } for every regular file.
function untar(archive) {
  var found = {};
  var at = 0;
  var any = false;
  while (at + 512 <= archive.length) {
    var block = archive.slice(at, at + 512);
    if (block[0] === 0) break;
    if (block.toString('ascii', 257, 262) !== 'ustar') fail('not a tar archive');
    var size = parseInt(field(block, 124, 12).trim() || '0', 8);
    if (isNaN(size)) fail('bad size');
    var prefix = field(block, 345, 155);
    var name = (prefix ? prefix + '/' : '') + field(block, 0, 100);
    var type = String.fromCharCode(block[156] || 48);
    var start = at + 512;
    if (start + size > archive.length) fail('cut short');
    if (type === '0' || type === '\0') found[name] = archive.slice(start, start + size);
    any = true;
    at = start + Math.ceil(size / 512) * 512;
  }
  if (!any) fail('empty or not a tar archive');
  return found;
}

// ── binary plist: dictionaries, strings and integers ──

function readPlist(data) {
  if (data.length < 40 || data.toString('ascii', 0, 8) !== 'bplist00') fail('not a binary plist');
  var trailer = data.length - 32;
  var offsetSize = data[trailer + 6];
  var refSize = data[trailer + 7];
  var count = uint(data, trailer + 12, 4);
  var top = uint(data, trailer + 20, 4);
  var table = uint(data, trailer + 28, 4);
  if (!offsetSize || !refSize || table + count * offsetSize > trailer) fail('bad plist trailer');

  function uint(buffer, at, size) {
    var value = 0;
    for (var i = 0; i < size; i++) value = value * 256 + buffer[at + i];
    return value;
  }
  function offsetOf(ref) {
    if (ref >= count) fail('bad plist reference');
    return uint(data, table + ref * offsetSize, offsetSize);
  }
  // Returns { length, body } for objects whose length may follow in an integer.
  function lengthAt(at) {
    var low = data[at] & 15;
    if (low !== 15) return { length: low, body: at + 1 };
    var size = 1 << (data[at + 1] & 15);
    return { length: uint(data, at + 2, size), body: at + 2 + size };
  }
  function read(ref, depth) {
    if (depth > 8) fail('plist too deep');
    var at = offsetOf(ref);
    var type = data[at] >> 4;
    var sized;
    if (type === 1) return uint(data, at + 1, 1 << (data[at] & 15));
    if (type === 5) {
      sized = lengthAt(at);
      return data.toString('ascii', sized.body, sized.body + sized.length);
    }
    if (type === 6) {
      sized = lengthAt(at);
      var text = '';
      for (var i = 0; i < sized.length; i++) text += String.fromCharCode(data.readUInt16BE(sized.body + i * 2));
      return text;
    }
    if (type === 13) {
      sized = lengthAt(at);
      var result = {};
      for (var k = 0; k < sized.length; k++) {
        var key = read(uint(data, sized.body + k * refSize, refSize), depth + 1);
        result[key] = read(uint(data, sized.body + (sized.length + k) * refSize, refSize), depth + 1);
      }
      return result;
    }
    return null;
  }
  return read(top, 0);
}

// ── catalogue ──

// Apple's folders for one of the app's languages, the best one first. Spanish
// and Portuguese alone are the American ones.
function folders(language) {
  if (language === 'es') return ['es_419', 'es'];
  if (language === 'pt') return ['pt_BR', 'pt_PT'];
  if (language === 'es-ES') return ['es'];
  return [language.replace('-', '_')];
}

function texts(found, folder) {
  var file = found[STRINGS + folder + '.lproj' + STRINGS_FILE];
  if (!file) return null;
  var table = readPlist(file);
  return table && typeof table === 'object' ? table : null;
}

function words(table, key) {
  return typeof key === 'string' && typeof table[key] === 'string' && table[key] ? table[key] : '';
}

// Opens the archive once and returns read(language), which gives the catalogue
// with its texts in English and, when Apple has it, in that language:
// { format, lang, categories: [{ id, name, picture }],
//   videos: [{ id, category, label, text, uhd, hd, light, points: [{ at, text }] }],
//   texts: { en: { key: words }, <lang>: { key: words } } }
// name and text are keys of texts; label is the place in English.
function openCatalog(archive) {
  var found = untar(archive);
  if (!found['entries.json']) fail('no entries.json');
  var entries;
  try { entries = JSON.parse(found['entries.json'].toString('utf8')); } catch (e) { fail('bad entries.json'); }
  if (!entries || !(entries.assets instanceof Array)) fail('no videos');
  var english = texts(found, 'en') || {};
  var used = [];

  // The key, once English has words for it.
  function known(key) {
    if (!words(english, key)) return undefined;
    if (used.indexOf(key) < 0) used.push(key);
    return key;
  }

  function put(item, name, value) {
    if (value !== undefined && value !== '') item[name] = value;
    return item;
  }

  var categories = (entries.categories || []).filter(function (category) {
    return category && typeof category.id === 'string';
  }).sort(function (a, b) {
    return (a.preferredOrder || 0) - (b.preferredOrder || 0);
  }).map(function (category) {
    var picture = category.previewImage;
    var item = put({ id: category.id }, 'name', known(category.localizedNameKey));
    return put(item, 'picture', typeof picture === 'string' && picture.indexOf(APPLE) === 0 ? picture : undefined);
  });

  // The texts Apple gives for later moments of a video, by second.
  function timed(asset) {
    var keys = asset.pointsOfInterest || {};
    return Object.keys(keys).filter(function (at) {
      return Number(at) > 0 && known(keys[at]);
    }).sort(function (a, b) { return a - b; }).map(function (at) {
      return { at: Number(at), text: keys[at] };
    });
  }

  var videos = [];
  entries.assets.forEach(function (asset) {
    if (!asset || typeof asset.id !== 'string') return;
    var uhd = asset['url-4K-SDR'];
    var hd = asset['url-1080-H264'];
    if (typeof uhd !== 'string' || typeof hd !== 'string') return;
    var video = {
      id: asset.id,
      category: asset.categories instanceof Array && typeof asset.categories[0] === 'string' ? asset.categories[0] : ''
    };
    put(video, 'label', typeof asset.accessibilityLabel === 'string' ? asset.accessibilityLabel : '');
    put(video, 'text', known(asset.pointsOfInterest && asset.pointsOfInterest['0']));
    video.uhd = uhd;
    video.hd = hd;
    // The same 1080p in a format that weighs less.
    put(video, 'light', typeof asset['url-1080-SDR'] === 'string' ? asset['url-1080-SDR'] : undefined);
    var points = timed(asset);
    if (points.length) video.points = points;
    videos.push(video);
  });
  if (!videos.length) fail('no playable videos');

  function only(table) {
    var kept = {};
    used.forEach(function (key) { if (words(table, key)) kept[key] = table[key]; });
    return kept;
  }

  return function read(language) {
    var all = { en: only(english) };
    var lang = 'en';
    if (typeof language === 'string' && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(language) && language !== 'en') {
      var table = folders(language).reduce(function (table, folder) { return table || texts(found, folder); }, null);
      if (table) {
        all[language] = only(table);
        lang = language;
      }
    }
    return { format: FORMAT, lang: lang, categories: categories, videos: videos, texts: all };
  };
}

function parseCatalog(archive, language) {
  return openCatalog(archive)(language);
}

module.exports = { FORMAT: FORMAT, openCatalog: openCatalog, parseCatalog: parseCatalog };
