#!/usr/bin/env node
// Checks that @fuseway can find and run the agent CLIs on this machine, Windows included: how each CLI resolves,
// then one multi-line request through the real router to each one that's signed in. Spends about 1K-20K tokens
// per CLI (Claude Haiku; Codex at low effort).
//   node scripts/smoke-agents.mjs [claude] [codex]
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { which, command } = require('../extension/which.js');
const r = require('../extension/router.js');
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : ['claude', 'codex'];

console.log(`platform ${process.platform}, node ${process.version}`);
const installed = r.installed();
let failed = 0;
for (const name of wanted) {
  const bin = which(name, name === 'codex' ? ['/usr/lib/chatgpt/resources/codex'] : []);
  console.log(`\n${name}: ${bin}`);
  if (!installed[name]) { console.log('  not installed: run "Fuseway: Connect Claude or Codex"'); continue; }
  try { const c = command(bin); console.log(`  runs as: ${c.file} ${c.args.join(' ')}`.trimEnd()); }
  catch (e) { console.log(`  FAIL ${e.message}`); failed++; continue; }
  // A scratch folder, and a prompt with a newline and shell metacharacters, which cmd.exe would have mangled.
  const cwd = mkdtempSync(join(tmpdir(), 'fuseway-smoke-'));
  writeFileSync(join(cwd, 'README.md'), 'Smoke test.\n');
  const prompt = 'Reply with exactly the two words on the next line, nothing else:\nFUSEWAY OK & | < > "quotes"';
  try {
    const res = await r.run(name, { prompt, cwd, allowEdits: false, claudeModel: 'haiku', codexEffort: 'low' });
    const ok = /FUSEWAY OK/.test(res.text);
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${res.model}, ${res.inTok ?? '?'} in / ${res.outTok ?? '?'} out: ${res.text.trim().slice(0, 80)}`);
    if (!ok) failed++;
  } catch (e) { console.log(`  FAIL ${e.message.slice(0, 300)}`); failed++; }
}
console.log(failed ? `\n${failed} problem(s).` : '\nAll good.');
process.exitCode = failed ? 1 : 0;
