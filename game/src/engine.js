// Emberline: Chainfire — pure game engine (no DOM).
// Owns run state, the node map flow, turn-based card combat, the Chainfire
// mechanic, rewards, shop, rest and events. render.js only draws this
// state; tests drive it directly, including a greedy bot full-run sim.

import { createRng } from "./rng.js";
import { CARD_DEFS, STARTER_DECK_IDS, getCardView, listRewardCardIds } from "./cards.js";
import { ENEMY_DEFS, listEnemyIds } from "./enemies.js";
import { RELIC_DEFS, listRelicIds } from "./relics.js";
import { generateActMap, findNode, reachableNodeIds } from "./mapgen.js";

export const ACT_NAMES = { 1: "Act I — The Ashen Coast", 2: "Act II — The Glass Deep" };
export const BASE_ENERGY = 3;
export const BASE_DRAW = 5;
export const IGNITE_CHAIN = 4;

let nextCardUid = 1;
let nextEnemyUid = 1;

export function makeCardInstance(defId, upgraded) {
  return { uid: nextCardUid++, defId, upgraded: Boolean(upgraded) };
}

export function createRun(seed) {
  const rng = createRng(seed);
  const run = {
    seed: String(seed),
    rng,
    screen: "title",
    act: 1,
    map: generateActMap(rng, 1),
    currentNodeId: null,
    player: {
      hp: 78, maxHp: 78, gold: 60,
      deck: STARTER_DECK_IDS.map((id) => makeCardInstance(id, false)),
      relics: [],
    },
    combat: null,
    reward: null,
    shop: null,
    event: null,
    message: "",
    stats: { battlesWon: 0, elitesWon: 0, cardsPlayed: 0, bestChain: 1, goldEarned: 0 },
  };
  return run;
}

export function startRun(run) {
  run.screen = "map";
  run.message = "Choose your first step on the Ashen Coast.";
  return run;
}

export function hasRelic(run, relicId) {
  return run.player.relics.includes(relicId);
}

export function relicEffect(run, field, fallback) {
  for (const id of run.player.relics) {
    const value = RELIC_DEFS[id].effects[field];
    if (value !== undefined) return value;
  }
  return fallback;
}

export function gainRelic(run, relicId) {
  if (hasRelic(run, relicId)) return null;
  run.player.relics.push(relicId);
  const effects = RELIC_DEFS[relicId].effects;
  if (effects.maxHp) {
    run.player.maxHp += effects.maxHp;
    healPlayer(run, effects.maxHp);
  }
  return RELIC_DEFS[relicId];
}

export function randomUnownedRelic(run) {
  const pool = listRelicIds().filter((id) => !hasRelic(run, id));
  if (!pool.length) return null;
  return run.rng.pickOne(pool);
}

export function healPlayer(run, amount) {
  const before = run.player.hp;
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + amount);
  return run.player.hp - before;
}

export function gainGold(run, amount) {
  const bonus = relicEffect(run, "goldBonusPercent", 0);
  const total = Math.round(amount * (1 + bonus / 100));
  run.player.gold += total;
  run.stats.goldEarned += total;
  return total;
}

// ---------------------------------------------------------------- map flow

export function getReachableNodes(run) {
  return reachableNodeIds(run.map, run.currentNodeId)
    .map((id) => findNode(run.map, id))
    .filter(Boolean);
}

export function enterNode(run, nodeId) {
  const reachable = reachableNodeIds(run.map, run.currentNodeId);
  if (!reachable.includes(nodeId)) return false;
  const node = findNode(run.map, nodeId);
  node.visited = true;
  run.currentNodeId = nodeId;
  run.message = "";
  if (node.type === "battle" || node.type === "elite" || node.type === "boss") {
    startCombat(run, pickEncounter(run, node.type), node.type);
  } else if (node.type === "shop") {
    openShop(run);
  } else if (node.type === "rest") {
    run.screen = "rest";
  } else if (node.type === "treasure") {
    openTreasure(run);
  } else if (node.type === "event") {
    openEvent(run);
  }
  return true;
}

