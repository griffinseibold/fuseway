// Finding and starting the agent CLIs, including on Windows. No vscode imports, so node --test can run it.
const fs = require('fs');
const path = require('path');

// Looks `name` up on PATH. On Windows it tries each PATHEXT extension the way the shell does, and never the bare
// name: npm puts an extensionless sh script next to `claude.cmd`, and Windows can't run it.
// Returns the bare name when nothing is found, so callers can tell with path.isAbsolute.
function which(name, fallbacks = [], { env = process.env, platform = process.platform } = {}) {
  const exts = platform === 'win32' && !path.extname(name)
    ? (env.PATHEXT || '.COM;.EXE;.BAT;.CMD').toLowerCase().split(';').filter(Boolean) : [''];
  for (const dir of (env.PATH || env.Path || '').split(platform === 'win32' ? ';' : ':')) {
    if (!dir) continue;
    for (const ext of exts) {
      const file = path.join(dir, name + ext);
      if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
    }
  }
  return fallbacks.find((f) => fs.existsSync(f)) || name;
}

// How to spawn `bin` without a shell. Node refuses to spawn a .cmd or .bat without `shell: true`, and cmd.exe
// would mangle the prompt (a newline ends the command, and & | < > are operators). npm's shim for a CLI only runs
// `node <script> %*`, so run that script with Node directly. The shim's own rule picks Node: node.exe next to the
// shim, else node on PATH. Without either, VS Code's own binary runs it as Node.
function command(bin, { env = process.env, platform = process.platform, execPath = process.execPath } = {}) {
  // A CLI given as its JavaScript entry point (CLAUDE_BIN=…/cli.js) runs with Node on every platform.
  if (/\.[cm]?js$/i.test(bin)) return node(path.dirname(bin), bin, { env, platform, execPath });
  if (platform !== 'win32' || !/\.(cmd|bat)$/i.test(bin)) return { file: bin, args: [], env: {} };
  let text = '';
  try { text = fs.readFileSync(bin, 'utf8'); } catch {}
  // cmd-shim writes `"%dp0%\node_modules\…\cli.js" %*`; older npm wrote `"%~dp0\…" %*`.
  const m = text.match(/"%~?dp0%?\\([^"]+)"\s*%\*/);
  if (!m) throw new Error(`${bin} isn't an npm shim Fuseway can run directly; point CLAUDE_BIN, CODEX_BIN or GROK_BIN at the .exe or .js instead`);
  const dir = path.dirname(bin);
  return node(dir, path.join(dir, ...m[1].split('\\')), { env, platform, execPath });
}

// Runs `script` with node.exe next to it, else node on PATH, else VS Code's own binary as Node.
function node(dir, script, { env, platform, execPath }) {
  const local = path.join(dir, platform === 'win32' ? 'node.exe' : 'node');
  const found = fs.existsSync(local) ? local : which('node', [], { env, platform });
  if (path.isAbsolute(found)) return { file: found, args: [script], env: {} };
  return { file: execPath, args: [script], env: { ELECTRON_RUN_AS_NODE: '1' } };
}

module.exports = { which, command };
