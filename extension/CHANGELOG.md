# Changelog

## Unreleased

- **Roles.** Every `@fuseway` request becomes a Planner, Builder, Debugger, Reviewer or Explainer, picked from `/plan`, `/build`, `/debug`, `/review`, `/explain` or the wording, with no model call. Planner, Reviewer and Explainer run read-only. A repo can change or add roles in `.agents/routing.json`.
- **Works without a local model.** The new `fuseway.routing` setting defaults to `auto`: each role picks Claude or Codex and its model until a local model is set up, then local-first. A fresh install with one signed-in CLI isn't asked to set up anything else.
- **Windows:** finds the Claude Code, Codex and Grok CLIs installed by npm (`.cmd` shims) and runs them without a shell, so multi-line prompts arrive intact. Not yet tested on a real Windows machine.
- The request debug file (`.fuseway/debug/last-request.json`) no longer shows up in your repo's `git status`.
- Marketplace metadata: categories, keywords, links, banner, Preview flag, this changelog and the license in the package.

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
