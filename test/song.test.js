var assert = require('assert');
var net = require('net');
var t = require('./t');
var upstream = require('./upstream');
var song = require('../service/song');
var http = require('http');
var service = require('../service/relay');

function bytes(text, encoding) { return new Buffer(text, encoding || 'utf8'); }

// The stations of these tests are on this machine, which the reader does not ask unless told to.
function readHere(address, done, options) {
  options = options || {};
  options.local = true;
  song.readSong(address, done, options);
}

// What a station sends between two stretches of sound: one byte with the length in 16s, then the text.
function block(text, encoding) {
  var body = bytes(text, encoding);
  var size = Math.ceil(body.length / 16);
  var padded = new Buffer(1 + size * 16);
  padded.fill(0);
  padded[0] = size;
  body.copy(padded, 1);
  return padded;
}

function sound(size) {
  var made = new Buffer(size);
  made.fill(0x55);
  return made;
}

// answer(request text, socket, count) writes what the station says.
function station(answer, run) {
  var seen = { requests: [], open: 0, closed: 0 };
  var sockets = [];
  var server = net.createServer(function (socket) {
    var asked = '';
    seen.open++;
    sockets.push(socket);
    socket.on('error', function () {});
    socket.on('close', function () { seen.closed++; });
    socket.on('data', function (chunk) {
      asked += chunk.toString('binary');
      if (asked.indexOf('\r\n\r\n') === -1) return;
      seen.requests.push(asked);
      answer(asked, socket, seen.requests.length);
      asked = '';
    });
  });
  server.listen(0, '127.0.0.1', function () {
    seen.url = 'http://127.0.0.1:' + server.address().port;
    run(seen, function () {
      sockets.forEach(function (socket) { socket.destroy(); });
      server.close();
    });
  });
}

function head(first, lines) { return bytes(first + '\r\n' + lines.concat(['']).join('\r\n') + '\r\n', 'binary'); }

function says(text, encoding, gap) {
  gap = gap || 32;
  return function (asked, socket) {
    socket.write(Buffer.concat([
      head('HTTP/1.0 200 OK', ['Content-Type: audio/mpeg', 'icy-name: Test', 'icy-metaint: ' + gap]),
      sound(gap), block(text, encoding), sound(gap)
    ]));
  };
}

t('reads what the station says it is playing, and hangs up', function (done) {
  station(says("StreamTitle='Altus - Accessing the Coma';StreamUrl='';"), function (seen, close) {
    readHere(seen.url + '/asp-s?sid=1', function (title) {
      assert.strictEqual(title, 'Altus - Accessing the Coma');
      assert.ok(/^GET \/asp-s\?sid=1 HTTP\/1\.0\r\n/.test(seen.requests[0]), seen.requests[0]);
      assert.ok(/\r\nIcy-MetaData: 1\r\n/.test(seen.requests[0]), 'it asks for the titles');
      assert.ok(/\r\nHost: 127\.0\.0\.1:\d+\r\n/.test(seen.requests[0]));
      setTimeout(function () {
        assert.strictEqual(seen.closed, 1, 'no sound is left coming');
        close();
        done();
      }, 50);
    });
  });
});

t('an old station that answers ICY instead of HTTP is read too', function (done) {
  station(function (asked, socket) {
    socket.write(Buffer.concat([
      head('ICY 200 OK', ['icy-name:Old', 'icy-metaint:16']), sound(16), block("StreamTitle='One - Two';")
    ]));
  }, function (seen, close) {
    readHere(seen.url + '/', function (title) {
      assert.strictEqual(title, 'One - Two');
      // The player of a TV does not take that answer: asked whether a TV could play it, it is a failure.
      readHere(seen.url + '/', function (forTv) {
        assert.strictEqual(forTv, null);
        close();
        done();
      }, { web: true });
    });
  });
});

t('a title that comes in small pieces is put together', function (done) {
  station(function (asked, socket) {
    var all = Buffer.concat([
      head('HTTP/1.0 200 OK', ['icy-metaint: 40']), sound(40), block("StreamTitle='Piece by Piece - A Long Enough Name';"), sound(40)
    ]);
    var at = 0;
    (function more() {
      if (at >= all.length || socket.destroyed) return;
      socket.write(all.slice(at, at + 7));
      at += 7;
      setTimeout(more, 1);
    })();
  }, function (seen, close) {
    readHere(seen.url + '/', function (title) {
      assert.strictEqual(title, 'Piece by Piece - A Long Enough Name');
      close();
      done();
    });
  });
});

