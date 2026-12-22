# DEADLINE ZERO - LARPATHON submission packet (solo build)

## Devpost description (two sentences)

> DEADLINE ZERO is a zero-dependency browser game about the most underestimated part of a hackathon - the final six hours - where scope creep, buried bugs and exhausted teammates decide whether the demo survives. Every choice spends the clock, you personally debug the bug in a mini code editor, the ending is graded by a live demo in front of simulated judges, and the results screen traces your grade back to the exact decisions that caused it.

## 90-second demo video script

| Time | On screen | Voice-over |
| --- | --- | --- |
| 0:00-0:06 | Title screen, dusk workspace illustration | "DEADLINE ZERO - the last six hours of a hackathon, made playable." |
| 0:06-0:14 | Start Run; HUD: clock ring, hour strip burning down, four resource bars, scope marker | "You lead a three-person team. Five resources, one hard deadline: midnight." |
| 0:14-0:26 | Two decisions; floating deltas (+8 Build, -25 min); a delayed-consequence tag flashes on the risky choice; teammate reaction line and mood shift | "The clock only moves when you decide, and every cost is shown the moment you pay it." |
| 0:24-0:40 | The Mystery Bug -> press D -> code editor overlay; pick the stale-state line; choose the reset fix | "Here's the hook: the bug is yours to fix. Find the shared scratchpad that never resets, choose a real fix - or bury it and pay later." |
| 0:40-0:50 | Sky darkens, stars appear, teammate slumps, warning badge appears | "The workspace lives with you: fatigue, morale and danger show up on the characters themselves." |
| 0:50-1:10 | Midnight: finale screen, judge silhouettes lean in, CampusCart preview runs clean - then cut to the buried-bug run: judge wince, crash shake, red Unhandled error | "At midnight you demo to judges. A stable build presents smoothly; the buried bug crashes the app on stage - in front of everyone." |
| 1:10-1:22 | Results screen: grade stamp slams in, timeline of decisions, top three shaping choices, why-this-ending sentences, teaches section | "Every ending explains itself from your actual decisions, and tells you what the night taught." |
| 1:22-1:30 | Replay button pressed; CLEAN SHIP ending card | "Seven endings, keyboard play, mobile-ready, zero dependencies. DEADLINE ZERO - ship a demo that survives itself." |

Recording notes: browser at ~1280x800, sound on for the synth cues, pre-warm one buried-bug run and one clean run so the finale crash and the clean ending land on cue.

## Testing checklist

Executed and passing in this session (all commands run from the project root):

- [x] `node --check engine.js scenarios.js scene.js minigame.js finale.js app.js tests/engine.test.js` - all pass with no syntax errors.
- [x] `node tests/engine.test.js` - all 52 assertions pass (re-run after the polish pass): structure, boundaries, all seven endings reachable, delayed consequences (bug burial -> rehearsal penalty -> demoCrash), mentor branch and merge-hell gating, ledger completeness with timestamps, five mini-game outcomes equivalent to their authored event choices, `failed` strictly worse than skipping, mini-game/finale no-mutation guards, finale beat gating for smooth/confident/crash/unfinished/hesitant, fallback offered only with script plus contained-or-fixed bug, fallback clears demoCrash and never grades clean, fallback ledger entry, results-report contents, restart/replay purity.
  - [x] Polish-layer ids (hour strip, grade stamp, judges row, finale countdown) verified present in `index.html`.
- [x] Cross-check that every DOM id referenced by `app.js`, `scene.js`, `minigame.js`, `finale.js` exists in `index.html`; script load order verified (scenarios, engine, scene, minigame, finale, app).
- [x] `assets/favicon.svg` exists and is referenced with the correct MIME type.

Requires a human with a browser - left unchecked on purpose (no automated browser session was available):

- [ ] Full playthrough in a real browser with a clean console (title -> run -> debugger mini-game -> finale -> results -> replay).
- [ ] Desktop layout and mobile layout at ~390 px width (no horizontal overflow, choices reachable).
- [ ] Keyboard-only walkthrough (1-4, D, Enter, P, M, R, Esc) and visible focus states.
- [ ] Sound toggle: audio only when enabled; preference persists across reloads.
- [ ] Reduced-motion check: animations off, gameplay fully usable, feedback still readable.
- [ ] Record the demo video and submit before the deadline.

## Honest judge evaluation (strict mode)

| Criterion | Score | Reasoning |
| --- | --- | --- |
| Originality | 8/10 | The hackathon endgame framing is fresh and personally credible; the resource-management genre is familiar. |
| Problem relevance | 9/10 | The problem is lived-in and the mechanics state it plainly: time as the only hard currency, scope as a promise, debugging as a choice, fatigue as interest. |
| Gameplay | 8.5/10 | Eleven decision points, a playable debugging mini-game, an interactive finale with a meaningful fallback decision, delayed consequences, five demo states and a report that explains the grade from real history. A single arc remains a short game by design (8-12 minutes). |
| Visual design | 8/10 | One authored SVG scene reused and animated contextually (sky/stars, moods, badges, typing arms, blinking lids), disciplined palette, editorial typography, restrained motion. |
| Technical execution | 8.5/10 | Pure DOM/SVG/vanilla JS, zero dependencies, engine fully separated and unit-tested in Node with 52 assertions including mini-game equivalence and finale semantics; safe text insertion; pause/restart/replay/sound. Manual browser checks remain the open item. |
| Innovation | 8/10 | Debugger mini-game with outcome-equivalence to authored branches, playable judge demo with gated fallback rescue, and history-computed ending explanations are genuine contributions for this format. |
| Overall impression | 8.5/10 | A coherent, finished-feeling artifact with an identity and a teaching loop; solo-built and dependency-free. |

**Fixed in this pass:** scene state was being queried inside `<use>` clones where CSS selectors and queries cannot reach - all workspace life (sky, stars, badges, moods, tired poses) now drives the shared artwork source and actually renders; vacuous rehearsal-penalty assertion replaced with a strict one; endings now resolve through the finale decision path with reachability re-proven; results explanations computed from actual history instead of static prose.

**Known remaining weaknesses:** no save-mid-run (a sitting is 8-12 minutes, accepted); narration is authored prose rather than procedurally varied; the browser-only checklist items above still need a human pass before recording.

## Submission steps

1. Push this folder to the public repository (commit only after the browser checklist passes):
   ```powershell
   git add index.html styles.css engine.js scenarios.js scene.js minigame.js finale.js app.js tests/engine.test.js README.md SUBMISSION.md
   git commit -m "DEADLINE ZERO - competition build"
   git push
   ```
2. GitHub Pages: **Settings -> Pages -> Deploy from a branch / `main` / root**. Link: `https://<you>.github.io/<repo>/`.
3. Record the demo per the script above (under 90 seconds).
4. Post the Devpost description above with the repo and Pages links.
5. Submit before the deadline.
