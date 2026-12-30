# Hammer House — 8-end top-down curling: curl physics, sweeping brush trail, AI skip ladder, practice drills, house cam

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/indra260/hammer-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/indra260/hammer-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling game that runs offline in a desktop browser from static
files. You skip the Teal Terns against a three-rung AI ladder over eight
ends: sixteen stones an end, hammer changing hands when a team scores,
blank ends keeping the hammer, and an extra end if it finishes level.

## What is in the game

- **Real shot physics** — sliding friction, rotation curl that bites late,
  elastic stone-on-stone collisions with hit-and-roll, hog-line removal,
  and centre-line ice wear that makes the sheet run faster as a match goes.
- **Sweeping that matters** — hold the mouse or `S` while your stone runs:
  the brush trail polishes the ice, friction drops, the stone carries
  farther and holds a straighter line. Let go and it curls.
- **An AI skip that plans** — it names its options (draw, guard, take-out,
  freeze, peel, hit-and-roll), simulates each on the same physics, and
  plays the line that leaves the best house. Three ladder opponents of
  rising skill; the same reading powers the skip's-call hint for you.
- **Broadcast presentation** — sheet from above with hog lines and guard
  zone, a house-cam close-up, scorebug with hammer pill and stones-left
  pips, end-by-end scoreboard, shot-by-shot log, weight meter marked with
  the guard / draw / take-out calls, and a predicted-curl dotted line.
- **Modes** — ladder match (`M`), three practice drills with star scoring
  (`P`: Button Draw, Corner Guard, Open Take-out), and hot-seat two-skip
  play (`H`).
- **Synthesised rink sound** — stone rumble tracking speed, broom swish,
  granite clack, crowd swell on a scoring end. No audio files.

## Controls

- Mouse aims the line; hold `SPACE` (or mouse) to charge weight, release to throw
- `Q` / `E` set out-turn / in-turn, `1` Guard, `2` Draw, `3` Take-out
- Arrow keys fine-aim and trim weight; hold mouse or `S` to sweep
- `M` match, `P` drills, `H` hot-seat, `R` restart, `X` mute

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static server. No build step, no
network requests, no dependencies.

## Layout

- `game/index.html` — the page; `game/src/` — one module per job:
  `config`, `physics-stones`, `ai-skip`, `match-state`, `render-sheet`,
  `render-hud`, `input-aim`, `audio-ice`, `shot-scenes`, `main`
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes
  `dossier.json` via `vendor/makefun-game.ts`)
- `screenshots/` — four real renders (`?shot=cover|aim|end|drill&seed=1`)

MIT licensed; see `LICENSE`.
