// Emberline: Chainfire — engine test suite (node tests/run-tests.mjs).
// Drives the same pure modules the browser runs: combat math, Chainfire,
// draw/discard, intents, map generation, content counts, source hygiene,
// and a greedy bot playing complete two-act runs.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  createRun, startRun, enterNode, getReachableNodes, startCombat, playCard,
  endPlayerTurn, drawCards, previewStrikeDamage, chooseRewardCard,
  buyShopCard, buyShopRelic, buyShopHeal, restHeal, restUpgrade,
  resolveEventChoice, leaveEvent, returnToMap, makeCardInstance,
} from "../game/src/engine.js";
import { CARD_DEFS, getCardView, listRewardCardIds } from "../game/src/cards.js";
import { ENEMY_DEFS } from "../game/src/enemies.js";
import { RELIC_DEFS } from "../game/src/relics.js";
import { generateActMap, isBossReachableFromEveryStart, areAllNodesReachable } from "../game/src/mapgen.js";
import { createRng } from "../game/src/rng.js";

let passed = 0;
let failed = 0;
function check(name, condition, detail) {
  if (condition) { passed++; console.log("  ok  " + name); }
  else { failed++; console.log("FAIL  " + name + (detail ? " — " + detail : "")); }
}
function section(name) { console.log("\n" + name); }

function freshCombat(enemyIds, handIds, seed) {
  const run = createRun(seed || "test-seed");
  startRun(run);
  startCombat(run, enemyIds, "battle");
  if (handIds) run.combat.hand = handIds.map((id) => makeCardInstance(id, false));
  return run;
}

// ------------------------------------------------------------------ content
section("content counts");
const cardCount = Object.keys(CARD_DEFS).length;
const enemyCount = Object.keys(ENEMY_DEFS).length;
const relicCount = Object.keys(RELIC_DEFS).length;
check("distinct cards >= 24 (have " + cardCount + ")", cardCount >= 24);
check("reward pool >= 21 (have " + listRewardCardIds().length + ")", listRewardCardIds().length >= 21);
check("enemy types >= 8 (have " + enemyCount + ")", enemyCount >= 8);
check("elites >= 2", Object.values(ENEMY_DEFS).filter((e) => e.tier === "elite").length >= 2);
check("bosses == 2", Object.values(ENEMY_DEFS).filter((e) => e.tier === "boss").length === 2);
check("relics >= 10 (have " + relicCount + ")", relicCount >= 10);
check("every card has an upgrade", Object.values(CARD_DEFS).every((c) => c.upText && c.upEffects));
check("starter deck is 10 cards", createRun("x").player.deck.length === 10);

// --------------------------------------------------------------- chainfire
section("chainfire mechanic");
{
  const run = freshCombat(["slag_brute"], ["ember_strike", "ash_guard", "kindle", "ember_strike"]);
  run.combat.energy = 9;
  const enemy = run.combat.enemies[0];
  const hpBefore = enemy.hp;
  playCard(run, 0, enemy.uid); // Strike, chain x1, 6 damage
  check("first card chain x1 deals base 6", hpBefore - enemy.hp === 6 && run.combat.chain === 1,
    "dealt " + (hpBefore - enemy.hp) + " chain " + run.combat.chain);
  playCard(run, 0); // Skill, chain x2
  check("different type raises chain to x2", run.combat.chain === 2);
  playCard(run, 0); // Power, chain x3, +1 Strength
  check("third type raises chain to x3", run.combat.chain === 3);
  const energyBefore = run.combat.energy;
  const hpBeforeStrike = enemy.hp;
  playCard(run, 0, enemy.uid); // Strike at chain x4: (6+1 Str) * 1.75 = 12
  check("chain x4 strike damage (6+1)*1.75=12", hpBeforeStrike - enemy.hp === 12,
    "dealt " + (hpBeforeStrike - enemy.hp));
  check("chain x4 ignition grants +1 energy net of cost",
    run.combat.energy === energyBefore - 1 + 1, "energy " + run.combat.energy);
  check("chain x4 ignition applies Ember to enemies", enemy.ember >= 2, "ember " + enemy.ember);
}
{
  const run = freshCombat(["slag_brute"], ["ember_strike", "ash_guard", "twin_fangs"]);
  run.combat.energy = 9;
  playCard(run, 0, run.combat.enemies[0].uid); // Strike -> chain x1
  playCard(run, 0); // Skill -> chain x2
  playCard(run, 0, run.combat.enemies[0].uid); // Strike -> chain x3
  check("alternation keeps raising", run.combat.chain === 3);
  const run2 = freshCombat(["slag_brute"], ["ash_guard", "brace", "ember_strike"]);
  run2.combat.energy = 9;
  playCard(run2, 0); // Skill x1
  playCard(run2, 0); // Skill again -> reset x1
  check("repeating a type resets chain to x1", run2.combat.chain === 1);
  const run3 = freshCombat(["slag_brute"], ["ember_strike", "prism_step", "ember_strike"]);
  run3.combat.energy = 9;
  run3.combat.drawPile = [makeCardInstance("ash_guard", false), makeCardInstance("ash_guard", false)];
  run3.combat.discardPile = [];
  playCard(run3, 0, run3.combat.enemies[0].uid); // Strike
  playCard(run3, 0); // Wild always extends
  check("wild extends chain", run3.combat.chain === 2);
  const strikeIndex = run3.combat.hand.findIndex((c) => c.defId === "ember_strike");
  playCard(run3, strikeIndex, run3.combat.enemies[0].uid);
  check("card after wild extends chain", run3.combat.chain === 3);
}
check("chain multiplier preview at x3 is +50%", (() => {
  const run = freshCombat(["ash_imp"], []);
  run.combat.chain = 3;
  return previewStrikeDamage(run, 10) === 15;
})());

