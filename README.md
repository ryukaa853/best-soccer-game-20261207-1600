# Kickoff Clash — Best Soccer Game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ryukaa853/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ryukaa853/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Kickoff Clash** is an original 2D street-soccer game built for make.fun's
"Make the best soccer game" bounty ($100 shared by the top 50). Azure
Strikers vs Crimson Rovers, 5-a-side, two minutes on the clock, street
rules: the ball stays in off the boards, so the game never stops until the
final whistle.

## The match

- **You drive the ringed blue player** — the Azure Striker nearest the ball,
  switching automatically as possession changes. Your four teammates make
  supporting runs and offer passing lanes.
- **Real soccer actions** — dribble, pass to the best open teammate with
  `X`, pass toward the mouse with a click, and shoot with `Space`: hold it
  to charge the shot, and a charged shot rises over the keeper's gloves.
- **Stamina matters** — sprint with `Shift` to chase a loose ball or burst
  past a defender, but a gassed player slows down, so pick your moments.
- **An opponent that plays** — the Crimson Rovers press the carrier, pass
  out of trouble, shoot when they are in range, and their keeper reads the
  shot, dives for the far corner, and parries what it can reach.
- **A match that can end** — the scoreboard and clock sit above the pitch,
  goals bring a banner, confetti and a roaring crowd, and full time brings
  the result, shot and pass counts, and a rematch with `R`.
- **Feel and polish** — a bouncing crowd that erupts on goals, a ball that
  rises on shots and casts a shrinking shadow, synthesised whistle, kick and
  crowd sounds (WebAudio, no audio files), and a striped pitch with marked
  boxes, penalty spots and corner arcs.

## How it is built

- `game/index.html` — the page shell: canvas, title, and the control list.
- `game/src/config.js` — every tuning number the match is balanced on.
- `game/src/world.js` — the match state: teams, formations, kickoffs.
- `game/src/physics.js` — players, the ball, tackles, shots, goals.
- `game/src/ai.js` — the away team, supporting teammates, goalkeepers.
- `game/src/input.js` — keyboard and mouse, kept away from the logic.
- `game/src/render.js` — the pitch, crowd, players, ball, HUD and screens.
- `game/src/audio.js` — whistle, kick, pass and crowd, synthesised live.
- `game/src/shots.js` — deterministic `?shot=` scenes for screenshots.
- `game/src/main.js` — the loop: clock, phases, and the human's actions.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's library.
- `screenshots/` — four real renders of the game: kickoff, open play, a
  goal, and full time.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press `Enter` to kick off. No build
step, no network request: every file the game loads is under `game/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8tc4hwe6&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
