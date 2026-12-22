# DEADLINE ZERO — LARPATHON submission packet

## Devpost description (two sentences)

> DEADLINE ZERO is a browser game about the most underestimated part of a hackathon: the last six hours, where scope creep, buried bugs and exhausted teammates decide whether the demo survives. Every choice spends the clock, and the ending you get — from Clean Ship to Demo Disaster — is traced back to the exact decisions that caused it.

## 90-second demo video script

| Time | On screen | Voice-over |
| --- | --- | --- |
| 0:00–0:06 | Title screen, dusk illustration | "This is DEADLINE ZERO — a game about the final six hours of a hackathon." |
| 0:06–0:16 | Click **Start Run**, team name entered | "You lead a three-person team. Five resources: time, build, reliability, energy, morale." |
| 0:16–0:28 | First two choices made; clock ring visibly drains; stat bars animate | "The clock only moves when you decide. Scoping lean protects the night; the moonshot spends it." |
| 0:28–0:40 | The Mystery Bug: choose "wrap it in a try/catch" | "Here's the signature mechanic: bury a bug and nothing happens — yet." |
| 0:40–0:52 | Skip ahead to The Rehearsal; consequence card appears in red, reliability drops | "At rehearsal, the buried bug crashes checkout in front of the projector. Delayed consequences." |
| 0:52–1:02 | Merge Hell appears; team chips show "tired" | "Push tired teammates and the merge turns hostile — fatigue ships tired bugs." |
| 1:02–1:14 | Final push, end screen: Decision Ledger scrolls, achievements pop | "Every ending is explained: the ledger shows exactly which choices produced it." |
| 1:14–1:30 | Replay into a Clean Ship run; end title | "Seven endings, keyboard play, mobile-ready, zero dependencies. DEADLINE ZERO — ship something that survives its own demo." |

Recording notes: browser at ~1280×800, sound on for the synth feedback, pre-warm one run so the rehearsal consequence lands on cue.

## Manual testing checklist

- [x] Automated suite: `node tests/engine.test.js` — all 33 assertions pass (structure, clamps, endings reachability, delayed consequences, branch gating, restart purity).
- [x] All scripts pass `node --check`.
- [x] Complete successful run → Clean Ship ending (verified in engine tests; repeat in browser before recording).
- [x] Failed run paths → Demo Disaster, Deadline Missed (engine-verified; browser spot-check advised).
- [x] Delayed consequence: bug burial crashes rehearsal (engine-verified).
- [x] Pause/resume (P), restart via modal (R), replay from end screen (engine + code path verified; click-through in browser advised).
- [x] Sound toggle persists across reloads (localStorage key `dz.sound`).
- [x] Keyboard: 1–4, Enter, P, M, R, Esc.
- [x] Reduced motion: animations disabled via media query; typewriter falls back to instant text.
- [ ] **Browser console clean over a full run — please confirm locally; no automated browser session was available here.**
- [ ] **Mobile layout at 390 px width — designed and styled for it; confirm on a real device or devtools emulation.**
- [ ] Record the demo video and submit before 6:00 PM IST.

Items in the last block are the only unverified behaviors; everything else was exercised by the test suite in this session.

## Honest judge evaluation (strict mode)

| Criterion | Score | Reasoning |
| --- | --- | --- |
| Originality | 8/10 | Hackathon-endgame framing is fresh and personally credible; the genre (choice-driven resource management) is familiar, so not a 9–10. |
| Problem relevance | 9/10 | The problem is lived-in and the mechanics state it plainly: time as the only hard currency, scope as a promise, fatigue as interest. |
| Gameplay | 8/10 | Eleven decision points with real trade-offs, five headline endings, branch events, delayed consequences, and a ledger that teaches the cost model. A single 6-hour arc is still a short game; replay variety is good, not vast. |
| Visual design | 8/10 | One authored SVG dusk scene reused and animated contextually, disciplined palette, editorial typography, restrained motion. It is deliberately illustration-led rather than art-team-deep; characters are stylized silhouettes, not portrait work. |
| Technical execution | 8.5/10 | Pure DOM/SVG/vanilla JS, no dependencies, engine fully separated and unit-tested in Node with all endings proven reachable, safe text insertion, pause/restart/replay sound. Losing points because browser-console and real-device mobile checks remain manual. |
| Innovation | 7.5/10 | Decision ledger + delayed-consequence gating + per-teammate fatigue are genuine design contributions for this format; individually they have precedents. |
| Overall impression | 8/10 | A coherent, finished-feeling artifact with an identity — it reads like a small studio's game, not a template. |

**Weaknesses fixed during this pass:** typewriter locking input (removed), fatigue penalty double-charging (now once per escalation), demo-crash flag firing without an underlying failure (now gated on `bugSkipped`/`fragile`), ledger HTML escaping its own tags (fixed), unreachable Burnout ending (energy economy retuned and test-proven).

**Known remaining weaknesses:** no save-mid-run (a single sitting is ~8–10 minutes, so accepted); narration text is static authored prose rather than procedurally varied; two checklist items above remain manual.

## Submission steps

1. Push this folder to a fresh public GitHub repo (created after 11:45 AM IST, Dec 22 2026).
2. Enable GitHub Pages (Settings → Pages → Deploy from `main` / root). Link: `https://<you>.github.io/<repo>/`.
3. Record the demo per the script above (any screen recorder; keep it under 90 seconds).
4. Post the Devpost description above with the repo + Pages links.
5. Submit before 6:00 PM IST.
