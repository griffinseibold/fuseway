#!/usr/bin/env node
// Packages this folder as a VSIX (a zip with two manifest files) without vsce or other dependencies. The manifest
// matches what `vsce package` (4.1) writes, so the same file can go to the Marketplace and Open VSX.
//   node extension/build.mjs [out.vsix]     default: extension/fuseway.vsix
import { execFileSync } from 'node:child_process';
import { crc32 } from 'node:zlib';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(DIR, 'package.json'), 'utf8'));
const out = process.argv[2] || join(DIR, `${pkg.name}.vsix`);
const REPO = join(DIR, '..');
const SHIP = ['package.json', 'extension.js', 'router.js', 'which.js', 'status.js', 'model.js', 'roles.js', 'roles.json', 'rules.json', 'skills.json', 'learner.js', 'route-cases.json', 'README.md', 'CHANGELOG.md', 'icon.png'];
// The fuseway CLI and everything `fuseway init` installs, at the same paths as in the repo, so the bundled CLI
// finds them next to itself.
const BUNDLE = ['company', 'bin/fuseway.mjs', 'template', '.agents/fusion/server.mjs', '.agents/fusion/smoke.mjs',
  '.agents/tasks/refresh-context.md', '.agents/skills', 'local-llm/models.json', 'local-llm/bench.sh'];
const walk = (rel) => (statSync(join(REPO, rel)).isDirectory()
  ? readdirSync(join(REPO, rel)).flatMap((f) => walk(join(rel, f))) : [rel.split(sep).join('/')]);

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const repoUrl = (pkg.repository?.url || pkg.repository || '').replace(/\.git$/, '');
const prop = (id, value) => (value === undefined || value === null ? '' : `
      <Property Id="${id}" Value="${esc(value)}" />`);
// vsce adds a tag for each kind of contribution; chat participants are the only kind here.
const tags = [...(pkg.keywords || []), ...(pkg.contributes?.chatParticipants ? ['chat-participant'] : [])];
const manifest = `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="${pkg.name}" Version="${pkg.version}" Publisher="${pkg.publisher}" />
    <DisplayName>${esc(pkg.displayName)}</DisplayName>
    <Description xml:space="preserve">${esc(pkg.description)}</Description>
    <Tags>${esc(tags.join(','))}</Tags>
    <Categories>${esc((pkg.categories || []).join(','))}</Categories>
    <GalleryFlags>Public${pkg.preview ? ' Preview' : ''}</GalleryFlags>
    <Properties>${prop('Microsoft.VisualStudio.Code.Engine', pkg.engines.vscode)}${
      prop('Microsoft.VisualStudio.Code.ExtensionDependencies', (pkg.extensionDependencies || []).join(','))}${
      prop('Microsoft.VisualStudio.Code.ExtensionPack', (pkg.extensionPack || []).join(','))}${
      prop('Microsoft.VisualStudio.Code.ExtensionKind', (pkg.extensionKind || ['workspace']).join(','))}${
      prop('Microsoft.VisualStudio.Code.LocalizedLanguages', '')}${
      prop('Microsoft.VisualStudio.Code.EnabledApiProposals', '')}${
      prop('Microsoft.VisualStudio.Code.ExecutesCode', !!pkg.main)}${
      repoUrl ? prop('Microsoft.VisualStudio.Services.Links.Source', repoUrl) + prop('Microsoft.VisualStudio.Services.Links.Getstarted', repoUrl)
        + prop('Microsoft.VisualStudio.Services.Links.GitHub', repoUrl) : ''}${
      prop('Microsoft.VisualStudio.Services.Links.Support', pkg.bugs?.url)}${
      prop('Microsoft.VisualStudio.Services.Links.Learn', pkg.homepage)}${
      prop('Microsoft.VisualStudio.Services.Branding.Color', pkg.galleryBanner?.color)}${
      prop('Microsoft.VisualStudio.Services.Branding.Theme', pkg.galleryBanner?.theme)}${
      prop('Microsoft.VisualStudio.Services.GitHubFlavoredMarkdown', true)}${
      prop('Microsoft.VisualStudio.Services.Content.Pricing', pkg.pricing || 'Free')}${
      pkg.qna === false ? prop('Microsoft.VisualStudio.Services.EnableMarketplaceQnA', false) : ''}
    </Properties>
    <License>extension/LICENSE.txt</License>${pkg.icon ? `
    <Icon>extension/${pkg.icon}</Icon>` : ''}
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code" /></Installation>
  <Dependencies />
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Changelog" Path="extension/CHANGELOG.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true" />${pkg.icon ? `
    <Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/${pkg.icon}" Addressable="true" />` : ''}
  </Assets>
</PackageManifest>
`;
// The Marketplace and Open VSX show the README and changelog without the repo around them, so relative links point
// at GitHub: images at the raw file, links at the file page, both under extension/ where the files live.
const absolute = (md) => (repoUrl ? md.replace(/(!?)\[([^\]]*)\]\((?![a-z][\w+.-]*:|#|\/)([^)\s]+)\)/gi,
  (_, img, text, target) => `${img}[${text}](${repoUrl}/${img ? 'raw' : 'blob'}/HEAD/extension/${target.replace(/^\.\//, '')})`) : md);
const git = (...args) => { try { return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const dirty = git('status', '--porcelain');
const buildInfo = { version: pkg.version, commit: process.env.FUSEWAY_BUILD_COMMIT || git('rev-parse', 'HEAD'), dirty: dirty === null ? null : !!dirty };
const payload = [
  ['extension/build-info.json', Buffer.from(JSON.stringify(buildInfo))],
  ...SHIP.filter((f) => { try { return statSync(join(DIR, f)).isFile(); } catch { return false; } })
    .map((f) => [`extension/${f}`, /\.md$/.test(f) ? Buffer.from(absolute(readFileSync(join(DIR, f), 'utf8'))) : readFileSync(join(DIR, f))]),
  ['extension/LICENSE.txt', readFileSync(join(REPO, 'LICENSE'))],
  ...BUNDLE.flatMap(walk).map((f) => [`extension/${f}`, readFileSync(join(REPO, f))])];
// Every file extension in the package needs a content type; the exact type doesn't matter to VS Code.
const exts = [...new Set(['vsixmanifest', ...payload.map(([n]) => n.split('/').pop()).filter((b) => b.includes('.')).map((b) => b.split('.').pop())])];
const types = `<?xml version="1.0" encoding="utf-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${exts
  .map((e) => `<Default Extension=".${e}" ContentType="${{ json: 'application/json', js: 'application/javascript', mjs: 'application/javascript', md: 'text/markdown', png: 'image/png', txt: 'text/plain', vsixmanifest: 'text/xml' }[e] || 'application/octet-stream'}" />`).join('')}</Types>\n`;
const files = [['[Content_Types].xml', Buffer.from(types)], ['extension.vsixmanifest', Buffer.from(manifest)], ...payload];

// A stored (uncompressed) zip: local headers, then the central directory, then its end record.
const locals = [], centrals = [];
let offset = 0;
for (const [name, data] of files) {
  const n = Buffer.from(name), crc = crc32(data);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
  local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
  central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(n.length, 28); central.writeUInt32LE(offset, 42);
  locals.push(local, n, data); centrals.push(central, n);
  offset += 30 + n.length + data.length;
}
const dir = Buffer.concat(centrals);
const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
writeFileSync(out, Buffer.concat([...locals, dir, end]));
console.log(`${relative(process.cwd(), out)}: ${files.length - 2} files`);
