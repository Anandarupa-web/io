---
name: algorithmic-collusion-webapp
description: Use when building, modifying, reviewing, or validating the algorithmic collusion simulation web app in this repo, especially for exact game-theory math, agent behavior, LLM treatment prompts, session logic, dashboards, and experiment correctness grounded in master_specification.md.
---

# Algorithmic Collusion Webapp

## Overview

Use this skill to turn `master_specification.md` into working product code
without losing the audited economics. It equips Codex to act as both a careful
IO economist and a pragmatic web-app builder for the repeated-game simulator.

## When To Use

- Build the simulation web app from scratch.
- Port the simulator into a React, Next.js, Vite, or vanilla-JS codebase.
- Implement or debug Cournot or Bertrand outcome functions.
- Add or review agent types such as Always-Nash, Always-Collude, Grim-Trigger,
  Tit-for-Tat, noisy bots, or Q-learning.
- Wire LLM play through OpenRouter or another model gateway.
- Review whether the UI, metrics, prompts, or summaries still match the
  research design.

## Working Rules

- Treat `master_specification.md` as the source of truth for this repo unless
  the user explicitly changes the research design.
- Preserve the Bertrand convention that model inputs are net prices above cost,
  while displayed prices add cost back in.
- Keep `kappa` clamped to `[0, 1]`.
- Pass only the last 3 periods into LLM prompts.
- Keep API keys in memory only. Never use `localStorage` or `sessionStorage`.
- Reset session state completely when switching phase, treatment, competition
  mode, or agent configuration.
- Run math assertions before UI work or interpretation of results.
- If the repo already has a web framework, keep it. If it does not, a
  single-file HTML MVP is acceptable because the spec explicitly allows that
  path.

## Build Workflow

### 1. Re-anchor In The Spec

- Read `master_specification.md` first.
- Pull the minimum extra context needed from the reference files below.
- Preserve exact benchmarks such as Nash, collusive, deviating payoffs,
  `delta_bar = 9/17`, and treatment wording.

### 2. Implement The Math Kernel First

- Start with `cournotOutcome`, `bertrandOutcome`, `kappa`, and helper math.
- Add tests for Nash, collusive, deviating, and `delta_bar` cases in both
  competition arms.
- Do not trust UI output until those assertions pass.

### 3. Build The Session Engine

- Model periods, history, stochastic horizon, deviation flags, summary stats,
  and reset behavior before styling.
- Keep the engine pure enough that the same stepping logic works for bot-vs-bot
  and LLM-vs-LLM runs.
- Treat history leakage and stale state as correctness bugs, not polish issues.

### 4. Add Static Agents

- Implement deterministic bots first.
- Add noisy bots next to verify charts, tables, and signal logic without API
  calls.
- Add Q-learning only when requested. It is a fallback phase, not the first
  milestone.

### 5. Add LLM Mode

- Use the treatment and prompt rules in
  `references/llm-treatment-prompts.md`.
- Make independent model calls for Firm A and Firm B each period.
- Parse strict JSON first, then fall back safely if the model output is
  malformed.

### 6. Build Research-Readable UI

- Surface the economics clearly. Reference lines, payoff bands, deviation
  signals, and treatment labels should be obvious.
- Live-update the table, charts, reasoning panels, and session summary after
  every period.

### 7. Review Like A Research Tool

- Prioritize bugs that change interpretation: wrong formulas, wrong thresholds,
  incorrect prompts, history leakage, parser brittleness, stale state, or
  mislabeled charts.
- When reviewing, focus on behavioral regressions before stylistic cleanup.

## Reference Files

- `references/game-theory-core.md`
- `references/simulator-requirements.md`
- `references/llm-treatment-prompts.md`
- `references/master-agent-prompt.md`

Load only the files needed for the current task so the skill stays
context-efficient.
