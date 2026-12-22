<div align="center">

# DEADLINE ZERO

**Six hours. Three teammates. One push before midnight.**

A single-page, zero-dependency browser game about surviving the final six hours of a student hackathon. You are the team lead. Balance **time**, **build progress**, **reliability**, **energy** and **morale** while scope creeps, teammates fade, and bugs you buried come back for the demo.

Built with vanilla HTML, CSS and JavaScript — no frameworks, no build step, no external assets. Forked in spirit from **Semester Survivor Simulator** (MIT) and rebuilt around one problem every hackathon team actually lives through.

</div>

---

## The problem, made playable

LARPATHON asks for a real daily-life problem turned into a game. DEADLINE ZERO models the last six hours of a hackathon — the part everyone underestimates. The mechanics are the problem:

- **The clock only moves when you decide.** Every choice spends minutes; hesitation is a strategy, not a free action.
- **Build vs. target.** Your pitch sets a scope target. The dotted marker on the Build bar is the promise you made at 18:00. Falling short is its own ending.
- **Reliability is a long game.** Burying a bug under a `try/catch` saves an hour tonight and resurfaces at rehearsal, with interest.
- **Fatigue is tracked per teammate.** Pushing Ira and Neil through the 9 PM slump makes merges messy and ships typos into the hot path.
- **The decision ledger closes the loop.** Every run ends with the exact choices that produced your ending, so players learn the cost model instead of guessing it.

## Endings

| Ending | How you get there |
| --- | --- |
| **Clean Ship** (A) | Hit scope target with reliability ≥ 72, decent morale and energy |
| **The Comeback** (B+) | Let the night get bad before the halfway mark, then recover |
| **Just Shipped** (B−) | Submit something that runs but under-delivers the pitch |
| **Feature Overload** (C) | Bolt on the shiny realtime feature past your scope, reliability drops |
| **Burnout Finish** (C−) | Drain the team's energy to the floor and push anyway |
| **Demo Disaster** (D) | Skip the bug fix / force the merge, then rehearse under 40 reliability |
| **Deadline Missed** (F) | Spend more than 360 minutes before the final push |

All endings are verified reachable by the automated test suite.

## Run it

No installation. Open `index.html` in any modern browser, or serve the folder:

```powershell
python -m http.server 8000   # then visit http://localhost:8000
```

Controls: **1–4** choose · **Enter** confirm/replay · **P** pause · **M** sound · **R** restart · **Esc** close dialogs. Click the event text to skip the typewriter. Works on desktop and mobile widths; respects `prefers-reduced-motion`.

## Project layout

```
index.html      markup + illustrated SVG scene (shared <defs> artwork)
styles.css      design system: navy/amber/teal/cream, responsive, motion rules
engine.js       pure game logic — state, costs, flags, endings, achievements
scenarios.js    event data + authored delayed-consequence functions
app.js          DOM rendering, input, audio synth, persistence
assets/         favicon
tests/          node tests (see below)
LICENSE         MIT — original copyright preserved
SUBMISSION.md   demo script, Devpost copy, testing checklist, judging notes
```

### Design notes

- Art direction: a campus workspace at dusk, drawn once in inline SVG and reused on the title and game screens. The sky darkens as the night advances; laptop screens recolor with reliability; lamps flicker when energy is low; the wall clock actually tracks game time.
- Typography: editorial serif display against monospace HUD details; palette locked to dark navy `#0E1626`, warm amber `#E8A13C`, muted teal `#3E8E8B`, cream `#F2E9D8`.
- Audio is a tiny Web Audio synth (no audio files), off by default, toggle persisted in `localStorage`.
- All dynamic strings are inserted with `textContent` or escaped; user input (team name) never touches `innerHTML`.

## Tests

```powershell
node tests/engine.test.js
```

33 assertions cover: stat clamping and NaN safety, clock math, ledger completeness, the mentor branch, merge-hell gating, delayed-consequence flags (`bugSkipped` → rehearsal crash), fatigue penalties, restart purity, and scripted play-throughs proving every ending — including the five headline endings — is reachable.

## Deploy to GitHub Pages

1. Create a **public** repository (after 11:45 AM IST, Dec 22 2026, per LARPATHON rules) and push this folder:
   ```powershell
   git init; git add .; git commit -m "DEADLINE ZERO — LARPATHON build"
   git branch -M main
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```
2. In the repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
3. Your game link appears at `https://<you>.github.io/<repo>/` within a few minutes. No build step is needed because the site is static.

See `SUBMISSION.md` for the 90-second demo script, Devpost copy, and the full manual testing checklist.

## License

MIT — see `LICENSE`. Original game © 2026 Nimda6720 (Semester Survivor Simulator); this rebuild keeps that attribution and adds its changes under the same license.