export function pickEncounter(run, nodeType) {
  const rng = run.rng;
  if (nodeType === "boss") return [run.act === 1 ? "ashen_tyrant" : "glass_sovereign"];
  if (nodeType === "elite") return [rng.pickOne(listEnemyIds(run.act, "elite"))];
  const pool = listEnemyIds(run.act, "normal");
  const row = run.currentNodeId === null ? 0 : findNode(run.map, run.currentNodeId).row;
  // Early fights are gentle; three-enemy packs only appear late in Act II.
  const count = row === 0 ? rng.nextInt(1, 2)
    : run.act === 2 && row >= 4 && rng.chance(0.4) ? 3 : 2;
  const group = [];
  for (let i = 0; i < count; i++) group.push(rng.pickOne(pool));
  // Avoid three copies of the tankiest enemy in one fight.
  if (group.every((id) => ENEMY_DEFS[id].hp >= 58)) group[0] = pool[0];
  return group;
}

export function returnToMap(run) {
  run.combat = null;
  run.reward = null;
  run.shop = null;
  run.event = null;
  run.screen = "map";
}

// ------------------------------------------------------------------ combat

export function makeEnemy(run, defId) {
  const def = ENEMY_DEFS[defId];
  const hpScale = def.tier === "normal" ? run.rng.nextInt(-3, 4) : 0;
  const enemy = {
    uid: nextEnemyUid++,
    defId, name: def.name, tier: def.tier, art: def.art, hue: def.hue,
    hp: def.hp + hpScale, maxHp: def.hp + hpScale,
    block: 0, strength: 0, weak: 0, vulnerable: 0, ember: 0,
    intentIndex: run.rng.nextInt(0, def.pattern.length - 1),
    phase: 1, alive: true,
  };
  enemy.intent = currentIntent(enemy);
  return enemy;
}

export function currentIntent(enemy) {
  const def = ENEMY_DEFS[enemy.defId];
  const pattern = enemy.phase === 2 && def.phasePattern ? def.phasePattern : def.pattern;
  return pattern[enemy.intentIndex % pattern.length];
}

export function startCombat(run, enemyIds, nodeType) {
  const combat = {
    nodeType,
    turn: 0,
    energy: BASE_ENERGY, maxEnergy: BASE_ENERGY,
    block: relicEffect(run, "startBlock", 0),
    strength: relicEffect(run, "startStrength", 0),
    weak: 0, vulnerable: 0, ember: 0, thorns: 0, blockPerTurn: 0,
    chainBonusDoubled: false,
    chain: 1, lastType: null, ignitedThisTurn: false,
    hand: [], drawPile: [], discardPile: [], exhaustPile: [],
    enemies: enemyIds.map((id) => makeEnemy(run, id)),
    selectedEnemyUid: null,
    floaters: [], log: [],
    over: false, won: false,
  };
  combat.drawPile = run.rng.shuffleInPlace(run.player.deck.map((c) => ({ ...c })));
  combat.selectedEnemyUid = combat.enemies[0] ? combat.enemies[0].uid : null;
  run.combat = combat;
  run.screen = "combat";
  beginPlayerTurn(run, true);
  return combat;
}

export function beginPlayerTurn(run, isFirstTurn) {
  const combat = run.combat;
  combat.turn += 1;
  combat.energy = combat.maxEnergy;
  combat.chain = relicEffect(run, "chainStartsAt", 1);
  combat.lastType = null;
  combat.ignitedThisTurn = false;
  if (!isFirstTurn) {
    combat.block = 0;
    if (combat.blockPerTurn) combat.block += combat.blockPerTurn;
  }
  // Ember burns the player at the start of their turn.
  if (combat.ember > 0) {
    const burn = combat.ember;
    combat.ember = Math.max(0, combat.ember - 1);
    applyDamageToPlayer(run, burn, true);
    pushFloater(run, "player", "-" + burn + " 🔥", "burn");
    if (checkCombatEnd(run)) return;
  }
  const drawCount = BASE_DRAW + (isFirstTurn ? relicEffect(run, "firstTurnDraw", 0) : 0);
  drawCards(run, drawCount);
  combat.log.push("Turn " + combat.turn + " — your move.");
}

