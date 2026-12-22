/*
 * DEADLINE ZERO - scenario data
 * Pure data + authored consequence functions. No DOM access here.
 * Events are routed through Engine.FLOW; `needsFlags` slots only appear
 * when at least one listed flag is set (branching / delayed consequences).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SCENARIOS = api;
})(typeof self !== 'undefined' ? self : this, function () {

  var EVENTS = {

    scope: {
      stage: 'Hour One', title: 'The Pitch',
      speaker: 'You (team lead)',
      prompt: 'The countdown board flips to 18:00. Whiteboard markers, three chairs, one blank repo. Your team — Ira on backend, Neil on pixels — looks at you for the plan.',
      choices: [
        { label: 'Pitch lean: one killer demo flow, done properly.',
          hint: 'Lean scope', cost: { time: 25, build: 8, morale: 4 },
          ledger: 'Scoped lean — one core demo flow' },
        { label: 'Go ambitious: two features and a polished landing page.',
          hint: 'Ambitious', cost: { time: 35, build: 5, rel: -3 },
          targetBuild: 70, ledger: 'Scoped ambitious — two features' },
        { label: 'Moonshot: realtime everything, judges love that word.',
          hint: 'Moonshot', cost: { time: 40, build: 5, rel: -8, morale: 6, energy: -8 },
          targetBuild: 85, ledger: 'Scoped a moonshot — realtime everything' }
      ]
    },

    arch: {
      stage: 'Hour One', title: 'Bones Before Beauty',
      speaker: 'Ira (backend)',
      prompt: '"Before we touch UI," Ira says, tapping the whiteboard, "decide how the pieces talk. Or don\'t, and find out at 11 PM."',
      choices: [
        { label: 'Let Ira sketch the API contract first; everyone codes against it.',
          hint: 'Design first', cost: { time: 45, build: 6, rel: 10, energy: -4 },
          fatigue: { ira: 1 }, ledger: 'Agreed the API contract before coding' },
        { label: 'Skip design. Everyone starts coding right now.',
          hint: 'Parallel rush', cost: { time: 15, build: 12, rel: -8 },
          fatigue: { ira: 1, neil: 1 }, sets: ['rush'],
          ledger: 'Skipped architecture — everyone coded in parallel' },
        { label: 'Pair with Ira on the data model for thirty minutes.',
          hint: 'Pair up', cost: { time: 30, build: 8, rel: 6, energy: -8 },
          ledger: 'Paired on the data model' }
      ]
    },

    dinner: {
      stage: 'Hour Two', title: 'The Food Question',
      speaker: 'Neil (design/frontend)',
      prompt: 'Neil eyes the pizza line across the hall. "Organizers ordered dinner. It\'s a fifteen-minute walk away. Also: my stomach is making repo sounds."',
      choices: [
        { label: 'Call a real food break — the whole team goes.',
          hint: 'Real break', cost: { time: 20, energy: 14, morale: 8 },
          ledger: 'Took a proper dinner break' },
        { label: 'Grab snacks at the desk and keep typing.',
          hint: 'Desk snacks', cost: { time: 5, energy: 3, morale: -4 },
          sets: ['skippedMeal'], ledger: 'Snacked at the desk' },
        { label: 'Skip food. Caffeine is a food group.',
          hint: 'No food', cost: { time: 0, energy: -5, morale: -2 },
          sets: ['noFood'], ledger: 'Skipped dinner entirely' }
      ]
    },

    bug: {
      stage: 'Hour Three', title: 'The Mystery Bug',
      speaker: 'Ira (backend)',
      prompt: 'Ira waves you over. "Checkout crashes for the second user. Always the second. I can fix it properly, wrap it and run, or make Neil cage it in a test."',
      choices: [
        { label: 'Fix it properly now, whatever it takes.',
          hint: 'Fix root cause', cost: { time: 60, rel: 14, energy: -14 },
          sets: ['bugFixed'], ledger: 'Fixed the mystery bug at the root' },
        { label: 'Wrap it in a try/catch and move on.',
          hint: 'Swallow it', cost: { time: 10, rel: 2 },
          sets: ['bugSkipped'], ledger: 'Buried the mystery bug under a try/catch' },
        { label: 'Have Neil reproduce it inside a unit test.',
          hint: 'Cage it in a test', cost: { time: 25, rel: 8, build: 4 },
          fatigue: { neil: 1 }, sets: ['bugContained'],
          ledger: 'Caged the mystery bug behind a unit test' }
      ]
    },

    mentor: {
      stage: 'Hour Three', title: 'Mentor Table Signal',
      speaker: 'Organizer (walkie-talkie crackle)',
      prompt: 'A mentor you respect is at the feedback table for the next fifteen minutes, then she leaves. Your diff is mid-surgery. Ira shrugs: "Your call, lead."',
      choices: [
        { label: 'Walk over — fifteen minutes of expert eyes.',
          hint: 'Seek feedback', cost: { time: 10, morale: 5 },
          jump: 'advice', ledger: 'Visited the mentor table' },
        { label: 'Stay heads-down. Mentors can wait; the deadline can\'t.',
          hint: 'Heads-down', cost: { time: 0, energy: 4, build: 4 },
          ledger: 'Skipped the mentor table to keep coding' }
      ]
    },

    advice: {
      stage: 'Hour Three', title: 'Fifteen Minutes of Expertise',
      speaker: 'Mentor',
      prompt: 'She scans your whiteboard, sips her coffee, and gives you exactly one good push. Choose what you take from it.',
      choices: [
        { label: '"Cut a feature. Judges remember one thing done brilliantly."',
          hint: 'Trim scope', cost: { time: 20, morale: 6 },
          targetDelta: -12, ledger: 'Took the mentor\'s advice to cut scope' },
        { label: '"Rehearse like it\'s the demo. Twice. Then rehearse again."',
          hint: 'Rehearse hard', cost: { time: 15, rel: 6, morale: 4 },
          sets: ['mentorDrill'], ledger: 'Took the mentor\'s rehearsal advice' }
      ]
    },

    slump: {
      stage: 'Hour Four', title: 'The 9 PM Slump',
      speaker: 'Neil (design/frontend)',
      prompt: 'Neil\'s cursor has been blinking on the same line for ten minutes. Ira keeps scrolling the same file. The room\'s noise has dropped to keyboard clatter and one distant ping-pong game.',
      choices: [
        { label: 'Rally them: swap tasks, put on a playlist, five-minute stand-up.',
          hint: 'Rally', cost: { time: 20, morale: 12, energy: 4, rel: 2 },
          ledger: 'Rallied the team out of the slump' },
        { label: 'Push harder. The deadline does not care about feelings.',
          hint: 'Push', cost: { time: 10, build: 10, morale: -8, energy: -10 },
          fatigue: { you: 1, ira: 1, neil: 1 }, sets: ['pushedTeam'],
          ledger: 'Pushed the exhausted team to keep grinding' },
        { label: 'Send Neil on a walk; take his ticket yourself.',
          hint: 'Cover for him', cost: { time: 15, morale: 6, build: 3, energy: -4 },
          fatigue: { neil: -1, you: 1 }, ledger: 'Covered Neil\'s ticket while he walked' }
      ]
    },

    creep: {
      stage: 'Hour Four', title: 'Scope Creep Knocks',
      speaker: 'Ira (backend)',
      prompt: '"I can bolt on live multiplayer presence in forty minutes," Ira says, eyes lit. "It demos incredibly. It also touches everything we\'ve built."',
      choices: [
        { label: 'Say yes. Demos love realtime.',
          hint: 'Add feature', cost: { time: 20, build: 14, rel: -12, morale: 3 },
          sets: ['shiny'], ledger: 'Added the shiny realtime feature' },
        { label: 'Say no. Protect the core.',
          hint: 'Protect core', cost: { time: 5, morale: 2, rel: 4 },
          ledger: 'Refused the scope creep' },
        { label: 'Trade: cut an old feature to make room for it.',
          hint: 'Trade scope', cost: { time: 15, build: 8, rel: 2 },
          targetDelta: -5, sets: ['trimmed'],
          ledger: 'Traded an old feature for the new one' }
      ]
    },

    integration: {
      needsFlags: ['rush', 'fragile'],
      stage: 'Hour Five', title: 'Merge Hell',
      speaker: 'Version control',
      prompt: 'Because nobody agreed on interfaces, three branches now disagree about reality. The merge has 27 conflicts and one file literally named final_final_v3.js.',
      choices: [
        { label: 'Full stop: everyone merges carefully, together.',
          hint: 'Careful merge', cost: { time: 40, rel: 10, energy: -8 },
          clears: ['rush'], ledger: 'Stopped the room to merge carefully' },
        { label: 'Ira force-pushes and hopes the demo gods are kind.',
          hint: 'Force push', cost: { time: 10, rel: -10, morale: -5 },
          sets: ['fragile'], ledger: 'Allowed a force-push through merge hell' }
      ]
    },

    script: {
      stage: 'Hour Five', title: 'The Demo Script',
      speaker: 'You (team lead)',
      prompt: 'One hour to submission. Someone has to decide how three sleep-deprived humans will present ninety seconds of work to judges.',
      choices: [
        { label: 'Write a tight 90-second script with a fallback story.',
          hint: 'Script it', cost: { time: 35, morale: 6, rel: 3 },
          sets: ['scripted'], ledger: 'Wrote a tight demo script' },
        { label: 'Wing it — the code will speak for itself.',
          hint: 'Wing it', cost: { time: 5, build: 6, morale: -2 },
          ledger: 'Decided to wing the demo' }
      ]
    },

    rehearsal: {
      stage: 'Hour Six', title: 'The Rehearsal',
      speaker: 'The projector',
      prompt: 'The projector is free. The room is quiet. This is the last honest look at your project before it faces the judges.',
      onEnter: function (run) {
        var out = { text: '', deltas: { rel: 0, morale: 0 }, flags: [] };
        if (run.flags.bugSkipped) {
          out.deltas.rel -= 20; out.deltas.morale -= 10;
          out.text += 'The second user checks out. Checkout crashes. The buried try/catch was a tombstone with your name on it. ';
        }
        if (run.flags.fragile) {
          out.deltas.rel -= 12; out.deltas.morale -= 6;
          out.text += 'The force-push left a stale migration behind; the seed data vanishes mid-flow. ';
        }
        if (run.flags.pushedTeam && (run.fatigue.ira + run.fatigue.neil) >= 3) {
          out.deltas.rel -= 8;
          out.text += 'Ira, running on fumes, ships a typo into the hot path. Tired teams ship tired bugs. ';
        }
        if (run.flags.noFood) { out.deltas.morale -= 5; out.text += 'Someone\'s stomach growls loudly enough to echo. '; }
        if (run.flags.bugFixed || run.flags.bugContained) {
          out.deltas.rel += 4;
          out.text += 'The checkout flow just works, first try, second user and all. Old discipline pays compound interest. ';
        }
        if (run.flags.scripted) { out.deltas.rel += 3; out.deltas.morale += 3; out.text += 'The script keeps the run on rails. '; }
        if (run.flags.mentorDrill) { out.deltas.rel += 3; out.text += 'Rehearsal habits from the mentor\'s drill show. '; }
        if (!out.text) out.text = 'A plain, honest run-through. Nothing explodes, nothing dazzles.';
        return out;
      },
      choices: [
        { label: 'Run the full user journey end to end.',
          hint: 'Full rehearsal', cost: { time: 30, rel: 6, energy: -8 },
          ledger: 'Rehearsed the full user journey' },
        { label: 'Smoke-test the landing page and hope.',
          hint: 'Smoke test', cost: { time: 10, rel: 2 },
          ledger: 'Only smoke-tested the landing page' }
      ]
    },

    final: {
      stage: 'Hour Six', title: 'The Final Hour',
      speaker: 'You (team lead)',
      prompt: 'The clock is a countdown now. You get one last block of team attention. Spend it where it hurts least.',
      choices: [
        { label: 'Polish the UI until it shines.',
          hint: 'Polish', cost: { time: 40, build: 10, rel: -3, energy: -12 },
          ledger: 'Spent the last hour polishing UI' },
        { label: 'Write tests and squash every warning.',
          hint: 'Harden', cost: { time: 40, rel: 14, energy: -8 },
          ledger: 'Spent the last hour hardening the build' },
        { label: 'Lock the repo early and let the team breathe.',
          hint: 'Rest', cost: { time: 20, rel: 3, energy: 14, morale: 4 },
          ledger: 'Locked early and let the team breathe' }
      ]
    },

    submit: {
      terminal: true,
      stage: 'Midnight', title: 'Zero Hour',
      speaker: 'You (team lead)',
      prompt: 'The submission form glows. One commit stands between six hours of work and the judges. Type the message. Push.',
      choices: [
        { label: 'git push — ship it.',
          hint: 'Submit', cost: { time: 20 },
          ledger: 'Pushed the final commit' }
      ]
    }
  };

  /* Linear flow with conditional slots. Order = night order. */
  var FLOW = [
    { id: 'scope' },
    { id: 'arch' },
    { id: 'dinner' },
    { id: 'bug' },
    { id: 'mentor' },
    { id: 'slump' },
    { id: 'creep' },
    { id: 'integration', needsFlags: ['rush', 'fragile'] },
    { id: 'script' },
    { id: 'rehearsal' },
    { id: 'final' },
    { id: 'submit' }
  ];

  return { EVENTS: EVENTS, FLOW: FLOW };
});
