# Fuseway

**Use your Claude and ChatGPT plans as one coding team in VS Code chat.**

Type `@fuseway`. Each request goes to your local model when it can handle it, and otherwise to whichever subscription has room left for a model as strong as the request needs. It runs the official Claude Code and Codex CLIs signed in to your own plans: no API keys, no GitHub account, no local model needed.

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/builder-reply.png" width="282" alt="@fuseway asked to fix add() and run npm test: Claude Sonnet edits the file, runs the tests, and the footer names the model, tokens and how much of each subscription is left">

## Why

- **The right amount of model.** Easy work stays on your local model, if you have one. Security, data loss, design and hard bugs get the top model (Claude Opus or Codex at high effort); other work gets the standard one (Claude Sonnet or Codex at medium).
- **Both subscriptions, by what's left.** Fuseway knows roughly what a task costs each plan and sends it where it fits. If Codex has 4% left and a top-model task usually takes 5% there, Claude Opus gets it instead. 20% of Claude's windows stays free for your own Claude Code sessions.
- **You see every decision.** Each reply ends with why it went where it did, the model that actually answered and the tokens it used. The status bar shows what's left of each plan. No telemetry.

One plan is enough to start. A local model is optional.

## Get started

1. **Install Fuseway.**
2. **Connect your plan.** If neither Claude Code nor Codex is signed in, Fuseway asks which plans you have, then a terminal installs the CLI and signs you in. Run **Fuseway: Connect Claude or Codex** any time.
3. **Ask.** Open the chat and type `@fuseway` and your request:
   ```
   @fuseway /plan add rate limiting to the API
   @fuseway go ahead
   @fuseway why does test/parser.test.js fail on Windows paths?
   ```

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/connect.png" width="282" alt="With nothing connected, @fuseway explains and offers a Connect Claude or Codex button">

