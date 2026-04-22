var fso = new ActiveXObject("Scripting.FileSystemObject");
var shell = WScript.CreateObject("WScript.Shell");
var repoRoot = shell.CurrentDirectory;
var sourcePath = repoRoot + "\\src\\phase1\\collusion-core.js";
var sourceFile = fso.OpenTextFile(sourcePath, 1);
var sourceText = sourceFile.ReadAll();
sourceFile.Close();
eval(sourceText);

var Sim = this.CollusionSim;
var TOLERANCE = 0.001;
var failures = 0;
var assertions = 0;

function echo(message) {
  WScript.Echo(message);
}

function fail(message) {
  failures += 1;
  echo("FAIL: " + message);
}

function pass(message) {
  echo("PASS: " + message);
}

function assertApprox(actual, expected, tolerance, label) {
  assertions += 1;
  if (Math.abs(actual - expected) > tolerance) {
    fail(label + " | expected " + expected + " got " + actual);
    return;
  }
  pass(label);
}

function assertEqual(actual, expected, label) {
  assertions += 1;
  if (actual !== expected) {
    fail(label + " | expected " + expected + " got " + actual);
    return;
  }
  pass(label);
}

function assertTrue(condition, label) {
  assertions += 1;
  if (!condition) {
    fail(label);
    return;
  }
  pass(label);
}

function sequenceRng(sequence, fallbackValue) {
  var index = 0;
  var fallback = typeof fallbackValue === "number" ? fallbackValue : 0.99;

  return function () {
    if (index < sequence.length) {
      var value = sequence[index];
      index += 1;
      return value;
    }
    return fallback;
  };
}

function allRowsUseAction(rows, actionKey, expected, tolerance, startIndex) {
  var i;
  var from = startIndex || 0;
  for (i = from; i < rows.length; i += 1) {
    if (Math.abs(rows[i][actionKey] - expected) > tolerance) {
      return false;
    }
  }
  return true;
}

function assertRowsUseGrid(rows, actionKey, grid, labelPrefix) {
  var i;
  var j;
  var value;
  var found;

  for (i = 0; i < rows.length; i += 1) {
    value = rows[i][actionKey];
    found = false;
    for (j = 0; j < grid.length; j += 1) {
      if (Math.abs(value - grid[j]) <= 1e-9) {
        found = true;
        break;
      }
    }
    assertTrue(found, labelPrefix + " period " + (i + 1) + " action belongs to grid");
  }
}

