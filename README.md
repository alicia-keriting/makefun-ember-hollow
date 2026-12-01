# Ember Hollow — a day-and-night survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/alicia-keriting/makefun-ember-hollow/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/alicia-keriting/makefun-ember-hollow/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

You are the last keeper of a hollow on a small island. Gather wood, stone and
sunberries by daylight; when dusk comes, wolves spill out of the treeline and
hunt by sight. Spend what you gathered: a campfire buys a circle of safety they
will not cross, a flint spear turns the fight back on them, and roasted meat
buys back the health the night takes. Starve and the hollow keeps you.

- **Day/night rhythm** — a 150 s day and a 90 s night; dusk announces the pack,
  dawn makes them melt away.
- **Gather → craft → answer the danger** — trees give wood, rocks give stone,
  bushes give berries; wood + stone become campfires (light, warmth, a safe
  zone) and a spear (real damage instead of bare-handed slaps).
- **Choices that spend one resource to save another** — feed the fire a log to
  push the dark back, or eat the berry now and heal later; fight at night for
  meat, or keep your health for the next dawn.
- **A threat you can see** — wolves circle the light, lunge inside it, and carry
  a health pip so every hit reads instantly; your own health and hunger bars,
  a four-slot inventory and a live action log keep the state readable.
- **Weather and mood** — drizzle on the second day of every cycle, golden-hour
  ramps at dusk and dawn, firelight that pulses, and a HUD drawn in the same
  ink-and-ember palette as the world.

Plain static files under `game/` — no build step, no dependencies, no network
request at runtime. The world is seeded, so the same seed builds the same
island; `?shot=day|dusk|night|built&seed=7` stages each scene from real game
state for the screenshots in `screenshots/`.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
# hand-in program (writes /output, or $MAKEFUN_OUTPUT_DIR outside the grader):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: **WASD** move · **mouse** aim · **click / Space** act (chop, mine,
pick, swing) · **1** craft campfire · **2** craft spear · **E** eat ·
**F** feed a nearby fire · **Q** toggle spear · **R** restart.

---

<sub>Entered on [make.fun](https://make.fun/?ref=j8qkxqrg&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
