# 🔥 Emberline: Chainfire

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![make.fun rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rengorengoku-a11y/makefun-roguelike-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![make.fun reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rengorengoku-a11y/makefun-roguelike-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

**Chainfire is the headline mechanic:** every card has a type — ⚔ Strike, 🛡 Skill,
✦ Power or 🌀 Wild. Play a card whose type *differs* from the previous card this turn
and the **Chain** rises (x2, x3, x4…); repeat a type and it breaks back to x1.
Each Chain level adds **+25% Strike damage**, and at **Chain x4** the Chainfire
ignites: **+1 Energy and every enemy catches Ember** (burning damage over time).
Wild cards always extend the Chain. Variety is power — a deck that alternates
types hits far harder than one that spams its best card.

A complete two-act roguelike deckbuilder: climb a branching node map through
**Act I — The Ashen Coast** and **Act II — The Glass Deep**, draft from 28 cards,
collect 12 relics, and shatter the Glass Sovereign.

## How to play

1. **Start a run** from the title screen. The seed is shown in the top bar —
   the same seed always produces the same climb (`?seed=anything` in the URL).
2. **Pick a glowing node** on the map: ⚔ battle, ☠ elite (relic reward),
   🔥 rest (heal or upgrade a card), ◈ shop, ? event, ✦ treasure, ♛ boss.
3. **Fight turn-based card combat:** 3 Energy and 5 cards per turn. Enemy
   intent badges show exactly what each enemy will do next. Block absorbs
   damage and expires at the start of your next turn.
4. **Alternate card types** to raise the Chain and ignite Chainfire at x4.
5. **Draft** 1 of 3 cards after each battle (or skip), buy cards/relics/healing
   or card removal in shops, upgrade at rest sites, and survive both bosses.

Status effects: 🔥 **Ember** burns at the start of the victim's turn,
◎ **Vulnerable** takes +50% damage, ▼ **Weak** deals −25% damage,
▲ **Strength** adds flat damage, 🛡 **Block** absorbs hits.

### Controls

| Input | Action |
|---|---|
| Click a card | Play it (targeted cards hit the selected enemy) |
| Click an enemy | Select it as the target |
| Keys `1`–`9` | Play the card in that hand slot |
| `Enter` / `Space` | End turn |
| `Tab` / `←` / `→` | Switch target enemy |
| Deck button | View your full deck |
| `?` / 🔊 buttons | Help overlay / sound toggle |

## What's inside

- **28 distinct cards** (3 starter + 25 draftable) across common / uncommon /
  rare, costs 0–3, every card with an upgraded version: multi-hit, AoE, draw,
  energy, Ember, Vulnerable, Weak, Strength, healing, exhaust, retain, and
  Chain-synergy payoffs like *Execution* and *Chain Reaction*.
- **14 enemy types**: 10 regulars across both acts, 2 elites, and 2 bosses
  with a second phase below half HP. Intents cover attacks (incl. multi-hit),
  defending, buffing, Weak/Vulnerable/Ember debuffs, charging, healing and
  summoning minions — and enemies execute exactly what they telegraph.
- **12 relics** with real effects (Chainfire ignites at x3, first card starts
  at Chain x2, shop discounts, extra reward choices, …), shown in the top bar.
- **2 acts**, each an 8-row branching map ending in a boss, with shop, rest,
  event and treasure nodes; 3 written events with real choices.
- **Deterministic seeded RNG** (mulberry32) for maps, shuffles, rewards and
  encounters. No unseeded randomness anywhere.
- **WebAudio synth sound** (card, hit, Chainfire, win/lose) with mute toggle;
  all art is CSS/SVG drawn in code. Zero dependencies, zero network requests.

## Requirement mapping

| Bounty requirement | Where it is satisfied |
|---|---|
| Roguelike deckbuilder game | Full run loop in `game/src/engine.js`: map climb, drafting, relics, permadeath, win/lose screens |
| Run-based climb with node map | `game/src/mapgen.js` (8 rows, branching paths) + map screen in `game/src/render.js` |
| Battles, elites, rest, shop, boss nodes | Node types in `mapgen.js`; flow in `engine.js` (`enterNode`, `openShop`, `restHeal`, `restUpgrade`) |
| Turn-based card combat (energy, draw/discard) | `engine.js`: `beginPlayerTurn`, `drawCards`, `playCard`, `endPlayerTurn`; piles shown in combat UI |
| Block and status effects | Ember / Vulnerable / Weak / Strength / Thorns in `engine.js`, chips in `render.js` |
| Starter deck that grows with rewards | `game/src/cards.js` starter deck; `rollCardChoices` / `chooseRewardCard` in `engine.js` |
| Relics, HP/gold economy | `game/src/relics.js` (12 relics); gold, shop prices and healing in `engine.js` |
| Enemy intents that execute as shown | Intent patterns in `game/src/enemies.js`; `executeIntent` in `engine.js` |
| Win and lose screens | `renderEndScreen` in `render.js`, reached via `checkCombatEnd` |
| Headline mechanic in title + first screenshot | **Chainfire** in the title, README, title screen, chain meter, and `screenshots/1-combat.jpg` |
| Deterministic per seed | `game/src/rng.js` (mulberry32); `?seed=` URL parameter |
| Entry point copies game + screenshots, writes dossier | `main.ts` (sorted copy, `buildDossier` from `vendor/makefun-game.ts`) |
| Screenshots 1280×720 JPEG, max 4 | `screenshots/1-combat.jpg` … `4-boss.jpg`, captured from `?shot=1..4` states |
| MIT license | `LICENSE` |

## Architecture

| File | Role |
|---|---|
| `main.ts` | Entry point: copies `game/` + `screenshots/` to the output dir, writes `dossier.json` |
| `game/index.html` | Page shell; loads only files inside `game/` |
| `game/style.css` | All layout and visual polish (gradients, cards, chain meter, map) |
| `game/src/rng.js` | Seeded mulberry32 RNG |
| `game/src/cards.js` | 28 card definitions incl. upgrades and Chain-synergy effects |
| `game/src/enemies.js` | 14 enemy definitions with intent patterns and boss phases |
| `game/src/relics.js` | 12 relic definitions |
| `game/src/mapgen.js` | Branching act-map generation and reachability helpers |
| `game/src/engine.js` | Pure game logic: runs, combat, Chainfire, rewards, shop, rest, events |
| `game/src/render.js` | HTML/SVG rendering of every screen from engine state |
| `game/src/audio.js` | WebAudio synth blips, gesture-gated, mutable |
| `game/src/main.js` | Input handling, keyboard controls, `?seed=` / `?shot=` states |
| `tests/run-tests.mjs` | Node test suite driving the pure engine, incl. a greedy-bot full-run simulation |

The engine has no DOM dependencies, so the exact code the browser runs is the
code the tests exercise.

## Testing

```sh
node tests/run-tests.mjs
```

The suite asserts combat math (Block absorption, Vulnerable/Weak/Strength,
Chain multiplier, Chain reset, x4 ignition energy + Ember), draw/discard
reshuffle, energy costs, intent execution, map generation (boss reachable
from every start and every node reachable across 50 seeds), content counts
(cards ≥ 24, enemies ≥ 8, relics ≥ 10), source hygiene (no unseeded random,
no network references in `game/`), and a greedy bot that plays complete
two-act runs across several seeds, reporting its win/loss record.

Screenshot states are reproducible in the browser: `game/index.html?shot=1`
through `?shot=4` build real mid-run states through the engine (mid-combat
Chain x4, Act II map, card reward choice, boss phase II).

## License

MIT — see `LICENSE`.
