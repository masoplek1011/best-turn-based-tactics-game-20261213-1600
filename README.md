# Chrono Rift — 6 missions, 5 classes, 5 terrains, rewindable turns

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/masoplek1011/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/masoplek1011/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game on a fractured road, where time itself is a
resource. Your five-person squad fights Rift Husks, Void Lancers,
Bulwarks, Wraiths, and — in the final mission — the Riftlord, an enemy
Chronomancer who rewinds its own dead. Every attack, kill, and rift
tile fills the shared **Chrono** pool. Spend 3 Chrono to **rewind**
your last ally activation (position, HP, and action restored, with a
ghost after-image marking the abandoned timeline), or 2 Chrono to
**fast-forward** a waiting ally to act next.

## How to play

- Units act in initiative order — the portrait queue at the top shows
  who is next. The active ally is ringed in gold.
- Click a **blue tile** to move; the dashed line previews the path and
  its cost. The translucent **red wash** is weapon range and never
  hides the board.
- Hover or click an enemy for the **damage preview**: hit %, damage
  range, kill marker, and every modifier named (cover, high ground,
  long range, isolated target, armor). Click again or press ATTACK to
  fire. Misses explain themselves in a callout and the combat log —
  "Cover blocked the shot" is a real, common outcome.
- **Space** ends the turn. **R** rewinds, **F** fast-forwards,
  **1/2** trigger abilities, **Esc** pauses, **M** mutes.
- Win by defeating every enemy, or by holding the ◎ objective tile
  for a full round. Lose if the squad falls. Roster XP and levels
  persist between missions (localStorage), and missions unlock in
  order on the campaign map.

## The five classes

- **Mara, Vanguard** — Shield Bash damages and shoves an adjacent
  enemy one tile (slam damage if it has nowhere to go). Armor: -2
  damage taken while beside an ally.
- **Ivo, Sniper** — range 7, Aimed Shot ignores cover at +15% hit,
  and isolated targets take +3 damage at +15% hit.
- **Petra, Engineer** — deploys a Sentry Turret that shoots on its
  own initiative slot, or repairs an adjacent ally for 8 HP.
- **Jun, Skirmisher** — move, strike, move again; Slipstream grants
  +3 movement on demand.
- **Sable, Chronomancer** — Time Bolt damages and slows an enemy to
  the end of the queue; every hit feeds extra Chrono into the pool.

## The five terrains

- **▦ Cover** — standing in it imposes -30% hit on attackers, and
  cover tiles block line of sight through them.
- **◈ Rift tile** — end an activation on one for +2 Chrono.
- **▲ High ground** — +1 weapon range, +10% hit, shots ignore cover;
  costs 2 movement to enter.
- **═ Collapsing bridge** — cracks after the first crossing, breaks
  into void after the second. Shoving someone across counts.
- **◎ Objective** — hold it for a full round to win without a wipe.

Enemy AI scores every reachable tile against every target, prefers
wounded prey and killing blows, ends its moves in cover or on high
ground, contests rifts and objectives, and the Riftlord spends its
own Chrono to buy back fallen servants.

## Run it

Static files, no build step, no network: serve `game/` with any
static server, or from the repo root:

```sh
node serve.ts   # http://localhost:8080
```

Deterministic screenshot scenes live at `?shot=cover|combat|rewind|victory&seed=20261213`.
The hand-in program is `main.ts`; it copies `game/` and
`screenshots/` to `MAKEFUN_OUTPUT_DIR` (default `/output`) and writes
`dossier.json` via `vendor/makefun-game.ts`.

## Layout

`game/src/` splits one job per file: `grid.js` (reach, paths, sight),
`terrain.js`, `units.js`, `abilities.js`, `turns.js` (initiative),
`chrono.js` (rewind/fast-forward), `preview.js` (hit math with
reasons), `ai.js`, `missions.js`, `campaign.js`, `render-board.js`,
`render-units.js` (code-drawn silhouettes), `render-ui.js` (HUD and
screens), `fx.js`, `sound.js` (synthesized WebAudio, no assets),
`input.js`, `state.js`, `shots.js`, and `main.js` the controller.

MIT licensed — see `LICENSE`.
