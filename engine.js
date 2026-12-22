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
      ledger: [],                // time-stamped decision history
      flowIndex: 0,              // position in SC.FLOW
      pending: null,             // event id injected next (branch jump)
      ended: false, ending: null,
      napTaken: false, midCrisis: false,
      minigame: { attempted: false, resolvedAs: null },
      finale: { started: false, decision: null },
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

  function currentEventId(run) {
    if (run.ended || run.finale.started) return null;
    if (run.pending) return run.pending;
    var slot = activeSlot(run);
    return slot ? slot.id : null;
  }

  function currentEvent(run) {
    var id = currentEventId(run);
    if (!id) return null;
    return SC.EVENTS[id] || null;
  }

  /* Choices whose flags create delayed consequences get a visible
     'delayed consequence' tag in the UI - the core lesson of the game. */
  var DEBT_FLAGS = ['bugSkipped', 'rush', 'shiny', 'fragile'];

  function choicesFor(run) {
    var ev = currentEvent(run);
    if (!ev) return [];
    return ev.choices.map(function (c, i) {
      return { index: i, label: c.label, hint: c.hint,
               cost: Object.assign({}, c.cost || {}),
               debt: (c.sets || []).some(function (f) { return DEBT_FLAGS.indexOf(f) !== -1; }) };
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

  function recordLedger(run, ev, note) {
    run.ledger.push({
      stage: ev.stage, title: ev.title,
      note: note || '', timeLeft: run.timeLeft
    });
  }

  /* Fatigue gnaws at reliability: tired teammates ship tired bugs. */
  function fatiguePenalty(totalFatigue) {
    return totalFatigue >= 5 ? -6 : (totalFatigue >= 3 ? -3 : 0);
  }

  /* Shared consequence of playing one authored choice. Also the single
     routing path used by the mini-game outcome translation below. */
  function applyChoice(run, ev, c, noteOverride) {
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
    recordLedger(run, ev, noteOverride || c.ledger || c.label);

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

    /* Terminal event resolved: hand control to the demo finale. */
    if (ev.terminal) { run.finale.started = true; return run; }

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
    return run;
  }

  function step(run, choiceIndex) {
    if (run.ended || run.finale.started) return run;
    var ev = currentEvent(run);
    if (!ev || !ev.choices[choiceIndex]) return run;
    return applyChoice(run, ev, ev.choices[choiceIndex]);
  }

  /* ---------- mini-game outcome translation ----------
     Every outcome behaves exactly like the authored Mystery Bug choice it
     maps to ('failed' is strictly worse than simply skipping). */
  var MG_TABLE = {
    fixed:           { choice: 0, extra: null,
      note: 'Debugged the checkout bug in the editor - root cause fixed' },
    wrongThenFixed:  { choice: 0, extra: { time: 10 },
      note: 'Chased one wrong lead in the editor, then fixed the root cause' },
    contained:       { choice: 2, extra: null,
      note: 'Contained the checkout bug behind a regression test from the editor' },
    skipped:         { choice: 1, extra: null,
      note: 'Left the editor without a real fix - the bug stays buried' },
    failed:          { choice: 1, extra: { time: 15, rel: -4, morale: -3 },
      note: 'Burned the debugging window hunting the bug and left it buried' }
  };

  function applyMinigameOutcome(run, outcome) {
    if (run.ended || run.finale.started) return run;
    if (currentEventId(run) !== 'bug') return run;      // invalid context: no mutation
    var spec = MG_TABLE[outcome];
    if (!spec) return run;                              // unknown outcome: no mutation
    var ev = SC.EVENTS.bug;
    if (spec.extra) {
      run.timeLeft -= spec.extra.time || 0;
      run.rel = clamp(run.rel + (spec.extra.rel || 0));
      run.morale = clamp(run.morale + (spec.extra.morale || 0));
      run.energy = clamp(run.energy + (spec.extra.energy || 0));
    }
    applyChoice(run, ev, ev.choices[spec.choice], spec.note);
    run.minigame.attempted = true;
    run.minigame.resolvedAs = outcome;
    return run;
  }

  /* ---------- finale ---------- */

  function finaleBeats(run) {
    var preview = 'smooth';
    if (run.flags.demoCrash) preview = 'crash';
    else if (run.flags.shiny && run.build >= run.targetBuild + 8 && run.rel < 72) preview = 'unfinished';
    else if (run.energy <= 15 || (run.fatigue.you + run.fatigue.ira + run.fatigue.neil) >= 5) preview = 'hesitant';
    else if (run.flags.scripted || run.flags.mentorDrill) preview = 'confident';
    var beats = [
      { kind: 'opening', preview: null,
        text: 'The hall empties, the projector warms up, and three judges take the front row. Your team plugs in the laptop. This is the demo you spent the night earning.' },
      { kind: 'preview', preview: preview, text: null },
      { kind: 'closing', preview: null,
        text: 'The submission form is open for two more minutes. Decide how this ends.' }
    ];
    return beats;
  }

  function finaleDecisions(run) {
    var d = ['push'];
    if (run.flags.scripted && (run.flags.bugFixed || run.flags.bugContained)) d.push('fallback');
    return d;
  }

  function resolveFinale(run, decision) {
    if (!run.finale.started || run.ended) return run;
    if (decision !== 'push' && decision !== 'fallback') return run;
    if (decision === 'fallback' &&
        !(run.flags.scripted && (run.flags.bugFixed || run.flags.bugContained))) return run;
    if (decision === 'fallback') {
      run.timeLeft -= 10;
      run.rel = Math.max(50, run.rel);
      run.morale = clamp(run.morale - 6);
      delete run.flags.demoCrash;
      run.flags.fallbackDemo = true;
      recordLedger(run, { stage: 'Midnight', title: 'The Demo' },
        'Switched to the prepared fallback demo');
    }
    run.finale.decision = decision;
    run.ended = true;
    run.ending = evaluateEnding(run);
    run.achievements = evaluateAchievements(run);
    return run;
  }

  /* Once the submit event's push is chosen, the finale owns the run;
     endings are graded when the finale decision resolves. */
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
    if (run.flags.fallbackDemo && run.ending !== 'disaster' && run.ending !== 'deadline') a.push('Steady Hands');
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
      title: 'BURNOUT FINISH', verdict: 'You submitted something, and it runs - but the team is running on fumes. The judges score the demo; your body scores the night.',
      grade: 'C-'
    },
    justship: {
      title: 'JUST SHIPPED', verdict: 'It builds, it runs, it exists. The judges nod politely and move on. Next time, protect the last hour.',
      grade: 'B-'
    }
  };

  /* ---------- results report computation ----------
     Everything below is derived from the actual run: flags, ledger notes,
     resources. Sentences whose cause has no matching decision are omitted
     rather than filled with generic filler. */

  function findNote(run, re) {
    var hit = null;
    run.ledger.some(function (l) { if (re.test(l.note)) { hit = l; return true; } return false; });
    return hit;
  }

  function timeSpentPerDecision(run) {
    var prev = TIME_TOTAL, spent = [];
    run.ledger.forEach(function (l) {
      spent.push({ entry: l, minutes: Math.max(0, prev - l.timeLeft) });
      prev = l.timeLeft;
    });
    return spent;
  }

  function buildCauses(run) {
    var c = [];
    var push = function (weight, re, text) {
      var l = findNote(run, re);
      if (l) c.push({ weight: weight, note: l.note, text: text + ' (you decided: "' + l.note + '" at ' + labelForTime(l.timeLeft) + ').' });
    };
    switch (run.ending) {
      case 'disaster':
        push(3, /try\/catch|buried|editor without a real fix|hunting the bug/i,
          'The checkout bug you buried never left the build');
        push(3, /force-push|merge/i, 'The forced merge left the demo fragile');
        c.push({ weight: 2, note: null,
          text: 'Reliability stood at ' + run.rel + ' at push time; anything under 40 turns the stage hostile.' });
        break;
      case 'overload':
        push(3, /shiny realtime|realtime feature/i, 'The realtime feature bolted on past your scope');
        c.push({ weight: 2, note: null,
          text: 'Build reached ' + run.build + ' against a target of ' + run.targetBuild + ', while reliability sagged to ' + run.rel + '.' });
        break;
      case 'deadline':
        var spent = timeSpentPerDecision(run).sort(function (a, b) { return b.minutes - a.minutes; }).slice(0, 2);
        spent.forEach(function (s, i) {
          c.push({ weight: 3 - i, note: s.entry.note,
            text: '"' + s.entry.note + '" burned ' + s.minutes + ' minutes you did not have.' });
        });
        c.push({ weight: 1, note: null,
          text: 'The clock ran out at ' + run.timeLeft + ' minutes past midnight.' });
        break;
      case 'burnout':
        push(3, /skipped dinner|snacked at the desk/i, 'The team never ate properly');
        if (run.flags.burnedOut) c.push({ weight: 3, note: null,
          text: 'Someone fell asleep at the keyboard mid-run; fifty minutes evaporated hauling them back.' });
        c.push({ weight: 2, note: null,
          text: 'Energy bottomed out at ' + run.energy + ' - the push happened on fumes.' });
        break;
      case 'clean':
        push(3, /root cause|regression test/i, 'The bug was genuinely fixed');
        push(2, /tight demo script/i, 'A tight demo script kept the presentation on rails');
        c.push({ weight: 1, note: null,
          text: 'Build ' + run.build + ' beat the target of ' + run.targetBuild + ' with reliability ' + run.rel + ', morale ' + run.morale + ' and energy ' + run.energy + '.' });
        break;
      case 'comeback':
        push(3, /rallied|rehearsed the full/i, 'You rallied the team when the night was slipping');
        c.push({ weight: 2, note: null,
          text: 'The run dipped below the safety line before halfway, then recovered to reliability ' + run.rel + ' and build ' + run.build + ' / ' + run.targetBuild + '.' });
        break;
      default: /* justship */
        push(2, /wing the demo/i, 'You winged the demo instead of scripting it');
        c.push({ weight: 2, note: null,
          text: 'Build closed at ' + run.build + ' against a target of ' + run.targetBuild + ' - close enough to ship, short of convincing.' });
        c.push({ weight: 1, note: null,
          text: 'Reliability ' + run.rel + ', morale ' + run.morale + ', energy ' + run.energy + ' at the final push.' });
    }
    return c;
  }

  function rankTopDecisions(run, causes) {
    var cited = {};
    causes.forEach(function (c) { if (c.note) cited[c.note] = true; });
    var scored = timeSpentPerDecision(run).map(function (s) {
      var score = s.minutes / 15;
      if (cited[s.entry.note]) score += 3;
      if (/moonshot|shiny|force-push|try\/catch|pushed the exhausted|skipped dinner/i.test(s.entry.note)) score += 2;
      return { entry: s.entry, minutes: s.minutes, score: score };
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3).map(function (s) {
      return { clock: labelForTime(s.entry.timeLeft), stage: s.entry.stage,
               note: s.entry.note, minutes: s.minutes };
    });
  }

  function buildLessons(run) {
    var l = [];
    if (run.flags.shiny || run.build < run.targetBuild) l.push('Scope is a promise: every feature you add after the pitch spends the same hours the core needs.');
    if (run.flags.bugSkipped || run.flags.fragile) l.push('Bugs are loans: a buried failure always collects interest at the worst moment - the demo.');
    if (run.energy <= 25 || (run.fatigue.you + run.fatigue.ira + run.fatigue.neil) >= 3) l.push('Fatigue ships tired bugs: protecting the team\'s energy is reliability work, not kindness.');
    if (run.flags.scripted || run.flags.mentorDrill) l.push('Rehearsal converts a working build into a working demo; the two are not the same artifact.');
    else l.push('Winging a demo leaves the strongest part of the project unproven.');
    if (run.timeLeft < 20) l.push('The last hour is the most expensive: plan the push before the form closes.');
    return l.slice(0, 3);
  }

  function report(run) {
    var end = ENDINGS[run.ending] || ENDINGS.justship;
    var causes = buildCauses(run);
    return {
      ending: run.ending, title: end.title, verdict: end.verdict, grade: end.grade,
      timeline: run.ledger.map(function (l) {
        return { clock: labelForTime(l.timeLeft), stage: l.stage, title: l.title, note: l.note };
      }),
      causes: causes,
      topDecisions: rankTopDecisions(run, causes),
      lessons: buildLessons(run)
    };
  }

  return {
    TIME_TOTAL: TIME_TOTAL,
    newRun: newRun, step: step, currentEvent: currentEvent, currentEventId: currentEventId,
    choicesFor: choicesFor,
    labelForTime: labelForTime, minutesLeftLabel: minutesLeftLabel,
    applyMinigameOutcome: applyMinigameOutcome,
    finaleBeats: finaleBeats, finaleDecisions: finaleDecisions, resolveFinale: resolveFinale,
    evaluateEnding: evaluateEnding, evaluateAchievements: evaluateAchievements,
    report: report,
    ENDINGS: ENDINGS, clamp: clamp
  };
});
