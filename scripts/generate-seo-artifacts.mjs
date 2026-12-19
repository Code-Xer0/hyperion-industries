import { buildSync } from 'esbuild';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildStructuredData,
  DEFAULT_OG_IMAGE,
  SEO_REDIRECTS,
  SEO_ROUTE_BY_PATH,
  SEO_ROUTES,
  SITE_ORIGIN,
} from '../src/data/seoRoutes.js';
import {
  assertSafePublicProjection,
  buildPublicRetrievalManifest,
  renderGeneratedManifestModule,
  renderLlmsText,
} from './public-retrieval.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.resolve(scriptDir, '..');
const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const stripManagedHead = (html) => html
  .replace(/\s*<title>[\s\S]*?<\/title>/gi, '')
  .replace(/\s*<meta\s+(?:name|property)=["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'][^>]*>/gi, '')
  .replace(/\s*<link\s+rel=["']canonical["'][^>]*>/gi, '')
  .replace(/\s*<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

function newestCommitDate(rootDir, files) {
  const existing = files.filter((file) => fs.existsSync(path.resolve(rootDir, file)));
  if (!existing.length) return null;
  try {
    const output = execFileSync(
      'git',
      ['log', '-1', '--format=%cI', '--', ...existing],
      { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    return output ? output.slice(0, 10) : null;
  } catch {
    return null;
  }
}

function imageDimensions(rootDir, imagePath) {
  if (!imagePath?.startsWith('/')) return null;
  const file = path.join(rootDir, 'public', imagePath.slice(1));
  if (!fs.existsSync(file)) return null;
  const buffer = fs.readFileSync(file);
  if (buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (buffer.length >= 10 && buffer.toString('ascii', 0, 3) === 'GIF') {
    return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
  }
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) { offset += 1; continue; }
      const marker = buffer[offset + 1];
      if (marker === undefined || marker === 0xd9 || marker === 0xda) break;
      const length = buffer.readUInt16BE(offset + 2);
      if (length < 2) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
      }
      offset += length + 2;
    }
  }
  if (file.toLowerCase().endsWith('.svg')) {
    const svg = buffer.toString('utf8');
    const viewBox = svg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)["']/i);
    if (viewBox?.[1] && viewBox[2]) return { width: Number(viewBox[1]), height: Number(viewBox[2]) };
  }
  return null;
}

function metadataFor(route, rootDir) {
  const image = new URL(route.ogImage || DEFAULT_OG_IMAGE, SITE_ORIGIN).href;
  const dimensions = imageDimensions(rootDir, route.ogImage || DEFAULT_OG_IMAGE);
  const robots = route.indexable
    ? 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
    : 'noindex,follow';
  const schema = JSON.stringify(buildStructuredData({ ...route, ogImageWidth: dimensions?.width, ogImageHeight: dimensions?.height })).replaceAll('</script', '<\\/script');

  return `
    <title>${escapeHtml(route.title)}</title>
    <meta name="description" content="${escapeHtml(route.description)}" />
    <meta name="robots" content="${robots}" />
    <link rel="canonical" href="${escapeHtml(route.canonical)}" />
    <meta property="og:site_name" content="Hyperion Industries" />
    <meta property="og:title" content="${escapeHtml(route.title)}" />
    <meta property="og:description" content="${escapeHtml(route.description)}" />
    <meta property="og:type" content="${route.schemaType === 'ProfilePage' ? 'profile' : 'website'}" />
    <meta property="og:url" content="${escapeHtml(route.canonical)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:image:alt" content="${escapeHtml(`${route.title} — Hyperion Industries`)}" />
    ${dimensions ? `<meta property="og:image:width" content="${dimensions.width}" />\n    <meta property="og:image:height" content="${dimensions.height}" />` : ''}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(route.title)}" />
    <meta name="twitter:description" content="${escapeHtml(route.description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <script type="application/ld+json">${schema}</script>
    <style id="seo-route-shell">.seo-route-fallback{max-width:72rem;margin:0 auto;padding:6rem 1.5rem;color:#f4f0e8;background:#07080a;font:16px/1.6 system-ui,sans-serif}.seo-route-fallback a{color:#ffc72c}.seo-route-fallback__status{font:700 12px/1.4 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#ffc72c}</style>`;
}

// Use the React component as the single source of the initial homepage.
function renderHomepage(rootDir) {
  const build = buildSync({
    stdin: {
      contents: `
        import { renderToStaticMarkup } from 'react-dom/server';
        import { StaticRouter } from 'react-router-dom';
        import HomePage from './src/pages/HomePage.jsx';
        process.stdout.write(renderToStaticMarkup(
          <StaticRouter location="/"><div className="hi-city district-gate city-home"><HomePage /></div></StaticRouter>
        ));
      `,
      resolveDir: rootDir,
      loader: 'jsx',
    },
    jsx: 'automatic',
    bundle: true,
    platform: 'node',
    packages: 'external',
    format: 'cjs',
    write: false,
  });
  const html = execFileSync(process.execPath, ['--input-type=commonjs', '-'], {
    cwd: rootDir, input: build.outputFiles[0].contents, encoding: 'utf8',
  });
  return '<div id="root">' + html + '</div>';
}

function fallbackFor(route) {
  const links = route.relatedPaths
    .map((relatedPath) => SEO_ROUTE_BY_PATH.get(relatedPath))
    .filter(Boolean)
    .map((related) => `<li><a href="${escapeHtml(related.path)}">${escapeHtml(related.title.replace(/\s*\|.*$/, ''))}</a></li>`)
    .join('');
  return `<div id="root"><main class="seo-route-fallback"><p class="seo-route-fallback__status">${escapeHtml(route.maturity)}</p><h1>${escapeHtml(route.title.replace(/\s*\|.*$/, ''))}</h1><p>${escapeHtml(route.summary)}</p>${links ? `<nav aria-label="Related Hyperion routes"><ul>${links}</ul></nav>` : ''}<p><a href="/contact">Discuss a limited scoped request</a></p></main></div>`;
}

function renderRouteShell(baseHtml, route, rootDir, outDir) {
  const home = route.path === '/';
  const preload = home ? fs.readdirSync(path.join(outDir, 'assets'))
    .filter(file => /^(orbitron|montserrat|space-grotesk)-latin-wght-normal-.*\.woff2$/.test(file))
    .map(file => `<link rel="preload" href="/assets/${file}" as="font" type="font/woff2" crossorigin />`).join('') : '';
  const clean = stripManagedHead(baseHtml).replace('</head>', preload + '</head>');
  return clean
    .replace('</head>', `${metadataFor(route, rootDir)}\n  </head>`)
    .replace('<div id="root"></div>', home ? renderHomepage(rootDir) : fallbackFor(route));
}

function writeSitemap(rootDir, outDir) {
  const entries = SEO_ROUTES.filter((route) => route.indexable).map((route) => {
    const lastmod = newestCommitDate(rootDir, route.sourceFiles || []);
    const ownedImage = route.ogImage && route.ogImage !== DEFAULT_OG_IMAGE
      ? new URL(route.ogImage, SITE_ORIGIN).href
      : null;
    return `  <url>\n    <loc>${escapeHtml(route.canonical)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}${ownedImage ? `\n    <image:image>\n      <image:loc>${escapeHtml(ownedImage)}</image:loc>\n    </image:image>` : ''}\n  </url>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), xml);
}

function writeRedirects(rootDir, outDir) {
  const aliasLines = [...SEO_REDIRECTS].map(([from, to]) => `${from} ${to} 301`);
  const rewriteLines = SEO_ROUTES
    .filter((route) => !route.staticArtifact)
    .map((route) => route.path === '/' ? '/ /index.html 200' : `${route.path} ${route.path}/index.html 200`);
  fs.writeFileSync(path.join(outDir, '_redirects'), `${[...aliasLines, ...rewriteLines].join('\n')}\n`);
  const manifest = assertSafePublicProjection(buildPublicRetrievalManifest({ rootDir }));
  const publicJson = `${JSON.stringify(manifest, null, 2)}\n`;
  fs.writeFileSync(path.join(outDir, 'seo-route-manifest.json'), publicJson);
  fs.writeFileSync(path.join(outDir, 'public-retrieval-manifest.json'), publicJson);
  fs.writeFileSync(path.join(outDir, 'llms.txt'), renderLlmsText(manifest));
  const generatedWorkerPath = path.join(rootDir, 'workers', 'public-mcp', 'src', 'generated', 'public-retrieval.generated.ts');
  fs.mkdirSync(path.dirname(generatedWorkerPath), { recursive: true });
  fs.writeFileSync(generatedWorkerPath, renderGeneratedManifestModule(manifest));
}

function writeNotFound(outDir) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Route Not Found | Hyperion Industries</title><meta name="description" content="The requested public Hyperion route does not exist."><meta name="robots" content="noindex,nofollow"><style>body{margin:0;display:grid;min-height:100vh;place-items:center;background:#07080a;color:#f4f0e8;font:16px/1.6 system-ui,sans-serif}main{max-width:42rem;padding:2rem}a{color:#ffc72c}</style></head><body><main><p>PUBLIC ROUTE / 404</p><h1>That route is not in the public city.</h1><p>The address may be stale, private, or outside the approved public topology.</p><p><a href="/">Return to Hyperion Industries</a></p></main></body></html>\n`;
  fs.writeFileSync(path.join(outDir, '404.html'), html);
}

export function generateSeoArtifacts({ rootDir = defaultRoot, outDir = path.join(rootDir, 'dist') } = {}) {
  const basePath = path.join(outDir, 'index.html');
  if (!fs.existsSync(basePath)) throw new Error(`Missing Vite output: ${basePath}`);
  const baseHtml = fs.readFileSync(basePath, 'utf8');

  for (const route of SEO_ROUTES) {
    if (route.staticArtifact) continue;
    const destination = route.path === '/'
      ? basePath
      : path.join(outDir, route.path.slice(1), 'index.html');
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, renderRouteShell(baseHtml, route, rootDir, outDir));
  }

  writeSitemap(rootDir, outDir);
  writeRedirects(rootDir, outDir);
  writeNotFound(outDir);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateSeoArtifacts();
}
