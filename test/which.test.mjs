// Finding and starting the agent CLIs on Windows, simulated with a fake PATH, PATHEXT and npm shims.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { which, command } = createRequire(import.meta.url)('../extension/which.js');
const win = (dirs, extra = {}) => ({ platform: 'win32', env: { PATH: dirs.join(';'), PATHEXT: '.COM;.EXE;.BAT;.CMD', ...extra } });

// What `npm install -g` writes on Windows (cmd-shim 6), trimmed to the lines that matter.
const SHIM = `@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n\r\n` +
  `IF EXIST "%dp0%\\node.exe" (\r\n  SET "_prog=%dp0%\\node.exe"\r\n) ELSE (\r\n  SET "_prog=node"\r\n  SET PATHEXT=%PATHEXT:;.JS;=;%\r\n)\r\n\r\n` +
  `endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@anthropic-ai\\claude-code\\cli.js" %*\r\n`;

function npmPrefix() {
  const dir = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  writeFileSync(join(dir, 'claude'), '#!/bin/sh\n');   // npm's sh script, which Windows can't run
  writeFileSync(join(dir, 'claude.cmd'), SHIM);
  writeFileSync(join(dir, 'claude.ps1'), '');
  return dir;
}

test('on Windows, which() finds the .cmd shim through PATHEXT and skips the extensionless sh script', () => {
  const dir = npmPrefix();
  const empty = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  assert.equal(which('claude', [], win([empty, dir])), join(dir, 'claude.cmd'));
});

test('on Windows, PATHEXT order decides between an .exe and a .cmd in the same folder', () => {
  const dir = npmPrefix();
  writeFileSync(join(dir, 'claude.exe'), '');
  assert.equal(which('claude', [], win([dir])), join(dir, 'claude.exe'));
});

test('which() returns the bare name, or a fallback, when the CLI is missing', () => {
  const empty = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  assert.equal(which('codex', [], win([empty])), 'codex');
  const fallback = join(npmPrefix(), 'claude.cmd');
  assert.equal(which('codex', [fallback], win([empty])), fallback);
});

test('elsewhere, which() looks for the bare name only', () => {
  const dir = npmPrefix();
  assert.equal(which('claude', [], { platform: 'linux', env: { PATH: dir } }), join(dir, 'claude'));
  const only = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  writeFileSync(join(only, 'codex.cmd'), SHIM);
  assert.equal(which('codex', [], { platform: 'linux', env: { PATH: only } }), 'codex');
});

test('command() runs a .cmd shim\'s script with Node instead of through cmd.exe', () => {
  const dir = npmPrefix();
  const nodeDir = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  writeFileSync(join(nodeDir, 'node.exe'), '');
  const script = join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
  assert.deepEqual(command(join(dir, 'claude.cmd'), win([nodeDir])), { file: join(nodeDir, 'node.exe'), args: [script], env: {} });
  // node.exe next to the shim wins, as in the shim itself.
  writeFileSync(join(dir, 'node.exe'), '');
  assert.equal(command(join(dir, 'claude.cmd'), win([nodeDir])).file, join(dir, 'node.exe'));
});

test('command() falls back to VS Code\'s own binary as Node when there is no node on PATH', () => {
  const dir = npmPrefix();
  const got = command(join(dir, 'claude.cmd'), { ...win([]), execPath: 'C:\\Code\\Code.exe' });
  assert.deepEqual(got, { file: 'C:\\Code\\Code.exe', args: [join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js')], env: { ELECTRON_RUN_AS_NODE: '1' } });
});

test('command() reads the older npm shim format', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  writeFileSync(join(dir, 'codex.cmd'), '@IF EXIST "%~dp0\\node.exe" (\r\n  "%~dp0\\node.exe"  "%~dp0\\node_modules\\@openai\\codex\\bin\\codex.js" %*\r\n) ELSE (\r\n  node  "%~dp0\\node_modules\\@openai\\codex\\bin\\codex.js" %*\r\n)\r\n');
  assert.deepEqual(command(join(dir, 'codex.cmd'), { ...win([]), execPath: 'node' }).args, [join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js')]);
});

test('command() leaves executables alone, and refuses a .cmd it cannot read as an npm shim', () => {
  assert.deepEqual(command('C:\\bin\\claude.exe', win([])), { file: 'C:\\bin\\claude.exe', args: [], env: {} });
  assert.deepEqual(command('/usr/bin/claude', { platform: 'linux' }), { file: '/usr/bin/claude', args: [], env: {} });
  const dir = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  writeFileSync(join(dir, 'grok.bat'), '@echo off\r\ngrok-real.exe %*\r\n');
  assert.throws(() => command(join(dir, 'grok.bat'), win([])), /GROK_BIN/);
});

test('command() runs a JavaScript entry point with Node on any platform', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fuseway-which-'));
  writeFileSync(join(dir, 'node.exe'), '');
  assert.deepEqual(command(join(dir, 'cli.js'), win([])), { file: join(dir, 'node.exe'), args: [join(dir, 'cli.js')], env: {} });
  const linux = command('/opt/claude/cli.mjs', { platform: 'linux', env: { PATH: '' }, execPath: '/usr/bin/node' });
  assert.deepEqual(linux, { file: '/usr/bin/node', args: ['/opt/claude/cli.mjs'], env: { ELECTRON_RUN_AS_NODE: '1' } });
});
