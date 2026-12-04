// Startup file for running the Next.js website as a plain Node.js process on shared hosting.
// Creates its own HTTP server and listens on the port we give it via process.env.PORT.
//
// Also manually proxies any request under /svc/* to the internal API (API_PORT, default 4000),
// stripping the /svc prefix. On MilesWeb's shared-hosting account there is no subdomain, no
// .htaccess rule, and no mPanel config that routes /svc/* to the API by itself — without this,
// those requests fall through to Next.js, which 404s or (for an authenticated route) redirects to
// /sign-in. This used to be a hand-edit applied directly on the server and never committed, so a
// plain `git pull` silently reverted it (lost 4 Dec 2026, re-fixed here so it survives future
// deploys). See claude/deployment.md's "/svc path, not a subdomain" note for the full history.
'use strict';

const { createServer } = require('http');
const http = require('http');
const next = require('next');

const port = Number(process.env.PORT) || 3000;
const apiPort = Number(process.env.API_PORT) || 4000;
const app = next({ dev: false });
const handle = app.getRequestHandler();

function proxyToApi(req, res) {
  const upstreamPath = req.url.replace(/^\/svc/, '') || '/';
  const proxyReq = http.request(
    { host: '127.0.0.1', port: apiPort, path: upstreamPath, method: req.method, headers: req.headers },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );
  proxyReq.on('error', (err) => {
    console.error('API proxy error:', err);
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
    res.end('Bad gateway: could not reach the API');
  });
  req.pipe(proxyReq);
}

app
  .prepare()
  .then(() => {
    createServer((req, res) => {
      if (req.url === '/svc' || req.url.startsWith('/svc/')) return proxyToApi(req, res);
      return handle(req, res);
    }).listen(port, () => {
      console.log(`LifeSphere web listening on port ${port} (proxying /svc/* to 127.0.0.1:${apiPort})`);
    });
  })
  .catch((err) => {
    console.error('Failed to start LifeSphere web:', err);
    process.exit(1);
  });