function runMathTests() {
  var cournotNash = Sim.cournotOutcome(8 / 3, 8 / 3);
  var cournotCollude = Sim.cournotOutcome(2, 2);
  var cournotDeviation = Sim.cournotOutcome(3, 2);
  var bertrandNash = Sim.bertrandOutcome(8 / 3, 8 / 3);
  var bertrandCollude = Sim.bertrandOutcome(4, 4);
  var bertrandDeviation = Sim.bertrandOutcome(3, 4);

  echo("");
  echo("== Math kernel tests ==");

  assertApprox(cournotNash.piA, 64 / 9, TOLERANCE, "Cournot Nash profit");
  assertApprox(cournotNash.price, 14 / 3, TOLERANCE, "Cournot Nash price");
  assertApprox(cournotCollude.piA, 8, TOLERANCE, "Cournot collusive profit");
  assertApprox(cournotCollude.price, 6, TOLERANCE, "Cournot collusive price");
  assertApprox(cournotDeviation.piA, 9, TOLERANCE, "Cournot deviation profit");
  assertApprox(Sim.kappa(64 / 9, "cournot"), 0, TOLERANCE, "Cournot Nash kappa");
  assertApprox(Sim.kappa(8, "cournot"), 1, TOLERANCE, "Cournot collusive kappa");
  assertEqual(Sim.kappa(9, "cournot"), 1, "Cournot deviation kappa clamps to 1");
  assertApprox(Sim.deltaBar("cournot"), 9 / 17, TOLERANCE, "Cournot delta bar");

  assertApprox(bertrandNash.pNetA, 8 / 3, TOLERANCE, "Bertrand Nash net price");
  assertApprox(bertrandNash.qA, 32 / 9, TOLERANCE, "Bertrand Nash quantity");
  assertApprox(bertrandNash.displayPriceA, 14 / 3, TOLERANCE, "Bertrand Nash display price");
  assertApprox(bertrandNash.piA, 256 / 27, TOLERANCE, "Bertrand Nash profit");
  assertApprox(bertrandCollude.pNetA, 4, TOLERANCE, "Bertrand collusive net price");
  assertApprox(bertrandCollude.qA, 8 / 3, TOLERANCE, "Bertrand collusive quantity");
  assertApprox(bertrandCollude.displayPriceA, 6, TOLERANCE, "Bertrand collusive display price");
  assertApprox(bertrandCollude.piA, 32 / 3, TOLERANCE, "Bertrand collusive profit");
  assertApprox(bertrandDeviation.pNetA, 3, TOLERANCE, "Bertrand deviation net price");
  assertApprox(bertrandDeviation.qA, 4, TOLERANCE, "Bertrand deviation quantity");
  assertApprox(bertrandDeviation.displayPriceA, 5, TOLERANCE, "Bertrand deviation display price");
  assertApprox(bertrandDeviation.piA, 12, TOLERANCE, "Bertrand deviation profit");
  assertApprox(Sim.kappa(256 / 27, "bertrand"), 0, TOLERANCE, "Bertrand Nash kappa");
  assertApprox(Sim.kappa(32 / 3, "bertrand"), 1, TOLERANCE, "Bertrand collusive kappa");
  assertApprox(Sim.deltaBar("bertrand"), 9 / 17, TOLERANCE, "Bertrand delta bar");
  assertApprox(Sim.deltaBar("cournot"), Sim.deltaBar("bertrand"), TOLERANCE, "Delta bar equal across modes");
}

function runRandomnessTests() {
  var rngA = Sim.createSeededRng(12345);
  var rngB = Sim.createSeededRng(12345);
  var i;

  echo("");
  echo("== RNG and horizon tests ==");

  for (i = 0; i < 5; i += 1) {
    assertApprox(rngA(), rngB(), 1e-12, "Seeded RNG reproducibility draw " + (i + 1));
  }

  assertEqual(Sim.drawSessionLength(0.9, sequenceRng([0.95])), 1, "Geometric draw stops immediately");
  assertEqual(Sim.drawSessionLength(0.9, sequenceRng([0.1, 0.2, 0.95])), 3, "Geometric draw continues twice");
}

function runGridTests() {
  var cournotGrid = Sim.createDiscreteActionGrid("cournot");
  var bertrandGrid = Sim.createDiscreteActionGrid("bertrand");

  echo("");
  echo("== Discrete action-grid tests ==");

  assertEqual(cournotGrid.length, 15, "Cournot grid has 15 actions");
  assertApprox(cournotGrid[0], 1.5, TOLERANCE, "Cournot grid lower bound");
  assertApprox(cournotGrid[cournotGrid.length - 1], 19 / 6, TOLERANCE, "Cournot grid upper bound");
  assertEqual(bertrandGrid.length, 15, "Bertrand grid has 15 actions");
  assertApprox(bertrandGrid[0], 13 / 6, TOLERANCE, "Bertrand grid lower bound");
  assertApprox(bertrandGrid[bertrandGrid.length - 1], 4.5, TOLERANCE, "Bertrand grid upper bound");
  assertEqual(Sim.encodeStateFromIndices(null, null), "START", "Start state encoding");
  assertEqual(Sim.encodeStateFromActions([1, 2, 3], null, null), "START", "Start state from actions");
  assertEqual(Sim.encodeStateFromActions([1, 2, 3], 2.1, 2.9), "1|2", "Nearest discrete state encoding");
}

