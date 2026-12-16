// Reads the catalogue Apple publishes for its aerial videos: a tar archive with
// entries.json and one binary plist of texts per language. Only what the app
// needs comes out: categories, two addresses per video and names in en and es.
//
// Tizen 5.0 runs this on Node 4: ES5 only.

var FORMAT = 1;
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

function texts(found, language) {
  var file = found[STRINGS + language + '.lproj' + STRINGS_FILE];
  if (!file) return null;
  var table = readPlist(file);
  return table && typeof table === 'object' ? table : null;
}

function parseCatalog(archive) {
  var found = untar(archive);
  if (!found['entries.json']) fail('no entries.json');
  var entries;
  try { entries = JSON.parse(found['entries.json'].toString('utf8')); } catch (e) { fail('bad entries.json'); }
  if (!entries || !(entries.assets instanceof Array)) fail('no videos');
  var en = texts(found, 'en') || {};
  var es = texts(found, 'es_419') || texts(found, 'es') || {};

  function named(table, key, fallback) {
    return typeof table[key] === 'string' && table[key] ? table[key] : fallback;
  }

  var categories = (entries.categories || []).filter(function (category) {
    return category && typeof category.id === 'string';
  }).sort(function (a, b) {
    return (a.preferredOrder || 0) - (b.preferredOrder || 0);
  }).map(function (category) {
    var english = named(en, category.localizedNameKey, category.id);
    return { id: category.id, en: english, es: named(es, category.localizedNameKey, english) };
  });

  var videos = [];
  entries.assets.forEach(function (asset) {
    if (!asset || typeof asset.id !== 'string') return;
    var uhd = asset['url-4K-SDR'];
    var hd = asset['url-1080-H264'];
    if (typeof uhd !== 'string' || typeof hd !== 'string') return;
    var key = asset.pointsOfInterest && asset.pointsOfInterest['0'];
    var label = typeof asset.accessibilityLabel === 'string' ? asset.accessibilityLabel : '';
    var english = named(en, key, label);
    videos.push({
      id: asset.id,
      category: asset.categories instanceof Array && typeof asset.categories[0] === 'string' ? asset.categories[0] : '',
      uhd: uhd,
      hd: hd,
      en: english,
      es: named(es, key, english)
    });
  });
  if (!videos.length) fail('no playable videos');
  return { format: FORMAT, categories: categories, videos: videos };
}

module.exports = { FORMAT: FORMAT, parseCatalog: parseCatalog };
