/* DEADLINE ZERO - engine tests. Run: node tests/engine.test.js */
'use strict';
var path = require('path');
var Engine = require(path.join(__dirname, '..', 'engine.js'));
var SC = require(path.join(__dirname, '..', 'scenarios.js'));

var failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { failures++; console.error('FAIL  ' + name + (detail ? ' :: ' + detail : '')); }
}

/* Plays a full run, picking by event title from the given map (default 0),
   then resolves the finale with the given decision ('push' by default). */
function play(picks, finaleDecision) {
  var run = Engine.newRun('Test Team');
  var guard = 0;
  while (!run.finale.started && !run.ended && guard++ < 40) {
    var ev = Engine.currentEvent(run);
    if (!ev) break;
    var idx = Object.prototype.hasOwnProperty.call(picks, ev.title) ? picks[ev.title] : 0;
    Engine.step(run, idx);
  }
  if (run.finale.started && !run.ended) Engine.resolveFinale(run, finaleDecision || 'push');
  return run;
}

/* Drives a run (default picks) until the given event id is current. */
function driveTo(eventId, picks) {
  var run = Engine.newRun('D');
  var guard = 0;
  while (Engine.currentEventId(run) !== eventId && guard++ < 40) {
    var ev = Engine.currentEvent(run);
    if (!ev) break;
    var idx = picks && Object.prototype.hasOwnProperty.call(picks, ev.title) ? picks[ev.title] : 0;
    Engine.step(run, idx);
  }
  return run;
}

function detail(run) {
  return 'ending ' + run.ending + ' | time ' + run.timeLeft + ' | build ' + run.build +
    '/' + run.targetBuild + ' | rel ' + run.rel + ' | energy ' + run.energy +
    ' | morale ' + run.morale + ' | midCrisis ' + run.midCrisis +
    ' | ledger ' + run.ledger.map(function (l) { return l.note; }).join(' > ');
}
function snap(run) {
  return JSON.stringify({ t: run.timeLeft, b: run.build, r: run.rel, e: run.energy,
    m: run.morale, tb: run.targetBuild, f: run.flags, fa: run.fatigue });
}

/* ---------- structural sanity ---------- */
console.log('structure');
check('flow ids all exist in events', SC.FLOW.every(function (s) { return !!SC.EVENTS[s.id]; }));
check('flow has 10+ slots', SC.FLOW.length >= 10);
check('clock starts at 18:00', Engine.labelForTime(360) === '18:00');
check('clock near midnight', Engine.labelForTime(1) === '23:59', Engine.labelForTime(1));
check('minutes label formats', Engine.minutesLeftLabel(95) === '1h 35m');
check('clamping holds', Engine.clamp(-5) === 0 && Engine.clamp(140) === 100);
var base = Engine.newRun('');
check('default team name applied', base.teamName === 'Team Nullpointer');
check('name truncated to 24 chars', Engine.newRun('x'.repeat(60)).teamName.length === 24);
check('new run carries mini-game + finale state', base.minigame.attempted === false &&
  base.minigame.resolvedAs === null && base.finale.started === false && base.finale.decision === null);

/* ---------- resource boundaries ---------- */
console.log('boundaries');
var b = Engine.newRun('B');
Engine.step(b, 0);
check('stats stay within 0..100', ['build', 'rel', 'energy', 'morale'].every(function (k) {
  return b[k] >= 0 && b[k] <= 100;
}));
var many = Engine.newRun('M');
for (var i = 0; i < 3; i++) Engine.step(many, 2);
check('no NaN after heavy picks', ['build', 'rel', 'energy', 'morale', 'timeLeft'].every(function (k) {
  return Number.isFinite(many[k]);
}));

/* ---------- endings reachability ---------- */
console.log('endings');
var clean = play({ 'The Pitch': 0, 'Bones Before Beauty': 0, 'The Food Question': 0,
  'The Mystery Bug': 0, 'Mentor Table Signal': 0, 'Fifteen Minutes of Expertise': 0,
  'The 9 PM Slump': 0, 'Scope Creep Knocks': 1, 'The Demo Script': 0,
  'The Rehearsal': 0, 'The Final Hour': 1 });
