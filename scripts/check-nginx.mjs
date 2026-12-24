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
  cpSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// Escapes every regular-expression metacharacter, backslash included.
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pub = join(root, 'apps/storybook/public');
const generator = join(root, 'scripts', 'build-llms-txt.mjs');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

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
// No symlink can reach this: public/ is refused below if it holds one, and
// the fixture adds none.
const opened = (p) => {
  const dirEntry = statSync(p).isDirectory();
  chmodSync(p, dirEntry ? 0o755 : 0o644);
  if (dirEntry) for (const f of readdirSync(p)) opened(join(p, f));
};

// The first symlink at or under dir (dir itself included), or null. check:nginx refuses to copy, chmod or
// write into a tree that has one, so no file outside it can be read or
// changed through a link; build-llms-txt.mjs applies the same rule.
const firstSymlink = (d) => {
  if (lstatSync(d).isSymbolicLink()) return d;
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isSymbolicLink()) return p;
    if (e.isDirectory()) {
      const found = firstSymlink(p);
      if (found) return found;
    }
  }
  return null;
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
  // The menu script is vendored like the sheet, so it gets the same rule.
  [
    `/${version}/apps-menu.js`,
    200,
    'application/javascript',
    (b, h) =>
      b.includes('mxAppsMenu') &&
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
// Holds the symlink test's target, outside every copied tree.
let outside;
try {
  // Before anything is copied, chmodded or written: no symlinks in public/.
  const link = firstSymlink(pub);
  if (link) {
    throw new Error(`${link} is a symlink; apps/storybook/public must hold only real files`);
  }

  // Fixture docroot: the real public/ (the generator checks that every file it
  // links is in the directory nginx serves), plus small stand-ins for what
  // the Storybook build adds. Inside the try, so a failure still removes it.
  dir = mkdtempSync(join(tmpdir(), 'check-nginx-'));
  const docroot = join(dir, 'html');
  cpSync(pub, docroot, { recursive: true });
  mkdirSync(join(docroot, '0.1.0'), { recursive: true });
  writeFileSync(join(docroot, 'index.html'), SHELL);
  writeFileSync(join(docroot, 'iframe.html'), '<!doctype html><title>frame</title>');
  writeFileSync(join(docroot, '0.1.0', 'mctl.css'), 'a{}');
  writeFileSync(join(docroot, 'brand', 'mark.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  // Served as a plain file (route check below); llms.txt no longer links it.
  writeFileSync(join(docroot, 'index.json'), '{}');
  writeFileSync(join(docroot, '0.1.0', 'syne-OFL.txt'), 'licence');
  execFileSync(process.execPath, [generator, docroot], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  llms = readFileSync(join(docroot, 'llms.txt'), 'utf8');

  // The generator must refuse, with its own reason, an output or a source
  // that would make the guide name something nginx does not serve. Each case
  // gets fresh copies of the good docroot (out) and public/ (pub) to break.
  const refusals = [
    [
      'index.html is only whitespace in the output',
      ({ out }) => writeFileSync(join(out, 'index.html'), ' \n\t'),
      /index\.html is not a non-empty regular file/,
    ],
    [
      'a linked sheet is only whitespace in the output',
      ({ out }) => writeFileSync(join(out, 'global.css'), '\n  \n'),
      /not non-empty regular files in .*: global\.css/,
    ],
    [
      'index.html is empty in the output',
      ({ out }) => writeFileSync(join(out, 'index.html'), ''),
      /index\.html is not a non-empty regular file/,
    ],
    [
      'a linked sheet is empty in the output',
      ({ out }) => writeFileSync(join(out, version, 'global.css'), ''),
      /not non-empty regular files in .*global\.css/,
    ],
    [
      'index.html missing from the output',
      ({ out }) => rmSync(join(out, 'index.html')),
      /index\.html is not a non-empty regular file/,
    ],
    [
      'the served versioned mctl.css is only whitespace',
      ({ out }) => writeFileSync(join(out, version, 'mctl.css'), ' \n'),
      /not non-empty regular files in .*mctl\.css/,
    ],
    [
      'the served versioned mctl.css has no font variables',
      ({ out }) => writeFileSync(join(out, version, 'mctl.css'), ':root{--x:1}'),
      /no --font-\* variables in .*mctl\.css/,
    ],
    [
      'global.css missing from the version',
      ({ pub: p }) => rmSync(join(p, version, 'global.css')),
      new RegExp(`global\\.css is required in ${escapeRegExp(version)}/`),
    ],
    [
      'mctl.css missing from the unversioned sheets',
      ({ pub: p }) => rmSync(join(p, 'mctl.css')),
      /mctl\.css is required in the unversioned sheets/,
    ],
    [
      'a versioned sheet missing from the output',
      ({ out }) => rmSync(join(out, version, 'site.css')),
      new RegExp(`not non-empty regular files in .*${escapeRegExp(version)}/site\\.css`),
    ],
    [
      'a font missing from the output',
      ({ out }) => rmSync(join(out, version, 'syne-latin-wght-normal.woff2')),
      /not non-empty regular files in .*syne-latin-wght-normal\.woff2/,
    ],
    [
      'a sheet that is a directory in the output',
      ({ out }) => {
        rmSync(join(out, version, 'prose.css'));
        mkdirSync(join(out, version, 'prose.css'));
      },
      /not non-empty regular files in .*prose\.css/,
    ],
    [
      'an unversioned sheet missing from the output',
      ({ out }) => rmSync(join(out, 'global.css')),
      /not non-empty regular files in .*: global\.css/,
    ],
  ];
  for (const [what, mutate, reason] of refusals) {
    const out = mkdtempSync(join(dir, 'out-'));
    const caseDir = mkdtempSync(join(dir, 'pub-'));
    cpSync(docroot, out, { recursive: true });
    rmSync(join(out, 'llms.txt'));
    cpSync(pub, caseDir, { recursive: true });
    mutate({ out, pub: caseDir });
    // Refused means the generator ran and exited 1 with this reason, not that
    // the process could not be started or failed for another reason.
    let stderr = '';
    let status = 0;
    try {
      execFileSync(process.execPath, [generator, out, `--public=${caseDir}`], {
        stdio: ['ignore', 'ignore', 'pipe'],
        encoding: 'utf8',
      });
    } catch (e) {
      if (typeof e.status !== 'number') throw e;
      ({ status, stderr } = e);
    }
    const ok = status === 1 && reason.test(stderr) && !readdirSync(out).includes('llms.txt');
    if (!ok) failures++;
    console.log(
      `${ok ? 'ok  ' : 'FAIL'} generator refuses: ${what}${ok ? '' : ` (exit ${status}: ${stderr.trim()})`}`,
    );
    rmSync(out, { recursive: true, force: true });
    rmSync(caseDir, { recursive: true, force: true });
  }

  // Links are URL-encoded per path segment: a brand file named logo#dark.svg
  // must be linked as logo%23dark.svg, not as /brand/logo plus a fragment.
  {
    const out = mkdtempSync(join(dir, 'out-'));
    const caseDir = mkdtempSync(join(dir, 'pub-'));
    cpSync(docroot, out, { recursive: true });
    rmSync(join(out, 'llms.txt'));
    cpSync(pub, caseDir, { recursive: true });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    writeFileSync(join(caseDir, 'brand', 'logo#dark.svg'), svg);
    writeFileSync(join(out, 'brand', 'logo#dark.svg'), svg);
    execFileSync(process.execPath, [generator, out, `--public=${caseDir}`], {
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const text = readFileSync(join(out, 'llms.txt'), 'utf8');
    const ok = text.includes('/brand/logo%23dark.svg\n') && !text.includes('logo#dark');
    if (!ok) failures++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} generator encodes logo#dark.svg as logo%23dark.svg`);
    rmSync(out, { recursive: true, force: true });
    rmSync(caseDir, { recursive: true, force: true });
  }
  // A symlink in the public dir or in the build output makes both this
  // check's scan and the generator refuse, and the link's target (a 0600
  // file outside both trees) is neither read into the output nor changed.
  {
    outside = mkdtempSync(join(tmpdir(), 'check-nginx-outside-'));
    const target = join(outside, 'secret.svg');
    const body = '<svg xmlns="http://www.w3.org/2000/svg"><!-- secret --></svg>';
    writeFileSync(target, body);
    chmodSync(target, 0o600);
    for (const where of ['public', 'output']) {
      const out = mkdtempSync(join(dir, 'out-'));
      const caseDir = mkdtempSync(join(dir, 'pub-'));
      cpSync(docroot, out, { recursive: true });
      rmSync(join(out, 'llms.txt'));
      cpSync(pub, caseDir, { recursive: true });
      const linkPath = join(where === 'public' ? caseDir : out, 'brand', 'link.svg');
      symlinkSync(target, linkPath);
      let stderr = '';
      let status = 0;
      try {
        execFileSync(process.execPath, [generator, out, `--public=${caseDir}`], {
          stdio: ['ignore', 'ignore', 'pipe'],
          encoding: 'utf8',
        });
      } catch (e) {
        if (typeof e.status !== 'number') throw e;
        ({ status, stderr } = e);
      }
      const ok =
        firstSymlink(where === 'public' ? caseDir : out) === linkPath &&
        status === 1 &&
        stderr.includes(`${linkPath} is a symlink`) &&
        !readdirSync(out).includes('llms.txt') &&
        (statSync(target).mode & 0o777) === 0o600 &&
        readFileSync(target, 'utf8') === body;
      if (!ok) failures++;
      console.log(
        `${ok ? 'ok  ' : 'FAIL'} symlink in the ${where} dir is refused, target untouched${ok ? '' : ` (exit ${status}: ${stderr.trim()})`}`,
      );
      rmSync(out, { recursive: true, force: true });
      rmSync(caseDir, { recursive: true, force: true });
    }
    // The public directory itself as a link is caught too.
    const linkedPublic = join(outside, 'public-link');
    symlinkSync(dir, linkedPublic);
    const okTop = firstSymlink(linkedPublic) === linkedPublic;
    if (!okTop) failures++;
    console.log(`${okTop ? 'ok  ' : 'FAIL'} a public dir that is itself a symlink is refused`);
  }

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
  if (outside) rmSync(outside, { recursive: true, force: true });
}

if (failures) {
  console.error(`\n${failures} route check(s) failed.`);
  process.exit(1);
}
console.log('\nAll nginx route checks passed.');