t('apostrophes and semicolons inside a title stay in it', function (done) {
  station(says("StreamTitle='Guns N' Roses - Sweet Child O' Mine; Live';StreamUrl='http://example.org/a';"), function (seen, close) {
    readHere(seen.url + '/', function (title) {
      assert.strictEqual(title, "Guns N' Roses - Sweet Child O' Mine; Live");
      close();
      done();
    });
  });
});

t('a station that sends its fields in the title gives the artist and the song, and nothing while it plays no song', function () {
  var titleOf = require('../service/song').titleOf;
  function said(text) { return titleOf(new Buffer("StreamTitle='" + text + "';StreamUrl='';", 'utf8')); }
  assert.strictEqual(said('Tame Impala / Jennie - text="Dracula" song_spot="M" MediaBaseId="3164232" itunesTrackId="0" amgArtworkURL="https://i.example/a.jpg"'),
    'Tame Impala / Jennie - Dracula');
  assert.strictEqual(said('LA\'s #1 Hit Music Station - text="102.7 KIIS FM" song_spot="T" MediaBaseId="0" itunesTrackId="0"'), '',
    'the name of the station between songs is no song');
  assert.strictEqual(said('- text="Spot Block End" amgTrackId="9876543" length="00:00:00"'), '', 'nor the end of the advertisements');
  assert.strictEqual(said('zc1289 - text="Breakfast Club" song_spot="T" spotInstanceId="-1" length="04:00:00"'), '', 'nor a programme');
  assert.strictEqual(said('- text="Dracula" song_spot="M" MediaBaseId="1"'), 'Dracula', 'a song with no artist is its name');
  assert.strictEqual(said('Dua Lipa - text="Houdini" song_spot="M" MediaBaseId="1" amgArtworkURL="https://i.exa'), 'Dua Lipa - Houdini', 'cut short too');
  assert.strictEqual(said('The Band - Text me "soon"'), 'The Band - Text me "soon"', 'a song that only looks like it is left as it is');
});

t('a mark some stations put before the song is not shown', function () {
  var titleOf = require('../service/song').titleOf;
  function said(text) { return titleOf(new Buffer("StreamTitle='" + text + "';", 'utf8')); }
  assert.strictEqual(said('ADWTAG_200000 - paris jackson - happiest day of my life'), 'paris jackson - happiest day of my life');
  assert.strictEqual(said('ADWTAG_30000'), '', 'by itself it is no song');
  assert.strictEqual(said('Adwtag - The Song'), 'Adwtag - The Song', 'a band of that name keeps it');
});

t('a title in the old Latin letters reads the same as one in UTF-8', function (done) {
  station(says("StreamTitle='Beyonc\u00e9 - D\u00e9j\u00e0 Vu';", 'binary'), function (old, closeOld) {
    readHere(old.url + '/', function (first) {
      closeOld();
      assert.strictEqual(first, 'Beyonc\u00e9 - D\u00e9j\u00e0 Vu');
      station(says("StreamTitle='Beyonc\u00e9 - D\u00e9j\u00e0 Vu \u2013 \u65e5\u672c';", 'utf8'), function (modern, close) {
        readHere(modern.url + '/', function (second) {
          assert.strictEqual(second, 'Beyonc\u00e9 - D\u00e9j\u00e0 Vu \u2013 \u65e5\u672c');
          close();
          done();
        });
      });
    });
  });
});

t('a title is cleaned and cut: one line, no odd signs, 200 letters at most', function (done) {
  var long = new Array(300).join('x');
  station(says("StreamTitle='  A\r\n\tB \u0007 - " + long + "';", 'utf8', 16), function (seen, close) {
    readHere(seen.url + '/', function (title) {
      assert.strictEqual(title.indexOf('A B - xxx'), 0, JSON.stringify(title.slice(0, 20)));
      assert.strictEqual(title.length, 200);
      close();
      done();
    });
  });
});

