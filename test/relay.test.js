var assert = require('assert');
var http = require('http');
var t = require('./t');
var upstream = require('./upstream');
var service = require('../service/relay');

var PATH = '/Aerials/2x/Videos/TEST_4K.mov';

function atom(type, body) {
  var head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8, 0);
  head.write(type, 4, 'ascii');
  return Buffer.concat([head, body]);
}

function moov(offsets) {
  var table = Buffer.alloc(8 + offsets.length * 4);
  table.writeUInt32BE(offsets.length, 4);
  offsets.forEach(function (offset, i) { table.writeUInt32BE(offset, 8 + i * 4); });
  return atom('moov', atom('trak', atom('mdia', atom('minf', atom('stbl', atom('stco', table))))));
}

function movie(size) {
  var ftyp = atom('ftyp', Buffer.from('qt  0000', 'ascii'));
  var data = Buffer.alloc(size);
  for (var i = 0; i < size; i += 4) data.writeUInt32BE(i, i);
  var mdat = atom('mdat', data);
  var index = moov([ftyp.length + 8, ftyp.length + 108]);
  return {
    apple: Buffer.concat([ftyp, mdat, index]),
    played: Buffer.concat([ftyp, moov([ftyp.length + 8 + index.length, ftyp.length + 108 + index.length]), mdat]),
    moved: index.length
  };
}

function withRelay(files, intercept, run) {
  upstream(files, intercept, function (apple) {
    var exits = 0;
    var relay = service.createRelay({
      port: 0, host: '127.0.0.1', upstreamPort: apple.port, ca: [apple.ca], exit: function () { exits++; }
    });
    relay.start(function (server) {
      run({
        apple: apple, relay: relay, server: server, port: server.address().port,
        exits: function () { return exits; },
        end: function (done) { apple.close(); relay.stop(function () { done(); }); }
      });
    });
  });
}

function call(port, method, path, headers, done) {
  http.request({ host: '127.0.0.1', port: port, method: method, path: path, headers: headers, agent: false }, function (res) {
    var chunks = [];
    res.on('data', function (chunk) { chunks.push(chunk); });
    res.on('end', function () { done(res, Buffer.concat(chunks)); });
  }).end();
}

t('listens on 127.0.0.1, port 18743', function (done) {
  assert.strictEqual(service.PORT, 18743);
  withRelay({}, null, function (on) {
    assert.strictEqual(on.server.address().address, '127.0.0.1');
    on.end(done);
  });
});

t('ready reports name and version', function (done) {
  withRelay({}, null, function (on) {
    call(on.port, 'GET', '/ready?1', {}, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert.deepEqual(JSON.parse(body), { name: 'highdrift', version: '1.1.10' });
      assert.strictEqual(service.VERSION, '1.1.10');
      assert.strictEqual(res.headers['access-control-allow-origin'], '*');
      assert.strictEqual(res.headers['cache-control'], 'no-store');
      on.end(done);
    });
  });
});

t('stop closes the port and exits once', function (done) {
  withRelay({}, null, function (on) {
    call(on.port, 'POST', '/stop', {}, function (res) {
      assert.strictEqual(res.statusCode, 200);
      setTimeout(function () {
        assert.strictEqual(on.exits(), 1);
        http.get({ host: '127.0.0.1', port: on.port, agent: false }, function () {
          done(new Error('still listening'));
        }).on('error', function () { on.apple.close(); done(); });
      }, 100);
    });
  });
});

t('starts again after being stopped', function (done) {
  withRelay({}, null, function (on) {
    on.relay.stop(function () {
      on.relay.start(function (server) {
        call(server.address().port, 'GET', '/ready', {}, function (res) {
          assert.strictEqual(res.statusCode, 200);
          on.end(done);
        });
      });
    });
  });
});

