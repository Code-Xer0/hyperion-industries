import { createGzip } from 'node:zlib';
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import edge from '../workers/site-edge/src/index.js';

const release = readFileSync('.release/current', 'utf8').trim();
const root = resolve(release, 'site');
const media = JSON.parse(readFileSync(resolve(root, '_media.json'), 'utf8'));
const files = new Map(Object.values(media).map((entry) => [entry.key, resolve(release, 'media', entry.hash)]));
const mime = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  xml: 'application/xml',
  json: 'application/json',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  txt: 'text/plain',
  ico: 'image/x-icon',
  pdf: 'application/pdf',
  webmanifest: 'application/manifest+json',
};
const stream = (path, range) =>
  Readable.toWeb(
    createReadStream(path, range && { start: range.offset, end: range.offset + range.length - 1 }),
  );
const env = {
  ASSETS: {
    async fetch(input) {
      const url = new URL(input.url || input);
      const path = resolve(root, decodeURIComponent(url.pathname).slice(1));
      const stat = path.startsWith(root + sep) && statSync(path, { throwIfNoEntry: false });
      if (!stat || !stat.isFile() || url.pathname.includes('/.')) return new Response(null, { status: 404 });
      return new Response(input.method === 'HEAD' ? null : stream(path), {
        headers: {
          'content-length': stat.size,
          'content-type': mime[path.split('.').pop().toLowerCase()] || 'application/octet-stream',
        },
      });
    },
  },
  MEDIA: {
    async head(key) {
      return { size: statSync(files.get(key)).size };
    },
    async get(key, { range }) {
      return { ...(await this.head(key)), body: stream(files.get(key), range) };
    },
  },
};
const port = Number(process.env.PORT || 4173);
createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res
        .writeHead(503, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: { message: 'This local preview does not submit data.' } }));
      return;
    }
    const url = new URL('http://127.0.0.1:' + port + req.url);
    if (url.hostname !== '127.0.0.1') throw Error('Invalid hostname');
    const response = await edge.fetch(new Request(url, { headers: req.headers, method: req.method }), env);
    const headers = Object.fromEntries(response.headers);
    const compress = response.body && /^(text|application\/(json|xml|javascript))/.test(headers['content-type'])
      && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (compress) {
      headers['content-encoding'] = 'gzip';
      headers.vary = 'Accept-Encoding';
      delete headers['content-length'];
    }
    res.writeHead(response.status, headers);
    if (!response.body) return res.end();
    const body = Readable.fromWeb(response.body);
    res.on('close', () => body.destroy());
    body.on('error', () => res.destroy());
    if (compress) body.pipe(createGzip()).pipe(res);
    else body.pipe(res);
  } catch (e) {
    console.error(e.message);
    res.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Hyperion release ' + release + ' on http://127.0.0.1:' + port));
