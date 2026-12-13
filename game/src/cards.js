// Card definitions for Emberline: Chainfire.
// Types drive the Chainfire mechanic: Strike, Skill, Power and Wild.
// Wild cards always count as a different type from the previous card,
// so they always extend the Chain. Effects are plain data interpreted
// by engine.js; "up" holds the upgraded version of the same fields.

export const CARD_TYPES = ["Strike", "Skill", "Power", "Wild"];

function defineCard(id, name, type, rarity, cost, target, text, effects, upText, upEffects) {
  return { id, name, type, rarity, cost, target, text, effects, upText, upEffects };
}

export const CARD_DEFS = {
  // ---- Starter deck ----
  ember_strike: defineCard("ember_strike", "Ember Strike", "Strike", "starter", 1, "enemy",
    "Deal 6 damage.", { damage: 6 }, "Deal 9 damage.", { damage: 9 }),
  ash_guard: defineCard("ash_guard", "Ash Guard", "Skill", "starter", 1, "self",
    "Gain 6 Block.", { block: 6 }, "Gain 9 Block.", { block: 9 }),
  kindle: defineCard("kindle", "Kindle", "Power", "starter", 1, "self",
    "Gain 1 Strength. Exhaust.", { strength: 1, exhaust: true },
    "Gain 2 Strength. Exhaust.", { strength: 2, exhaust: true }),

  // ---- Common ----
  twin_fangs: defineCard("twin_fangs", "Twin Fangs", "Strike", "common", 1, "enemy",
    "Deal 4 damage twice.", { damage: 4, hits: 2 },
    "Deal 6 damage twice.", { damage: 6, hits: 2 }),
  piercing_spark: defineCard("piercing_spark", "Piercing Spark", "Strike", "common", 0, "enemy",
    "Deal 4 damage.", { damage: 4 }, "Deal 7 damage.", { damage: 7 }),
  cinder_arc: defineCard("cinder_arc", "Cinder Arc", "Strike", "common", 1, "all",
    "Deal 5 damage to ALL enemies.", { damage: 5 },
    "Deal 8 damage to ALL enemies.", { damage: 8 }),
  brace: defineCard("brace", "Brace", "Skill", "common", 1, "self",
    "Gain 10 Block.", { block: 10 }, "Gain 14 Block.", { block: 14 }),
  sidestep: defineCard("sidestep", "Sidestep", "Skill", "common", 0, "self",
    "Gain 4 Block. Draw 1.", { block: 4, draw: 1 },
    "Gain 7 Block. Draw 1.", { block: 7, draw: 1 }),
  expose: defineCard("expose", "Expose", "Skill", "common", 1, "enemy",
    "Apply 2 Vulnerable. Draw 1.", { vulnerable: 2, draw: 1 },
    "Apply 3 Vulnerable. Draw 1.", { vulnerable: 3, draw: 1 }),
  smoke_veil: defineCard("smoke_veil", "Smoke Veil", "Skill", "common", 1, "enemy",
    "Apply 2 Weak. Gain 5 Block.", { weak: 2, block: 5 },
    "Apply 3 Weak. Gain 8 Block.", { weak: 3, block: 8 }),
  stoke: defineCard("stoke", "Stoke the Chain", "Skill", "common", 0, "self",
    "Gain 1 Energy. Draw 1.", { energy: 1, draw: 1, exhaust: true },
    "Gain 1 Energy. Draw 2.", { energy: 1, draw: 2, exhaust: true }),
  prism_step: defineCard("prism_step", "Prism Step", "Wild", "common", 0, "self",
    "Draw 2. Wild: always extends the Chain.", { draw: 2 },
    "Draw 3. Wild: always extends the Chain.", { draw: 3 }),
  glass_shard: defineCard("glass_shard", "Glass Shard", "Strike", "common", 1, "enemy",
    "Deal 7 damage. Apply 1 Vulnerable.", { damage: 7, vulnerable: 1 },
    "Deal 10 damage. Apply 2 Vulnerable.", { damage: 10, vulnerable: 2 }),

  // ---- Uncommon ----
  heavy_slag: defineCard("heavy_slag", "Heavy Slag", "Strike", "uncommon", 2, "enemy",
    "Deal 15 damage.", { damage: 15 }, "Deal 20 damage.", { damage: 20 }),
  ember_lance: defineCard("ember_lance", "Ember Lance", "Strike", "uncommon", 2, "enemy",
    "Deal 11 damage. Apply 3 Ember.", { damage: 11, ember: 3 },
    "Deal 14 damage. Apply 5 Ember.", { damage: 14, ember: 5 }),
  flurry: defineCard("flurry", "Flurry of Sparks", "Strike", "uncommon", 1, "enemy",
    "Deal 3 damage 3 times.", { damage: 3, hits: 3 },
    "Deal 4 damage 3 times.", { damage: 4, hits: 3 }),
  sunder: defineCard("sunder", "Sunder", "Strike", "uncommon", 2, "enemy",
    "Deal 10 damage. Apply 2 Weak.", { damage: 10, weak: 2 },
    "Deal 14 damage. Apply 3 Weak.", { damage: 14, weak: 3 }),
  iron_wall: defineCard("iron_wall", "Iron Wall", "Skill", "uncommon", 2, "self",
    "Gain 16 Block. Retain.", { block: 16, retain: true },
    "Gain 22 Block. Retain.", { block: 22, retain: true }),
  tactical_pause: defineCard("tactical_pause", "Tactical Pause", "Skill", "uncommon", 1, "self",
    "Draw 2. Gain 4 Block.", { draw: 2, block: 4 },
    "Draw 3. Gain 6 Block.", { draw: 3, block: 6 }),
  mend: defineCard("mend", "Mend Wounds", "Skill", "uncommon", 1, "self",
    "Heal 7 HP. Exhaust.", { heal: 7, exhaust: true },
    "Heal 11 HP. Exhaust.", { heal: 11, exhaust: true }),
  rally: defineCard("rally", "Rally", "Skill", "uncommon", 1, "self",
    "Draw 1. If Chain is x3 or higher, draw 2 more and gain 1 Energy.",
    { draw: 1, chainAtLeast: 3, chainDraw: 2, chainEnergy: 1 },
    "Draw 2. If Chain is x3 or higher, draw 2 more and gain 1 Energy.",
    { draw: 2, chainAtLeast: 3, chainDraw: 2, chainEnergy: 1 }),
  furnace_heart: defineCard("furnace_heart", "Furnace Heart", "Power", "uncommon", 2, "self",
    "Gain 2 Strength. Exhaust.", { strength: 2, exhaust: true },
    "Gain 3 Strength. Exhaust.", { strength: 3, exhaust: true }),
  ember_aura: defineCard("ember_aura", "Ember Aura", "Power", "uncommon", 1, "self",
    "Gain 3 Thorns. Exhaust.", { thorns: 3, exhaust: true },
    "Gain 5 Thorns. Exhaust.", { thorns: 5, exhaust: true }),
  wildfire: defineCard("wildfire", "Wildfire", "Wild", "uncommon", 2, "all",
    "Deal 8 damage to ALL. Apply 2 Ember to ALL.",
    { damage: 8, ember: 2 },
    "Deal 11 damage to ALL. Apply 3 Ember to ALL.",
    { damage: 11, ember: 3 }),
  mirror_flame: defineCard("mirror_flame", "Mirror Flame", "Wild", "uncommon", 1, "self",
    "Gain Block equal to 4 x your Chain.", { blockPerChain: 4 },
    "Gain Block equal to 6 x your Chain.", { blockPerChain: 6 }),

  // ---- Rare ----
  execution: defineCard("execution", "Execution", "Strike", "rare", 2, "enemy",
    "Deal 16 damage. If Chain is x3 or higher, deal 10 more.",
    { damage: 16, chainAtLeast: 3, chainBonusDamage: 10 },
    "Deal 20 damage. If Chain is x3 or higher, deal 14 more.",
    { damage: 20, chainAtLeast: 3, chainBonusDamage: 14 }),
  chain_reaction: defineCard("chain_reaction", "Chain Reaction", "Strike", "rare", 1, "all",
    "Deal damage to ALL equal to 4 x your Chain.",
    { damagePerChain: 4 },
    "Deal damage to ALL equal to 6 x your Chain.",
    { damagePerChain: 6 }),
  chain_conductor: defineCard("chain_conductor", "Chain Conductor", "Power", "rare", 1, "self",
    "Your Chain bonus is doubled. Exhaust.",
    { chainBonusDoubled: true, exhaust: true },
    "Your Chain bonus is doubled. Gain 1 Strength. Exhaust.",
    { chainBonusDoubled: true, strength: 1, exhaust: true }),
  glass_skin: defineCard("glass_skin", "Glass Skin", "Power", "rare", 2, "self",
    "At the start of your turn, gain 6 Block. Exhaust.",
    { blockPerTurn: 6, exhaust: true },
    "At the start of your turn, gain 9 Block. Exhaust.",
    { blockPerTurn: 9, exhaust: true }),
  second_wind: defineCard("second_wind", "Second Wind", "Wild", "rare", 1, "self",
    "Heal 8 HP. Draw 2. Exhaust.", { heal: 8, draw: 2, exhaust: true },
    "Heal 12 HP. Draw 3. Exhaust.", { heal: 12, draw: 3, exhaust: true }),
  wild_surge: defineCard("wild_surge", "Wild Surge", "Wild", "rare", 0, "self",
    "Gain 2 Energy. Exhaust.", { energy: 2, exhaust: true },
    "Gain 2 Energy. Draw 1. Exhaust.", { energy: 2, draw: 1, exhaust: true }),
};

export const STARTER_DECK_IDS = [
  "ember_strike", "ember_strike", "ember_strike", "ember_strike", "ember_strike",
  "ash_guard", "ash_guard", "ash_guard", "ash_guard",
  "kindle",
];

export function listRewardCardIds() {
  return Object.values(CARD_DEFS).filter((c) => c.rarity !== "starter").map((c) => c.id);
}

export function getCardView(instance) {
  const def = CARD_DEFS[instance.defId];
  if (!def) throw new Error("unknown card " + instance.defId);
  const upgraded = Boolean(instance.upgraded);
  return {
    uid: instance.uid,
    defId: def.id,
    name: def.name + (upgraded ? "+" : ""),
    type: def.type,
    rarity: def.rarity,
    cost: def.cost,
    target: def.target,
    text: upgraded ? def.upText : def.text,
    effects: upgraded ? def.upEffects : def.effects,
    upgraded,
  };
}