t('a station that says nothing gives an empty title, not a failure', function (done) {
  station(says("StreamTitle='';StreamUrl='';"), function (blank, closeBlank) {
    readHere(blank.url + '/', function (first) {
      closeBlank();
      assert.strictEqual(first, '');
      station(function (asked, socket) {
        socket.write(Buffer.concat([head('HTTP/1.0 200 OK', ['icy-metaint: 16']), sound(16), bytes('\u0000', 'binary'), sound(16)]));
      }, function (none, closeNone) {
        readHere(none.url + '/', function (second) {
          closeNone();
          assert.strictEqual(second, '');
          station(function (asked, socket) {
            socket.write(Buffer.concat([head('HTTP/1.0 200 OK', ['Content-Type: audio/aac']), sound(64)]));
          }, function (plain, close) {
            readHere(plain.url + '/', function (third) {
              assert.strictEqual(third, '', 'no titles in this stream at all');
              close();
              done();
            });
          });
        });
      });
    });
  });
});

t('it asks as the player of a TV does, and a page is not a station', function (done) {
  // Some servers give the sound to a radio and a page about the station to a browser:
  // what counts is what the TV would get.
  station(function (asked, socket) {
    if (/\r\nUser-Agent: Mozilla\/5\.0 [^\r]*Highdrift\r\n/.test(asked)) {
      socket.write(Buffer.concat([head('HTTP/1.0 200 OK', ['Content-Type: text/html;charset=utf-8']), bytes('<html><body>SHOUTcast</body></html>')]));
    } else says("StreamTitle='A - B';")(asked, socket);
  }, function (seen, close) {
    readHere(seen.url + '/', function (title) {
      assert.strictEqual(title, null);
      close();
      station(function (asked, socket) {
        socket.write(Buffer.concat([head('HTTP/1.0 200 OK', ['Content-Type: application/ogg', 'icy-metaint: 16']), sound(16), block("StreamTitle='C - D';")]));
      }, function (ogg, closeOgg) {
        readHere(ogg.url + '/', function (other) {
          assert.strictEqual(other, 'C - D', 'sound by another name is sound');
          closeOgg();
          done();
        });
      });
    });
  });
});

t('it follows a station that has moved, three times at most', function (done) {
  station(function (asked, socket, count) {
    if (count <= 3) { socket.end(head('HTTP/1.1 302 Found', ['Location: /hop' + count])); return; }
    says("StreamTitle='Found - At Last';")(asked, socket);
  }, function (seen, close) {
    readHere(seen.url + '/start', function (title) {
      assert.strictEqual(title, 'Found - At Last');
      assert.ok(/^GET \/hop3 /.test(seen.requests[3]));
      close();
      station(function (asked, socket) { socket.end(head('HTTP/1.1 302 Found', ['Location: /again'])); }, function (loop, closeLoop) {
        readHere(loop.url + '/', function (lost) {
          assert.strictEqual(lost, null);
          assert.strictEqual(loop.requests.length, 4);
          closeLoop();
          done();
        });
      });
    });
  });
});

t('a station that refuses, never answers or sends no end of headers gives no title', function (done) {
  station(function (asked, socket) { socket.end(head('HTTP/1.0 404 Not Found', [])); }, function (gone, closeGone) {
    readHere(gone.url + '/', function (first) {
      closeGone();
      assert.strictEqual(first, null);
      station(function () {}, function (silent, closeSilent) {
        var began = Date.now();
        readHere(silent.url + '/', function (second) {
          assert.strictEqual(second, null);
          assert.ok(Date.now() - began < 2000, 'it gives up when told to');
          setTimeout(function () {
            assert.strictEqual(silent.closed, 1, 'and hangs up');
            closeSilent();
            station(function (asked, socket) { socket.write(sound(40000)); }, function (endless, close) {
              readHere(endless.url + '/', function (third) {
                assert.strictEqual(third, null);
                close();
                done();
              });
            });
          }, 50);
        }, { timeoutMs: 150 });
      });
    });
  });
});

