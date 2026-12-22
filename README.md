<div align="center">

# DEADLINE ZERO

**Six hours. Three teammates. One push before midnight.**

A single-page, zero-dependency browser game about surviving the final six hours of a student hackathon. You are the team lead. Balance **time**, **build progress**, **reliability**, **energy** and **morale** while scope creeps, teammates fade, and bugs you buried come back for the demo - which you then have to survive, live, in front of judges.

Built solo with vanilla HTML, CSS and JavaScript - no frameworks, no build step, no external assets. Forked in spirit from **Semester Survivor Simulator** (MIT) and rebuilt around one problem every hackathon team actually lives through.

</div>


---

## Screenshots

| Title screen | Gameplay — Hour Five |
|:---:|:---:|
| ![Title screen](qa-screenshots/ss-title.png) | ![Gameplay with living scene and warning badge](qa-screenshots/ss-gameplay.png) |

| Zero Hour — judges watching | The final decision |
|:---:|:---:|
| ![Zero Hour finale screen](qa-screenshots/ss-zero-hour.png) | ![Final decision screen](qa-screenshots/ss-decision.png) |

| Results — night timeline and achievements |
|:---:|
| ![Results screen with decision timeline](qa-screenshots/ss-results.png) |

---
## The problem, made playable

LARPATHON asks for a real daily-life problem turned into a game. DEADLINE ZERO models the last six hours of a hackathon - the part everyone underestimates. The mechanics are the problem:

- **The clock only moves when you decide.** Every choice spends minutes; hesitation is a strategy, not a free action. A HUD hour strip (18:00 to 00:00) shows the night burning down alongside the clock ring.
- **Build vs. target.** Your pitch sets a scope target, shown as the dotted marker on the Build bar. Falling short of the promise you made at 18:00 is its own ending.
- **Reliability is a long game.** Bury a bug under a `try/catch` and it resurfaces at rehearsal, with interest - or crashes the demo in front of judges.
- **Fatigue is tracked per teammate.** Pushing Ira and Neil through the 9 PM slump makes merges messy and ships typos into the hot path.
- **You debug the bug yourself.** During *The Mystery Bug*, open the mini code editor (press <kbd>D</kbd>), find the stale shared state in a five-line snippet, and choose a real fix - reset it, contain it behind a regression test, or swallow it and pay later. Choices that create delayed consequences carry a visible **delayed consequence** tag, so the cost model is legible in the moment.
- **The finale is playable.** At midnight you present a fictional app to judges. The demo remembers your night: stable builds run smoothly, buried bugs crash on stage, scope creep shows as an unfinished feature, an exhausted team fumbles the flow - and a prepared fallback demo can save the run.
- **The results screen teaches.** Every ending comes with a timeline of your decisions, the three choices that most shaped the outcome, an explanation composed from your actual history, and a short "what this teaches" section.

## Endings

| Ending | How you get there |
| --- | --- |
| **Clean Ship** (A) | Hit scope target with reliability >= 72, decent morale and energy |
| **The Comeback** (B+) | Let the night get bad before the halfway mark, then recover |
| **Just Shipped** (B-) | Submit something that runs but under-delivers the pitch |
| **Feature Overload** (C) | Bolt on the shiny realtime feature past your scope, reliability drops |
| **Burnout Finish** (C-) | Drain the team's energy to the floor and push anyway |
| **Demo Disaster** (D) | Bury the bug / force the merge, rehearse under 40 reliability, crash on stage |
| **Deadline Missed** (F) | Spend more than 360 minutes before the final push |

All seven endings are proven reachable by the automated test suite, including runs resolved through the debugging mini-game and the fallback-demo decision.

## Run it

No installation. Open `index.html` in any modern browser, or serve the folder:

```powershell
python -m http.server 8000   # then visit http://localhost:8000
```

Controls: **1-4** choose - **D** open the debugger mini-game - **Enter** confirm/replay/continue - **P** pause - **M** sound - **R** restart - **Esc** close dialogs. Click the event text to skip the typewriter. Works on desktop and mobile widths; respects `prefers-reduced-motion`.

## Project layout

```
index.html      markup, screens, dialogs and the illustrated SVG scene (shared <defs> artwork)
styles.css      design system: navy/amber/teal/cream, responsive, motion rules
engine.js       pure game logic: state, costs, flags, routing, mini-game outcomes,
                finale beats/decisions/resolution, endings, achievements, report building
scenarios.js    event data + authored delayed-consequence functions
scene.js        living workspace presenter: moods, badges, stars, dialogue bubbles
minigame.js     the Mystery Bug debugging challenge (code-editor overlay)
finale.js       the final demo simulation before the judges
app.js          DOM rendering, floating stat feedback, input, audio synth, persistence
assets/         favicon
tests/          node tests (see below)
LICENSE         MIT - original copyright preserved
SUBMISSION.md   demo script, Devpost copy, testing checklist, judging notes
```

### Design notes

- Art direction: a campus workspace at dusk, drawn once as inline SVG and reused by the title and game screens. The sky darkens and stars fade in as the night advances; laptop screens recolor with reliability; lamps flicker when energy is low; teammates show mood states (focused, tired, strained, pleased) driven by energy, morale and fatigue; warning badges appear in the scene when reliability or energy turns dangerous. All scene state is applied to the shared artwork source so every render of the scene reflects it.
- Scene polish: sun position, moonrise and star fade are driven by game time; coffee steam rises, the plant sways, heads bob while typing, and teammates show smile/flat mouths matching their mood. The finale seats three judge silhouettes who nod or wince with the demo state, under a live submission-form countdown.
- Live feedback: every decision animates floating deltas (e.g. `+12 Reliability`, `-20 min`), a contextual team reaction line, distinct positive/negative visuals and synthesized audio cues, and screen-reader announcements on danger thresholds. Nothing blocks input.
- Audio is a tiny Web Audio synth (no audio files), off by default, toggle persisted in `localStorage`.
- All dynamic strings are inserted with `textContent` or escaped; user input (team name) never touches `innerHTML`.

## Tests

```powershell
node tests/engine.test.js
```

52 assertions cover (unchanged and re-run after the polish pass): stat clamping and NaN safety, clock math, ledger completeness and timestamps, the mentor branch, merge-hell gating, delayed-consequence flags (`bugSkipped` -> rehearsal crash -> `demoCrash`), per-outcome equivalence of the five debugging mini-game outcomes with their authored event choices, finale beat gating for all five demo states, fallback availability and resolution semantics, ending reachability for all seven endings, results-report contents (timeline, top decisions, cause-specific explanations, lessons), and restart/replay purity including the new run-state fields.

## Deploy to GitHub Pages

1. Push this folder to your public repository (already initialized with `main` tracking `origin`):
   ```powershell
   git add <changed files>
   git commit -m "DEADLINE ZERO - competition build"
   git push
   ```
2. In the repo: **Settings -> Pages -> Build and deployment -> Source: Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
3. The game appears at `https://<you>.github.io/<repo>/` within a few minutes. No build step is needed because the site is static.

See `SUBMISSION.md` for the 90-second demo script, Devpost copy, and the manual testing checklist.

## License

MIT - see `LICENSE`. Original game (c) 2026 Nimda6720 (Semester Survivor Simulator); this rebuild keeps that attribution and adds its changes under the same license.