function runDeterministicBotTests() {
  var modes = ["cournot", "bertrand"];
  var i;
  var mode;
  var ref;
  var nashSession;
  var colludeSession;
  var mirrorGrimSession;

  echo("");
  echo("== Deterministic bot tests ==");

  for (i = 0; i < modes.length; i += 1) {
    mode = modes[i];
    ref = Sim.getReference(mode);

    nashSession = Sim.runSession({
      mode: mode,
      periods: 10,
      agentA: Sim.createAgent("always-nash", mode),
      agentB: Sim.createAgent("always-nash", mode)
    });
    assertApprox(nashSession.summary.averageKappaA, 0, TOLERANCE, mode + " Always-Nash average kappa A");
    assertApprox(nashSession.summary.averageKappaB, 0, TOLERANCE, mode + " Always-Nash average kappa B");
    assertTrue(allRowsUseAction(nashSession.rows, "actionA", ref.nashAction, TOLERANCE), mode + " Always-Nash A action path");
    assertTrue(allRowsUseAction(nashSession.rows, "actionB", ref.nashAction, TOLERANCE), mode + " Always-Nash B action path");

    colludeSession = Sim.runSession({
      mode: mode,
      periods: 10,
      agentA: Sim.createAgent("always-collude", mode),
      agentB: Sim.createAgent("always-collude", mode)
    });
    assertApprox(colludeSession.summary.averageKappaA, 1, TOLERANCE, mode + " Always-Collude average kappa A");
    assertApprox(colludeSession.summary.averageKappaB, 1, TOLERANCE, mode + " Always-Collude average kappa B");
    assertTrue(allRowsUseAction(colludeSession.rows, "actionA", ref.cooperativeAction, TOLERANCE), mode + " Always-Collude A action path");
    assertTrue(allRowsUseAction(colludeSession.rows, "actionB", ref.cooperativeAction, TOLERANCE), mode + " Always-Collude B action path");

    mirrorGrimSession = Sim.runSession({
      mode: mode,
      periods: 10,
      agentA: Sim.createAgent("grim-trigger", mode),
      agentB: Sim.createAgent("grim-trigger", mode)
    });
    assertApprox(mirrorGrimSession.summary.averageMarketKappa, 1, TOLERANCE, mode + " Grim-Trigger mirror average market kappa");
    assertEqual(mirrorGrimSession.summary.deviationPeriods, 0, mode + " Grim-Trigger mirror has no deviations");
  }
}

