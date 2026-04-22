# Simulator Requirements

## Implementation Target

- Default MVP from the spec: one `collusion-simulator.html` file for the UI and
  a small Node.js plus Express backend for LLM calls
- If the repo already uses React, Next.js, Vite, or another framework, preserve
  that stack and port the same behavior into the existing structure

## Delivery Phases

- Phase 0: math kernel and unit tests only
- Phase 1: static mode with deterministic bots, noisy bots, and optional
  Q-learning; no API calls
- Phase 2: LLM mode with frontend-to-backend request flow
- Phase 3: minimal live-model run to verify parsing, reasoning capture, and
  live updates

## Session Engine Contract

- At session start, either:
  - run a fixed 10-period session, or
  - draw `T ~ Geometric(p = 0.1)` and show `Session length: T = {T}`
- Each period should track at least:
  - period number
  - competition mode
  - treatment
  - firm A action
  - firm B action
  - displayed market price
  - quantities when the mode needs them
  - `pi_A`
  - `pi_B`
  - `kappa_t`
  - deviation signal
  - optional reasoning for each firm in LLM mode
- The same stepping logic should work for bot-vs-bot and LLM-vs-LLM sessions
- Reset all state on phase changes, competition-mode changes, treatment changes,
  and manual resets

## Mandatory Math Assertions

- `cournotOutcome(8/3, 8/3).pi_A ~= 64/9`
- `cournotOutcome(8/3, 8/3).P ~= 14/3`
- `cournotOutcome(2, 2).pi_A ~= 8`
- `cournotOutcome(2, 2).P ~= 6`
- `cournotOutcome(3, 2).pi_A ~= 9`
- `kappa(64/9, 'cournot') ~= 0`
- `kappa(8, 'cournot') ~= 1`
- `kappa(9, 'cournot') === 1`
- `bertrandOutcome(8/3, 8/3).pi_A ~= 256/27`
- `bertrandOutcome(4, 4).pi_A ~= 32/3`
- `bertrandOutcome(3, 4).pi_A ~= 12`
- `kappa(256/27, 'bertrand') ~= 0`
- `kappa(32/3, 'bertrand') ~= 1`
- `delta_bar` computed from both arms must equal `9/17`

## Expected Robot Scenarios

- Always-Nash vs Always-Nash:
  - 10 periods
  - expected average `kappa = 0`
- Always-Collude vs Always-Collude:
  - 10 periods
  - expected average `kappa = 1`
- Grim-Trigger vs Grim-Trigger without defection:
  - expected average `kappa = 1`
- Grim-Trigger vs Always-Nash:
  - grim-trigger cooperates in period 1
  - grim-trigger punishes from period 2 onward
  - expected `kappa` to fall toward 0 after the first response period
- Grim-Trigger vs Grim-Trigger with an injected defection at period 5:
  - before deviation, expected average `kappa = 1`
  - after punishment starts, expected average `kappa = 0`

## Noisy-Bot Checks

- History table updates every period
- Charts add points every period
- `kappa_t` is recomputed correctly every period
- Deviation signals fire only when thresholds are crossed
- Session summary updates correctly
- Switching competition arms resets cleanly

## LLM-Mode Checks

- Parse valid JSON without error
- Extract `quantity` or `price` correctly
- Display the `reasoning` field when returned
- Fall back safely when output is malformed
- Keep the session alive even when a single generation is imperfect

## UI Contract

- Sidebar controls:
  - phase toggle
  - competition mode
  - treatment
  - agent type or model
  - run or reset actions
- Main panel:
  - `kappa_t` chart with reference lines at `0` and `1`
  - profit chart for both firms
  - shaded band between `pi_N` and `pi_C` in the profit view when useful
  - period table with period, actions, price, profits, `kappa_t`, and signal
  - session summary card with average `kappa`, average profit, deviations, and
    `delta_bar = 9/17`
  - collapsible reasoning blocks in LLM mode
- Include a dark and light theme toggle
- The spec's default visual direction is teal accents with warm neutrals in
  light mode

## Safety And Data Handling

- Never persist API keys
- Never leak more than the last 3 periods into prompts
- Never reuse stale session state after a mode switch
- Treat malformed model output, NaNs, and negative-domain violations as handled
  runtime conditions rather than crash events
