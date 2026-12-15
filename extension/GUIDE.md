# Fuseway guide

The full reference for the `@fuseway` chat participant. For a quick start, see the [README](README.md).

`@fuseway` sends each request to your local model when it can handle it, and otherwise to the Claude or ChatGPT subscription with room left for a model as strong as the request needs. It runs through the Claude Code and Codex CLIs, signed in to your subscriptions.

## Two decisions per request
1. **Local or subscription.** With a local model set up (**Fuseway: Set Up Local Model**) and `fuseway.useLocalModel` on, the default, a local model takes what it can, as described under [Local-first mode](#local-first-mode). Without one, or with the setting off, every request goes to a subscription. A follow-up still stays with the backend that answered, and a PDF or image still goes to Claude.
2. **How strong a model, and which subscription.** See [Model power](#model-power) and [Picking a subscription](#picking-a-subscription).

## Model power
| Power | Requests | Claude | Codex |
|---|---|---|---|
| Top | matching a catalog rule marked `"power": "top"`, by the local model's match or one of the rule's keywords: authentication, authorization, secrets, cryptography, untrusted input, security review, destructive data, data integrity, system design, unknown cause, intermittent, concurrency, incident, distributed debugging, low-level systems | Opus | high effort |
| Standard | all other subscription work | Sonnet | medium effort |

A follow-up keeps the power of the reply it follows. `/claude`, `/codex` and `/grok` force a backend but still get the power the request needs. `fuseway.claudeModel`, `fuseway.codexEffort` and `fuseway.codexModel` pin one model for every request. A repo marks its own rules top with `"power": "top"` (see [Rules](#rules)).

## Picking a subscription
Fuseway estimates what one task at each power usually costs each subscription, as a share of its 5-hour window: the 75th percentile of the last 20 successful calls of that kind in `~/.local/state/fuseway/usage.jsonl`. Until it has 3, it uses defaults taken from a real log: Claude 3% (Sonnet) and 7% (Opus), Codex 2% (medium) and 5% (high, a guess). Older log entries count by their model: Opus or Codex high is top.

A subscription **fits** when its room left after the reserve (`fuseway.claudeReserve`, default 0.2; `fuseway.codexReserve`, default 0), counting both the 5-hour and weekly windows, covers that cost.
1. Top work tries the top model on both subscriptions first, then the standard model.
2. Among those that fit, `fuseway.frontier`'s preference (`claude` or `codex`) wins; with `balance`, the one with the most room left after the task.
3. If nothing fits even at standard, the one with the most room left runs it at standard.

For example: top work, `fuseway.frontier` set to `codex`, Codex has 4% left and a top task usually takes 5% there. Claude has 50% left after its reserve, so Claude Opus takes it, and the footer says `Codex can't cover a top task (~5%)`. A usage-limit error mid-request retries once on the other subscription.

## Local-first mode
Once a local model is set up, `@fuseway` routes work between it, Claude Code, and Codex. Grok Build is available by explicit selection:

1. Deterministic rules decide first (see below).
2. Otherwise, your local model classifies it without subscription usage. Simple work stays local.
3. When it says the request needs a frontier model, Claude Haiku double-checks (about 1K tokens of your Claude subscription).
4. Frontier work gets a [power](#model-power) and a [subscription](#picking-a-subscription) as above.

Repository work runs through an agent CLI that reads and edits the workspace. A first-turn arithmetic question or an explicit text transformation such as "Rewrite this text: ..." can use the local chat endpoint directly, with no repository context or tools. Attachments or conversation history keep the agent path.

Each reply shows the actual model IDs reported by the backend, the observed reasoning effort when available, direct or agent execution, tokens, and routing reason. If model identity is unavailable, it says `unknown` and shows the requested model separately. Claude can report several models in one call. `/usage` groups calls by model and execution mode.

### Rules
**Structural rules** look at the conversation, not the words, and decide on their own:

| Rule | Goes to |
|---|---|
| A recognizable continuation, such as "make it shorter", at most 300 characters after a frontier turn, with no attachments | The same backend after size and path checks |
| "That didn't work" after 2 local turns in a row | Frontier |
| Prompt plus attached files over half the local model's context | Frontier |
| An attached file under a path in `frontierPaths` | Frontier |
| More than 2 attached files | Frontier |
| A local run that fails or comes back empty | Retried on frontier |

**The rule catalog** ([rules.json](rules.json)) has 79 kinds of work: 46 that need a frontier model (security, data, architecture, hard debugging, infrastructure, money, time zones, legal and more) and 33 the local model can do (docs, formatting, conversions, small helpers, sample data, styling, translations and more). For each request, the local model reads the whole catalog and reports which rules the request is related to, even loosely:

- **A strong frontier match** goes frontier.
- **A frontier keyword or a weak frontier match** goes to Haiku with that rule as a hint. A request that mentions passwords, migrations, production and so on never goes local on the local model's word alone.
- **A strong local match or a local keyword** stays local.
- **No match:** the local model's own call decides, and Haiku checks it when that call is frontier.

The catalog doesn't change between requests, so llama-server caches it. Matching takes about 4 s on the first request and about 1 s after that.

**Per repo**, `.agents/routing.json` can:
- `rules`: add catalog entries, `{ "id", "route": "frontier" | "local", "description", "keywords"?, "example"?, "power"? }`; `"power": "top"` on a frontier rule asks for the top model
- `disable`: switch off built-in rules by id
- `frontierKeywords`, `localKeywords`: shorthand for one repo rule each
- `frontierPaths`: globs that always go frontier
- `maxLocalShare`, `localAttempts`, `followUpChars`, `maxLocalFiles`: change the thresholds

Keywords match whole words; one ending in `*` is a stem (`migrat*` matches "migration").

## Commands
Chat: `/local`, `/claude`, `/codex`, `/grok` force a backend; `/usage` shows both subscription windows and recent calls. `/version` shows the installed extension version, packaged build commit when available, and workspace Git state. `/status` adds the configured local model and subscription usage. Both commands bypass model calls and do not claim the remote is current.
Settings: `fuseway.useLocalModel`, `fuseway.allowEdits` (off makes every request read-only), `fuseway.claudeModel`, `fuseway.codexEffort`, `fuseway.codexModel` and `fuseway.grokModel` (optional model IDs), `fuseway.frontier`.

Command palette: **Fuseway: Connect Claude or Codex**, **Fuseway: Set Up Local Model**, **Fuseway: Turn Local Model On or Off**, **Fuseway: Check Setup**, **Fuseway: Add to This Repo**, **Fuseway: Show Menu**.

Needs the `claude` or `codex` CLI (or both) signed in to your subscription. Local-first mode also needs a local model: **Fuseway: Set Up Local Model**, or `fuseway model`.

## Connect Grok Build

1. Install the [official Grok Build CLI](https://docs.x.ai/build/overview) on the machine running VS Code.
2. Run `grok login` in a terminal, or configure `XAI_API_KEY` through Grok's supported authentication. Restart VS Code if its environment needs the new executable or variable.
3. Use `@fuseway /grok` to send a request to Grok. Run `grok models` to list available model IDs. Set `fuseway.grokModel` to choose one; empty uses the CLI default.

Set `fuseway.frontier` to `grok` to send automatically classified frontier work to Grok. The default `balance` setting continues to choose between Claude and Codex. Grok's quota is unavailable to this adapter, so it is excluded from automatic headroom balancing. A quota error under the Grok preference retries on a balanced subscription backend. A forced `/grok` never switches backends.

Grok runs in the workspace, reads `AGENTS.md`, and resumes its own sessions. Fuseway passes the `workspace` sandbox when edits are enabled and `read-only` otherwise. Grok MCP calls and subagent spawning are disabled for these child runs. `GROK_BIN` overrides executable discovery.

Replies and reports use model IDs from Grok's terminal `modelUsage` metadata. Terminal usage totals include the input cache buckets and are counted once. Missing or incomplete usage is marked unknown. Costs are recorded only when Grok reports a complete cost. Account access and billing follow your Grok CLI authentication; Fuseway does not assume a consumer Grok subscription covers CLI or API usage.

This connection uses Grok Build's [native headless protocol](https://docs.x.ai/build/cli/headless-scripting). It does not add Grok to the separate fusion MCP server.

## Agent company

Version 0.4.0 includes the repository company CLI and modules in the VSIX. Use `@fuseway /company init`, edit `.fuseway/company.json`, then commit config, `.fuseway/example-mission.json`, `.fuseway/check-greeting.mjs` and `.gitignore`. The default local CEO delegates to a local builder and reviewer. Enable connected frontier profiles explicitly; Grok starts disabled.

Run `@fuseway /company run .fuseway/example-mission.json`, then `/company status`. To compare teams, enable at least two CEO profiles, commit config and use `/company challenge .fuseway/example-mission.json`. Stop with `/company stop run-ID`. The same workflow is available through `fuseway company` or `node PATH-TO-EXTENSION/bin/fuseway.mjs company`.

Each trial reports its workspace at `.fuseway/company/worktrees/run-ID/PROFILE`, and persistent evidence lives in `.fuseway/company/runs/run-ID.json`. Review `git -C PATH diff` and `git -C PATH status`, including untracked files, then copy reviewed changes manually. Source is unchanged; automatic apply is unsupported. Owner checks run externally after protected verifier restoration. Local models can lead; a replacement needs three distinct paired mission wins and more wins than losses. CLI sandboxes are operational containment and token limits are observed stop thresholds. Init/status make no model calls. See the bundled `company/README.md` for mission JSON, budgets, cancellation, crash recovery, exact output locations and election rules.
