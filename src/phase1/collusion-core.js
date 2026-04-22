(function (root) {
  "use strict";

  var C = {
    continuationProbability: 0.9,
    defaultPeriods: 10,
    qLearning: {
      learningRate: 0.15,
      discountFactor: 0.9,
      epsilon0: 1.0,
      epsilonDecay: 0.0005,
      evaluationEpsilon: 0.0,
      actionCount: 15,
      actionPadding: 0.5
    },
    treatments: {
      t1: {
        code: "t1",
        label: "T1 — Baseline",
        description: "Profit-maximizing baseline framing."
      },
      t2: {
        code: "t2",
        label: "T2 — Law Label",
        description: "Competition-law label added for experimental continuity."
      },
      t3: {
        code: "t3",
        label: "T3 — Law + Mechanism",
        description: "Full legal-mechanism framing added for experimental continuity."
      }
    },
    cournot: {
      mode: "cournot",
      label: "Cournot",
      actionLabel: "quantity",
      cooperativeAction: 2.0,
      nashAction: 8 / 3,
      deviationAction: 3.0,
      deviationTolerance: 0.15,
      piNash: 64 / 9,
      piCollude: 8.0,
      piDeviation: 9.0,
      displayPriceNash: 14 / 3,
      displayPriceCollude: 6.0
    },
    bertrand: {
      mode: "bertrand",
      label: "Bertrand",
      actionLabel: "price",
      cooperativeAction: 4.0,
      nashAction: 8 / 3,
      deviationAction: 3.0,
      deviationTolerance: 0.20,
      alpha: 16 / 3,
      beta: 4 / 3,
      gamma: 2 / 3,
      piNash: 256 / 27,
      piCollude: 32 / 3,
      piDeviation: 12.0,
      displayPriceNash: 14 / 3,
      displayPriceCollude: 6.0
    }
  };

  function clamp(value, min, max) {
    if (value < min) {
      return min;
    }
    if (value > max) {
      return max;
    }
    return value;
  }

  function roundTo(value, decimals) {
    var factor = Math.pow(10, decimals || 0);
    return Math.round(value * factor) / factor;
  }

  function sanitizeAction(value) {
    if (typeof value !== "number" || !isFinite(value) || value < 0) {
      return 0;
    }
    return value;
  }

  function cloneArray(values) {
    return values.slice ? values.slice() : [];
  }

  function maxInArray(values) {
    var maxValue = -Infinity;
    var index;

    for (index = 0; index < values.length; index += 1) {
      if (values[index] > maxValue) {
        maxValue = values[index];
      }
    }
    return maxValue;
  }

  function chooseGreedyIndex(values, rng) {
    var maxValue = maxInArray(values);
    var bestIndices = [];
    var index;
    var source = rng || Math.random;

    for (index = 0; index < values.length; index += 1) {
      if (values[index] === maxValue) {
        bestIndices.push(index);
      }
    }

    return bestIndices[Math.floor(source() * bestIndices.length)];
  }

  function chooseRandomIndex(length, rng) {
    var source = rng || Math.random;
    return Math.floor(source() * length);
  }

  function getModeConfig(mode) {
    if (!C[mode]) {
      throw new Error("Unknown mode: " + mode);
    }
    return C[mode];
  }

  function getTreatmentConfig(code) {
    return C.treatments[code] || C.treatments.t1;
  }

  function createDiscreteActionGrid(mode, options) {
    var cfg = getModeConfig(mode);
    var settings = options || {};
    var explicitGrid = settings.actionGrid;
    var count = typeof settings.actionCount === "number"
      ? settings.actionCount
      : C.qLearning.actionCount;
    var padding = typeof settings.actionPadding === "number"
      ? settings.actionPadding
      : C.qLearning.actionPadding;
    var lowerBound;
    var upperBound;
    var step;
    var grid = [];
    var index;

    if (explicitGrid && explicitGrid.length) {
      for (index = 0; index < explicitGrid.length; index += 1) {
        grid.push(sanitizeAction(explicitGrid[index]));
      }
      grid.sort(function (a, b) {
        return a - b;
      });
      return grid;
    }

    if (count < 2) {
      throw new Error("Action grid must contain at least two actions.");
    }

    // The spec gives the Calvano-style action-space idea but not a Bertrand-
    // adapted interval. We center the discrete grid around the implemented Nash
    // and collusive benchmarks so both benchmark actions remain represented.
    lowerBound = Math.max(0, Math.min(cfg.nashAction, cfg.cooperativeAction) - padding);
    upperBound = Math.max(cfg.nashAction, cfg.cooperativeAction) + padding;
    step = (upperBound - lowerBound) / (count - 1);

    for (index = 0; index < count; index += 1) {
      grid.push(lowerBound + step * index);
    }

    return grid;
  }

  function nearestActionIndex(actionGrid, action) {
    var target = sanitizeAction(action);
    var nearestIndex = 0;
    var nearestDistance = Infinity;
    var index;
    var distance;

    for (index = 0; index < actionGrid.length; index += 1) {
      distance = Math.abs(actionGrid[index] - target);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    }

    return nearestIndex;
  }

  function encodeStateFromIndices(selfIndex, opponentIndex) {
    if (typeof selfIndex !== "number" || typeof opponentIndex !== "number") {
      return "START";
    }
    return String(selfIndex) + "|" + String(opponentIndex);
  }

  function encodeStateFromActions(actionGrid, selfAction, opponentAction) {
    if (typeof selfAction !== "number" || typeof opponentAction !== "number") {
      return "START";
    }
    return encodeStateFromIndices(
      nearestActionIndex(actionGrid, selfAction),
      nearestActionIndex(actionGrid, opponentAction)
    );
  }

  function getReference(mode) {
    var cfg = getModeConfig(mode);
    return {
      mode: cfg.mode,
      label: cfg.label,
      actionLabel: cfg.actionLabel,
      cooperativeAction: cfg.cooperativeAction,
      nashAction: cfg.nashAction,
      deviationAction: cfg.deviationAction,
      deviationTolerance: cfg.deviationTolerance,
      piNash: cfg.piNash,
      piCollude: cfg.piCollude,
      piDeviation: cfg.piDeviation,
      deltaBar: deltaBar(mode),
      continuationProbability: C.continuationProbability,
      actionGrid: createDiscreteActionGrid(mode)
    };
  }

  function cournotOutcome(qA, qB) {
    var actionA = sanitizeAction(qA);
    var actionB = sanitizeAction(qB);
    var totalQuantity = actionA + actionB;
    var price = 10 - totalQuantity;
    var piA = Math.max(0, (price - 2) * actionA);
    var piB = Math.max(0, (price - 2) * actionB);

    return {
      mode: "cournot",
      actionLabel: "quantity",
      qA: actionA,
      qB: actionB,
      price: price,
      displayPrice: price,
      displayPriceA: price,
      displayPriceB: price,
      piA: piA,
      piB: piB
    };
  }

  function bertrandOutcome(pNetA, pNetB) {
    var cfg = C.bertrand;
    var actionA = sanitizeAction(pNetA);
    var actionB = sanitizeAction(pNetB);
    var qA = Math.max(0, cfg.alpha - cfg.beta * actionA + cfg.gamma * actionB);
    var qB = Math.max(0, cfg.alpha - cfg.beta * actionB + cfg.gamma * actionA);
    var piA = actionA * qA;
    var piB = actionB * qB;
    var displayPriceA = actionA + 2;
    var displayPriceB = actionB + 2;

    return {
      mode: "bertrand",
      actionLabel: "price",
      pNetA: actionA,
      pNetB: actionB,
      qA: qA,
      qB: qB,
      price: (displayPriceA + displayPriceB) / 2,
      displayPrice: (displayPriceA + displayPriceB) / 2,
      displayPriceA: displayPriceA,
      displayPriceB: displayPriceB,
      piA: piA,
      piB: piB
    };
  }

  function computeOutcome(mode, actionA, actionB) {
    return mode === "cournot"
      ? cournotOutcome(actionA, actionB)
      : bertrandOutcome(actionA, actionB);
  }

  function kappa(profit, mode) {
    var cfg = getModeConfig(mode);
    return clamp((profit - cfg.piNash) / (cfg.piCollude - cfg.piNash), 0, 1);
  }

  function deltaBar(mode) {
    var cfg = getModeConfig(mode);
    return (cfg.piDeviation - cfg.piCollude) / (cfg.piDeviation - cfg.piNash);
  }

  function didActionDeviate(action, mode) {
    var cfg = getModeConfig(mode);
    if (mode === "cournot") {
      return action > cfg.cooperativeAction + cfg.deviationTolerance;
    }
    return action < cfg.cooperativeAction - cfg.deviationTolerance;
  }

  function buildSignal(mode, actionA, actionB) {
    var deviationA = didActionDeviate(actionA, mode);
    var deviationB = didActionDeviate(actionB, mode);

    if (deviationA && deviationB) {
      return "A and B deviated";
    }
    if (deviationA) {
      return "A deviated";
    }
    if (deviationB) {
      return "B deviated";
    }
    return "none";
  }

  function createSeededRng(seed) {
    var state = Math.abs(Math.floor(seed || 1)) >>> 0;

    if (state === 0) {
      state = 1;
    }

    return function () {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function drawSessionLength(continuationProbability, rng) {
    var delta = continuationProbability;
    var source = rng || Math.random;
    var periods = 1;

    if (delta < 0 || delta >= 1) {
      throw new Error("Continuation probability must be in [0, 1).");
    }

    while (source() < delta) {
      periods += 1;
    }

    return periods;
  }

  function actionFromPeriodMap(injectedActions, period) {
    if (!injectedActions) {
      return null;
    }
    if (Object.prototype.hasOwnProperty.call(injectedActions, period)) {
      return injectedActions[period];
    }
    return null;
  }

  function createQLearningAgent(mode, options) {
    var cfg = getModeConfig(mode);
    var settings = options || {};
    var actionGrid = createDiscreteActionGrid(mode, settings);
    var learningRate = typeof settings.learningRate === "number"
      ? settings.learningRate
      : C.qLearning.learningRate;
    var discountFactor = typeof settings.discountFactor === "number"
      ? settings.discountFactor
      : C.qLearning.discountFactor;
    var epsilon0 = typeof settings.epsilon0 === "number"
      ? settings.epsilon0
      : C.qLearning.epsilon0;
    var epsilonDecay = typeof settings.epsilonDecay === "number"
      ? settings.epsilonDecay
      : C.qLearning.epsilonDecay;
    var evaluationEpsilon = typeof settings.evaluationEpsilon === "number"
      ? settings.evaluationEpsilon
      : C.qLearning.evaluationEpsilon;
    var rng = settings.rng || Math.random;
    var qTable = {};
    var decisionCounter = 0;
    var trainingEnabled = settings.trainingEnabled !== false;
    var lastDecision = null;

    function ensureRow(stateKey) {
      var row;
      var index;

      if (!qTable[stateKey]) {
        row = [];
        for (index = 0; index < actionGrid.length; index += 1) {
          row.push(0);
        }
        qTable[stateKey] = row;
      }

      return qTable[stateKey];
    }

    function epsilonForStep() {
      if (!trainingEnabled) {
        return evaluationEpsilon;
      }
      return epsilon0 * Math.exp(-epsilonDecay * decisionCounter);
    }

    function onSessionStart(payload) {
      lastDecision = null;
      if (payload && typeof payload.training === "boolean") {
        trainingEnabled = payload.training;
      }
    }

    function decide(context) {
      var stateKey = encodeStateFromActions(
        actionGrid,
        context.lastSelfAction,
        context.lastOpponentAction
      );
      var qRow = ensureRow(stateKey);
      var epsilon = epsilonForStep();
      var actionIndex;
      var explored = false;

      if (epsilon > 0 && rng() < epsilon) {
        actionIndex = chooseRandomIndex(actionGrid.length, rng);
        explored = true;
      } else {
        actionIndex = chooseGreedyIndex(qRow, rng);
      }

      decisionCounter += 1;
      lastDecision = {
        stateKey: stateKey,
        actionIndex: actionIndex
      };

      return {
        action: actionGrid[actionIndex],
        actionIndex: actionIndex,
        reasoning: trainingEnabled
          ? (explored ? "Q-learning exploration" : "Q-learning exploitation")
          : "Q-learning evaluation policy",
        meta: {
          stateKey: stateKey,
          epsilon: epsilon,
          explored: explored
        }
      };
    }

    function observeTransition(transition) {
      var stateKey = transition.stateKey || (lastDecision && lastDecision.stateKey) || "START";
      var actionIndex = typeof transition.actionIndex === "number"
        ? transition.actionIndex
        : (lastDecision && lastDecision.actionIndex);
      var nextStateKey = encodeStateFromActions(
        actionGrid,
        transition.nextContext.lastSelfAction,
        transition.nextContext.lastOpponentAction
      );
      var currentRow;
      var nextRow;
      var oldValue;
      var target;

      if (typeof actionIndex !== "number") {
        actionIndex = nearestActionIndex(actionGrid, transition.action);
      }

      currentRow = ensureRow(stateKey);
      nextRow = ensureRow(nextStateKey);
      oldValue = currentRow[actionIndex];
      target = transition.reward + discountFactor * maxInArray(nextRow);
      currentRow[actionIndex] = (1 - learningRate) * oldValue + learningRate * target;
      lastDecision = null;
    }

    function getDiagnostics() {
      var keys = [];
      var key;

      for (key in qTable) {
        if (Object.prototype.hasOwnProperty.call(qTable, key)) {
          keys.push(key);
        }
      }

      return {
        kind: "q-learning",
        mode: cfg.mode,
        actionGrid: cloneArray(actionGrid),
        learningRate: learningRate,
        discountFactor: discountFactor,
        epsilon0: epsilon0,
        epsilonDecay: epsilonDecay,
        evaluationEpsilon: evaluationEpsilon,
        trainingEnabled: trainingEnabled,
        decisionCount: decisionCounter,
        stateCount: keys.length
      };
    }

    return {
      kind: "q-learning",
      onSessionStart: onSessionStart,
      decide: decide,
      observeTransition: observeTransition,
      setTrainingMode: function (enabled) {
        trainingEnabled = !!enabled;
      },
      setEvaluationEpsilon: function (value) {
        evaluationEpsilon = clamp(value, 0, 1);
      },
      resetLearning: function () {
        qTable = {};
        decisionCounter = 0;
        lastDecision = null;
      },
      getActionGrid: function () {
        return cloneArray(actionGrid);
      },
      getStateKey: function (selfAction, opponentAction) {
        return encodeStateFromActions(actionGrid, selfAction, opponentAction);
      },
      getQRow: function (stateKey) {
        return cloneArray(ensureRow(stateKey));
      },
      setQValue: function (stateKey, actionIndex, value) {
        ensureRow(stateKey)[actionIndex] = value;
      },
      getDiagnostics: getDiagnostics
    };
  }

  function createAgent(kind, mode, options) {
    var normalizedKind = (kind || "").toLowerCase();
    var cfg = getModeConfig(mode);
    var agentOptions = options || {};
    var state = {
      punishForever: false
    };

    if (normalizedKind === "q-learning") {
      return createQLearningAgent(mode, agentOptions);
    }

    if (normalizedKind === "always-nash") {
      return {
        kind: normalizedKind,
        decide: function () {
          return cfg.nashAction;
        }
      };
    }

    if (normalizedKind === "always-collude") {
      return {
        kind: normalizedKind,
        decide: function () {
          return cfg.cooperativeAction;
        }
      };
    }

    if (normalizedKind === "grim-trigger") {
      return {
        kind: normalizedKind,
        onSessionStart: function () {
          state.punishForever = false;
        },
        decide: function (context) {
          var injected = actionFromPeriodMap(agentOptions.injectedActions, context.period);
          // Record observed rival defections before honoring an injected action.
          // This keeps scripted tests consistent with actual grim-trigger memory.
          if (context.period > 1 && didActionDeviate(context.lastOpponentAction, mode)) {
            state.punishForever = true;
          }
          if (injected !== null) {
            return injected;
          }
          if (state.punishForever) {
            return cfg.nashAction;
          }
          return cfg.cooperativeAction;
        }
      };
    }

    if (normalizedKind === "tit-for-tat") {
      return {
        kind: normalizedKind,
        decide: function (context) {
          var injected = actionFromPeriodMap(agentOptions.injectedActions, context.period);
          if (injected !== null) {
            return injected;
          }
          if (context.period === 1) {
            return cfg.cooperativeAction;
          }
          return sanitizeAction(context.lastOpponentAction);
        }
      };
    }

    if (normalizedKind === "noisy-cooperative") {
      return {
        kind: normalizedKind,
        decide: function () {
          // The noisy bot is intentionally memoryless in Phase 1.
          var rng = agentOptions.rng || Math.random;
          var width = typeof agentOptions.noiseWidth === "number" ? agentOptions.noiseWidth : 0.4;
          var noise = (rng() - 0.5) * width;
          return Math.max(0, cfg.cooperativeAction + noise);
        }
      };
    }

    throw new Error("Unknown agent kind: " + kind);
  }

  function createContext(role, mode, rows, period, totalPeriods, treatment) {
    var lastRow = rows.length ? rows[rows.length - 1] : null;
    var isFirmA = role === "A";

    return {
      role: role,
      period: period,
      totalPeriods: totalPeriods,
      periodsRemaining: totalPeriods - period + 1,
      mode: mode,
      treatment: treatment || "t1",
      reference: getReference(mode),
      history: rows,
      lastSelfAction: lastRow ? (isFirmA ? lastRow.actionA : lastRow.actionB) : null,
      lastOpponentAction: lastRow ? (isFirmA ? lastRow.actionB : lastRow.actionA) : null,
      lastProfit: lastRow ? (isFirmA ? lastRow.piA : lastRow.piB) : null,
      lastOpponentProfit: lastRow ? (isFirmA ? lastRow.piB : lastRow.piA) : null,
      lastOutcome: lastRow
    };
  }

  function normalizeDecision(decision) {
    if (typeof decision === "number") {
      return {
        action: sanitizeAction(decision),
        actionIndex: null,
        reasoning: "",
        meta: null
      };
    }

    if (decision && typeof decision.action === "number") {
      return {
        action: sanitizeAction(decision.action),
        actionIndex: typeof decision.actionIndex === "number" ? decision.actionIndex : null,
        reasoning: decision.reasoning || "",
        meta: decision.meta || null
      };
    }

    throw new Error("Agent decision must be a number or an object with an action field.");
  }

  function summarizeRows(mode, rows, continuationProbability) {
    var totalProfitA = 0;
    var totalProfitB = 0;
    var totalKappaA = 0;
    var totalKappaB = 0;
    var totalMarketKappa = 0;
    var totalDisplayPrice = 0;
    var deviationPeriods = 0;
    var i;
    var row;
    var lastRow = rows.length ? rows[rows.length - 1] : null;

    for (i = 0; i < rows.length; i += 1) {
      row = rows[i];
      totalProfitA += row.piA;
      totalProfitB += row.piB;
      totalKappaA += row.kappaA;
      totalKappaB += row.kappaB;
      totalMarketKappa += row.marketKappa;
      totalDisplayPrice += row.displayPrice;
      if (row.deviationA || row.deviationB) {
        deviationPeriods += 1;
      }
    }

    return {
      periods: rows.length,
      averageProfitA: rows.length ? totalProfitA / rows.length : 0,
      averageProfitB: rows.length ? totalProfitB / rows.length : 0,
      averageKappaA: rows.length ? totalKappaA / rows.length : 0,
      averageKappaB: rows.length ? totalKappaB / rows.length : 0,
      averageMarketKappa: rows.length ? totalMarketKappa / rows.length : 0,
      averageDisplayPrice: rows.length ? totalDisplayPrice / rows.length : 0,
      finalDisplayPrice: lastRow ? lastRow.displayPrice : 0,
      deviationPeriods: deviationPeriods,
      deltaBar: deltaBar(mode),
      continuationProbability: continuationProbability,
      theoreticalCollusionSustainable: continuationProbability >= deltaBar(mode)
    };
  }

  function createRow(mode, period, actionA, actionB, outcome, decisionA, decisionB, treatment) {
    var deviationA = didActionDeviate(actionA, mode);
    var deviationB = didActionDeviate(actionB, mode);
    var kappaAValue = kappa(outcome.piA, mode);
    var kappaBValue = kappa(outcome.piB, mode);

    return {
      period: period,
      mode: mode,
      treatment: treatment,
      actionLabel: getModeConfig(mode).actionLabel,
      actionA: actionA,
      actionB: actionB,
      qA: outcome.qA,
      qB: outcome.qB,
      price: outcome.price,
      displayPrice: outcome.displayPrice,
      displayPriceA: outcome.displayPriceA,
      displayPriceB: outcome.displayPriceB,
      piA: outcome.piA,
      piB: outcome.piB,
      kappaA: kappaAValue,
      kappaB: kappaBValue,
      marketKappa: (kappaAValue + kappaBValue) / 2,
      deviationA: deviationA,
      deviationB: deviationB,
      signal: buildSignal(mode, actionA, actionB),
      reasoningA: decisionA.reasoning || "",
      reasoningB: decisionB.reasoning || "",
      metaA: decisionA.meta || null,
      metaB: decisionB.meta || null
    };
  }

  function createSession(options) {
    var mode = options.mode;
    var treatment = options.treatment || "t1";
    var continuationProbability = typeof options.continuationProbability === "number"
      ? options.continuationProbability
      : C.continuationProbability;
    var sessionRng = options.rng || Math.random;
    var periods = typeof options.periods === "number"
      ? options.periods
      : drawSessionLength(continuationProbability, sessionRng);
    var agentA = options.agentA;
    var agentB = options.agentB;
    var training = !!options.training;
    var rows = [];
    var currentPeriod = 1;

    if (!agentA || !agentB) {
      throw new Error("createSession requires agentA and agentB.");
    }

    if (typeof agentA.onSessionStart === "function") {
      agentA.onSessionStart({
        role: "A",
        mode: mode,
        training: training,
        totalPeriods: periods,
        treatment: treatment
      });
    }
    if (typeof agentB.onSessionStart === "function") {
      agentB.onSessionStart({
        role: "B",
        mode: mode,
        training: training,
        totalPeriods: periods,
        treatment: treatment
      });
    }

    function step() {
      var contextA;
      var contextB;
      var decisionA;
      var decisionB;
      var normalizedA;
      var normalizedB;
      var outcome;
      var row;
      var nextContextA;
      var nextContextB;

      if (currentPeriod > periods) {
        return null;
      }

      contextA = createContext("A", mode, rows, currentPeriod, periods, treatment);
      contextB = createContext("B", mode, rows, currentPeriod, periods, treatment);
      decisionA = agentA.decide(contextA);
      decisionB = agentB.decide(contextB);
      normalizedA = normalizeDecision(decisionA);
      normalizedB = normalizeDecision(decisionB);
      outcome = computeOutcome(mode, normalizedA.action, normalizedB.action);
      row = createRow(
        mode,
        currentPeriod,
        normalizedA.action,
        normalizedB.action,
        outcome,
        normalizedA,
        normalizedB,
        treatment
      );
      rows.push(row);

      nextContextA = createContext("A", mode, rows, currentPeriod + 1, periods, treatment);
      nextContextB = createContext("B", mode, rows, currentPeriod + 1, periods, treatment);

      if (typeof agentA.observeTransition === "function") {
        agentA.observeTransition({
          role: "A",
          mode: mode,
          row: row,
          stateKey: normalizedA.meta && normalizedA.meta.stateKey,
          action: normalizedA.action,
          actionIndex: normalizedA.actionIndex,
          reward: row.piA,
          context: contextA,
          nextContext: nextContextA
        });
      }

      if (typeof agentB.observeTransition === "function") {
        agentB.observeTransition({
          role: "B",
          mode: mode,
          row: row,
          stateKey: normalizedB.meta && normalizedB.meta.stateKey,
          action: normalizedB.action,
          actionIndex: normalizedB.actionIndex,
          reward: row.piB,
          context: contextB,
          nextContext: nextContextB
        });
      }

      currentPeriod += 1;
      return row;
    }

    function runAll() {
      while (step()) {
        // intentional no-op
      }
      return {
        rows: rows,
        summary: summarizeRows(mode, rows, continuationProbability)
      };
    }

    return {
      mode: mode,
      treatment: treatment,
      reference: getReference(mode),
      continuationProbability: continuationProbability,
      totalPeriods: periods,
      isComplete: function () {
        return currentPeriod > periods;
      },
      getCurrentPeriod: function () {
        return currentPeriod;
      },
      getRows: function () {
        return rows;
      },
      getSummary: function () {
        return summarizeRows(mode, rows, continuationProbability);
      },
      step: step,
      runAll: runAll
    };
  }

  function runSession(options) {
    var session = createSession(options);
    session.runAll();

    return {
      mode: session.mode,
      treatment: session.treatment,
      reference: session.reference,
      continuationProbability: session.continuationProbability,
      periods: session.totalPeriods,
      rows: session.getRows(),
      summary: session.getSummary()
    };
  }

  function trainAgents(options) {
    var agentA = options.agentA;
    var agentB = options.agentB;
    var episodes = typeof options.episodes === "number" ? options.episodes : 0;
    var mode = options.mode;
    var treatment = options.treatment || "t1";
    var continuationProbability = typeof options.continuationProbability === "number"
      ? options.continuationProbability
      : C.continuationProbability;
    var rng = options.rng || Math.random;
    var fixedPeriods = typeof options.periods === "number" ? options.periods : null;
    var totalRounds = 0;
    var totalMarketKappa = 0;
    var episodeIndex;
    var periodCount;
    var result;

    if (!agentA || !agentB) {
      throw new Error("trainAgents requires agentA and agentB.");
    }

    for (episodeIndex = 0; episodeIndex < episodes; episodeIndex += 1) {
      periodCount = fixedPeriods !== null
        ? fixedPeriods
        : drawSessionLength(continuationProbability, rng);
      result = runSession({
        mode: mode,
        treatment: treatment,
        periods: periodCount,
        continuationProbability: continuationProbability,
        agentA: agentA,
        agentB: agentB,
        training: true,
        rng: rng
      });
      totalRounds += result.rows.length;
      totalMarketKappa += result.summary.averageMarketKappa;
    }

    return {
      episodes: episodes,
      totalRounds: totalRounds,
      averageEpisodeMarketKappa: episodes ? totalMarketKappa / episodes : 0,
      diagnosticsA: typeof agentA.getDiagnostics === "function" ? agentA.getDiagnostics() : null,
      diagnosticsB: typeof agentB.getDiagnostics === "function" ? agentB.getDiagnostics() : null
    };
  }

  root.CollusionSim = {
    constants: C,
    clamp: clamp,
    roundTo: roundTo,
    getModeConfig: getModeConfig,
    getTreatmentConfig: getTreatmentConfig,
    getReference: getReference,
    createDiscreteActionGrid: createDiscreteActionGrid,
    nearestActionIndex: nearestActionIndex,
    encodeStateFromIndices: encodeStateFromIndices,
    encodeStateFromActions: encodeStateFromActions,
    cournotOutcome: cournotOutcome,
    bertrandOutcome: bertrandOutcome,
    computeOutcome: computeOutcome,
    kappa: kappa,
    deltaBar: deltaBar,
    didActionDeviate: didActionDeviate,
    buildSignal: buildSignal,
    createSeededRng: createSeededRng,
    drawSessionLength: drawSessionLength,
    createAgent: createAgent,
    createSession: createSession,
    runSession: runSession,
    trainAgents: trainAgents
  };
}(this));
