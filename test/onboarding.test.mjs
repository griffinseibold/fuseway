// A fresh install: what @fuseway says with nothing connected, the status bar, the local-model switch, model
// settings, and what headless Claude is allowed to run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
const St = require('../extension/status.js');

// The real chat handler with a fake vscode. settings: fuseway.* values; installed: which CLIs exist.
async function chat(prompt, { command, settings = {}, installed = { claude: true, codex: true }, local = null, reply = {}, fail, limits = {} } = {}) {
  let callback, statusItem;
  const calls = [], shown = [], buttons = [];
  const vscode = {
    workspace: { getConfiguration: () => ({ get: (k, fallback) => (k in settings ? settings[k] : fallback) }), workspaceFolders: [{ uri: { fsPath: mkdtempSync(join(tmpdir(), 'fuseway-onboarding-')) } }],
      asRelativePath: (u) => u.fsPath, onDidChangeConfiguration: () => ({ dispose() {} }) },
    window: { createOutputChannel: () => ({ appendLine() {}, append() {}, show() {} }), setStatusBarMessage() {}, onDidCloseTerminal: () => ({ dispose() {} }),
      createStatusBarItem: () => (statusItem = { show() {}, dispose() {} }) },
    chat: { createChatParticipant: (_id, cb) => { callback = cb; return { onDidReceiveFeedback() {} }; } },
    commands: { registerCommand: () => ({}) }, ChatRequestTurn: class {}, ChatResponseTurn: class {}, Uri: class {}, ChatResultFeedbackKind: { Helpful: 1 },
    StatusBarAlignment: { Right: 2 }, MarkdownString: class { constructor(v) { this.value = v; } }, ThemeColor: class { constructor(id) { this.id = id; } },
  };
  const Rt = require('../extension/router.js');
  const r = { ...Rt, localConfig: () => local, readLimits: () => limits, installed: () => installed,
    classify: async () => ({ tier: 'local', trail: ['local'] }), taskCosts: () => Rt.DEFAULT_COST,
    run: async (backend, opts) => { calls.push({ backend, opts }); if (fail) throw new Rt.BackendError(fail, false); return { text: 'done', model: 'm', inTok: 1, outTok: 1, ms: 1, ...reply }; } };
  const filename = resolve('extension/extension.js'), module = { exports: {} }, localRequire = createRequire(filename);
  const overrides = { vscode, './router': r };
  runInNewContext(readFileSync(filename, 'utf8'), { module, exports: module.exports, require: (id) => overrides[id] || localRequire(id), __dirname: resolve('extension'),
    process, Buffer, AbortController, AbortSignal, fetch, setTimeout: () => 1, clearTimeout() {} }, { filename });
  module.exports.activate({ subscriptions: [], globalState: { get: () => true } });
  const result = await callback({ prompt, command, references: [] }, { history: [] }, { markdown: (m) => shown.push(m), progress() {}, button: (b) => buttons.push(b) },
    { isCancellationRequested: false, onCancellationRequested: () => ({ dispose() {} }) });
  return { calls, shown: shown.join(''), buttons, result, statusItem };
}

test('with no CLI connected, @fuseway explains and offers Connect instead of failing', async () => {
  const none = await chat('plan the cache layer', { installed: { claude: false, codex: false } });
  assert.equal(none.calls.length, 0);
  assert.match(none.shown, /Claude Code or Codex/);
  assert.deepEqual(none.buttons.map((b) => b.command), ['fuseway.connect']);
  assert.match(none.statusItem.text, /connect Claude or Codex/);
  // A forced provider that isn't installed gets the same help; the other provider being there doesn't matter.
  const forced = await chat('hi', { command: 'codex', installed: { claude: true, codex: false } });
  assert.equal(forced.calls.length, 0);
  assert.match(forced.shown, /Codex/);
  // One CLI is enough.
  const one = await chat('plan the cache layer', { installed: { claude: false, codex: true } });
  assert.equal(one.calls[0].backend, 'codex');
});

test('a signed-out CLI error offers the sign-in button; other errors do not', async () => {
  const out = await chat('explain this', { fail: 'Claude: Not logged in · Please run /login' });
  assert.match(out.shown, /Not logged in/);
  assert.deepEqual(out.buttons.map((b) => b.command), ['fuseway.connect']);
  const other = await chat('explain this', { fail: 'Claude: exited 1' });
  assert.equal(other.buttons.length, 0);
});

test('useLocalModel off sends everything to a subscription even with a local model set up', async () => {
  const local = { model: 'qwen', url: 'http://localhost:8080/v1', contextWindow: 65536 };
  const on = await chat('add a docstring to add()', { local });
  assert.equal(on.calls[0].backend, 'local');
  assert.match(on.statusItem.text, /local/);
  const off = await chat('add a docstring to add()', { local, settings: { useLocalModel: false } });
  assert.notEqual(off.calls[0].backend, 'local');
  assert.doesNotMatch(off.statusItem.text, /local/);
});