**Requirements**
- VS Code 1.100 or newer (tested on 1.146).
- A Claude Pro or Max plan, or a ChatGPT plan that includes Codex, or both. Fuseway installs the [Claude Code](https://docs.anthropic.com/en/docs/claude-code/setup) or [Codex](https://github.com/openai/codex) CLI with npm, which comes with [Node.js](https://nodejs.org).
- No GitHub account. VS Code needs a chat model for every request, so Fuseway adds one, **Fuseway**, backed by your Claude or Codex sign-in. With no Copilot sign-in it's selected for you.

## How it works

### How strong a model

| Power | When | Claude | Codex |
|---|---|---|---|
| **Top** | 15 kinds of work where a wrong answer is costly: security, secrets, auth, destructive data, data integrity, system design, bugs with an unknown cause, flaky, concurrent or distributed bugs, incidents, low-level systems | Opus | high effort |
| **Standard** | Everything else that needs a subscription | Sonnet | medium effort |

The kind of work comes from the request's wording, or from your local model's reading of it when you have one. A short follow-up ("make it shorter") stays with the backend and model that answered and resumes its session. PDFs and images go to Claude. `fuseway.claudeModel` and `fuseway.codexEffort` pin one model for everything.

On Claude, the agent may run common test, build and lint commands (`npm test`, `pytest`, `go test`, `cargo test` and the like) and read git state. Anything else it wanted to run is named in the reply, so you can allow it in `.claude/settings.json` or hand the request to Codex with `/codex`.

### Subscription headroom

Claude Code and Codex report how much of their 5-hour and weekly windows you've used, and Fuseway reads those numbers. The status bar shows what's left; click it for the menu.

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/status-bar.png" width="290" alt="Status bar: Claude 70% · Codex 100%">

Fuseway also learns what one task usually costs each plan, at each power, from its own usage log (it starts from defaults: about 3% of Claude's 5-hour window for Sonnet, 7% for Opus, 2% and 5% for Codex). A plan fits when what's left after its reserve covers that cost. Top-model work tries the top model on both plans first, then the standard model. Among the plans that fit, the one with the most left after the task gets it, unless `fuseway.frontier` prefers one. A usage-limit error mid-request retries once on the other plan. `/usage` shows both windows and recent calls.

### Optional: a local model first

Run **Fuseway: Set Up Local Model**. It finds a server you already run (Ollama, LM Studio, llama.cpp, vLLM), or recommends a model for your GPU and downloads and starts it in Docker, asking before each step. From then on, easy requests stay on your machine for free:

1. Big attachments, paths you've pinned, and two failed local tries go straight to Claude or Codex.
2. Your local model matches the request against 79 kinds of work: 46 that need a frontier model (security, migrations, concurrency, infrastructure…) and 33 it can handle (docs, formatting, small helpers…).
3. Anything close to a risky kind gets a second opinion from Claude Haiku (about 1K tokens).
4. Simple work stays local; the rest gets a power and a plan as above.

Turn it off or on any time from the status bar menu, or with the `fuseway.useLocalModel` setting. `/local`, `/claude` and `/codex` force a backend for one request.

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/status-menu.png" width="604" alt="The Fuseway menu: show subscription usage, turn the local model on or off, connect Claude or Codex, check setup, settings">

## Also included

- **Fuseway: Add to This Repo** writes one shared `AGENTS.md` for Claude Code, Codex and Copilot, a context cache, skills, and the `fusion` MCP server, so the agents follow the same instructions and can hand work to each other. It never overwrites your files.
- **`/company` (experimental):** a CEO model delegates a mission to builder and reviewer agents in isolated git worktrees, and your own checks grade the result; `/company report` scores each CEO. See the [company guide](https://github.com/griffinseibold/fuseway/blob/main/company/README.md).
- **Grok Build:** `/grok` sends a request to the official Grok Build CLI, if you have it set up.

## Commands and settings

**Chat:** `/claude` `/codex` `/local` `/grok` pick a backend · `/usage` subscription windows · `/status` setup · `/version` installed build · `/company` agent company

**Command Palette:** Fuseway: Connect Claude or Codex · Set Up Local Model · Turn Local Model On or Off · Check Setup · Add to This Repo · Show Menu

| Setting | Default | What it does |
|---|---|---|
| `fuseway.useLocalModel` | on | Use the local model first, when one is set up |
| `fuseway.allowEdits` | on | Off makes every request read-only |
| `fuseway.frontier` | `balance` | Prefer `claude` or `codex` whenever it has room, or always use `grok` |
| `fuseway.claudeModel` | by power | Use one Claude model for everything |
| `fuseway.codexEffort` | by power | Use one Codex effort for everything |
| `fuseway.claudeReserve` | `0.2` | Share of Claude's windows kept for your own sessions |
| `fuseway.codexReserve` | `0` | Same, for Codex |

## FAQ

**Does it cost extra?**
No. Requests count against the same usage windows as your own Claude Code and Codex sessions; signed-in `claude -p` draws from your plan, per [Anthropic's support page](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan). Grok Build follows its own CLI's billing.

**Do I need both Claude and ChatGPT?**
No. With one, every request uses it, at the power the request needs. With both, work goes to whichever has room for it.

**How is this different from choosing a model in Copilot Chat?**
Copilot's picker runs models under your Copilot plan. Fuseway runs the full Claude Code and Codex agents, with their own tools and sessions, under the plans you already pay for, and picks the plan and model for each request.

**Can it edit my files?**
Yes, the way Claude Code and Codex do. `fuseway.allowEdits` off makes everything read-only. Fuseway doesn't run in Restricted Mode.

**What is the "Fuseway" model in the model picker?**
VS Code needs a chat model for every request. Fuseway's model is backed by your Claude Code or Codex sign-in, so chat works without a GitHub account. Chosen on its own, without `@fuseway`, it answers read-only through whichever plan has room.

**Windows, macOS, remote?**
Developed and tested on Linux; Windows and macOS are supported, so please report anything that breaks. On Windows, Claude Code needs [Git for Windows](https://git-scm.com/download/win). Under Remote-SSH, WSL or Dev Containers, connect the CLIs on the remote side.

**Cursor, Windsurf, VSCodium?**
`@fuseway` uses VS Code's chat participant API, which those editors may not support. The commands, such as Add to This Repo and Set Up Local Model, work anywhere.

**Is this made by Anthropic or OpenAI?**
No. Fuseway is an independent open-source project (MIT) and isn't affiliated with Anthropic, OpenAI or xAI.

## Privacy

- **No telemetry.** Fuseway sends nothing to its author or to any analytics service.
- **Your prompts and code go only to the providers whose CLIs you signed in to,** under your account and their terms, or to your own local model.
- **Local state stays on your machine:** a usage log and limit readings in `~/.local/state/fuseway/`, the local-model config in `~/.config/fuseway/`, a routing log (local model only; `fuseway.learning.enabled` turns it off), and `.fuseway/debug/` in the workspace, which git ignores.
- **Network access only when you ask for it:** Connect installs the CLIs with npm, and Set Up Local Model downloads model weights from Hugging Face.

## Links

[Source and issues](https://github.com/griffinseibold/fuseway) · [Changelog](https://github.com/griffinseibold/fuseway/blob/main/extension/CHANGELOG.md) · [Full guide](https://github.com/griffinseibold/fuseway/blob/main/extension/GUIDE.md) · Bundled skills: pstack (MIT), addyosmani/agent-skills (MIT), cloudflare/security-audit-skill (MIT), NVIDIA SkillSpector (Apache-2.0), each with its license in `.agents/skills/`.
