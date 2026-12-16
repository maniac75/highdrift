// A test runner small enough for Node 4, which has no node:test.
var queue = [];
var current = null;
var failed = 0;
var LIMIT_MS = 20000;

function next() {
  var test = queue.shift();
  if (!test) {
    process.exit(failed ? 1 : 0);
    return;
  }
  var timer = setTimeout(function () { finish(new Error('timed out')); }, LIMIT_MS);
  function finish(error) {
    if (current !== finish) return;
    current = null;
    clearTimeout(timer);
    if (error) failed++;
    console.log((error ? 'FAIL ' : 'ok   ') + test.name + (error ? '\n' + (error.stack || error) : ''));
    setTimeout(next, 0);
  }
  current = finish;
  try {
    test.run(finish);
    if (test.run.length === 0) finish();
  } catch (error) { finish(error); }
}

process.on('uncaughtException', function (error) {
  if (current) current(error);
  else { console.log(error.stack); process.exit(1); }
});

// A test that takes no argument ends when it returns.
module.exports = function t(name, run) {
  if (!queue.length && !current) setTimeout(next, 0);
  queue.push({ name: name, run: run });
};
