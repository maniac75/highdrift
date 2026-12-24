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

t('asks the relay for the song of a station, with its whole address', function () {
  var urls = [];
  var limits = [];
  var on = tv(function (method, path) { return path === '/song' ? JSON.stringify({ title: 'A - B' }) : OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) {
    urls.push(url);
    limits.push(limit);
    plain(method, url, done);
  };
  var client = createRelayClient(on.env);
  var got = [];
  client.song('http://stream.example/live?sid=1&x=a b', function (title) { got.push(title); });
  on.run(10);
  assert.deepEqual(got, ['A - B']);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/song?url=http%3A%2F%2Fstream.example%2Flive%3Fsid%3D1%26x%3Da%20b');
  assert.ok(limits.pop() >= 12000, 'a station may take ten seconds to answer the relay');
});

t('there is no song without the relay, when it refuses and when its answer is no title', function () {
  var answer = { status: 200, body: '{"title":"A - B"}' };
  var asked = 0;
  var on = tv(function () { return OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) {
    if (url.indexOf('/song') === -1) { plain(method, url, done, limit); return; }
    asked++;
    on.env.wait(0, function () { done(answer.status, answer.body); });
  };
  var got = [];
  var away = tv(function () { return null; });
  createRelayClient(away.env).song('http://stream.example/a', function (title) { got.push(title); });
  away.run(20000);
  assert.deepEqual(got, [null], 'no relay, no song');
  assert.deepEqual(away.log.filter(function (line) { return line.indexOf('/song') !== -1; }), []);
  var client = createRelayClient(on.env);
  function song() { client.song('http://stream.example/a', function (title) { got.push(title); }); on.run(10); }
  song();
  assert.strictEqual(asked, 1, 'it looks for the relay by itself: the music may start before the first video');
  answer = { status: 502, body: '' };
  song();
  answer = { status: 200, body: 'not json' };
  song();
  answer = { status: 200, body: '{"title":7}' };
  song();
  answer = { status: 200, body: '{"title":""}' };
  song();
  assert.deepEqual(got, [null, 'A - B', null, null, null, '']);
});

t('a station with no address is not asked about', function () {
  var asked = 0;
  var on = tv(function () { return OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done) {
    if (url.indexOf('/song') !== -1) asked++;
    plain(method, url, done);
  };
  var client = createRelayClient(on.env);
  ask(client);
  on.run(10);
  var got = [];
  client.song(undefined, function (title) { got.push(title); });
  on.run(10);
  assert.deepEqual(got, [null]);
  assert.strictEqual(asked, 0);
});

// ── Stations of the directory ──

t('asks the relay for the stations of a genre and gives them as they come', function () {
  var urls = [];
  var limits = [];
  var list = [{ id: 'rb-1', name: 'One', url: 'http://stream.example/1' }];
  var on = tv(function (method, path) { return path === '/stations' ? JSON.stringify({ stations: list }) : OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) {
    urls.push(url);
    limits.push(limit);
    plain(method, url, done);
  };
  var client = createRelayClient(on.env);
  var got = [];
  client.stations('hip hop', function (stations) { got.push(stations); });
  on.run(10);
  assert.deepEqual(got, [list]);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?tag=hip%20hop');
  assert.ok(limits.pop() >= 35000, 'the relay may try three servers, and then asks each station');
  client.stations('rock', function () {}, 'zh-TW');
  on.run(10);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?tag=rock&lang=zh-TW', 'with the language of the menu when it is given');
});

t('asks the relay for the stations of a name', function () {
  var list = [{ id: 'rb-11111111-2222-3333-4444-555555555555', name: 'One', url: 'http://stream.example/1' }];
  var urls = [];
  var on = tv(function (method, path) { return path === '/stations' ? JSON.stringify({ stations: list }) : OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) { urls.push(url); plain(method, url, done, limit); };
  var client = createRelayClient(on.env);
  var got = [];
  client.search('radio uno & más', function (stations) { got.push(stations); });
  on.run(10);
  assert.deepEqual(got, [list]);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?name=radio%20uno%20%26%20m%C3%A1s');
  client.search('hard rock', function (stations) { got.push(stations); }, 'tag');
  on.run(10);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?tagged=hard%20rock', 'or of a tag');
});

t('asks the relay for the stations in a language', function () {
  var list = [{ id: 'rb-11111111-2222-3333-4444-555555555555', name: 'One', url: 'http://stream.example/1' }];
  var urls = [];
  var on = tv(function (method, path) { return path === '/stations' ? JSON.stringify({ stations: list }) : OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) { urls.push(url); plain(method, url, done, limit); };
  var client = createRelayClient(on.env);
  var got = [];
  client.speaking('es', function (stations) { got.push(stations); });
  on.run(10);
  assert.deepEqual(got, [list]);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?language=es');
  client.speaking('pt', function () {}, true);
  on.run(10);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?language=pt&fresh=1', 'anew, whatever the relay kept');
});

t('asks the relay for the stations of a country', function () {
  var list = [{ id: 'rb-11111111-2222-3333-4444-555555555555', name: 'One', url: 'http://stream.example/1' }];
  var urls = [];
  var on = tv(function (method, path) { return path === '/stations' ? JSON.stringify({ stations: list }) : OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) { urls.push(url); plain(method, url, done, limit); };
  var client = createRelayClient(on.env);
  var got = [];
  client.near('CL', function (stations) { got.push(stations); });
  on.run(10);
  assert.deepEqual(got, [list]);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?country=CL');
  client.near('CL', function () {}, true);
  on.run(10);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?country=CL&fresh=1', 'anew, whatever the relay kept');
  client.stations('rock', function () {}, 'es', true);
  on.run(10);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?tag=rock&lang=es&fresh=1');
  client.stations('rock', function () {}, null, true);
  on.run(10);
  assert.strictEqual(urls.pop(), 'http://127.0.0.1:18743/stations?tag=rock&fresh=1');
});

t('there are no stations without the relay, when it refuses and when its answer is not a list', function () {
  var answer = { status: 502, body: '' };
  var on = tv(function () { return OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) {
    if (url.indexOf('/stations') === -1) { plain(method, url, done, limit); return; }
    on.env.wait(0, function () { done(answer.status, answer.body); });
  };
  var got = [];
  var away = tv(function () { return null; });
  createRelayClient(away.env).stations('jazz', function (stations) { got.push(stations); });
  away.run(20000);
  var client = createRelayClient(on.env);
  function ask() { client.stations('jazz', function (stations) { got.push(stations); }); on.run(10); }
  ask();
  answer = { status: 200, body: 'not json' };
  ask();
  answer = { status: 200, body: '{"stations":"jazz"}' };
  ask();
  answer = { status: 200, body: '{"stations":[]}' };
  ask();
  assert.deepEqual(got, [null, null, null, null, []]);
});

t('tells the relay of a station of the directory that was chosen, and of no other', function () {
  var urls = [];
  var on = tv(function () { return OURS; });
  var plain = on.env.request;
  on.env.request = function (method, url, done, limit) {
    if (url.indexOf('/stations') !== -1) urls.push(url);
    plain(method, url, done, limit);
  };
  var client = createRelayClient(on.env);
  client.chose('rb-11111111-2222-3333-4444-555555555555');
  client.chose('jazz');
  on.run(10);
  assert.deepEqual(urls, ['http://127.0.0.1:18743/stations/click?id=rb-11111111-2222-3333-4444-555555555555']);
});
