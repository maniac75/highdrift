var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var execFileSync = require('child_process').execFileSync;
var t = require('./t');
var compare = require('../tools/compare');

function folder(files) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-'));
  Object.keys(files).forEach(function (name) {
    var file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, files[name]);
  });
  return dir;
}

var OURS = [
  'function playTheNextOne(list) {',
  '  var chosen = list.shift();',
  '  return chosen;',
  '}',
  'var answerOnLoopback = startServer(18743);'
].join('\n');

t('the same code scores 100 and different code 0', function () {
  var ours = folder({ 'js/a.js': OURS });
  var same = folder({ 'x/b.js': OURS.replace(/  /g, '\t  ') });
  var other = folder({ 'c.js': 'const somethingElse = makeAnotherThing(1);\nlet notTheSameAtAll = true;\n' });
  assert.deepStrictEqual(compare.compare(ours, same, []), { compared: 4, equal: 4, score: 100 });
  assert.deepStrictEqual(compare.compare(ours, other, []), { compared: 4, equal: 0, score: 0 });
});

t('short and bracket-only lines do not count', function () {
  assert.deepStrictEqual(compare.meaningful('});\n}\n  return x;\n\n// a comment of ours here\nvar longEnough = 1;'),
    ['var longEnough = 1;']);
});

t('lines of our own relay are discounted on both sides', function () {
  var relay = 'var answerOnLoopback = startServer(18743);\n';
  var ours = folder({ 'a.js': OURS, 'service/relay.js': relay });
  var theirs = folder({ 'their.js': relay + '  return chosen;\n' });
  var own = [path.join(ours, 'service/relay.js')];
  assert.deepStrictEqual(compare.compare(ours, theirs, own), { compared: 3, equal: 1, score: 33 });
});

t('the report shows only numbers, never the code', function () {
  var ours = folder({ 'a.js': OURS });
  var theirs = folder({ 'b.js': OURS });
  var out = execFileSync(process.execPath, [path.join(__dirname, '../tools/compare.js'), ours, theirs]).toString();
  assert.ok(/similarity: 100%/.test(out), out);
  ['playTheNextOne', 'chosen', 'answerOnLoopback'].forEach(function (word) {
    assert.ok(out.indexOf(word) < 0, 'leaks ' + word);
  });
});
