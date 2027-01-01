import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../js/version.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(join(root, dir))) {
    const rel = `${dir}/${name}`;
    if (statSync(join(root, rel)).isDirectory()) out.push(...walk(rel));
    else out.push(rel);
  }
  return out;
}

test('service worker version matches the app version', () => {
  const m = sw.match(/const VERSION = '([^']+)'/);
  assert.ok(m, 'VERSION not found in sw.js');
  assert.equal(m[1], VERSION);
});

test('offline list names every app file, and only files that exist', () => {
  const block = sw.match(/const PRECACHE = \[([\s\S]*?)\];/);
  assert.ok(block, 'PRECACHE not found in sw.js');
  const listed = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const expected = ['./', './index.html', './manifest.webmanifest',
    ...['css', 'js', 'icons'].flatMap(walk).map((p) => `./${p}`)];
  assert.deepEqual([...listed].sort(), [...expected].sort());
  assert.equal(new Set(listed).size, listed.length, 'duplicate entries');
});

test('the manifest uses relative addresses and existing icons', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('/') && !icon.src.includes('://'), icon.src);
    assert.ok(statSync(join(root, icon.src)).size > 0, icon.src);
  }
});

test('no file loads anything from another site', () => {
  const files = ['index.html', 'sw.js', ...walk('js'), ...walk('css')];
  for (const f of files) {
    const text = readFileSync(join(root, f), 'utf8');
    assert.ok(!/(src|href)\s*=\s*["']https?:\/\//i.test(text), `${f} links to another site`);
    assert.ok(!/\bfrom\s+["']https?:\/\//.test(text), `${f} imports from another site`);
    assert.ok(!/url\(\s*["']?https?:\/\//i.test(text), `${f} loads a remote asset`);
  }
});
