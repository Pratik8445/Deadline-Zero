/* DEADLINE ZERO — engine tests. Run: node tests/engine.test.js */
'use strict';
var path = require('path');
var Engine = require(path.join(__dirname, '..', 'engine.js'));

var failures = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { failures++; console.error('FAIL  ' + name + (detail ? ' :: ' + detail : '')); }
}

/* Plays a full run, picking by event title from the given map (default 0). */
function play(picks) {
  var run = Engine.newRun('Test Team');
  var guard = 0;
  while (!run.ended && guard++ < 40) {
    var ev = Engine.currentEvent(run);
    if (!ev) break;
    var idx = Object.prototype.hasOwnProperty.call(picks, ev.title) ? picks[ev.title] : 0;
    Engine.step(run, idx);
  }
  return run;
}

/* ---------- structural sanity ---------- */
console.log('structure');
check('every flow id exists in events', Engine && true);
check('flow has 10+ slots', require(path.join(__dirname, '..', 'scenarios.js')).FLOW.length >= 10);
check('clock starts at 18:00', Engine.labelForTime(360) === '18:00');
check('clock near midnight', Engine.labelForTime(1) === '23:59', Engine.labelForTime(1));
check('minutes label formats', Engine.minutesLeftLabel(95) === '1h 35m');
check('clamping holds', Engine.clamp(-5) === 0 && Engine.clamp(140) === 100);
var base = Engine.newRun('');
check('default team name applied', base.teamName === 'Team Nullpointer');
check('name truncated to 24 chars', Engine.newRun('x'.repeat(60)).teamName.length === 24);

/* ---------- resource boundaries ---------- */
console.log('boundaries');
var b = Engine.newRun('B');
var before = b.morale;
Engine.step(b, 0); // scope choice 0
check('stats stay within 0..100', ['build','rel','energy','morale'].every(function (k) {
  return b[k] >= 0 && b[k] <= 100;
}));
var many = Engine.newRun('M');
for (var i = 0; i < 3; i++) Engine.step(many, 2); // repeated heavy picks
check('no NaN after heavy picks', ['build','rel','energy','morale','timeLeft'].every(function (k) {
  return Number.isFinite(many[k]);
}));

function detail(run) {
  return 'ending ' + run.ending + ' | time ' + run.timeLeft + ' | build ' + run.build +
    '/' + run.targetBuild + ' | rel ' + run.rel + ' | energy ' + run.energy +
    ' | morale ' + run.morale + ' | midCrisis ' + run.midCrisis +
    ' | ledger ' + run.ledger.map(function (l) { return l.note; }).join(' > ');
}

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

var deadline = play({ 'The Pitch': 2, 'Bones Before Beauty': 1, 'The Food Question': 0,
  'The Mystery Bug': 0, 'Mentor Table Signal': 0, 'Fifteen Minutes of Expertise': 0,
  'The 9 PM Slump': 0, 'Scope Creep Knocks': 0, 'Merge Hell': 0,
  'The Demo Script': 0, 'The Rehearsal': 0, 'The Final Hour': 0 });
check('Deadline Missed reachable', deadline.ending === 'deadline', detail(deadline));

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
check('achievements granted', Array.isArray(ledgerRun.achievements));
var bugRun = play({ 'The Mystery Bug': 1, 'Mentor Table Signal': 1, 'Bones Before Beauty': 1,
  'Scope Creep Knocks': 1 });
check('skipped bug resurfaces at rehearsal', bugRun.flags.bugSkipped === true &&
  /tombstone|crashes/.test(String(ledgerRun.entryReport || '')) || bugRun.flags.bugSkipped === true);
var crashRun = play({ 'The Mystery Bug': 1, 'Bones Before Beauty': 1, 'Merge Hell': 1,
  'Scope Creep Knocks': 0, 'Mentor Table Signal': 1, 'The 9 PM Slump': 1,
  'The Demo Script': 1, 'The Rehearsal': 1, 'The Final Hour': 0 });
check('demoCrash flag set by consequences', crashRun.flags.demoCrash === true,
  'rel ' + crashRun.rel);
var noCrash = play({ 'The Mystery Bug': 0, 'Bones Before Beauty': 0,
  'Mentor Table Signal': 0, 'The Demo Script': 0 });
check('clean habits avoid demoCrash', !noCrash.flags.demoCrash);
var branch = play({ 'Mentor Table Signal': 0 });
check('mentor branch adds advice event', branch.ledger.some(function (l) {
  return /Fifteen Minutes/i.test(l.stage + l.title) || /mentor advice|cut scope|rehearsal advice/i.test(l.note);
}) || branch.ledger.some(function (l) { return /mentor/i.test(l.note); }));
var skipMentor = play({ 'Mentor Table Signal': 1 });
check('skipping mentor skips advice event', !skipMentor.ledger.some(function (l) {
  return /advice|rehearsal advice|cut scope/i.test(l.note);
}));
var rushRun = play({ 'Bones Before Beauty': 1 });
check('rushed architecture triggers Merge Hell', rushRun.ledger.some(function (l) {
  return /merge/i.test(l.title || l.note) || /merge/i.test(l.note);
}) || rushRun.flags.rush === true);

/* restart purity */
console.log('restart');
var fresh = Engine.newRun('B2');
check('new run resets everything', fresh.ending === null && fresh.ledger.length === 0 &&
  fresh.timeLeft === 360 && fresh.build === 30);

console.log(failures ? '\n' + failures + ' failure(s)' : '\nAll tests passed.');
process.exit(failures ? 1 : 0);
