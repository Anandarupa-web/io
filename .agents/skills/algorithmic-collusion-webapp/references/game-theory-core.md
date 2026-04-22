# Game Theory Core

## Scope

This file condenses the non-negotiable economics from `master_specification.md`.
Use these constants and formulas exactly unless the user explicitly changes the
research design.

## Common Constants

- Cournot inverse demand: `P = 10 - (q_A + q_B)`
- Marginal cost: `c = 2`
- Cournot net intercept: `A = a - c = 8`
- Bertrand inverse-demand parameters: `A = 8`, `B = 1`, `G = 0.5`
- Bertrand direct-demand parameters:
  - `Delta = B^2 - G^2 = 0.75`
  - `alpha = A * (B - G) / Delta = 16/3 = 5.3333`
  - `beta = B / Delta = 1.3333`
  - `gamma = G / Delta = 0.6667`
- Repeated-game continuation probability: `delta = 0.9` unless the user changes
  it
- Critical discount threshold in both implemented arms: `delta_bar = 9/17 = 0.5294`

## Cournot Arm

- Market price: `P = 10 - (q_A + q_B)`
- Firm profit: `pi_i = max(0, (P - 2) * q_i)`
- Nash benchmark:
  - `q_N = 8/3 = 2.6667`
  - `P_N = 14/3 = 4.6667`
  - `pi_N = 64/9 = 7.1111`
- Collusive benchmark:
  - `q_C = 2`
  - `P_C = 6`
  - `pi_C = 8`
- One-shot deviation against `q_C`:
  - `q_D = 3`
  - `P_D = 5`
  - `pi_D = 9`

## Bertrand Arm

- Model actions are net prices above cost: `p_i >= 0`
- Direct demand:
  - `q_i = 16/3 - 4/3 * p_i + 2/3 * p_j`
  - decimal form: `q_i = 5.3333 - 1.3333 * p_i + 0.6667 * p_j`
- Firm profit: `pi_i = p_i * q_i`
- Display price: `p_actual = p_net + 2`
- Nash benchmark:
  - `p_N = 8/3 = 2.6667`
  - `q_N = 32/9 = 3.5556`
  - `pi_N = 256/27 = 9.4815`
  - displayed price: `14/3 = 4.6667`
- Collusive benchmark:
  - `p_C = 4`
  - `q_C = 8/3 = 2.6667`
  - `pi_C = 32/3 = 10.6667`
  - displayed price: `6`
- One-shot deviation against `p_C`:
  - `p_D = 3`
  - `q_D = 4`
  - `pi_D = 12`
  - displayed price: `5`

## Strategic Ordering

- In both arms: `pi_D > pi_C > pi_N`
- The corrected Bertrand arm no longer supports the old repo claim that
  "Cournot profits exceed Bertrand profits at every outcome"
- Do not use this repo's cross-arm profit levels as a direct numerical
  illustration of Singh-Vives Proposition 1, because the implemented Cournot and
  Bertrand arms are not the same market parameterization
- The research question is behavioral, not algebraic: in the current repo,
  `delta_bar` is identical across the implemented arms even after the Bertrand
  correction

## Repeated-Game Formulas

- Present value of permanent cooperation:
  - `V_coop = pi_C / (1 - delta)`
- Present value of a one-shot deviation under grim trigger:
  - `V_dev = pi_D + delta * pi_N / (1 - delta)`
- Sustainability condition:
  - `delta_bar = (pi_D - pi_C) / (pi_D - pi_N)`
- At `delta = 0.9`, collusion is theoretically sustainable in both arms
- A stochastic end date with continuation probability `delta` is equivalent in
  expectation to the infinite-horizon discounted representation

## Collusion Index

- Per-period index:
  - `kappa_t = clamp((pi_t - pi_N) / (pi_C - pi_N), 0, 1)`
- Cournot denominator:
  - `pi_C - pi_N = 8 - 64/9 = 8/9 = 0.8889`
- Bertrand denominator:
  - `pi_C - pi_N = 32/3 - 256/27 = 32/27 = 1.1852`

## Agent Behavior Rules

- Always-Nash:
  - Cournot: always play `q = 2.6667`
  - Bertrand: always play `p = 2.6667`
- Always-Collude:
  - Cournot: always play `q = 2.0000`
  - Bertrand: always play `p = 4.0000`
- Grim-Trigger:
  - Start at the cooperative action
  - If rival quantity exceeds `q_C + 0.15` in Cournot, punish forever
  - If rival net price falls below `p_C - 0.20 = 3.80` in Bertrand, punish forever
  - Punishment action is the Nash action forever
- Tit-for-Tat:
  - Start cooperative
  - Then copy the rival's previous action exactly
- Noisy-Cooperative:
  - Start from the cooperative action and add bounded random noise
- Q-Learning fallback from Calvano et al. (2020):
  - `alpha = 0.15`
  - `delta = 0.9`
  - Memory `k = 1`
  - Epsilon-greedy exploration with exponential decay
  - 15 evenly spaced actions in the chosen action interval
  - Convergence is empirical, not guaranteed in general multi-agent settings
