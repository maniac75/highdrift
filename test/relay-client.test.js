var assert = require('assert');
var t = require('./t');
var createRelayClient = require('../app/js/relay-client').createRelayClient;

var APPLE = 'https://sylvan.apple.com/Videos/a.mov';
var OURS = JSON.stringify({ name: 'highdrift', version: '2' });
var OLD = JSON.stringify({ name: 'highdrift', version: '1' });
var OTHER = JSON.stringify({ name: 'someone', version: '2' });

// A TV with a clock of its own. `answers(method, path, tv)` gives the body, or null for silence.
function tv(answers) {
  var waiting = [];
  var self = {
    time: 0, log: [],
    env: {
      port: 18743, name: 'highdrift', version: '2', serviceId: 'X.Relay',
      now: function () { return self.time; },
      wait: function (ms, run) { waiting.push({ at: self.time + ms, run: run }); },
      request: function (method, url, done) {
        var path = url.replace('http://127.0.0.1:18743', '').split('?')[0];
        if (path !== '/ready') self.log.push(method + ' ' + path);
        else self.probes = (self.probes || 0) + 1;
        var body = answers(method, path, self);
        self.env.wait(0, function () { done(body === null ? 0 : 200, body || ''); });
      },
      launchNew: function (id) { self.log.push('new ' + id + ' at ' + self.time); },
      launchOld: function (id) { self.log.push('old ' + id + ' at ' + self.time); }
    },
    run: function (ms) {
      var end = self.time + ms;
      for (;;) {
        waiting.sort(function (a, b) { return a.at - b.at; });
        if (!waiting.length || waiting[0].at > end) break;
        var next = waiting.shift();
        self.time = next.at;
        next.run();
      }
      self.time = end;
    }
  };
  return self;
}

function ask(client) {
  var got = { answers: [] };
  client.ensure(function (up) { got.answers.push(up); });
  return got;
}

t('uses a matching service without launching', function () {
  var on = tv(function () { return OURS; });
  var client = createRelayClient(on.env);
  var got = ask(client);
  on.run(10);
  assert.deepEqual(got.answers, [true]);
  assert.deepEqual(on.log, []);
  assert.strictEqual(client.urlFor(APPLE), 'http://127.0.0.1:18743/Videos/a.mov');
});

t('launches and waits until it answers, trying both ways', function () {
  var on = tv(function (method, path, self) { return self.time >= 6600 ? OURS : null; });
  var got = ask(createRelayClient(on.env));
  on.run(6000);
  assert.deepEqual(got.answers, []);
  on.run(1000);
  assert.deepEqual(got.answers, [true]);
  assert.deepEqual(on.log, ['new X.Relay at 0', 'old X.Relay at 3000', 'new X.Relay at 6000']);
  assert(on.probes >= 20 && on.probes <= 25);
});

t('a TV without the new way only uses the old one', function () {
  var on = tv(function () { return null; });
  on.env.launchNew = null;
  ask(createRelayClient(on.env));
  on.run(3100);
  assert.deepEqual(on.log, ['old X.Relay at 0', 'old X.Relay at 3000']);
});

t('a launch that throws does not end the wait', function () {
  var on = tv(function (method, path, self) { return self.time > 3000 ? OURS : null; });
  on.env.launchNew = function () { throw new Error('no'); };
  var got = ask(createRelayClient(on.env));
  on.run(4000);
  assert.deepEqual(got.answers, [true]);
});

t('replaces an older version', function () {
  var running = OLD;
  var on = tv(function (method, path) {
    if (path === '/stop') { running = null; return ''; }
    return running;
  });
  on.env.launchNew = function () { on.log.push('new'); running = OURS; };
  var got = ask(createRelayClient(on.env));
  on.run(2000);
  assert.deepEqual(got.answers, [true]);
  assert.deepEqual(on.log, ['POST /stop', 'new']);
});

t('never stops a service with another name', function () {
  var on = tv(function () { return OTHER; });
  var client = createRelayClient(on.env);
  var got = ask(client);
  on.run(100);
  assert.deepEqual(got.answers, [false]);
  assert.deepEqual(on.log, []);
  assert.strictEqual(client.urlFor(APPLE), 'http://sylvan.apple.com/Videos/a.mov');
});

t('something else on the port is not ours either', function () {
  var on = tv(function () { return ''; });
  var got = ask(createRelayClient(on.env));
  on.run(100);
  assert.deepEqual(got.answers, [false]);
  assert.deepEqual(on.log, []);
});

t('gives up after 12 s, and then only looks once', function () {
  var alive = false;
  var on = tv(function () { return alive ? OURS : null; });
  var client = createRelayClient(on.env);
  var got = ask(client);
  on.run(11900);
  assert.deepEqual(got.answers, []);
  on.run(500);
  assert.deepEqual(got.answers, [false]);
  var again = ask(client);
  on.run(10);
  assert.deepEqual(again.answers, [false]);
  alive = true;
  var last = ask(client);
  on.run(10);
  assert.deepEqual(last.answers, [true]);
});

t('overlapping calls launch once and all get their answer', function () {
  var on = tv(function (method, path, self) { return self.time > 500 ? OURS : null; });
  var client = createRelayClient(on.env);
  var first = ask(client);
  var second = ask(client);
  on.run(1000);
  assert.deepEqual(first.answers, [true]);
  assert.deepEqual(second.answers, [true]);
  assert.strictEqual(on.log.length, 1);
});

t('a service that died is launched again', function () {
  var running = OURS;
  var on = tv(function () { return running; });
  on.env.launchNew = function () { running = OURS; };
  var client = createRelayClient(on.env);
  ask(client);
  on.run(10);
  running = null;
  var got = ask(client);
  on.run(1000);
  assert.deepEqual(got.answers, [true]);
});

t('after giving up, it searches and launches again a minute later', function () {
  var on = tv(function () { return null; });
  var client = createRelayClient(on.env);
  ask(client);
  on.run(12500);
  var launched = on.log.length;
  ask(client);
  on.run(1000);
  assert.strictEqual(on.log.length, launched, 'not before a minute');
  on.run(60000);
  var got = ask(client);
  on.run(100);
  assert.ok(on.log.length > launched, 'launched again');
  assert.deepEqual(got.answers, [], 'and waits for it');
});

t('a jump of the wall clock, as when the TV sleeps, does not end a search early', function () {
  var on = tv(function () { return null; });
  var jumped = 0;
  on.env.now = function () { return on.time + jumped; };
  var got = ask(createRelayClient(on.env));
  on.run(1000);
  jumped = 10 * 60000;
  on.run(1000);
  assert.deepEqual(got.answers, [], 'still looking');
});