// ------------------------------------------------------------- combat math
section("combat math");
{
  const run = freshCombat(["slag_brute"], ["ember_strike"]);
  const enemy = run.combat.enemies[0];
  enemy.block = 4;
  const hpBefore = enemy.hp;
  playCard(run, 0, enemy.uid);
  check("block absorbs damage first", hpBefore - enemy.hp === 2 && enemy.block === 0,
    "hp loss " + (hpBefore - enemy.hp) + " block " + enemy.block);
}
{
  const run = freshCombat(["slag_brute"], ["ember_strike"]);
  const enemy = run.combat.enemies[0];
  enemy.vulnerable = 2;
  const hpBefore = enemy.hp;
  playCard(run, 0, enemy.uid);
  check("vulnerable takes +50% (6 -> 9)", hpBefore - enemy.hp === 9, "dealt " + (hpBefore - enemy.hp));
}
{
  const run = freshCombat(["slag_brute"], ["ember_strike"]);
  run.combat.weak = 1;
  const enemy = run.combat.enemies[0];
  const hpBefore = enemy.hp;
  playCard(run, 0, enemy.uid);
  check("weak deals -25% (6 -> 4)", hpBefore - enemy.hp === 4, "dealt " + (hpBefore - enemy.hp));
}
{
  const run = freshCombat(["ash_imp"], ["heavy_slag"]);
  run.combat.energy = 1;
  const result = playCard(run, 0, run.combat.enemies[0].uid);
  check("cannot play card without energy", result.ok === false && run.combat.hand.length === 1);
}
{
  const run = freshCombat(["ash_imp"], []);
  run.combat.drawPile = [];
  run.combat.discardPile = [makeCardInstance("ember_strike", false), makeCardInstance("ash_guard", false),
    makeCardInstance("kindle", false)];
  drawCards(run, 2);
  check("discard reshuffles into draw pile", run.combat.hand.length === 2 && run.combat.drawPile.length === 1);
}
{
  // Intent execution: ash imp forced to attack 6 into 4 block -> 2 HP loss.
  const run = freshCombat(["ash_imp"], []);
  const enemy = run.combat.enemies[0];
  enemy.intentIndex = 0;
  enemy.intent = { kind: "attack", value: 6 };
  run.combat.block = 4;
  const hpBefore = run.player.hp;
  endPlayerTurn(run);
  check("enemy executes telegraphed attack through block", hpBefore - run.player.hp === 2,
    "lost " + (hpBefore - run.player.hp));
  check("new turn refills energy and hand", run.combat.energy === 3 && run.combat.hand.length === 5);
}
{
  // Ember ticks on the enemy at the start of its turn.
  const run = freshCombat(["slag_brute"], []);
  const enemy = run.combat.enemies[0];
  enemy.ember = 3;
  enemy.intent = { kind: "defend", value: 5 };
  enemy.intentIndex = 2;
  const hpBefore = enemy.hp;
  endPlayerTurn(run);
  check("ember burns enemy for its stacks", hpBefore - enemy.hp === 3 && enemy.ember === 2);
}

// -------------------------------------------------------------------- maps
section("map generation (50 seeds x 2 acts)");
{
  let bossOk = 0;
  let allOk = 0;
  let shapeOk = 0;
  for (let seed = 1; seed <= 50; seed++) {
    for (const act of [1, 2]) {
      const map = generateActMap(createRng("map-" + seed + "-" + act), act);
      if (isBossReachableFromEveryStart(map)) bossOk++;
      if (areAllNodesReachable(map)) allOk++;
      const types = new Set(map.nodes.map((n) => n.type));
      if (map.rows.length >= 7 && types.has("boss") && types.has("shop")
        && types.has("elite") && types.has("rest")) shapeOk++;
    }
  }
  check("boss reachable from every start (100/100)", bossOk === 100, bossOk + "/100");
  check("every node reachable (100/100)", allOk === 100, allOk + "/100");
  check("map shape: rows + boss/shop/elite/rest (100/100)", shapeOk === 100, shapeOk + "/100");
}

