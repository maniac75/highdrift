// Stands in for Apple: an https server with its own authority, serving bytes by range.
var https = require('https');
var fs = require('fs');
var os = require('os');
var path = require('path');
var execFileSync = require('child_process').execFileSync;

function certificate() {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'upstream-'));
  function file(name) { return path.join(dir, name); }
  function openssl(args) { execFileSync('openssl', args, { stdio: 'ignore' }); }
  fs.writeFileSync(file('san'), 'subjectAltName=IP:127.0.0.1\n');
  openssl(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=Test Root',
    '-keyout', file('ca.key'), '-out', file('ca.pem')]);
  openssl(['req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=127.0.0.1',
    '-keyout', file('key.pem'), '-out', file('csr.pem')]);
  openssl(['x509', '-req', '-days', '2', '-in', file('csr.pem'), '-CA', file('ca.pem'), '-CAkey', file('ca.key'),
    '-set_serial', '2', '-extfile', file('san'), '-out', file('cert.pem')]);
  var made = {
    ca: fs.readFileSync(file('ca.pem'), 'utf8'),
    key: fs.readFileSync(file('key.pem')),
    cert: fs.readFileSync(file('cert.pem'))
  };
  fs.readdirSync(dir).forEach(function (name) { fs.unlinkSync(file(name)); });
  fs.rmdirSync(dir);
  return made;
}

var made = null;

// files: path -> Buffer. intercept(req, res, count) may answer instead and return true.
module.exports = function upstream(files, intercept, ready) {
  made = made || certificate();
  var sockets = [];
  var seen = { requests: [], connections: 0, ca: made.ca, port: 0 };
  var server = https.createServer({ key: made.key, cert: made.cert }, function (req, res) {
    seen.requests.push({ method: req.method, url: req.url, range: req.headers.range });
    if (intercept && intercept(req, res, seen.requests.length)) return;
    var file = files[req.url];
    if (!file) { res.writeHead(404); res.end(); return; }
    var range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (!range) {
      res.writeHead(200, { 'content-length': file.length });
      res.end(file);
      return;
    }
    var from = Number(range[1]);
    var to = Math.min(range[2] ? Number(range[2]) : file.length - 1, file.length - 1);
    res.writeHead(206, {
      'content-length': to - from + 1,
      'content-range': 'bytes ' + from + '-' + to + '/' + file.length
    });
    res.end(file.slice(from, to + 1));
  });
  server.on('secureConnection', function (socket) {
    seen.connections++;
    sockets.push(socket);
    socket.on('error', function () {});
  });
  seen.close = function () {
    sockets.forEach(function (socket) { socket.destroy(); });
    server.close();
  };
  server.listen(0, '127.0.0.1', function () {
    seen.port = server.address().port;
    ready(seen);
  });
};
