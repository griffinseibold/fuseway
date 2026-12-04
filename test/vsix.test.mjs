// The VSIX carries everything the Marketplace and Open VSX build a listing from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// build.mjs writes a stored zip, so each entry is its bytes right after the local header.
function entries(file) {
  const zip = readFileSync(file), out = new Map();
  for (let at = 0; zip.readUInt32LE(at) === 0x04034b50;) {
    const size = zip.readUInt32LE(at + 18), nameLength = zip.readUInt16LE(at + 26), extra = zip.readUInt16LE(at + 28);
    const begin = at + 30 + nameLength + extra;
    out.set(zip.subarray(at + 30, at + 30 + nameLength).toString(), zip.subarray(begin, begin + size));
    at = begin + size;
  }
  return out;
}

test('the VSIX manifest has the listing assets and metadata vsce would write', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'fuseway-vsix-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const vsix = join(temp, 'fuseway.vsix');
  execFileSync(process.execPath, [join(repo, 'extension/build.mjs'), vsix], { stdio: 'ignore' });
  const files = entries(vsix);
  const pkg = JSON.parse(readFileSync(join(repo, 'extension/package.json'), 'utf8'));
  const manifest = files.get('extension.vsixmanifest').toString();

  for (const [type, path] of [['Code.Manifest', 'package.json'], ['Services.Content.Details', 'README.md'],
    ['Services.Content.Changelog', 'CHANGELOG.md'], ['Services.Content.License', 'LICENSE.txt'], ['Services.Icons.Default', 'icon.png']]) {
    assert.match(manifest, new RegExp(`Type="Microsoft\\.VisualStudio\\.${type.replace('.', '\\.')}" Path="extension/${path.replace('.', '\\.')}"`));
    assert.ok(files.has(`extension/${path}`), `extension/${path} is packaged`);
  }
  assert.match(manifest, new RegExp(`<Categories>${pkg.categories.join(',')}</Categories>`));
  assert.match(manifest, /<Tags>claude,claude code,codex,[^<]*,chat-participant<\/Tags>/);
  assert.match(manifest, /<GalleryFlags>Public Preview<\/GalleryFlags>/);
  assert.match(manifest, /Links\.Source" Value="https:\/\/github\.com\/griffinseibold\/fuseway"/);
  assert.match(manifest, /Branding\.Color" Value="#161513"/);
  assert.match(manifest, /<License>extension\/LICENSE\.txt<\/License>/);

  // Relative README links would break on the listing page; they point at the files on GitHub instead.
  const readme = files.get('extension/README.md').toString();
  assert.match(readme, /\]\(https:\/\/github\.com\/griffinseibold\/fuseway\/blob\/HEAD\/extension\/roles\.json\)/);
  assert.doesNotMatch(readme, /\]\((?!https?:|#)[^)]+\)/);
  // The router's helper ships next to it.
  // Every module a packaged file requires is packaged too.
  for (const [name, bytes] of files) {
    if (!/^extension\/[\w-]+\.js$/.test(name)) continue;
    for (const [, dep, ext] of bytes.toString().matchAll(/require\('\.\/([\w-]+)(\.\w+)?'\)/g)) {
      assert.ok(files.has(`extension/${dep}${ext || '.js'}`), `${name} requires ./${dep}${ext || ''}, which is not packaged`);
    }
  }
});