t('a station that answered and has not said its song when time is up says nothing to one who asks so; one that never answered still does not answer', function (done) {
  // Sound, and no title yet.
  station(function (asked, socket) {
    socket.write(Buffer.concat([head('HTTP/1.0 200 OK', ['Content-Type: audio/mpeg', 'icy-metaint: 32']), sound(16)]));
  }, function (slow, closeSlow) {
    readHere(slow.url + '/', function (late) {
      assert.strictEqual(late, '', 'it is there: it has only not said its song');
      readHere(slow.url + '/', function (strict) {
        assert.strictEqual(strict, null, 'to one who did not ask so, it did not answer in time');
        closeSlow();
        // Sent on to another address, which is slow to answer: a station behind several doors.
        station(function (asked, socket, count) {
          if (count === 1) socket.end(head('HTTP/1.1 302 Found', ['Location: /there']));
        }, function (moved, closeMoved) {
          readHere(moved.url + '/', function (sent) {
            assert.strictEqual(sent, '', 'one that sent the asker on has answered too');
            closeMoved();
            station(function () {}, function (silent, closeSilent) {
              readHere(silent.url + '/', function (none) {
                assert.strictEqual(none, null, 'one that never said a word has not');
                closeSilent();
                done();
              }, { timeoutMs: 150, late: '' });
            });
          }, { timeoutMs: 150, late: '' });
        });
      }, { timeoutMs: 150 });
    }, { timeoutMs: 150, late: '' });
  });
});

t('sound with the titles too far apart is not waited for', function (done) {
  station(function (asked, socket) {
    socket.write(Buffer.concat([head('HTTP/1.0 200 OK', ['icy-metaint: 9000000']), sound(64)]));
  }, function (seen, close) {
    readHere(seen.url + '/', function (title) {
      assert.strictEqual(title, null);
      close();
      done();
    });
  });
});

t('only web addresses are opened', function (done) {
  var left = 5;
  ['file:///etc/hosts', 'ftp://example.org/a', 'not an address', '', 'http://'].forEach(function (address) {
    readHere(address, function (title) {
      assert.strictEqual(title, null, address);
      if (!--left) done();
    });
  });
});

t('an address that cannot be read gives no title, and neither does a station that sends the asker on to one', function (done) {
  readHere('http://%ff@example.invalid/a', function (title) {
    assert.strictEqual(title, null);
    station(function (asked, socket) {
      socket.end(head('HTTP/1.0 302 Found', ['Location: http://%ff@elsewhere.invalid/live']));
    }, function (seen, close) {
      readHere(seen.url + '/live', function (moved) {
        assert.strictEqual(moved, null);
        close();
        done();
      });
    });
  });
});

t('a station of this machine is not asked, by its number or by a name that leads to it', function (done) {
  station(says("StreamTitle='A - B';"), function (seen, close) {
    song.readSong(seen.url + '/live', function (title) {
      assert.strictEqual(title, null);
      song.readSong(seen.url.replace('127.0.0.1', 'localhost') + '/live', function (named) {
        assert.strictEqual(named, null);
        assert.strictEqual(seen.open, 0, 'nobody knocked');
        close();
        done();
      });
    });
  });
});

t('the addresses of this machine and of a home network are known, in both kinds of number', function () {
  ['127.0.0.1', '127.8.9.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.1.1', '0.0.0.0', '100.64.0.1',
    '224.0.0.1', '255.255.255.255', '::1', '::', 'fe80::1', 'febf::1', 'fd00::1', 'fc00::1', 'ff02::1', '::ffff:127.0.0.1',
    '::ffff:7f00:1', '::ffff:192.168.1.1', '::FFFF:C0A8:0101', 'not an address', ''].forEach(function (address) {
    assert.strictEqual(song.isHome(address), true, address);
  });
  ['8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.1.1', '100.63.0.1', '100.128.0.1', '223.255.255.255', '2001:4860:4860::8888',
    '::ffff:8.8.8.8', '::ffff:808:808'].forEach(function (address) {
    assert.strictEqual(song.isHome(address), false, address);
  });
});

t('a station whose certificate comes from an authority this Node does not know is read all the same', function (done) {
  upstream({}, function (req, res) {
    assert.strictEqual(req.headers['icy-metadata'], '1');
    res.writeHead(200, { 'icy-metaint': '16', 'content-type': 'audio/mpeg' });
    res.write(Buffer.concat([sound(16), block("StreamTitle='Behind - A Lock';"), sound(16)]));
    return true;
  }, function (secure) {
    readHere('https://127.0.0.1:' + secure.port + '/live', function (title) {
      assert.strictEqual(title, 'Behind - A Lock');
      secure.close();
      done();
    });
  });
});

// ── The relay hands the title to the app ──

function withRelay(options, run) {
  options.port = 0;
  var relay = service.createRelay(options);
  relay.start(function (server) {
    run(server.address().port, function (done) { relay.stop(function () { done(); }); });
  });
}