check('Clean Ship reachable', clean.ending === 'clean', detail(clean));

var comeback = play({ 'The Pitch': 2, 'Bones Before Beauty': 1, 'The Food Question': 1,
  'The Mystery Bug': 2, 'Mentor Table Signal': 0, 'Fifteen Minutes of Expertise': 0,
  'The 9 PM Slump': 0, 'Scope Creep Knocks': 2, 'Merge Hell': 0,
  'The Demo Script': 0, 'The Rehearsal': 0, 'The Final Hour': 0 });
check('Comeback reachable', comeback.ending === 'comeback', detail(comeback));

var overload = play({ 'The Pitch': 0, 'Bones Before Beauty': 1, 'The Food Question': 1,
  'The Mystery Bug': 2, 'Mentor Table Signal': 1, 'The 9 PM Slump': 1,
  'Scope Creep Knocks': 0, 'Merge Hell': 0, 'The Demo Script': 1,
  'The Rehearsal': 0, 'The Final Hour': 0 });
check('Feature Overload reachable', overload.ending === 'overload', detail(overload));

var disaster = play({ 'The Pitch': 0, 'Bones Before Beauty': 1, 'The Food Question': 1,
  'The Mystery Bug': 1, 'Mentor Table Signal': 1, 'The 9 PM Slump': 1,
  'Scope Creep Knocks': 0, 'Merge Hell': 1, 'The Demo Script': 1,
  'The Rehearsal': 1, 'The Final Hour': 0 });
check('Demo Disaster reachable (delayed bug consequence)', disaster.ending === 'disaster' && disaster.flags.demoCrash, detail(disaster));

var deadlineRun = play({ 'The Pitch': 2, 'Bones Before Beauty': 1, 'The Food Question': 0,
  'The Mystery Bug': 0, 'Mentor Table Signal': 0, 'Fifteen Minutes of Expertise': 0,
  'The 9 PM Slump': 0, 'Scope Creep Knocks': 0, 'Merge Hell': 0,
  'The Demo Script': 0, 'The Rehearsal': 0, 'The Final Hour': 0 });
check('Deadline Missed reachable', deadlineRun.ending === 'deadline', detail(deadlineRun));

var burnout = play({ 'The Pitch': 2, 'Bones Before Beauty': 2, 'The Food Question': 2,
  'The Mystery Bug': 0, 'Mentor Table Signal': 0, 'Fifteen Minutes of Expertise': 0,
  'The 9 PM Slump': 1, 'Scope Creep Knocks': 0, 'Merge Hell': 0,
  'The Demo Script': 0, 'The Rehearsal': 0, 'The Final Hour': 0 });
check('Burnout Finish reachable', burnout.ending === 'burnout', detail(burnout));

var justship = play({ 'The Pitch': 0, 'Bones Before Beauty': 2, 'The Food Question': 1,
  'The Mystery Bug': 1, 'Mentor Table Signal': 1, 'The 9 PM Slump': 0,
  'Scope Creep Knocks': 1, 'The Demo Script': 1, 'The Rehearsal': 1,
  'The Final Hour': 2 });
check('Just Shipped reachable', justship.ending === 'justship',
  'got ' + justship.ending + ' rel ' + justship.rel + ' build ' + justship.build);

/* ---------- signature mechanics ---------- */
console.log('mechanics');
var ledgerRun = play({});
check('ledger records every decision', ledgerRun.ledger.length >= 11, ledgerRun.ledger.length);
check('ledger entries carry time stamps', ledgerRun.ledger.every(function (l) {
  return typeof l.timeLeft === 'number' && Number.isFinite(l.timeLeft);
}));
check('achievements granted', Array.isArray(ledgerRun.achievements));

/* Buried bug: assert the rehearsal penalty actually fired on THAT run. */
var bugPenaltyRun = driveTo('rehearsal', { 'The Mystery Bug': 1, 'Bones Before Beauty': 1,
  'Mentor Table Signal': 1, 'Scope Creep Knocks': 0 });
check('skipped bug fires rehearsal consequence', bugPenaltyRun.flags.bugSkipped === true &&
  /tombstone|crashes/.test(String((bugPenaltyRun.entryReport || {}).text || '')),
  String((bugPenaltyRun.entryReport || {}).text || ''));

