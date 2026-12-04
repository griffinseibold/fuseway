// Fuseway as a language model in VS Code's model picker.
//
// VS Code resolves a language model for every chat request before any participant sees it. Without a GitHub
// sign-in there is no Copilot model, so it answers "Language model unavailable" and @fuseway never runs. Offering
// a model of our own, backed by the Claude Code or Codex sign-in, makes @fuseway work without a GitHub account.
// Chosen directly in the picker, it answers read-only through whichever subscription has room. It doesn't call
// VS Code's tools: for edits, use @fuseway.
const r = require('./router');
const Ro = require('./roles');

const INFO = {
  id: 'fuseway', name: 'Fuseway', family: 'fuseway', version: '1',
  detail: 'Claude Code or Codex, by what is left',
  tooltip: 'Answers through Claude Code or Codex on your own plan, read-only. Use @fuseway to plan, build, debug and review.',
  // toolCalling: the agent CLIs read files and run commands with their own tools. VS Code lists only tool-calling
  // models in Agent mode (its default), and without one there @fuseway can't run. VS Code's own tools go unused.
  maxInputTokens: 200000, maxOutputTokens: 32000, capabilities: { imageInput: false, toolCalling: true },
};

// The conversation as one prompt: the agent CLIs take text, not message lists.
function flatten(vscode, messages) {
  const text = (m) => (Array.isArray(m.content) ? m.content.map((p) => (typeof p?.value === 'string' ? p.value : '')).join('') : String(m.content ?? ''));
  if (messages.length === 1) return text(messages[0]);
  return messages.map((m) => `${m.role === vscode.LanguageModelChatMessageRole?.Assistant ? 'Assistant' : 'User'}: ${text(m)}`).join('\n\n');
}

function provider(vscode, { settings, cwd }) {
  return {
    provideLanguageModelChatInformation: () => [INFO],
    async provideLanguageModelChatResponse(_model, messages, _options, progress, token) {
      const say = (text) => progress.report(new vscode.LanguageModelTextPart(text));
      const installed = r.installed();
      if (!installed.claude && !installed.codex) return say('Fuseway answers through Claude Code or Codex, and neither is set up yet. Run **Fuseway: Connect Claude or Codex**, then ask again.');
      const c = settings();
      const pick = Ro.pickBackend({ prefer: 'balance' }, { limits: r.readLimits(), installed, frontier: c.get('frontier', 'balance'),
        reserve: { claude: c.get('claudeReserve', 0.2), codex: c.get('codexReserve', 0) } });
      const controller = new AbortController();
      token?.onCancellationRequested?.(() => controller.abort());
      const res = await r.run(pick.backend, { prompt: flatten(vscode, messages), cwd: cwd(), allowEdits: false, signal: controller.signal,
        claudeModel: c.get('claudeModel', '') || 'sonnet', codexEffort: c.get('codexEffort', '') || 'medium', codexModel: c.get('codexModel', ''), grokModel: c.get('grokModel', '') });
      say(res.text);
    },
    provideTokenCount: async (_model, text) => Math.ceil((typeof text === 'string' ? text : flatten(vscode, [text])).length / 4),
  };
}

module.exports = { INFO, flatten, provider };