test('the power a request needs picks the model; a model setting applies to every request', async () => {
  const claude = { frontier: 'claude' }, codex = { frontier: 'codex' };
  const standard = await chat('plan the cache layer', { settings: claude });
  assert.deepEqual([standard.calls[0].backend, standard.calls[0].opts.claudeModel, standard.calls[0].opts.power], ['claude', 'sonnet', 'standard']);
  const top = await chat('fix the race condition in the job queue', { settings: claude });
  assert.deepEqual([top.calls[0].opts.claudeModel, top.calls[0].opts.power], ['opus', 'top']);
  const topCodex = await chat('fix the race condition in the job queue', { settings: codex });
  assert.deepEqual([topCodex.calls[0].backend, topCodex.calls[0].opts.codexEffort], ['codex', 'high']);
  const pinned = await chat('fix the race condition in the job queue', { settings: { ...claude, claudeModel: 'haiku' } });
  assert.equal(pinned.calls[0].opts.claudeModel, 'haiku');
  const effort = await chat('the export test is failing', { settings: { ...codex, codexEffort: 'low' } });
  assert.deepEqual([effort.calls[0].backend, effort.calls[0].opts.codexEffort], ['codex', 'low']);
  assert.match(top.shown, /concurrency needs the top model/);
});

test('top work goes to the subscription that can still cover it, and drops to standard when neither can', async () => {
  const resetsAt = Date.now() / 1000 + 3600;
  // Codex is preferred, but 5% left won't cover a top task there (~5% after its estimate), so Claude takes it.
  const limits = { codex: { used: 0.96, resetsAt }, claude: { used: 0.3, resetsAt } };
  const moved = await chat('fix the race condition in the job queue', { settings: { frontier: 'codex' }, limits });
  assert.deepEqual([moved.calls[0].backend, moved.calls[0].opts.claudeModel], ['claude', 'opus']);
  assert.match(moved.shown, /Codex can't cover a top task/);
  const tight = { codex: { used: 0.97, resetsAt }, claude: { used: 0.78, resetsAt } };
  const dropped = await chat('fix the race condition in the job queue', { limits: tight });
  assert.deepEqual([dropped.calls[0].backend, dropped.calls[0].opts.power, dropped.calls[0].opts.claudeModel], ['codex', 'standard', undefined]);
  assert.match(dropped.shown, /no room for the top model/);
});

test('commands Claude was not allowed to run are named in the reply', async () => {
  const res = await chat('build the export', { reply: { denied: ['node scripts/repro.js'] } });
  assert.match(res.shown, /wasn't allowed to run\*\* `node scripts\/repro\.js`/);
  assert.match(res.shown, /permissions\.allow/);
});

test('the status bar shows what is left of each subscription and whether the local model is on', () => {
  const now = Date.UTC(2026, 11, 3, 12);
  const limits = { claude: { used: 0.4, resetsAt: now / 1000 + 3600, weekUsed: 0.7 }, codex: { used: 0.1, resetsAt: now / 1000 + 3600 } };
  const s = St.summary({ limits, installed: { claude: true, codex: true }, mode: 'roles', now });
  assert.equal(s.text, '$(arrow-swap) Claude 30% · Codex 90%');
  assert.match(s.tooltip, /\*\*Claude:\*\* 60% of the 5-hour window left .*30% of the week left/);
  assert.match(s.tooltip, /No local model set up/);
  const fresh = St.summary({ limits: {}, installed: { claude: true, codex: false }, mode: 'roles', now });
  assert.equal(fresh.text, '$(arrow-swap) Claude ✓');
  assert.match(fresh.tooltip, /usage appears after its first request/);
  assert.match(fresh.tooltip, /\*\*Codex:\*\* not connected/);
  const local = St.summary({ limits, installed: { claude: true, codex: true }, mode: 'local-first', local: { model: 'qwen' }, now });
  assert.match(local.text, / · local$/);
  const off = St.summary({ limits, installed: { claude: true, codex: true }, mode: 'roles', local: { model: 'qwen' }, useLocalModel: false, now });
  assert.match(off.tooltip, /local model is turned off/);
  const blocked = St.summary({ limits: { claude: { used: 1, resetsAt: now / 1000 + 60, blocked: true } }, installed: { claude: true }, now });
  assert.match(blocked.text, /Claude 0%/);
  assert.equal(St.summary({ installed: {} }).warning, true);
});

test('headless Claude may run tests when it can edit, only git reads when it cannot, and reports denials', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'fuseway-fake-claude-'));
  const fake = join(dir, 'claude.mjs');
  // Prints the arguments it got, then a result with one permission denial. A .mjs runs with Node on every platform.
  writeFileSync(fake, `const args = process.argv.slice(2);\nconsole.log(JSON.stringify({ type: 'result', result: JSON.stringify(args), session_id: 's', usage: { input_tokens: 1, output_tokens: 1 }, permission_denials: [{ tool_name: 'Bash', tool_input: { command: 'node repro.js' } }, { tool_name: 'Bash', tool_input: { command: 'node repro.js' } }] }));\n`);
  const before = process.env.CLAUDE_BIN, state = process.env.FUSEWAY_STATE_DIR;
  process.env.CLAUDE_BIN = fake; process.env.FUSEWAY_STATE_DIR = dir;
  t.after(() => { process.env.CLAUDE_BIN = before ?? ''; if (before === undefined) delete process.env.CLAUDE_BIN; process.env.FUSEWAY_STATE_DIR = state ?? ''; if (state === undefined) delete process.env.FUSEWAY_STATE_DIR; });
  const Rt = require('../extension/router.js');
  const edit = await Rt.run('claude', { prompt: 'build it', cwd: dir, allowEdits: true });
  const args = JSON.parse(edit.text);
  const allowed = args.slice(args.indexOf('--allowedTools') + 1, args.indexOf('--strict-mcp-config'));
  assert.ok(allowed.includes('Bash(npm test:*)') && allowed.includes('Bash(git diff:*)') && allowed.includes('Bash(pytest:*)'));
  assert.deepEqual(edit.denied, ['node repro.js']);
  const read = JSON.parse((await Rt.run('claude', { prompt: 'plan it', cwd: dir, allowEdits: false })).text);
  const readAllowed = read.slice(read.indexOf('--allowedTools') + 1, read.indexOf('--strict-mcp-config'));
  assert.ok(readAllowed.includes('Bash(git log:*)'));
  assert.ok(!readAllowed.some((a) => a.startsWith('Bash(npm')));
  assert.equal(read[read.indexOf('--permission-mode') + 1], 'plan');
});

