#!/usr/bin/env node
// tools/compare.js <our folder> <their folder> [our own files to discount...]
// Says how much of our code also appears in another app, as numbers only: it
// never prints a line of either side. Lines of our own relay, which was also
// installed in that app, are left out on both sides.
var fs = require('fs');
var path = require('path');

var KINDS = /\.(js|html|css)$/;
var SHORTEST = 12;

function files(dir) {
  var found = [];
  fs.readdirSync(dir).forEach(function (name) {
    if (name === 'node_modules' || name.charAt(0) === '.') return;
    var full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) found = found.concat(files(full));
    else if (KINDS.test(name)) found.push(full);
  });
  return found;
}

// Lines worth comparing: spacing evened out, no comments, nothing too short.
function meaningful(text) {
  return text.split(/\r?\n/).map(function (line) {
    return line.replace(/\s+/g, ' ').trim();
  }).filter(function (line) {
    if (line.length < SHORTEST) return false;
    if (/^(\/\/|\/\*|\*|<!--)/.test(line)) return false;
    return /[A-Za-z0-9]/.test(line);
  });
}

function linesOf(list) {
  var lines = [];
  list.forEach(function (file) { lines = lines.concat(meaningful(fs.readFileSync(file, 'utf8'))); });
  return lines;
}

function compare(ours, theirs, own) {
  var discounted = {};
  linesOf(own).forEach(function (line) { discounted[line] = true; });
  var theirLines = {};
  linesOf(files(theirs)).forEach(function (line) { if (!discounted[line]) theirLines[line] = true; });
  var compared = 0;
  var equal = 0;
  linesOf(files(ours)).forEach(function (line) {
    if (discounted[line]) return;
    compared++;
    if (theirLines[line]) equal++;
  });
  return { compared: compared, equal: equal, score: compared ? Math.round(100 * equal / compared) : 0 };
}

module.exports = { compare: compare, meaningful: meaningful };

if (require.main === module) {
  var args = process.argv.slice(2);
  if (args.length < 2) {
    console.log('usage: tools/compare.js <our folder> <their folder> [own files...]');
    process.exit(1);
  }
  var result = compare(args[0], args[1], args.slice(2));
  console.log('lines compared: ' + result.compared + ', equal lines: ' + result.equal + ', similarity: ' + result.score + '%');
}