// ----------------------------------------------------------- source hygiene
section("source hygiene");
{
  const gameDir = join(dirname(fileURLToPath(import.meta.url)), "..", "game");
  const files = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(dir, entry.name));
      else files.push(join(dir, entry.name));
    }
  })(gameDir);
  let unseeded = 0;
  let network = 0;
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    if (text.includes("Math" + ".random")) unseeded++;
    if (text.includes("http" + "://") || text.includes("https" + "://")) network++;
  }
  check("no unseeded randomness in game/", unseeded === 0);
  check("no network references in game/", network === 0);
  const indexBytes = readFileSync(join(gameDir, "index.html")).length;
  check("index.html <= 1MiB (" + indexBytes + " bytes)", indexBytes <= 1024 * 1024);
}

// ------------------------------------------------------------- greedy bot
section("greedy bot full runs");

function incomingDamage(run) {
  let total = 0;
  for (const enemy of run.combat.enemies) {
    if (!enemy.alive || enemy.intent.kind !== "attack") continue;
    let amount = enemy.intent.value + enemy.strength;
    if (enemy.weak > 0) amount = Math.floor(amount * 0.75);
    total += amount * (enemy.intent.hits || 1);
  }
  return total;
}

function cardScore(run, instance) {
  const card = getCardView(instance);
  const combat = run.combat;
  const fx = card.effects;
  let score = 0;
  const alive = combat.enemies.filter((e) => e.alive);
  const targetCount = card.target === "all" ? alive.length : 1;
  if (fx.damage) score += fx.damage * (fx.hits || 1) * targetCount;
  if (fx.damagePerChain) score += fx.damagePerChain * combat.chain * targetCount;
  if (fx.chainBonusDamage && combat.chain >= 2) score += fx.chainBonusDamage;
  if (fx.block) score += fx.block * (incomingDamage(run) > combat.block ? 1.25 : 0.25);
  if (fx.blockPerChain) score += fx.blockPerChain * combat.chain * 0.8;
  if (fx.draw) score += fx.draw * 4;
  if (fx.energy) score += fx.energy * 5;
  if (fx.strength) score += fx.strength * 9;
  if (fx.thorns) score += fx.thorns * 2;
  if (fx.blockPerTurn) score += fx.blockPerTurn * 2;
  if (fx.chainBonusDoubled) score += 10;
  if (fx.ember) score += fx.ember * 2.2 * targetCount;
  if (fx.vulnerable) score += fx.vulnerable * 3;
  if (fx.weak) score += fx.weak * 3;
  if (fx.heal) score += fx.heal * (run.player.hp < run.player.maxHp * 0.75 ? 1.1 : 0.2);
  if (fx.chainDraw && combat.chain >= 2) score += fx.chainDraw * 4;
  if (fx.chainEnergy && combat.chain >= 2) score += 5;
  // Chainfire awareness: extending the chain is worth a lot, breaking it hurts.
  if (combat.lastType !== null) {
    if (card.type === "Wild" || combat.lastType === "Wild" || card.type !== combat.lastType) {
      score += 6 + combat.chain * 2;
    } else {
      score -= 8;
    }
  }
  score -= card.cost * 1.5;
  return score;
}

function botPlayCombatTurn(run) {
  let guard = 0;
  while (run.screen === "combat" && guard++ < 30) {
    const combat = run.combat;
    const alive = combat.enemies.filter((e) => e.alive);
    if (!alive.length) break;
    // Target the most dangerous / weakest enemy.
    const target = [...alive].sort((a, b) => a.hp - b.hp)[0];
    combat.selectedEnemyUid = target.uid;
    let bestIndex = -1;
    let bestScore = 1.5;
    combat.hand.forEach((instance, index) => {
      const card = getCardView(instance);
      if (card.cost > combat.energy) return;
      const score = cardScore(run, instance);
      if (score > bestScore) { bestScore = score; bestIndex = index; }
    });
    if (bestIndex < 0) break;
    const result = playCard(run, bestIndex, target.uid);
    if (!result.ok) break;
  }
  if (run.screen === "combat") endPlayerTurn(run);
}

