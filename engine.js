/*
 * DEADLINE ZERO - pure game engine.
 * No DOM. Deterministic. Shared by the browser app and the Node test suite.
 */
(function (root, factory) {
  var scenarios = root.SCENARIOS ||
    (typeof require === 'function' ? require('./scenarios.js') : null);
  var api = factory(scenarios);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this, function (SC) {

  var TIME_TOTAL = 360; // 18:00 -> 00:00, in minutes
  var STAT_MIN = 0, STAT_MAX = 100;

  function clamp(v) { return Math.max(STAT_MIN, Math.min(STAT_MAX, v)); }
  function clampTarget(v) { return Math.max(35, Math.min(90, v)); }

  function newRun(teamName) {
    return {
      teamName: String(teamName || 'Team Nullpointer').slice(0, 24) || 'Team Nullpointer',
      timeLeft: TIME_TOTAL,
      build: 30, rel: 55, energy: 80, morale: 70,
      targetBuild: 55,
      flags: {},                 // decision ledger switches + consequence flags
      fatigue: { you: 0, ira: 0, neil: 0 },
      ledger: [],                // human-readable decision history
      flowIndex: 0,              // position in SC.FLOW
      pending: null,             // event id injected next (branch jump)
      ended: false, ending: null,
      napTaken: false, midCrisis: false,
      entryReport: null          // narration produced by an onEnter consequence
    };
  }

  function activeSlot(run) {
    var slot, i;
    for (i = run.flowIndex; i < SC.FLOW.length; i++) {
      slot = SC.FLOW[i];
      if (slot.needsFlags && !slot.needsFlags.some(function (f) { return run.flags[f]; })) continue;
      run.flowIndex = i; // collapse skipped slots
      return slot;
    }
    return null;
  }

  function currentEvent(run) {
    if (run.ended) return null;
    var id = run.pending || (activeSlot(run) || {}).id;
    if (!id) return null;
    return SC.EVENTS[id] || null;
  }

  function choicesFor(run) {
    var ev = currentEvent(run);
    if (!ev) return [];
    return ev.choices.map(function (c, i) {
      return { index: i, label: c.label, hint: c.hint,
               cost: Object.assign({}, c.cost || {}) };
    });
  }

  function labelForTime(timeLeft) {
    var elapsed = Math.max(0, TIME_TOTAL - timeLeft);
    var total = 18 * 60 + elapsed;
    if (total >= 24 * 60) total = 24 * 60 - 1;
    var h = Math.floor(total / 60), m = total % 60;
    return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
  }

  function minutesLeftLabel(timeLeft) {
    if (timeLeft <= 0) return 'OVER';
    var h = Math.floor(timeLeft / 60), m = timeLeft % 60;
    return h > 0 ? h + 'h ' + (m < 10 ? '0' + m : m) + 'm' : m + 'm';
  }

  /* Fatigue gnaws at reliability: tired teammates ship tired bugs. */
  function fatiguePenalty(totalFatigue) {
    return totalFatigue >= 5 ? -6 : (totalFatigue >= 3 ? -3 : 0);
  }

  function step(run, choiceIndex) {
    if (run.ended) return run;
    var ev = currentEvent(run);
    if (!ev || !ev.choices[choiceIndex]) return run;

    var c = ev.choices[choiceIndex];
    var cost = c.cost || {};

    run.timeLeft -= cost.time || 0;
    run.build = clamp(run.build + (cost.build || 0));
    run.rel = clamp(run.rel + (cost.rel || 0));
    run.energy = clamp(run.energy + (cost.energy || 0));
    run.morale = clamp(run.morale + (cost.morale || 0));

    if (typeof c.targetBuild === 'number') run.targetBuild = clampTarget(c.targetBuild);
    if (typeof c.targetDelta === 'number') run.targetBuild = clampTarget(run.targetBuild + c.targetDelta);
    (c.sets || []).forEach(function (f) { run.flags[f] = true; });
    (c.clears || []).forEach(function (f) { delete run.flags[f]; });
    var fatigueBefore = run.fatigue.you + run.fatigue.ira + run.fatigue.neil;
    if (c.fatigue) Object.keys(c.fatigue).forEach(function (who) {
      run.fatigue[who] = Math.max(0, run.fatigue[who] + c.fatigue[who]);
    });
    var fatigueAfter = run.fatigue.you + run.fatigue.ira + run.fatigue.neil;
    var fatigueGrew = fatigueAfter > fatigueBefore;
    run.ledger.push({ stage: ev.stage, title: ev.title, note: c.ledger || c.label });

    /* Team fatigue taxes reliability once per escalation, not every turn. */
    var pen = fatigueGrew ? fatiguePenalty(fatigueAfter) : 0;
    if (pen) run.rel = clamp(run.rel + pen);

    /* Energy floor: an all-nighter crash costs time you do not have. */
    if (run.energy <= 0 && !run.napTaken) {
      run.napTaken = true;
      run.timeLeft -= 50;
      run.energy = 30; run.morale = clamp(run.morale - 10);
      run.flags.burnedOut = true;
      run.entryReport = { text: 'Someone fell asleep on the keyboard. You lose fifty minutes hauling them back.', source: 'collapse' };
    }

    /* Mid-run crisis marker (for the Comeback ending). */
    if (!run.midCrisis && run.flowIndex / SC.FLOW.length < 0.6 &&
        (run.rel < 45 || run.morale < 45 || run.energy < 35)) run.midCrisis = true;

    /* Route forward. */
    run.pending = c.jump || null;
    if (!run.pending) {
      run.flowIndex += 1;
      var slot = activeSlot(run);
      if (!slot) run.flowIndex = SC.FLOW.length;
    }

    /* Entering an event may resolve delayed consequences. */
    var next = currentEvent(run);
    if (next && typeof next.onEnter === 'function') {
      var r = next.onEnter(run);
      run.rel = clamp(run.rel + (r.deltas.rel || 0));
      run.morale = clamp(run.morale + (r.deltas.morale || 0));
      (r.flags || []).forEach(function (f) { run.flags[f] = true; });
      run.entryReport = { text: r.text, source: 'consequence' };
      /* Stage-fright rule: only buried failures crash the demo, and only
         when reliability is already poor. Delayed consequence gate. */
      if ((run.flags.bugSkipped || run.flags.fragile) && run.rel <= 45) run.flags.demoCrash = true;
    } else if (!run.flags.burnedOut) {
      run.entryReport = null;
    }

    /* Terminal event resolved. */
    if (next && next.terminal) { /* awaiting its single submit choice */ }
    if (!next && !run.pending) {
      run.ended = true;
      run.ending = evaluateEnding(run);
      run.achievements = evaluateAchievements(run);
    }
    return run;
  }

  /* Once the submit event's push is chosen, flowIndex passes the end and
     currentEvent returns null; endings are graded here. */
  function evaluateEnding(run) {
    if (run.timeLeft < 0 || run.flags.burnedOut && run.timeLeft < 20) return 'deadline';
    if (run.flags.demoCrash || run.rel < 40) return 'disaster';
    var overbuiltPastScope = run.flags.shiny && run.build >= run.targetBuild + 8 && run.rel < 72;
    if (overbuiltPastScope) return 'overload';
    if (run.build >= run.targetBuild && run.rel >= 72 && run.morale >= 55 && run.energy >= 30) return 'clean';
    if (run.midCrisis && run.build >= run.targetBuild - 8 && run.rel >= 60 && run.morale >= 50) return 'comeback';
    if (run.energy <= 15) return 'burnout';
    return 'justship';
  }

  function evaluateAchievements(run) {
    var a = [];
    if (run.ledger.some(function (l) { return /scoped lean/i.test(l.note); })) a.push('Scope Realist');
    if (!run.flags.bugSkipped && !run.flags.fragile && !run.flags.rush) a.push('Zero Debt');
    if ((run.flags.bugFixed || run.flags.bugContained) && !run.flags.demoCrash) a.push('Bug Hunter');
    if (run.ending === 'clean') a.push('Clean Ship');
    if (run.ending === 'comeback') a.push('Comeback Kid');
    if (run.energy >= 70 && !run.flags.noFood && !run.flags.skippedMeal) a.push('Well Fed');
    return a;
  }

  var ENDINGS = {
    clean: {
      title: 'CLEAN SHIP', verdict: 'Everything works, the team is still standing, and the demo lands like a keynote. Judges ask to try it themselves.',
      grade: 'A'
    },
    comeback: {
      title: 'THE COMEBBACK', verdict: 'The night looked lost halfway through, and you hauled it back. Judges love a recovery story almost as much as a working app.',
      grade: 'B+'
    },
    overload: {
      title: 'FEATURE OVERLOAD', verdict: 'It does eleven things and finishes none of them convincingly. The demo wanders; the judges wait for a point that never arrives.',
      grade: 'C'
    },
    disaster: {
      title: 'DEMO DISASTER', verdict: 'The app crashes on stage, in silence, in front of everyone. Somewhere in the crowd, a mentor quietly closes her laptop.',
      grade: 'D'
    },
    deadline: {
      title: 'DEADLINE MISSED', verdict: 'The submission form closed two minutes before your push left the building. The repo is a monument to almost.',
      grade: 'F'
    },
    burnout: {
      title: 'BURNOUT FINISH', verdict: 'You submitted something, and it runs — but the team is running on fumes. The judges score the demo; your body scores the night.',
      grade: 'C-'
    },
    justship: {
      title: 'JUST SHIPPED', verdict: 'It builds, it runs, it exists. The judges nod politely and move on. Next time, protect the last hour.',
      grade: 'B-'
    }
  };

  return {
    TIME_TOTAL: TIME_TOTAL,
    newRun: newRun, step: step, currentEvent: currentEvent, choicesFor: choicesFor,
    labelForTime: labelForTime, minutesLeftLabel: minutesLeftLabel,
    evaluateEnding: evaluateEnding, evaluateAchievements: evaluateAchievements,
    ENDINGS: ENDINGS, clamp: clamp
  };
});