var crashRun = play({ 'The Mystery Bug': 1, 'Bones Before Beauty': 1, 'Merge Hell': 1,
  'Scope Creep Knocks': 0, 'Mentor Table Signal': 1, 'The 9 PM Slump': 1,
  'The Demo Script': 1, 'The Rehearsal': 1, 'The Final Hour': 0 });
check('demoCrash flag set by consequences', crashRun.flags.demoCrash === true, 'rel ' + crashRun.rel);
var noCrash = play({ 'The Mystery Bug': 0, 'Bones Before Beauty': 0,
  'Mentor Table Signal': 0, 'The Demo Script': 0 });
check('clean habits avoid demoCrash', !noCrash.flags.demoCrash);
var branch = play({ 'Mentor Table Signal': 0 });
check('mentor branch adds advice event', branch.ledger.some(function (l) {
  return /mentor/i.test(l.note);
}));
var skipMentor = play({ 'Mentor Table Signal': 1 });
check('skipping mentor skips advice event', !skipMentor.ledger.some(function (l) {
  return /Fifteen Minutes/i.test(l.stage + l.title) || /cut scope|rehearsal advice/i.test(l.note);
}));
var rushRun = play({ 'Bones Before Beauty': 1 });
check('rushed architecture triggers Merge Hell', rushRun.flags.rush === true ||
  rushRun.ledger.some(function (l) { return /merge/i.test(l.title + l.note); }));

/* ---------- mini-game outcome equivalence ---------- */
console.log('minigame');
var outcomes = [
  ['fixed', 0], ['contained', 2], ['skipped', 1], ['wrongThenFixed', 0], ['failed', 1]
];
outcomes.forEach(function (pair) {
  var outcome = pair[0], choiceIdx = pair[1];
  var twin = driveTo('bug');
  Engine.step(twin, choiceIdx);
  var mg = driveTo('bug');
  Engine.applyMinigameOutcome(mg, outcome);
  var t = JSON.parse(snap(twin)), m = JSON.parse(snap(mg));
  var sameCore = t.b === m.b && t.e === m.e && t.tb === m.tb && JSON.stringify(t.f) === JSON.stringify(m.f);
  var timeOk = (t.t - m.t) === (outcome === 'wrongThenFixed' ? 10 : outcome === 'failed' ? 15 : 0);
  var relOk = (t.r - m.r) === (outcome === 'failed' ? 4 : 0);
  var moraleOk = (t.m - m.m) === (outcome === 'failed' ? 3 : 0);
  check('outcome ' + outcome + ' matches its event choice', sameCore && timeOk && relOk && moraleOk &&
    Engine.currentEventId(mg) === 'mentor' && mg.minigame.resolvedAs === outcome,
    'twin ' + JSON.stringify(t) + ' mg ' + JSON.stringify(m));
});
var skipTwin = driveTo('bug'); Engine.step(skipTwin, 1);
var failRun = driveTo('bug'); Engine.applyMinigameOutcome(failRun, 'failed');
check('failed outcome strictly worse than skipping', failRun.rel < skipTwin.rel &&
  failRun.timeLeft < skipTwin.timeLeft && failRun.morale < skipTwin.morale,
  'rel ' + failRun.rel + ' vs ' + skipTwin.rel + '; time ' + failRun.timeLeft + ' vs ' + skipTwin.timeLeft);
var badCtx = driveTo('scope');
var beforeBad = snap(badCtx);
Engine.applyMinigameOutcome(badCtx, 'fixed');
check('mini-game applies only on the bug event', snap(badCtx) === beforeBad &&
  badCtx.minigame.attempted === false);
var unknownRun = driveTo('bug');
var beforeUnknown = snap(unknownRun);
Engine.applyMinigameOutcome(unknownRun, 'nonsense');
check('unknown mini-game outcome mutates nothing', snap(unknownRun) === beforeUnknown);