// The Fuseway language model: what VS Code needs so chat works without a GitHub sign-in.
test('the Fuseway model is always offered, answers read-only by headroom, and explains when nothing is connected', async () => {
  const M = require('../extension/model.js');
  const Rt = require('../extension/router.js');
  class LanguageModelTextPart { constructor(value) { this.value = value; } }
  const vscode = { LanguageModelTextPart, LanguageModelChatMessageRole: { User: 1, Assistant: 2 } };
  const settings = () => ({ get: (k, d) => ({ claudeModel: '' }[k] ?? d) });
  const calls = [], said = [];
  const realRun = Rt.run, realInstalled = Rt.installed, realLimits = Rt.readLimits;
  try {
    Rt.readLimits = () => ({ claude: { used: 0.9, resetsAt: Date.now() / 1000 + 3600 }, codex: { used: 0.1, resetsAt: Date.now() / 1000 + 3600 } });
    Rt.run = async (backend, opts) => { calls.push({ backend, opts }); return { text: 'answer' }; };
    Rt.installed = () => ({ claude: false, codex: false });
    const p = M.provider(vscode, { settings, cwd: () => '/repo' });
    const info = await p.provideLanguageModelChatInformation({ silent: true });
    assert.equal(info[0].id, 'fuseway');
    assert.equal(info[0].capabilities.toolCalling, true);
    await p.provideLanguageModelChatResponse(info[0], [{ role: 1, content: [new LanguageModelTextPart('hi')] }], {}, { report: (x) => said.push(x.value) });
    assert.equal(calls.length, 0);
    assert.match(said[0], /Connect Claude or Codex/);
    Rt.installed = () => ({ claude: true, codex: true });
    const messages = [{ role: 1, content: [new LanguageModelTextPart('what is 2+2?')] }, { role: 2, content: [new LanguageModelTextPart('4')] }, { role: 1, content: [new LanguageModelTextPart('and 3+3?')] }];
    await p.provideLanguageModelChatResponse(info[0], messages, {}, { report: (x) => said.push(x.value) });
    // Codex has more room left, so it answers; read-only either way.
    assert.deepEqual([calls[0].backend, calls[0].opts.allowEdits, calls[0].opts.cwd], ['codex', false, '/repo']);
    assert.equal(calls[0].opts.prompt, 'User: what is 2+2?\n\nAssistant: 4\n\nUser: and 3+3?');
    assert.equal(said.at(-1), 'answer');
    assert.equal(await p.provideTokenCount(info[0], 'abcdefgh'), 2);
  } finally { Rt.run = realRun; Rt.installed = realInstalled; Rt.readLimits = realLimits; }
});
