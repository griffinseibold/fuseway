# Fuseway

**Use your Claude and ChatGPT plans as one coding team in VS Code chat.**

Type `@fuseway`. Each request gets a role and the model that suits it, and goes to whichever subscription has room left. It runs the official Claude Code and Codex CLIs signed in to your own plans: no API keys, no GitHub account, no local model needed.

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/builder-reply.png" width="282" alt="@fuseway asked to fix add() and run npm test: the Builder on Claude Sonnet edits the file, runs the tests, and the footer names the role, model, tokens and how much of each subscription is left">

## Why

- **The right model for the job.** "Plan the migration" goes to a read-only **Planner** on Claude Opus. "This test is failing" goes to a **Debugger** on Codex at high effort. "What does this function do?" goes to a read-only **Explainer** on Claude Haiku. Picking the role is free: it comes from your wording or a `/command`, with no model call.
- **Both subscriptions, without the juggling.** When the provider a role prefers is out of room, or missing, the other one takes over. 20% of Claude's windows stays free for your own Claude Code sessions.
- **You see every decision.** Each reply ends with the role, why it was picked, the model that actually answered and the tokens it used. The status bar shows what's left of each plan. No telemetry.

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

### Roles

| Role | Picked when you… | What it does | Model (fallback) |
|---|---|---|---|
| **Planner** `/plan` | ask to plan, design, weigh trade-offs | Reads the code, then writes a plan for you to approve. **Read-only.** | Claude Opus (Codex high) |
| **Debugger** `/debug` | mention a bug, error, failing test, crash | Reproduces the problem, finds the cause, makes the smallest fix, runs a test | Codex high (Claude Sonnet) |
| **Reviewer** `/review` | ask for a review, audit, second opinion | Reports real problems, most severe first. **Read-only.** | Codex high (Claude Sonnet) |
| **Explainer** `/explain` | ask a question without asking for a change | Answers from the code and names the files. **Read-only.** | Claude Haiku (Codex low) |
| **Builder** `/build` | ask for anything else | Makes the smallest change, then runs something to prove it works | Claude Sonnet (Codex medium) |

A short follow-up ("make it shorter") keeps the role and resumes the same agent session. "Go ahead" after a plan or review hands that session to the Builder. A repo can change any role, or add its own, in `.agents/routing.json` (see [the guide](https://github.com/griffinseibold/fuseway/blob/main/extension/GUIDE.md)).

Builder and Debugger on Claude may run common test, build and lint commands (`npm test`, `pytest`, `go test`, `cargo test` and the like) and read git state. Anything else they wanted to run is named in the reply, so you can allow it in `.claude/settings.json` or hand the request to Codex with `/codex`.

### Subscription headroom

Claude Code and Codex report how much of their 5-hour and weekly windows you've used, and Fuseway reads those numbers. The status bar shows what's left; click it for the menu.

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/status-bar.png" width="290" alt="Status bar: Claude 70% · Codex 100%">

If the provider a role prefers is missing, inside its reserve, or returns a usage-limit error, the request goes to the other one. `/usage` shows both windows and recent calls. Set `fuseway.frontier` to `claude` or `codex` to always prefer one.

### Optional: a local model first

Run **Fuseway: Set Up Local Model**. It finds a server you already run (Ollama, LM Studio, llama.cpp, vLLM), or recommends a model for your GPU and downloads and starts it in Docker, asking before each step. From then on, easy requests stay on your machine for free:

1. Big attachments, paths you've pinned, and two failed local tries go straight to Claude or Codex.
2. Your local model matches the request against 79 kinds of work: 46 that need a frontier model (security, migrations, concurrency, infrastructure…) and 33 it can handle (docs, formatting, small helpers…).
3. Anything close to a risky kind gets a second opinion from Claude Haiku (about 1K tokens).
4. Simple work stays local; the rest goes to Claude Code or Codex, whichever has more room left.

Turn it off or on any time from the status bar menu, or with the `fuseway.useLocalModel` setting. `/local`, `/claude` and `/codex` force a backend for one request.

<img src="https://raw.githubusercontent.com/griffinseibold/fuseway/main/docs/media/status-menu.png" width="604" alt="The Fuseway menu: show subscription usage, turn the local model on or off, connect Claude or Codex, check setup, settings">

## Also included

- **Fuseway: Add to This Repo** writes one shared `AGENTS.md` for Claude Code, Codex and Copilot, a context cache, skills, and the `fusion` MCP server, so the agents follow the same instructions and can hand work to each other. It never overwrites your files.
- **`/company` (experimental):** a CEO model delegates a mission to builder and reviewer agents in isolated git worktrees, and your own checks grade the result; `/company report` scores each CEO. See the [company guide](https://github.com/griffinseibold/fuseway/blob/main/company/README.md).
- **Grok Build:** `/grok` sends a request to the official Grok Build CLI, if you have it set up.

## Commands and settings

**Chat:** `/plan` `/build` `/debug` `/review` `/explain` pick a role · `/claude` `/codex` `/local` `/grok` pick a backend · `/usage` subscription windows · `/status` setup · `/stats` routing scoreboard (local model) · `/version` installed build · `/company` agent company

**Command Palette:** Fuseway: Connect Claude or Codex · Set Up Local Model · Turn Local Model On or Off · Check Setup · Add to This Repo · Show Menu

| Setting | Default | What it does |
|---|---|---|
| `fuseway.useLocalModel` | on | Use the local model first, when one is set up |
| `fuseway.allowEdits` | on | Off makes every role read-only |
| `fuseway.frontier` | `balance` | Always prefer `claude`, `codex` or `grok` instead |
| `fuseway.claudeModel` | each role picks | Use one Claude model for everything |
| `fuseway.codexEffort` | each role picks | Use one Codex effort for everything |
| `fuseway.claudeReserve` | `0.2` | Share of Claude's windows kept for your own sessions |
| `fuseway.codexReserve` | `0` | Same, for Codex |

## FAQ

**Does it cost extra?**
No. Requests count against the same usage windows as your own Claude Code and Codex sessions; signed-in `claude -p` draws from your plan, per [Anthropic's support page](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan). Grok Build follows its own CLI's billing.

**Do I need both Claude and ChatGPT?**
No. With one, every role uses it, with the model or effort that suits the role. With both, you also get handover when one runs low.

**How is this different from choosing a model in Copilot Chat?**
Copilot's picker runs models under your Copilot plan. Fuseway runs the full Claude Code and Codex agents, with their own tools and sessions, under the plans you already pay for, and picks the role and provider for each request.

**Can it edit my files?**
Builder and Debugger can, the way Claude Code and Codex do. Planner, Reviewer and Explainer are read-only, and `fuseway.allowEdits` off makes everything read-only. Fuseway doesn't run in Restricted Mode.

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