t('moves the index behind ftyp', function (done) {
  var film = movie(4000);
  var files = {};
  files[PATH] = film.apple;
  withRelay(files, null, function (on) {
    call(on.port, 'GET', PATH, {}, function (res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert(body.equals(film.played));
      call(on.port, 'GET', PATH, { range: 'bytes=10-2000' }, function (part, bytes) {
        assert.strictEqual(part.statusCode, 206);
        assert(bytes.equals(film.played.slice(10, 2001)));
        on.end(done);
      });
    });
  });
});

t('never closes a silent connection', function (done) {
  withRelay({}, null, function (on) {
    assert.strictEqual(on.server.timeout, 0);
    on.end(done);
  });
});

t('resumes from the same byte after Apple drops', function (done) {
  var film = movie(3000000);
  var files = {};
  files[PATH] = film.apple;
  var start = 16;
  var cut = 1000000;
  withRelay(files, function (req, res) {
    if (req.headers.range !== 'bytes=' + start + '-' + (film.apple.length - film.moved - 1)) return false;
    res.writeHead(206, {
      'content-length': film.apple.length - film.moved - start,
      'content-range': 'bytes ' + start + '-' + (film.apple.length - film.moved - 1) + '/' + film.apple.length
    });
    res.write(film.apple.slice(start, cut), function () { res.socket.end(); });
    return true;
  }, function (on) {
    call(on.port, 'GET', PATH, {}, function (res, body) {
      assert(body.equals(film.played));
      var last = on.apple.requests[on.apple.requests.length - 1];
      assert.strictEqual(last.range, 'bytes=' + cut + '-' + (film.apple.length - film.moved - 1));
      on.end(done);
    });
  });
});

// Apple sends until the player's side is full, then cuts. A relay that asks
// again at once would be cut again and again for as long as the video waits.
t('does not resume until the player reads', function (done) {
  var film = movie(40000000);
  var files = {};
  files[PATH] = film.apple;
  var player = null;
  var cut = false;
  withRelay(files, function (req, res, count) {
    if (count !== 3) return false;
    var from = 16;
    var socket = res.socket;
    res.writeHead(206, {
      'content-length': film.apple.length - film.moved - from,
      'content-range': 'bytes ' + from + '-' + (film.apple.length - film.moved - 1) + '/' + film.apple.length
    });
    (function send() {
      if ((player.writableLength || player.bufferSize) >= (player.writableHighWaterMark || 16384)) {
        cut = true;
        socket.destroy();
        return;
      }
      res.write(film.apple.slice(from, from += 16384));
      setTimeout(send, 1);
    })();
    return true;
  }, function (on) {
    on.server.on('connection', function (socket) { player = socket; });
    http.get({ host: '127.0.0.1', port: on.port, path: PATH, agent: false }, function (res) {
      res.pause();
      (function wait() {
        if (!cut) { setTimeout(wait, 50); return; }
        setTimeout(function () {
          assert.strictEqual(on.apple.requests.length, 3);
          var chunks = [];
          res.on('data', function (chunk) { chunks.push(chunk); });
          res.on('end', function () {
            assert(Buffer.concat(chunks).equals(film.played));
            assert.strictEqual(on.apple.requests.length, 4);
            on.end(done);
          });
          res.resume();
        }, 500);
      })();
    });
  });
});

t('opens a connection of its own for every request', function (done) {
  var film = movie(4000);
  var files = {};
  files[PATH] = film.apple;
  withRelay(files, null, function (on) {
    call(on.port, 'GET', PATH, {}, function () {
      assert.strictEqual(on.apple.requests.length, 3);
      assert.strictEqual(on.apple.connections, 3);
      on.end(done);
    });
  });
});

function failingIndex(times, check) {
  return function (done) {
    var film = movie(4000);
    var files = {};
    files[PATH] = film.apple;
    var tries = 0;
    withRelay(files, function (req, res) {
      if (req.headers.range !== 'bytes=0-63') return false;
      if (++tries > times) return false;
      res.writeHead(503);
      res.end();
      return true;
    }, function (on) {
      call(on.port, 'GET', PATH, {}, function (res, body) {
        check(res, body, film);
        assert.strictEqual(tries, 2);
        on.end(done);
      });
    });
  };
}