function ask(port, path, headers, done) {
  http.request({ host: '127.0.0.1', port: port, method: 'GET', path: path, headers: headers, agent: false }, function (res) {
    var chunks = [];
    res.on('data', function (chunk) { chunks.push(chunk); });
    res.on('end', function () { done(res, Buffer.concat(chunks).toString('utf8')); });
  }).end();
}

t('the relay gives the title of a station as JSON', function (done) {
  station(says("StreamTitle='Darren Harper - Lattice';"), function (seen, close) {
    withRelay({ local: true }, function (port, end) {
      ask(port, '/song?url=' + encodeURIComponent(seen.url + '/ama-s?a=1&b=2'), {}, function (res, body) {
        assert.strictEqual(res.statusCode, 200);
        assert.deepEqual(JSON.parse(body), { title: 'Darren Harper - Lattice' });
        assert.strictEqual(res.headers['content-type'], 'application/json');
        assert.strictEqual(res.headers['access-control-allow-origin'], '*');
        assert.strictEqual(res.headers['cache-control'], 'no-store');
        assert.ok(/^GET \/ama-s\?a=1&b=2 /.test(seen.requests[0]), 'the whole address reaches the station');
        close();
        end(done);
      });
    });
  });
});

t('the relay says 502 for a station that cannot be asked, 400 for no web address', function (done) {
  station(function (asked, socket) { socket.end(head('HTTP/1.0 404 Not Found', [])); }, function (seen, close) {
    withRelay({ local: true }, function (port, end) {
      ask(port, '/song?url=' + encodeURIComponent(seen.url + '/'), {}, function (gone) {
        assert.strictEqual(gone.statusCode, 502);
        close();
        var paths = ['/song', '/song?url=', '/song?url=' + encodeURIComponent('file:///etc/hosts'), '/song?url=%E0%A4%A'];
        (function next() {
          var path = paths.shift();
          if (!path) { end(done); return; }
          ask(port, path, {}, function (res) {
            assert.strictEqual(res.statusCode, 400, path);
            next();
          });
        })();
      });
    });
  });
});

t('a web page cannot make the relay ask a station', function (done) {
  var asked = 0;
  withRelay({ readSong: function (address, answer) { asked++; answer('x'); } }, function (port, end) {
    ask(port, '/song?url=' + encodeURIComponent('http://example.org/a'), { origin: 'https://example.org' }, function (res) {
      assert.strictEqual(res.statusCode, 403);
      // A picture on a page names no Origin, but the page it is on.
      ask(port, '/song?url=' + encodeURIComponent('http://example.org/a'), { referer: 'https://example.org/page' }, function (pictured) {
        assert.strictEqual(pictured.statusCode, 403);
        assert.strictEqual(asked, 0);
        end(done);
      });
    });
  });
});

t('the relay does not ask a station of this machine, and an address it cannot read does not stop it', function (done) {
  station(says("StreamTitle='A - B';"), function (seen, close) {
    withRelay({}, function (port, end) {
      ask(port, '/song?url=' + encodeURIComponent(seen.url + '/admin?do=1'), {}, function (res) {
        assert.strictEqual(res.statusCode, 502);
        assert.strictEqual(seen.open, 0, 'nobody knocked');
        ask(port, '/song?url=' + encodeURIComponent('http://%ff@example.invalid/a'), {}, function (odd) {
          assert.strictEqual(odd.statusCode, 502);
          ask(port, '/ready', {}, function (still) {
            assert.strictEqual(still.statusCode, 200);
            close();
            end(done);
          });
        });
      });
    });
  });
});

t('the relay asks two stations at a time, no more', function (done) {
  var waiting = [];
  withRelay({ readSong: function (address, answer) { waiting.push(answer); } }, function (port, end) {
    var path = '/song?url=' + encodeURIComponent('http://example.org/a');
    var answers = [];
    function got(res) {
      answers.push(res.statusCode);
      if (answers.length < 3) return;
      assert.deepEqual(answers, [503, 200, 200]);
      ask(port, path, {}, function (later) {
        assert.strictEqual(later.statusCode, 200, 'and is free again afterwards');
        end(done);
      });
      setTimeout(function () { waiting[2]('again'); }, 20);
    }
    ask(port, path, {}, got);
    ask(port, path, {}, got);
    setTimeout(function () {
      assert.strictEqual(waiting.length, 2);
      ask(port, path, {}, function (third) {
        got(third);
        waiting[0]('one');
        waiting[1]('two');
      });
    }, 50);
  });
});
