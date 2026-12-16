// Builds small stand-ins for Apple's catalogue: a tar archive and binary plists.
// Every value here is invented for the tests.

function octal(value, width) {
  var text = value.toString(8);
  while (text.length < width - 1) text = '0' + text;
  return text + '\0';
}

// files: [{ name, data: Buffer }]
function tar(files) {
  var parts = [];
  files.forEach(function (file) {
    var head = Buffer.alloc(512);
    head.write(file.name, 0, 'utf8');
    head.write(octal(420, 8), 100);
    head.write(octal(0, 8), 108);
    head.write(octal(0, 8), 116);
    head.write(octal(file.data.length, 12), 124);
    head.write(octal(0, 12), 136);
    head.write('        ', 148);
    head.write(file.type || '0', 156);
    head.write('ustar\0', 257);
    head.write('00', 263);
    var sum = 0;
    for (var i = 0; i < 512; i++) sum += head[i];
    head.write(octal(sum, 7) + ' ', 148);
    parts.push(head, file.data);
    var pad = (512 - file.data.length % 512) % 512;
    if (pad) parts.push(Buffer.alloc(pad));
  });
  parts.push(Buffer.alloc(1024));
  return Buffer.concat(parts);
}

function needsWide(text) {
  for (var i = 0; i < text.length; i++) if (text.charCodeAt(i) > 127) return true;
  return false;
}

function marker(type, count) {
  if (count < 15) return Buffer.from([type << 4 | count]);
  return Buffer.concat([Buffer.from([type << 4 | 15]), Buffer.from([0x11]), u16(count)]);
}

function u16(value) {
  var b = Buffer.alloc(2);
  b.writeUInt16BE(value, 0);
  return b;
}

function stringObject(text) {
  if (!needsWide(text)) return Buffer.concat([marker(5, text.length), Buffer.from(text, 'ascii')]);
  var body = Buffer.alloc(text.length * 2);
  for (var i = 0; i < text.length; i++) body.writeUInt16BE(text.charCodeAt(i), i * 2);
  return Buffer.concat([marker(6, text.length), body]);
}

// A binary plist holding one dictionary of strings, with two-byte references.
function stringsPlist(table) {
  var keys = Object.keys(table);
  var objects = [null];
  keys.forEach(function (key) { objects.push(stringObject(key)); });
  keys.forEach(function (key) { objects.push(stringObject(table[key])); });
  var refs = [];
  for (var i = 1; i < objects.length; i++) refs.push(u16(i));
  objects[0] = Buffer.concat([marker(13, keys.length)].concat(refs));
  var body = [Buffer.from('bplist00', 'ascii')];
  var offsets = [];
  var at = 8;
  objects.forEach(function (object) {
    offsets.push(at);
    body.push(object);
    at += object.length;
  });
  var tableAt = at;
  offsets.forEach(function (offset) { body.push(u16(offset)); });
  var trailer = Buffer.alloc(32);
  trailer[6] = 2;
  trailer[7] = 2;
  trailer.writeUInt32BE(objects.length, 12);
  trailer.writeUInt32BE(0, 20);
  trailer.writeUInt32BE(tableAt, 28);
  body.push(trailer);
  return Buffer.concat(body);
}

module.exports = { tar: tar, stringsPlist: stringsPlist };