t('retries the index once', failingIndex(1, function (res, body, film) {
  assert.strictEqual(res.statusCode, 200);
  assert(body.equals(film.played));
}));

t('answers 502, never part of a file, when the index fails twice', failingIndex(9, function (res, body) {
  assert.strictEqual(res.statusCode, 502);
  assert.strictEqual(body.length, 0);
}));

t('an index read that goes silent is given up and tried again', function (done) {
  var film = movie(4000);
  var files = {};
  files[PATH] = film.apple;
  var tries = 0;
  upstream(files, function (req, res) {
    if (req.headers.range !== 'bytes=0-63' || ++tries > 1) return false;
    res.writeHead(206, { 'content-length': 64, 'content-range': 'bytes 0-63/' + film.apple.length });
    res.write(film.apple.slice(0, 10));
    return true;
  }, function (apple) {
    var relay = service.createRelay({ port: 0, host: '127.0.0.1', upstreamPort: apple.port, ca: [apple.ca],
      readTimeoutMs: 300, exit: function () {} });
    relay.start(function (server) {
      call(server.address().port, 'GET', PATH, {}, function (res, body) {
        assert.strictEqual(res.statusCode, 200);
        assert(body.equals(film.played));
        assert.strictEqual(tries, 2);
        apple.close();
        relay.stop(function () { done(); });
      });
    });
  });
});

t('rejects other paths and methods', function (done) {
  withRelay({}, null, function (on) {
    call(on.port, 'GET', '/other', {}, function (other) {
      assert.strictEqual(other.statusCode, 404);
      call(on.port, 'POST', PATH, {}, function (post) {
        assert.strictEqual(post.statusCode, 405);
        assert.strictEqual(on.apple.requests.length, 0);
        on.end(done);
      });
    });
  });
});

t('refuses a server Apple did not sign', function (done) {
  upstream({}, null, function (apple) {
    var relay = service.createRelay({ port: 0, host: '127.0.0.1', upstreamPort: apple.port });
    relay.start(function (server) {
      call(server.address().port, 'GET', PATH, {}, function (res) {
        assert.strictEqual(res.statusCode, 502);
        assert.strictEqual(apple.requests.length, 0);
        apple.close();
        relay.stop(done);
      });
    });
  });
});

t('a web page cannot stop the service; the app, which is no web page, can', function (done) {
  withRelay({}, null, function (on) {
    call(on.port, 'POST', '/stop', { origin: 'https://example.com' }, function (web) {
      assert.strictEqual(web.statusCode, 403);
      call(on.port, 'GET', '/ready', {}, function (ready) {
        assert.strictEqual(ready.statusCode, 200, 'still there');
        assert.strictEqual(on.exits(), 0);
        call(on.port, 'POST', '/stop', { origin: 'file://' }, function (app) {
          assert.strictEqual(app.statusCode, 200);
          setTimeout(function () {
            assert.strictEqual(on.exits(), 1);
            on.apple.close();
            done();
          }, 100);
        });
      });
    });
  });
});

t('two requests for the same video at once read its index once', function (done) {
  var film = movie(4000);
  var files = {};
  files[PATH] = film.apple;
  withRelay(files, null, function (on) {
    var left = 2;
    function check(res, body) {
      assert.strictEqual(res.statusCode, 200);
      assert(body.equals(film.played));
      if (--left) return;
      var heads = on.apple.requests.filter(function (request) { return request.range === 'bytes=0-63'; });
      assert.strictEqual(heads.length, 1);
      on.end(done);
    }
    call(on.port, 'GET', PATH, {}, check);
    call(on.port, 'GET', PATH, {}, check);
  });
});
