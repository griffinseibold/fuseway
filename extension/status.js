// What the Fuseway status bar item says: how much of each subscription is left, and whether the local model is in
// use. No vscode imports, so node --test can run it.
const r = require('./router');

const pct = (x) => `${Math.round(x * 100)}%`;
const clock = (epochSeconds) => new Date(epochSeconds * 1000).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

// One provider's line for the tooltip, and its short form for the bar. A reading is current when its 5-hour window
// hasn't reset yet; an old reading still tells the weekly share.
function provider(name, w, isInstalled, now) {
  if (!isInstalled) return { short: null, line: `**${name}:** not connected` };
  if (!w) return { short: `${name} ✓`, line: `**${name}:** connected; usage appears after its first request through Fuseway` };
  const left = r.headroom(w, now, 0);
  const current = w.resetsAt * 1000 >= now;
  const parts = [current ? `${pct(1 - w.used)} of the 5-hour window left (resets ${clock(w.resetsAt)})` : '5-hour window reset since the last reading'];
  if (w.weekUsed !== undefined) parts.push(`${pct(1 - w.weekUsed)} of the week left`);
  if (w.blocked && current) parts.unshift('at its limit');
  return { short: `${name} ${pct(left)}`, line: `**${name}:** ${parts.join(', ')}` };
}

// { text, tooltip, warning }: text for the status bar (with a codicon), tooltip as Markdown.
function summary({ limits = {}, installed = {}, mode = 'roles', local = null, useLocalModel = true, now = Date.now() } = {}) {
  const claude = provider('Claude', limits.claude, installed.claude, now);
  const codex = provider('Codex', limits.codex, installed.codex, now);
  if (!installed.claude && !installed.codex) {
    return { warning: true, text: '$(warning) Fuseway: connect Claude or Codex',
      tooltip: 'Fuseway runs requests through Claude Code or Codex, signed in to your own plan. Click to connect one.' };
  }
  const shorts = [claude.short, codex.short].filter(Boolean);
  const routing = mode === 'local-first' ? `Local model first (${local?.model || 'configured'}), then Claude or Codex by what's left`
    : local && !useLocalModel ? 'By role, Claude or Codex by what\'s left. The local model is turned off.'
      : 'By role, Claude or Codex by what\'s left. No local model set up.';
  return {
    warning: false,
    text: `$(arrow-swap) ${shorts.join(' · ')}${mode === 'local-first' ? ' · local' : ''}`,
    tooltip: [`**Fuseway** · ${routing}`, claude.line, codex.line, 'The share left counts both the 5-hour and weekly windows. Click for options.'].join('\n\n'),
  };
}

module.exports = { summary };
