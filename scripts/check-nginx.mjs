#!/usr/bin/env node
// Runs the real nginx.conf in the pinned runtime image against a small
// fixture docroot and checks the routes that decide what a crawler sees.
//
// Why it exists: `location / { try_files ... /index.html }` answers every
// unknown path with the SPA shell and HTTP 200, so /sitemap.xml and
// /robots.txt were soft 404s (an HTML page where a crawler expects a file).
// A config read by eye cannot prove that; the server has to answer.
//
// /llms.txt is the real generator's output (scripts/build-llms-txt.mjs run
// into the fixture), so this also proves the build writes a file nginx serves
// as UTF-8 text.
//
// Needs docker. The image is the one the Dockerfile ships, read from it, so
// this cannot test a different nginx than production runs.
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

// Any registry prefix: the image moved from nginxinc/ to nginx/ once already.
const image = /^FROM (\S*nginx-unprivileged\S*)/m.exec(
  readFileSync(join(root, 'Dockerfile'), 'utf8'),
)?.[1];
if (!image) {
  console.error('Could not read the nginx runtime image from the Dockerfile.');
  process.exit(1);
}

const SHELL = '<!doctype html><title>shell</title>';
const LLMS_FIRST_LINE = '# MCTL design system (ui.mctl.ai)';
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
// nginx-unprivileged runs as uid 101 and docker cp keeps the local owner,
// so everything copied in must be world-readable.
const opened = (p) => {
  chmodSync(p, statSync(p).isDirectory() ? 0o755 : 0o644);
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) opened(join(p, f));
};

// [path, expected status, exact content-type or null, check(body, headers)]
const cases = [
  ['/', 200, 'text/html', (b) => b === SHELL],
  ['/iframe.html', 200, 'text/html', (b) => b.includes('frame')],
  ['/some/client/route', 200, 'text/html', (b) => b === SHELL],
  ['/robots.txt', 200, 'text/plain', (b) => /^User-agent: \*\nDisallow: \/iframe\.html\n$/.test(b)],
  ['/llms.txt', 200, 'text/plain; charset=utf-8', (b) => b === llms],
  ['/index.md', 404, null, (b) => !b.includes('<title>shell')],
  ['/x.md', 404, null, (b) => !b.includes('<title>shell')],
  ['/docs/getting-started.md', 404, null, (b) => !b.includes('<title>shell')],
  ['/llms-full.txt', 404, null, (b) => !b.includes('<title>shell')],
  ['/missing.webmanifest', 404, null, (b) => !b.includes('<title>shell')],
  ['/missing.js.map', 404, null, (b) => !b.includes('<title>shell')],
  ['/sitemap.xml', 404, null, (b) => !b.includes('<title>shell')],
  ['/sitemap.txt', 404, null, (b) => !b.includes('<title>shell')],
  ['/favicon.ico', 404, null, (b) => !b.includes('<title>shell')],
  ['/does-not-exist.txt', 404, null, (b) => !b.includes('<title>shell')],
  ['/missing/page.html', 404, null, (b) => !b.includes('<title>shell')],
  ['/missing.js', 404, null, (b) => !b.includes('<title>shell')],
  // Any extension, not an allowlist of them.
  ['/missing.pdf', 404, null, (b) => !b.includes('<title>shell')],
  ['/x.foo', 404, null, (b) => !b.includes('<title>shell')],
  // A dot in a directory is not an extension: still a client route.
  ['/v1.2/some/route', 200, 'text/html', (b) => b === SHELL],
  ['/mctl.css', 200, 'text/css', () => true],
  ['/0.1.0/mctl.css', 200, 'text/css', () => true],
  // Font licences under a version keep the versioned rule (CORS, immutable):
  // that regex must stay above the catch-all for extensions.
  [
    '/0.1.0/syne-OFL.txt',
    200,
    'text/plain',
    (b, h) =>
      b === 'licence' &&
      h.get('access-control-allow-origin') === '*' &&
      /\bimmutable\b/.test(h.get('cache-control') ?? ''),
  ],
  ['/favicon.svg', 200, 'image/svg+xml', () => true],
  ['/brand/mark.svg', 200, 'image/svg+xml', () => true],
  ['/index.json', 200, 'application/json', () => true],
  ['/healthz', 200, 'text/plain', () => true],
];

