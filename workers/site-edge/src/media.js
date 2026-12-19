// Only compiled public paths in the release index resolve to objects. R2 keys
// include the content hash so a Worker rollback also restores the prior films.
export async function serveMedia(request, entry, bucket) {
  const headers = new Headers({
    'accept-ranges': 'bytes',
    'content-type': entry.type,
    etag: '"' + entry.hash + '"',
    'cache-control': 'public, max-age=3600, must-revalidate',
    'x-content-type-options': 'nosniff',
  });
  if (request.headers.get('if-none-match') === headers.get('etag'))
    return new Response(null, { status: 304, headers });
  let range;
  const raw = request.headers.get('range');
  const validator = request.headers.get('if-range');
  if (raw && (!validator || validator === headers.get('etag'))) {
    const parts = /^bytes=(\d*)-(\d*)$/.exec(raw);
    const start = parts?.[1] ? Number(parts[1]) : Math.max(0, entry.size - Number(parts?.[2]));
    const end = parts?.[1] && parts[2] ? Math.min(entry.size - 1, Number(parts[2])) : entry.size - 1;
    if (!parts || !Number.isSafeInteger(start) || start > end || start >= entry.size) {
      headers.set('content-range', 'bytes */' + entry.size);
      return new Response(null, { status: 416, headers });
    }
    headers.set('content-range', 'bytes ' + start + '-' + end + '/' + entry.size);
    range = { offset: start, length: end - start + 1 };
  }
  const object =
    request.method === 'HEAD'
      ? await bucket.head(entry.key)
      : await bucket.get(entry.key, range ? { range } : {});
  if (!object || object.size !== entry.size)
    return new Response(null, { status: 503, headers: { 'cache-control': 'no-store' } });
  headers.set('content-length', String(range?.length ?? entry.size));
  return new Response(request.method === 'HEAD' ? null : object.body, { headers, status: range ? 206 : 200 });
}

let catalog;
export async function releaseOrigin(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/_media.json') return new Response(null, { status: 404 });
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
  if (/\.(mp4|webm|mp3|ogg|wav|mov)$/i.test(url.pathname)) {
    catalog ??= await (await env.ASSETS.fetch(new URL('/_media.json', url))).json();
    let path;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      return new Response(null, { status: 400 });
    }
    if (Object.hasOwn(catalog, path)) return serveMedia(request, catalog[path], env.MEDIA);
  }
  return env.ASSETS.fetch(request);
}