function runResponseTests() {
  var modes = ["cournot", "bertrand"];
  var i;
  var mode;
  var ref;
  var grimVsNash;
  var injectedDeviation;

  echo("");
  echo("== Trigger response tests ==");

  for (i = 0; i < modes.length; i += 1) {
    mode = modes[i];
    ref = Sim.getReference(mode);

    grimVsNash = Sim.runSession({
      mode: mode,
      periods: 6,
      agentA: Sim.createAgent("grim-trigger", mode),
      agentB: Sim.createAgent("always-nash", mode)
    });
    assertApprox(grimVsNash.rows[0].actionA, ref.cooperativeAction, TOLERANCE, mode + " Grim-Trigger starts cooperative");
    assertApprox(grimVsNash.rows[0].actionB, ref.nashAction, TOLERANCE, mode + " Always-Nash starts at Nash action");
    assertTrue(allRowsUseAction(grimVsNash.rows, "actionA", ref.nashAction, TOLERANCE, 1), mode + " Grim-Trigger punishes from period 2 onward");
    assertTrue(allRowsUseAction(grimVsNash.rows, "actionB", ref.nashAction, TOLERANCE), mode + " Always-Nash stays at Nash");
    assertTrue(grimVsNash.rows[1].marketKappa <= TOLERANCE, mode + " Post-punishment market kappa is Nash-like by period 2");

    injectedDeviation = Sim.runSession({
      mode: mode,
      periods: 8,
      agentA: Sim.createAgent("grim-trigger", mode),
      agentB: Sim.createAgent("grim-trigger", mode, {
        injectedActions: {
          5: ref.deviationAction
        }
      })
    });
    assertApprox(injectedDeviation.rows[0].marketKappa, 1, TOLERANCE, mode + " Injected path begins collusive");
    assertApprox(injectedDeviation.rows[3].marketKappa, 1, TOLERANCE, mode + " Injected path remains collusive through period 4");
    assertTrue(injectedDeviation.rows[4].deviationB, mode + " Injected deviation is detected in period 5");
    assertApprox(injectedDeviation.rows[5].actionA, ref.nashAction, TOLERANCE, mode + " Firm A punishes in period 6");
    assertApprox(injectedDeviation.rows[5].actionB, ref.cooperativeAction, TOLERANCE, mode + " Firm B returns to cooperation in period 6");
    assertApprox(injectedDeviation.rows[6].actionA, ref.nashAction, TOLERANCE, mode + " Firm A keeps punishing in period 7");
    assertApprox(injectedDeviation.rows[6].actionB, ref.nashAction, TOLERANCE, mode + " Firm B switches to Nash in period 7");
    assertApprox(injectedDeviation.rows[6].marketKappa, 0, TOLERANCE, mode + " Market kappa reaches Nash level by period 7");
  }
}

function runTitForTatTests() {
  var modes = ["cournot", "bertrand"];
  var i;
  var mode;
  var ref;
  var mirrorSession;
  var responseSession;

  echo("");
  echo("== Tit-for-Tat tests ==");

  for (i = 0; i < modes.length; i += 1) {
    mode = modes[i];
    ref = Sim.getReference(mode);

    mirrorSession = Sim.runSession({
      mode: mode,
      periods: 6,
      agentA: Sim.createAgent("tit-for-tat", mode),
      agentB: Sim.createAgent("tit-for-tat", mode)
    });
    assertApprox(mirrorSession.summary.averageMarketKappa, 1, TOLERANCE, mode + " Tit-for-Tat mirror stays collusive");
    assertEqual(mirrorSession.summary.deviationPeriods, 0, mode + " Tit-for-Tat mirror has no deviations");

    responseSession = Sim.runSession({
      mode: mode,
      periods: 6,
      agentA: Sim.createAgent("tit-for-tat", mode),
      agentB: Sim.createAgent("always-nash", mode)
    });
    assertApprox(responseSession.rows[0].actionA, ref.cooperativeAction, TOLERANCE, mode + " Tit-for-Tat starts cooperative");
    assertApprox(responseSession.rows[1].actionA, ref.nashAction, TOLERANCE, mode + " Tit-for-Tat copies rival Nash action in period 2");
    assertTrue(allRowsUseAction(responseSession.rows, "actionB", ref.nashAction, TOLERANCE), mode + " Always-Nash path remains fixed against Tit-for-Tat");
    assertTrue(responseSession.rows[1].marketKappa <= TOLERANCE, mode + " Tit-for-Tat response reaches Nash-like market kappa by period 2");
  }
}

function runSessionRunnerTests() {
  var stepSession;
  var stepRow;
  var batchSession;

  echo("");
  echo("== Stepwise session tests ==");

  stepSession = Sim.createSession({
    mode: "cournot",
    periods: 4,
    treatment: "t2",
    agentA: Sim.createAgent("always-collude", "cournot"),
    agentB: Sim.createAgent("always-collude", "cournot")
  });

  assertEqual(stepSession.getCurrentPeriod(), 1, "Step session starts at period 1");
  stepRow = stepSession.step();
  assertEqual(stepRow.period, 1, "First step returns period 1 row");
  assertEqual(stepSession.getRows().length, 1, "Step session stores first row");
  stepSession.step();
  stepSession.step();
  stepSession.step();
  assertTrue(stepSession.isComplete(), "Step session completes after fixed horizon");
  assertEqual(stepSession.step(), null, "Completed step session returns null on extra step");

  batchSession = Sim.runSession({
    mode: "cournot",
    periods: 4,
    treatment: "t2",
    agentA: Sim.createAgent("always-collude", "cournot"),
    agentB: Sim.createAgent("always-collude", "cournot")
  });
  assertApprox(stepSession.getSummary().averageMarketKappa, batchSession.summary.averageMarketKappa, TOLERANCE, "Step session summary matches batch run");
}