function botChooseNode(run) {
  const options = getReachableNodes(run);
  const hpRatio = run.player.hp / run.player.maxHp;
  const preference = { treasure: 50, event: 40, battle: 30, shop: 20, elite: 10, rest: 0, boss: 100 };
  let best = options[0];
  let bestScore = -Infinity;
  for (const node of options) {
    let score = preference[node.type] || 0;
    if (node.type === "rest") score = hpRatio < 0.55 ? 90 : 25;
    if (node.type === "elite") score = hpRatio > 0.7 ? 45 : 5;
    if (node.type === "shop") score = run.player.gold >= 90 ? 55 : 15;
    if (score > bestScore) { bestScore = score; best = node; }
  }
  return best;
}

function botRewardPick(run) {
  const choices = run.reward.cardChoices;
  if (!choices.length) { chooseRewardCard(run, null); return; }
  const typeCounts = {};
  for (const instance of run.player.deck) {
    const type = CARD_DEFS[instance.defId].type;
    typeCounts[type] = (typeCounts[type] || 0) + 1;
  }
  let best = null;
  let bestScore = -Infinity;
  for (const defId of choices) {
    const def = CARD_DEFS[defId];
    const fx = def.effects;
    let score = (fx.damage || 0) * (fx.hits || 1) + (fx.block || 0) * 0.7
      + (fx.draw || 0) * 4 + (fx.strength || 0) * 9 + (fx.ember || 0) * 2
      + (def.rarity === "rare" ? 8 : def.rarity === "uncommon" ? 4 : 0)
      + (def.type !== "Strike" ? 5 : 0)
      - (typeCounts[def.type] || 0) * 1.2
      - def.cost * 2;
    if (score > bestScore) { bestScore = score; best = defId; }
  }
  chooseRewardCard(run, best);
}

function botPlayFullRun(seed) {
  const run = createRun(seed);
  startRun(run);
  let steps = 0;
  while (run.screen !== "win" && run.screen !== "lose" && steps++ < 600) {
    if (run.screen === "map") {
      const node = botChooseNode(run);
      if (!node || !enterNode(run, node.id)) break;
    } else if (run.screen === "combat") {
      let turns = 0;
      while (run.screen === "combat" && turns++ < 60) botPlayCombatTurn(run);
      if (turns >= 60) return { result: "stuck-combat", run };
    } else if (run.screen === "reward") {
      botRewardPick(run);
    } else if (run.screen === "shop") {
      if (run.player.hp < run.player.maxHp * 0.5) buyShopHeal(run);
      buyShopRelic(run);
      for (let i = 0; i < run.shop.cards.length; i++) {
        if (run.player.gold > 130) buyShopCard(run, i);
      }
      returnToMap(run);
    } else if (run.screen === "rest") {
      if (run.player.hp < run.player.maxHp * 0.6) restHeal(run);
      else {
        const candidate = run.player.deck.find((c) => !c.upgraded && CARD_DEFS[c.defId].type === "Strike")
          || run.player.deck.find((c) => !c.upgraded);
        if (candidate) restUpgrade(run, candidate.uid);
        else restHeal(run);
      }
    } else if (run.screen === "event") {
      if (run.event.resolvedText) leaveEvent(run);
      else {
        const labels = run.event.def.choices.map((c) => c.label);
        let index = labels.findIndex((l) => l.startsWith("Bask") || l.startsWith("Forge"));
        if (index < 0) index = labels.length - 1;
        resolveEventChoice(run, index);
      }
    } else {
      break;
    }
  }
  return { result: run.screen, run, steps };
}

{
  const seeds = ["bot-1", "bot-2", "bot-3", "bot-4", "bot-5", "bot-6", "bot-7", "bot-8"];
  let wins = 0;
  let losses = 0;
  let stuck = 0;
  for (const seed of seeds) {
    const { result, run } = botPlayFullRun(seed);
    if (result === "win") wins++;
    else if (result === "lose") losses++;
    else stuck++;
    console.log("  seed " + seed + ": " + result
      + " (act " + run.act + ", hp " + run.player.hp + "/" + run.player.maxHp
      + ", deck " + run.player.deck.length + ", relics " + run.player.relics.length
      + ", best chain x" + run.stats.bestChain + ")");
  }
  check("bot runs always terminate (no stuck)", stuck === 0, stuck + " stuck");
  check("greedy bot wins at least sometimes (" + wins + "/" + seeds.length + ")", wins >= 1);
  check("greedy bot can also lose (" + losses + " losses)", losses >= 1 || wins < seeds.length);
}

// ------------------------------------------------------------- determinism
section("determinism");
{
  const a = botPlayFullRun("same-seed");
  const b = botPlayFullRun("same-seed");
  check("same seed, same outcome",
    a.result === b.result && a.run.player.hp === b.run.player.hp
    && a.run.player.deck.length === b.run.player.deck.length);
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