/* ---------- finale ---------- */
console.log('finale');
function previewOf(run) {
  var beats = Engine.finaleBeats(run);
  var p = beats.filter(function (x) { return x.kind === 'preview'; })[0];
  return p ? p.preview : null;
}
check('beats ordered opening-preview-closing', (function () {
  var beats = Engine.finaleBeats(ledgerRun);
  return beats.length === 3 && beats[0].kind === 'opening' &&
    beats[1].kind === 'preview' && beats[2].kind === 'closing';
})());
check('clean scripted run previews confident', previewOf(clean) === 'confident', previewOf(clean));
check('overload run previews unfinished', previewOf(overload) === 'unfinished', previewOf(overload));
check('disaster run previews crash', previewOf(disaster) === 'crash', previewOf(disaster));
check('burnout run previews hesitant', previewOf(burnout) === 'hesitant', previewOf(burnout));
check('fallback offered only with script + contained bug',
  Engine.finaleDecisions(clean).indexOf('fallback') !== -1 ===
    !!(clean.flags.scripted && (clean.flags.bugFixed || clean.flags.bugContained)) &&
  Engine.finaleDecisions(disaster).indexOf('fallback') === -1);
var fbPicks = { 'The Pitch': 0, 'Bones Before Beauty': 0, 'The Food Question': 0,
  'The Mystery Bug': 2, 'Mentor Table Signal': 1, 'The 9 PM Slump': 0,
  'Scope Creep Knocks': 1, 'The Demo Script': 0, 'The Rehearsal': 0, 'The Final Hour': 1 };
var fbRun = play(fbPicks, 'fallback');
check('fallback clears demoCrash and never grades clean', fbRun.flags.fallbackDemo === true &&
  !fbRun.flags.demoCrash && fbRun.ending !== 'clean' && fbRun.ended === true &&
  fbRun.finale.decision === 'fallback', detail(fbRun));
var unkFin = play(fbPicks);
var unkSnap = { ended: unkFin.ended };
Engine.resolveFinale(unkFin, 'sideways');
check('unknown finale decision mutates nothing after the run ends',
  unkFin.ended === unkSnap.ended && unkFin.finale.decision === 'push');
var noFallback = driveTo('bug');
noFallback.finale.started = true;
Engine.resolveFinale(noFallback, 'fallback');
check('fallback gated when preparation is missing', noFallback.ended === false &&
  noFallback.flags.fallbackDemo === undefined);
check('finale ledger entry recorded for fallback', fbRun.ledger.some(function (l) {
  return /fallback demo/i.test(l.note);
}));

/* ---------- results report ---------- */
console.log('report');
var repClean = Engine.report(clean);
var repDisaster = Engine.report(disaster);
var repDeadline = Engine.report(deadlineRun);
check('report carries ending identity', repClean.title === 'CLEAN SHIP' && repClean.grade === 'A');
check('timeline matches ledger length', repClean.timeline.length === clean.ledger.length);
check('timeline nodes carry clock labels', repClean.timeline.every(function (t) {
  return /^\d{2}:\d{2}$/.test(t.clock) && t.note;
}));
check('top decisions capped at three and specific', repClean.topDecisions.length > 0 &&
  repClean.topDecisions.length <= 3 && repClean.topDecisions.every(function (d) { return d.note; }));
check('disaster explanation cites the buried bug', repDisaster.causes.some(function (c) {
  return /buried|try\/catch|fragile/i.test(c.text);
}));
check('deadline explanation cites the biggest time sinks', repDeadline.causes.some(function (c) {
  return /minutes you did not have/.test(c.text);
}));
check('lessons exist and are bounded', repClean.lessons.length > 0 && repClean.lessons.length <= 3);
check('fallback achievement granted on rescued run', fbRun.achievements.indexOf('Steady Hands') !== -1);

/* ---------- restart purity ---------- */
console.log('restart');
var fresh = Engine.newRun('B2');
check('new run resets everything', fresh.ending === null && fresh.ledger.length === 0 &&
  fresh.timeLeft === 360 && fresh.build === 30 &&
  fresh.minigame.attempted === false && fresh.finale.started === false &&
  Object.keys(fresh.flags).length === 0);

console.log(failures ? '\n' + failures + ' failure(s)' : '\nAll tests passed.');
process.exit(failures ? 1 : 0);