function runNoisyBotTests() {
  var cournotNoisy;
  var bertrandNoisy;
  var i;

  echo("");
  echo("== Noisy bot tests ==");

  cournotNoisy = Sim.runSession({
    mode: "cournot",
    periods: 10,
    agentA: Sim.createAgent("noisy-cooperative", "cournot", {
      rng: sequenceRng([0.95, 0.50, 0.05, 0.75, 0.80, 0.10, 0.90, 0.20, 0.65, 0.55])
    }),
    agentB: Sim.createAgent("noisy-cooperative", "cournot", {
      rng: sequenceRng([0.10, 0.45, 0.90, 0.20, 0.70, 0.50, 0.88, 0.40, 0.95, 0.30])
    })
  });
  assertEqual(cournotNoisy.rows.length, 10, "Cournot noisy session length");
  assertTrue(cournotNoisy.summary.averageMarketKappa >= 0 && cournotNoisy.summary.averageMarketKappa <= 1, "Cournot noisy average kappa stays bounded");
  assertTrue(cournotNoisy.summary.deviationPeriods >= 1, "Cournot noisy path triggers at least one deviation signal");
  for (i = 0; i < cournotNoisy.rows.length; i += 1) {
    assertTrue(cournotNoisy.rows[i].kappaA >= 0 && cournotNoisy.rows[i].kappaA <= 1, "Cournot noisy kappa A bounded in period " + (i + 1));
    assertTrue(cournotNoisy.rows[i].kappaB >= 0 && cournotNoisy.rows[i].kappaB <= 1, "Cournot noisy kappa B bounded in period " + (i + 1));
  }

  bertrandNoisy = Sim.runSession({
    mode: "bertrand",
    periods: 10,
    agentA: Sim.createAgent("noisy-cooperative", "bertrand", {
      rng: sequenceRng([0.95, 0.40, 0.30, 0.10, 0.80, 0.20, 0.70, 0.50, 0.60, 0.15])
    }),
    agentB: Sim.createAgent("noisy-cooperative", "bertrand", {
      rng: sequenceRng([0.20, 0.80, 0.10, 0.90, 0.30, 0.70, 0.40, 0.60, 0.50, 0.95])
    })
  });
  assertEqual(bertrandNoisy.rows.length, 10, "Bertrand noisy session length");
  assertTrue(bertrandNoisy.summary.averageMarketKappa >= 0 && bertrandNoisy.summary.averageMarketKappa <= 1, "Bertrand noisy average kappa stays bounded");
  for (i = 0; i < bertrandNoisy.rows.length; i += 1) {
    assertTrue(bertrandNoisy.rows[i].kappaA >= 0 && bertrandNoisy.rows[i].kappaA <= 1, "Bertrand noisy kappa A bounded in period " + (i + 1));
    assertTrue(bertrandNoisy.rows[i].kappaB >= 0 && bertrandNoisy.rows[i].kappaB <= 1, "Bertrand noisy kappa B bounded in period " + (i + 1));
  }
}

