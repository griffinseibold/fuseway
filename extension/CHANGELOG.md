# Changelog

## 0.5.0

First Marketplace release.

- **Works without a GitHub account.** VS Code needs a chat model for every request, so Fuseway adds one, backed by your Claude Code or Codex sign-in. Chosen on its own, it answers read-only through whichever plan has room.
- **Connect in one step.** Fuseway asks which plans you have; a terminal installs Claude Code or Codex and signs you in. With nothing connected, `@fuseway` explains and offers the button instead of failing.
- **Status bar:** what's left of each subscription, and a menu to turn the local model on or off, set one up, connect, and check setup.
- **Roles.** Every request becomes a Planner, Builder, Debugger, Reviewer or Explainer, picked from `/plan`, `/build`, `/debug`, `/review`, `/explain` or the wording, with no model call. Planner, Reviewer and Explainer run read-only. A repo can change or add roles in `.agents/routing.json`.
- **No local model needed.** Each role picks Claude or Codex and its model. `fuseway.useLocalModel` (replacing `fuseway.routing`) turns local-first routing on or off once a local model is set up.
- **Claude can prove its changes:** Builder and Debugger on Claude may run common test, build and lint commands; anything else it wanted to run is named in the reply.
- `fuseway.claudeModel` and `fuseway.codexEffort` apply in every mode; empty lets each role pick.
- **Windows:** finds npm-installed CLIs and runs them without a shell, so multi-line prompts arrive intact. Setup terminals run the bundled CLI directly, the same in PowerShell, cmd.exe and bash.
- **Agent company grading:** a check the team made hang counts as a failure; every run checks acceptance at the baseline first; a check that flips on rerun is flagged flaky and kept out of elections; partial credit and token tie-breaks; a CEO plan wrapped in prose or a fenced block is read instead of failing the team; `company report` scoreboard.
- The request debug file (`.fuseway/debug/`) no longer shows up in `git status`.

## 0.4.1 (2026-11-21)

- Fuseway icon in VS Code and the README.

## 0.4.0 (2026-11-21)

- **Agent company** (`@fuseway /company`): a CEO model delegates a mission to builders and reviewers in isolated git worktrees, and your own check grades the result. Experimental.
- **Attachments reach the agent.** Attached and pasted files are passed to the agent as paths; PDFs and images go to Claude.
- **Skills:** requests that match a bundled skill (security audit, debugging, API design and others) tell the agent to follow it.
- **Grok Build** through its official CLI: `/grok`, or `fuseway.frontier: grok`.
- Replies say when the agent stopped before finishing.
- MIT license. Six third-party skills vendored at pinned commits.

## 0.3.0 (2026-11-21)

First release as Fuseway (formerly loadout).

- `@fuseway` chat participant that routes each request itself: local model, Claude Code or Codex.
- Local-first routing: structural rules, then a 79-rule catalog matched by the local model, with Claude Haiku as a tie-breaker.
- Picks Claude or Codex by how much of each subscription's 5-hour and weekly windows is left, and keeps a reserve of Claude for your own sessions.
- A background learner scores routers on real outcomes and promotes a better one when the evidence is clear.
- Machine setup from VS Code: Check Setup, Set Up Local Model, Add to This Repo.