let failures = 0;
let dir;
// The generated file, compared byte for byte with what nginx serves.
let llms;
// The ID docker create returned, so cleanup only ever removes the container
// this run made, never one left behind under a similar name.
let id;
try {
  // Fixture docroot. Inside the try, so a generator failure still removes it.
  dir = mkdtempSync(join(tmpdir(), 'check-nginx-'));
  const docroot = join(dir, 'html');
  mkdirSync(join(docroot, '0.1.0'), { recursive: true });
  mkdirSync(join(docroot, 'brand'));
  writeFileSync(join(docroot, 'index.html'), SHELL);
  writeFileSync(join(docroot, 'iframe.html'), '<!doctype html><title>frame</title>');
  writeFileSync(join(docroot, 'mctl.css'), 'a{}');
  writeFileSync(join(docroot, '0.1.0', 'mctl.css'), 'a{}');
  writeFileSync(join(docroot, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  writeFileSync(join(docroot, 'brand', 'mark.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  writeFileSync(join(docroot, 'index.json'), '{}');
  writeFileSync(join(docroot, '0.1.0', 'syne-OFL.txt'), 'licence');
  execFileSync(process.execPath, [join(root, 'scripts', 'build-llms-txt.mjs'), docroot], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  llms = readFileSync(join(docroot, 'llms.txt'), 'utf8');
  // The generator must refuse an index.json that is not a file: it would
  // advertise a Storybook index nginx cannot serve.
  const bad = join(dir, 'bad');
  mkdirSync(join(bad, 'index.json'), { recursive: true });
  // Refused means the generator ran and exited 1 with its own message, not
  // that the process could not be started at all.
  let refused = false;
  try {
    execFileSync(process.execPath, [join(root, 'scripts', 'build-llms-txt.mjs'), bad], {
      stdio: ['ignore', 'ignore', 'pipe'],
      encoding: 'utf8',
    });
  } catch (e) {
    refused = e.status === 1 && /index\.json is missing/.test(e.stderr ?? '');
    if (!refused) throw e;
  }
  if (!refused || readdirSync(bad).includes('llms.txt')) {
    throw new Error('build-llms-txt accepted a directory named index.json');
  }
  rmSync(bad, { recursive: true, force: true });
  if (llms.split('\n')[0] !== LLMS_FIRST_LINE)
    throw new Error('llms.txt has an unexpected first line');
  chmodSync(dir, 0o755);
  opened(docroot);

  // docker cp, not bind mounts: a bind mount only works when the docker host
  // shares the path, and macOS temp dirs (/var/folders) are not shared with
  // Docker Desktop or colima, which served an empty docroot there. cp works
  // against any docker host. The files land where the Dockerfile puts them.
  id = docker('create', '-p', '127.0.0.1::8080', image);
  const snippets = join(dir, 'snippets');
  mkdirSync(snippets);
  writeFileSync(
    join(snippets, 'security-headers.conf'),
    readFileSync(join(root, 'security-headers.conf')),
  );
  opened(snippets);
  docker('cp', join(root, 'nginx.conf'), `${id}:/etc/nginx/conf.d/default.conf`);
  docker('cp', snippets, `${id}:/etc/nginx/`);
  docker('cp', `${docroot}/.`, `${id}:/usr/share/nginx/html`);
  docker('start', id);
  // The published port can be unreadable for a moment after `run -d`, and an
  // empty answer turns into http://127.0.0.1:/ (port 80). Poll for a number.
  let port = '';
  let up = false;
  let lastErr;
  for (let i = 0; i < 100 && !up; i++) {
    if (!/^\d+$/.test(port)) {
      port = docker('port', id, '8080/tcp').split('\n')[0].split(':').pop();
    }
    if (/^\d+$/.test(port)) {
      try {
        up = (await fetch(`http://127.0.0.1:${port}/healthz`)).ok;
      } catch (e) {
        lastErr = e; // mapping can be up before nginx accepts
      }
    }
    if (!up) await new Promise((r) => setTimeout(r, 200));
  }
  if (!up) {
    console.error(docker('logs', id), String(lastErr?.cause ?? lastErr ?? 'no port'));
    throw new Error('nginx did not come up (config rejected?)');
  }

  for (const [path, status, type, body] of cases) {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { redirect: 'manual' });
    const text = await res.text();
    const ct = res.headers.get('content-type') ?? '';
    // The whole header, not a prefix: a prefix would pass a wrong charset.
    const ok = res.status === status && (type === null || ct === type) && body(text, res.headers);
    if (!ok) failures++;
    console.log(
      `${ok ? 'ok  ' : 'FAIL'} ${path} -> ${res.status} ${ct || '-'} (want ${status}${type ? ' ' + type : ''})`,
    );
  }
} finally {
  if (id) {
    try {
      docker('rm', '-f', id);
    } catch {
      // already gone
    }
  }
  if (dir) rmSync(dir, { recursive: true, force: true });
}

if (failures) {
  console.error(`\n${failures} route check(s) failed.`);
  process.exit(1);
}
console.log('\nAll nginx route checks passed.');