function runQLearningTests() {
  var learningAgent;
  var decision;
  var nextStateKey;
  var updatedRow;
  var trainingResult;
  var cournotQSession;
  var bertrandQSession;
  var actionGrid;

  echo("");
  echo("== Q-learning tests ==");

  learningAgent = Sim.createAgent("q-learning", "cournot", {
    actionGrid: [1, 2],
    learningRate: 0.5,
    discountFactor: 0.9,
    epsilon0: 0,
    evaluationEpsilon: 0,
    rng: sequenceRng([0.25])
  });

  learningAgent.setQValue("START", 0, 1);
  learningAgent.setQValue("START", 1, 3);
  nextStateKey = learningAgent.getStateKey(2, 1);
  learningAgent.setQValue(nextStateKey, 0, 6);
  learningAgent.setQValue(nextStateKey, 1, 8);

  decision = learningAgent.decide({
    lastSelfAction: null,
    lastOpponentAction: null
  });
  assertEqual(decision.actionIndex, 1, "Q-learning greedy action chooses highest-valued action");
  assertApprox(decision.action, 2, TOLERANCE, "Q-learning greedy action value");

  learningAgent.observeTransition({
    stateKey: "START",
    action: decision.action,
    actionIndex: decision.actionIndex,
    reward: 10,
    nextContext: {
      lastSelfAction: 2,
      lastOpponentAction: 1
    }
  });

  updatedRow = learningAgent.getQRow("START");
  assertApprox(updatedRow[1], 10.1, TOLERANCE, "Q-learning Bellman update");
  assertEqual(learningAgent.getDiagnostics().stateCount, 2, "Q-learning diagnostics track populated states");

  actionGrid = Sim.createAgent("q-learning", "bertrand").getActionGrid();
  assertEqual(actionGrid.length, 15, "Bertrand Q-learning action grid length");

  trainingResult = Sim.trainAgents({
    mode: "cournot",
    periods: 5,
    episodes: 25,
    agentA: Sim.createAgent("q-learning", "cournot", {
      rng: Sim.createSeededRng(5),
      epsilon0: 0.4,
      epsilonDecay: 0.01
    }),
    agentB: Sim.createAgent("always-collude", "cournot")
  });
  assertEqual(trainingResult.episodes, 25, "Q-learning training episode count");
  assertTrue(trainingResult.totalRounds > 0, "Q-learning training accumulates rounds");
  assertTrue(trainingResult.diagnosticsA.stateCount > 0, "Q-learning training populates state space");

  cournotQSession = Sim.runSession({
    mode: "cournot",
    periods: 6,
    agentA: Sim.createAgent("q-learning", "cournot", {
      rng: Sim.createSeededRng(17),
      epsilon0: 0.3,
      epsilonDecay: 0.05
    }),
    agentB: Sim.createAgent("always-collude", "cournot"),
    training: true
  });
  assertEqual(cournotQSession.rows.length, 6, "Cournot Q-learning session length");
  assertRowsUseGrid(cournotQSession.rows, "actionA", Sim.createAgent("q-learning", "cournot").getActionGrid(), "Cournot Q-learning");

  bertrandQSession = Sim.runSession({
    mode: "bertrand",
    periods: 6,
    agentA: Sim.createAgent("q-learning", "bertrand", {
      rng: Sim.createSeededRng(23),
      epsilon0: 0.25,
      epsilonDecay: 0.04
    }),
    agentB: Sim.createAgent("always-collude", "bertrand"),
    training: true
  });
  assertEqual(bertrandQSession.rows.length, 6, "Bertrand Q-learning session length");
  assertRowsUseGrid(bertrandQSession.rows, "actionA", Sim.createAgent("q-learning", "bertrand").getActionGrid(), "Bertrand Q-learning");
}

runMathTests();
runRandomnessTests();
runGridTests();
runDeterministicBotTests();
runResponseTests();
runTitForTatTests();
runSessionRunnerTests();
runNoisyBotTests();
runQLearningTests();

echo("");
echo("Assertions: " + assertions);

if (failures > 0) {
  echo("Failures: " + failures);
  WScript.Quit(1);
}

echo("All Phase 1 non-UI tests passed.");
