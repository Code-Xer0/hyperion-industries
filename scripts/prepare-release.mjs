import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

// Never reuse a directory from an earlier build. A deleted page must stay deleted.
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((item) => item.isFile())
  .map((item) => join(item.parentPath, item.name).slice(5).replaceAll('\\', '/'))
  .sort();
if (!files.includes('index.html') || !files.includes('404.html')) throw Error('Build the site first.');
const bucket = 'hyperion-industries-media';
const release = '.release/' + Date.now();
const index = {};
for (const name of files) {
  const file = join('dist', name);
  const size = statSync(file).size;
  if (/\.(mp4|webm|mp3|ogg|wav|mov)$/i.test(name) || size > 24 * 1024 * 1024) {
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
    const extension = name.split('.').pop().toLowerCase();
    const type = {
      mp4: 'video/mp4',
      webm: 'video/webm',
      mp3: 'audio/mpeg',
      ogg: 'audio/ogg',
      wav: 'audio/wav',
      mov: 'video/quicktime',
    }[extension];
    if (!type) throw Error('Unclassified large asset ' + name);
    mkdirSync(join(release, 'media'), { recursive: true });
    const object = join(release, 'media', hash);
    if (!existsSync(object)) linkSync(file, object);
    index['/' + name] = { key: 'sha256/' + hash + '.' + extension, type, size, hash };
  } else {
    const target = join(release, 'site', name);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
  }
}
const mapping = JSON.stringify(index);
writeFileSync(join(release, 'site', '_media.json'), mapping);
const original = readFileSync('workers/site-edge/wrangler.toml', 'utf8');
const config =
  original.replace('main = "src/index.js"', 'main = "../../workers/site-edge/src/index.js"') +
  '\nkeep_vars = true\n[assets]\ndirectory = "./site"\nbinding = "ASSETS"\nhtml_handling = "none"\nrun_worker_first = true\n' +
  '\n[[r2_buckets]]\nbinding = "MEDIA"\nbucket_name = "' +
  bucket +
  '"\n';
writeFileSync(
  join(release, 'wrangler.toml'),
  config
    .replace('\nkeep_vars = true', '')
    .replace('workers_dev = false', 'workers_dev = false\nkeep_vars = true'),
);
console.log(release, files.length, 'public artifacts,', Object.keys(index).length, 'media objects');
if (process.argv.includes('--upload')) {
  for (const [path, asset] of Object.entries(index)) {
    const file = join(release, 'media', asset.hash);
    if (!existsSync(file)) throw Error('Build changed during release');
    const command = spawnSync(
      'wrangler',
      [
        'r2',
        'object',
        'put',
        bucket + '/' + asset.key,
        '--remote',
        '--file',
        file,
        '--content-type',
        asset.type,
      ],
      { stdio: 'inherit' },
    );
    if (command.status !== 0)
      throw Error('Upload stopped at ' + path + '. Previous deployment remains active.');
  }
}
writeFileSync('.release/current', release);