export function drawCards(run, count) {
  const combat = run.combat;
  for (let i = 0; i < count; i++) {
    if (!combat.drawPile.length) {
      if (!combat.discardPile.length) return;
      combat.drawPile = run.rng.shuffleInPlace(combat.discardPile);
      combat.discardPile = [];
      combat.log.push("Discard pile shuffled into draw pile.");
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

export function chainMultiplier(chain, doubled) {
  const perLevel = doubled ? 0.5 : 0.25;
  return 1 + perLevel * Math.max(0, chain - 1);
}

export function previewStrikeDamage(run, baseDamage) {
  const combat = run.combat;
  const withStrength = baseDamage + combat.strength;
  let amount = Math.floor(withStrength * chainMultiplier(combat.chain, combat.chainBonusDoubled));
  if (combat.weak > 0) amount = Math.floor(amount * 0.75);
  return Math.max(0, amount);
}

export function pushFloater(run, target, text, kind) {
  if (!run.combat) return;
  run.combat.floaters.push({ id: run.combat.floaters.length + "-" + run.combat.turn, target, text, kind });
  if (run.combat.floaters.length > 14) run.combat.floaters.shift();
}

export function applyDamageToEnemy(run, enemy, rawAmount, isStrike) {
  let amount = rawAmount;
  if (enemy.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  pushFloater(run, "enemy-" + enemy.uid, dealt > 0 ? "-" + dealt : "Blocked", dealt > 0 ? "damage" : "block");
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    enemy.hp = 0;
    pushFloater(run, "enemy-" + enemy.uid, "Slain!", "slain");
    run.combat.log.push(enemy.name + " is slain.");
    if (run.combat.selectedEnemyUid === enemy.uid) {
      const next = run.combat.enemies.find((e) => e.alive);
      run.combat.selectedEnemyUid = next ? next.uid : null;
    }
  }
  maybeEnterPhaseTwo(run, enemy);
  return dealt;
}

export function maybeEnterPhaseTwo(run, enemy) {
  const def = ENEMY_DEFS[enemy.defId];
  if (!def.phasePattern || enemy.phase === 2 || !enemy.alive) return;
  if (enemy.hp <= enemy.maxHp / 2) {
    enemy.phase = 2;
    enemy.intentIndex = 0;
    enemy.intent = currentIntent(enemy);
    enemy.strength += 1;
    pushFloater(run, "enemy-" + enemy.uid, "PHASE II!", "phase");
    run.combat.log.push(enemy.name + " enters its second phase!");
  }
}

export function applyDamageToPlayer(run, rawAmount, ignoreBlock) {
  const combat = run.combat;
  let amount = rawAmount;
  if (combat.vulnerable > 0 && !ignoreBlock) amount = Math.floor(amount * 1.5);
  if (!ignoreBlock) {
    const blocked = Math.min(combat.block, amount);
    combat.block -= blocked;
    amount -= blocked;
  }
  run.player.hp -= amount;
  return amount;
}

export function updateChainForCard(run, cardType) {
  const combat = run.combat;
  if (combat.lastType === null) {
    // First card of the turn: chain stays at its starting value.
  } else if (cardType === "Wild" || combat.lastType === "Wild" || cardType !== combat.lastType) {
    combat.chain += 1;
  } else {
    combat.chain = 1;
  }
  combat.lastType = cardType;
  run.stats.bestChain = Math.max(run.stats.bestChain, combat.chain);
  return combat.chain;
}

export function maybeIgniteChainfire(run) {
  const combat = run.combat;
  const threshold = relicEffect(run, "igniteAtChain", IGNITE_CHAIN);
  if (combat.chain < threshold || combat.ignitedThisTurn) return false;
  combat.ignitedThisTurn = true;
  combat.energy += 1;
  const emberAmount = 2 + relicEffect(run, "igniteEmberBonus", 0);
  for (const enemy of combat.enemies) {
    if (enemy.alive) enemy.ember += emberAmount;
  }
  pushFloater(run, "player", "CHAINFIRE! +1 Energy", "chainfire");
  combat.log.push("Chainfire ignites at Chain x" + combat.chain + ": +1 Energy, all enemies gain Ember.");
  return true;
}

export function playCard(run, handIndex, targetUid) {
  const combat = run.combat;
  if (!combat || combat.over) return { ok: false, reason: "no combat" };
  const instance = combat.hand[handIndex];
  if (!instance) return { ok: false, reason: "no card" };
  const card = getCardView(instance);
  if (card.cost > combat.energy) return { ok: false, reason: "not enough energy" };
  let target = null;
  if (card.target === "enemy") {
    target = combat.enemies.find((e) => e.uid === (targetUid ?? combat.selectedEnemyUid) && e.alive)
      || combat.enemies.find((e) => e.alive);
    if (!target) return { ok: false, reason: "no target" };
  }
  combat.energy -= card.cost;
  combat.hand.splice(handIndex, 1);
  updateChainForCard(run, card.type);
  maybeIgniteChainfire(run);
  run.stats.cardsPlayed += 1;
  combat.log.push("Played " + card.name + " (Chain x" + combat.chain + ").");
  resolveCardEffects(run, card, target);
  if (card.effects.exhaust) combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);
  checkCombatEnd(run);
  return { ok: true, card };
}

export function resolveCardEffects(run, card, target) {
  const combat = run.combat;
  const fx = card.effects;
  const chainMet = fx.chainAtLeast !== undefined && combat.chain >= fx.chainAtLeast;
  const targets = card.target === "all"
    ? combat.enemies.filter((e) => e.alive)
    : target ? [target] : [];

  if (fx.strength) combat.strength += fx.strength;
  if (fx.thorns) combat.thorns += fx.thorns;
  if (fx.blockPerTurn) combat.blockPerTurn += fx.blockPerTurn;
  if (fx.chainBonusDoubled) combat.chainBonusDoubled = true;
  if (fx.block) combat.block += fx.block;
  if (fx.blockPerChain) combat.block += fx.blockPerChain * combat.chain;
  if (fx.heal) {
    const healed = healPlayer(run, fx.heal);
    pushFloater(run, "player", "+" + healed + " HP", "heal");
  }
  if (fx.energy) combat.energy += fx.energy;
  if (chainMet && fx.chainEnergy) combat.energy += fx.chainEnergy;

  let baseDamage = fx.damage || 0;
  if (fx.damagePerChain) baseDamage = fx.damagePerChain * combat.chain;
  if (chainMet && fx.chainBonusDamage) baseDamage += fx.chainBonusDamage;
  if (baseDamage > 0) {
    const hits = fx.hits || 1;
    for (const enemy of targets) {
      for (let hit = 0; hit < hits && enemy.alive; hit++) {
        const amount = card.type === "Strike"
          ? previewStrikeDamage(run, baseDamage)
          : Math.max(0, baseDamage + (combat.weak > 0 ? -Math.floor(baseDamage * 0.25) : 0));
        applyDamageToEnemy(run, enemy, amount, card.type === "Strike");
      }
    }
  }
  for (const enemy of targets) {
    if (!enemy.alive) continue;
    if (fx.ember) enemy.ember += fx.ember;
    if (fx.vulnerable) enemy.vulnerable += fx.vulnerable;
    if (fx.weak) enemy.weak += fx.weak;
  }
  let draw = fx.draw || 0;
  if (chainMet && fx.chainDraw) draw += fx.chainDraw;
  if (draw) drawCards(run, draw);
}

export function endPlayerTurn(run) {
  const combat = run.combat;
  if (!combat || combat.over) return;
  // Discard hand except Retain cards.
  const retained = [];
  for (const instance of combat.hand) {
    if (getCardView(instance).effects.retain) retained.push(instance);
    else combat.discardPile.push(instance);
  }
  combat.hand = retained;
  runEnemyTurn(run);
  if (checkCombatEnd(run)) return;
  decayPlayerStatuses(run);
  beginPlayerTurn(run, false);
}

export function decayPlayerStatuses(run) {
  const combat = run.combat;
  if (combat.weak > 0) combat.weak -= 1;
  if (combat.vulnerable > 0) combat.vulnerable -= 1;
}

export function runEnemyTurn(run) {
  const combat = run.combat;
  for (const enemy of [...combat.enemies]) {
    if (!enemy.alive) continue;
    // Ember burns at the start of the enemy's turn.
    if (enemy.ember > 0) {
      const burn = enemy.ember;
      enemy.ember = Math.max(0, enemy.ember - 1);
      enemy.hp -= burn;
      pushFloater(run, "enemy-" + enemy.uid, "-" + burn + " 🔥", "burn");
      if (enemy.hp <= 0) {
        enemy.alive = false;
        enemy.hp = 0;
        pushFloater(run, "enemy-" + enemy.uid, "Burned out!", "slain");
        continue;
      }
      maybeEnterPhaseTwo(run, enemy);
    }
    executeIntent(run, enemy);
    enemy.intentIndex += 1;
    enemy.intent = currentIntent(enemy);
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (run.player.hp <= 0) return;
  }
}

export function executeIntent(run, enemy) {
  const combat = run.combat;
  const intent = currentIntent(enemy);
  combat.log.push(enemy.name + " uses " + intent.kind + ".");
  if (intent.kind === "attack") {
    const hits = intent.hits || 1;
    for (let i = 0; i < hits; i++) {
      let amount = intent.value + enemy.strength;
      if (enemy.weak > 0) amount = Math.floor(amount * 0.75);
      const dealt = applyDamageToPlayer(run, Math.max(0, amount), false);
      pushFloater(run, "player", dealt > 0 ? "-" + dealt : "Blocked", dealt > 0 ? "damage" : "block");
      if (combat.thorns > 0 && enemy.alive) {
        applyDamageToEnemy(run, enemy, combat.thorns, false);
      }
      if (run.player.hp <= 0) return;
    }
  } else if (intent.kind === "defend") {
    enemy.block += intent.value;
  } else if (intent.kind === "buff") {
    enemy.strength += intent.value;
    pushFloater(run, "enemy-" + enemy.uid, "Strength +" + intent.value, "buff");
  } else if (intent.kind === "weaken") {
    combat.weak += intent.value;
    pushFloater(run, "player", "Weak " + intent.value, "debuff");
  } else if (intent.kind === "expose") {
    combat.vulnerable += intent.value;
    pushFloater(run, "player", "Vulnerable " + intent.value, "debuff");
  } else if (intent.kind === "burn") {
    combat.ember += intent.value;
    pushFloater(run, "player", "Ember " + intent.value, "burn");
  } else if (intent.kind === "heal") {
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + intent.value);
    pushFloater(run, "enemy-" + enemy.uid, "+" + intent.value + " HP", "heal");
  } else if (intent.kind === "summon") {
    const aliveCount = combat.enemies.filter((e) => e.alive).length;
    if (aliveCount < 3) {
      const minionId = run.act === 1 ? "ash_imp" : "glass_stalker";
      const minion = makeEnemy(run, minionId);
      combat.enemies.push(minion);
      pushFloater(run, "enemy-" + minion.uid, "Summoned!", "buff");
      combat.log.push(enemy.name + " summons " + minion.name + ".");
    } else {
      enemy.strength += 1;
    }
  } else if (intent.kind === "charge") {
    pushFloater(run, "enemy-" + enemy.uid, "Charging…", "buff");
  }
}

export function checkCombatEnd(run) {
  const combat = run.combat;
  if (!combat || combat.over) return combat ? combat.over : false;
  if (run.player.hp <= 0) {
    run.player.hp = 0;
    combat.over = true;
    combat.won = false;
    run.screen = "lose";
    return true;
  }
  if (combat.enemies.every((e) => !e.alive)) {
    combat.over = true;
    combat.won = true;
    onCombatWon(run);
    return true;
  }
  return false;
}

export function onCombatWon(run) {
  const nodeType = run.combat.nodeType;
  run.stats.battlesWon += 1;
  if (nodeType === "elite") run.stats.elitesWon += 1;
  const baseGold = nodeType === "boss" ? 90 : nodeType === "elite" ? 55 : run.rng.nextInt(18, 32);
  const gold = gainGold(run, baseGold);
  let relicId = null;
  if (nodeType === "elite" || nodeType === "boss") {
    relicId = randomUnownedRelic(run);
    if (relicId) gainRelic(run, relicId);
    const heal = relicEffect(run, "healAfterElite", 0);
    if (heal) healPlayer(run, heal);
  }
  if (nodeType === "boss" && run.act === 2) {
    run.screen = "win";
    run.message = "The Glass Sovereign shatters. The Chainfire endures.";
    return;
  }
  if (nodeType === "boss" && run.act === 1) {
    healPlayer(run, Math.round(run.player.maxHp * 0.4));
  }
  run.reward = {
    kind: "combat",
    nodeType,
    gold,
    relicId,
    cardChoices: rollCardChoices(run, nodeType),
    actCleared: nodeType === "boss",
  };
  run.screen = "reward";
}

export function rollCardChoices(run, nodeType) {
  const choices = relicEffect(run, "rewardChoices", 3);
  const pool = listRewardCardIds();
  const picked = [];
  let guard = 0;
  while (picked.length < choices && guard++ < 200) {
    const id = weightedCardPick(run, pool, nodeType);
    if (!picked.includes(id)) picked.push(id);
  }
  return picked;
}

export function weightedCardPick(run, pool, nodeType) {
  const roll = run.rng.nextFloat();
  let wanted = "common";
  if (nodeType === "elite" || nodeType === "boss") {
    wanted = roll < 0.3 ? "rare" : roll < 0.75 ? "uncommon" : "common";
  } else {
    wanted = roll < 0.08 ? "rare" : roll < 0.42 ? "uncommon" : "common";
  }
  const matching = pool.filter((id) => CARD_DEFS[id].rarity === wanted);
  return run.rng.pickOne(matching.length ? matching : pool);
}

export function chooseRewardCard(run, defId) {
  if (!run.reward) return false;
  if (defId) run.player.deck.push(makeCardInstance(defId, false));
  finishReward(run);
  return true;
}

export function finishReward(run) {
  const actCleared = run.reward && run.reward.actCleared;
  run.reward = null;
  run.combat = null;
  if (actCleared) {
    run.act = 2;
    run.map = generateActMap(run.rng, 2);
    run.currentNodeId = null;
    run.message = "You descend into The Glass Deep.";
  }
  run.screen = "map";
}

// ------------------------------------------------------- shop/rest/events

export function shopPrice(run, base) {
  const discount = relicEffect(run, "shopDiscountPercent", 0);
  return Math.max(1, Math.round(base * (1 - discount / 100)));
}

export function openShop(run) {
  const cardIds = [];
  let guard = 0;
  while (cardIds.length < 3 && guard++ < 100) {
    const id = weightedCardPick(run, listRewardCardIds(), "elite");
    if (!cardIds.includes(id)) cardIds.push(id);
  }
  const rarityPrice = { common: 45, uncommon: 70, rare: 110 };
  run.shop = {
    cards: cardIds.map((id) => ({
      defId: id, price: shopPrice(run, rarityPrice[CARD_DEFS[id].rarity] || 50), sold: false,
    })),
    relicId: randomUnownedRelic(run),
    relicPrice: shopPrice(run, 150),
    relicSold: false,
    healPrice: shopPrice(run, 40),
    removePrice: shopPrice(run, 60),
    removed: false,
  };
  run.screen = "shop";
}

export function buyShopCard(run, index) {
  const item = run.shop && run.shop.cards[index];
  if (!item || item.sold || run.player.gold < item.price) return false;
  run.player.gold -= item.price;
  item.sold = true;
  run.player.deck.push(makeCardInstance(item.defId, false));
  return true;
}

export function buyShopRelic(run) {
  const shop = run.shop;
  if (!shop || !shop.relicId || shop.relicSold || run.player.gold < shop.relicPrice) return false;
  run.player.gold -= shop.relicPrice;
  shop.relicSold = true;
  gainRelic(run, shop.relicId);
  return true;
}

export function buyShopHeal(run) {
  const shop = run.shop;
  if (!shop || run.player.gold < shop.healPrice || run.player.hp >= run.player.maxHp) return false;
  run.player.gold -= shop.healPrice;
  healPlayer(run, 24);
  return true;
}

export function removeCardFromDeck(run, cardUid) {
  const index = run.player.deck.findIndex((c) => c.uid === cardUid);
  if (index < 0) return false;
  run.player.deck.splice(index, 1);
  return true;
}

export function buyShopRemoval(run, cardUid) {
  const shop = run.shop;
  if (!shop || shop.removed || run.player.gold < shop.removePrice) return false;
  if (!removeCardFromDeck(run, cardUid)) return false;
  run.player.gold -= shop.removePrice;
  shop.removed = true;
  return true;
}

export function restHeal(run) {
  const percent = relicEffect(run, "restHealPercent", 30);
  const healed = healPlayer(run, Math.round(run.player.maxHp * percent / 100));
  run.message = "You rest by the fire and recover " + healed + " HP.";
  returnToMap(run);
  return healed;
}

export function restUpgrade(run, cardUid) {
  const card = run.player.deck.find((c) => c.uid === cardUid);
  if (!card || card.upgraded) return false;
  card.upgraded = true;
  run.message = "Upgraded " + CARD_DEFS[card.defId].name + ".";
  returnToMap(run);
  return true;
}

export function openTreasure(run) {
  const relicId = randomUnownedRelic(run);
  if (relicId) gainRelic(run, relicId);
  const gold = gainGold(run, 40);
  run.reward = { kind: "treasure", nodeType: "treasure", gold, relicId, cardChoices: [], actCleared: false };
  run.screen = "reward";
}

export const EVENTS = [
  {
    id: "ember_shrine", title: "The Ember Shrine",
    text: "A shrine of banked coals hums with old Chainfire. Offer blood, or take its warmth?",
    choices: [
      { label: "Offer 8 HP — gain a random relic", action: "shrine_relic" },
      { label: "Bask — heal 18 HP", action: "shrine_heal" },
      { label: "Leave", action: "leave" },
    ],
  },
  {
    id: "glass_merchant", title: "The Glass Merchant",
    text: "A merchant of living glass offers a shard of power, for a price in gold or memory.",
    choices: [
      { label: "Pay 60 gold — gain a rare card", action: "merchant_rare" },
      { label: "Forget a card — gain 45 gold", action: "merchant_forget" },
      { label: "Leave", action: "leave" },
    ],
  },
  {
    id: "chain_anvil", title: "The Chain Anvil",
    text: "An anvil forged from a single endless chain. Strike it and your deck remembers.",
    choices: [
      { label: "Forge — upgrade 2 random cards", action: "anvil_upgrade" },
      { label: "Temper — gain 10 Max HP", action: "anvil_maxhp" },
      { label: "Leave", action: "leave" },
    ],
  },
];

export function openEvent(run) {
  run.event = { def: run.rng.pickOne(EVENTS), resolvedText: "" };
  run.screen = "event";
}

export function resolveEventChoice(run, choiceIndex) {
  if (!run.event) return false;
  const choice = run.event.def.choices[choiceIndex];
  if (!choice) return false;
  const action = choice.action;
  let text = "You walk on.";
  if (action === "shrine_relic") {
    run.player.hp = Math.max(1, run.player.hp - 8);
    const relicId = randomUnownedRelic(run);
    if (relicId) { gainRelic(run, relicId); text = "The coals flare. You gain " + RELIC_DEFS[relicId].name + "."; }
    else text = "The coals flare, but you already carry everything they offer.";
  } else if (action === "shrine_heal") {
    text = "Warmth knits your wounds. Healed " + healPlayer(run, 18) + " HP.";
  } else if (action === "merchant_rare") {
    if (run.player.gold >= 60) {
      run.player.gold -= 60;
      const rares = listRewardCardIds().filter((id) => CARD_DEFS[id].rarity === "rare");
      const id = run.rng.pickOne(rares);
      run.player.deck.push(makeCardInstance(id, false));
      text = "The shard becomes " + CARD_DEFS[id].name + " in your deck.";
    } else text = "You cannot afford the shard. The merchant shrugs like wind chimes.";
  } else if (action === "merchant_forget") {
    if (run.player.deck.length > 6) {
      const index = run.rng.nextInt(0, run.player.deck.length - 1);
      const removed = run.player.deck.splice(index, 1)[0];
      gainGold(run, 45);
      text = "You forget " + CARD_DEFS[removed.defId].name + " and pocket 45 gold.";
    } else text = "Your deck is too thin to forget anything.";
  } else if (action === "anvil_upgrade") {
    const candidates = run.player.deck.filter((c) => !c.upgraded);
    run.rng.shuffleInPlace(candidates);
    const upgraded = candidates.slice(0, 2);
    for (const card of upgraded) card.upgraded = true;
    text = upgraded.length
      ? "Sparks fly: " + upgraded.map((c) => CARD_DEFS[c.defId].name + "+").join(", ") + "."
      : "Every card already shines.";
  } else if (action === "anvil_maxhp") {
    run.player.maxHp += 10;
    healPlayer(run, 10);
    text = "Your frame tempers. +10 Max HP.";
  }
  run.event.resolvedText = text;
  run.message = text;
  return true;
}

export function leaveEvent(run) {
  returnToMap(run);
}
