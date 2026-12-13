// Relics: passive run-long bonuses. Effect fields are read by engine.js
// at the moments named by the field (start of combat, on gold gain, ...).

function defineRelic(id, name, icon, description, effects) {
  return { id, name, icon, description, effects };
}

export const RELIC_DEFS = {
  ember_heart: defineRelic("ember_heart", "Ember Heart", "♥",
    "+12 Max HP. Heal 12 when gained.", { maxHp: 12 }),
  kiln_plate: defineRelic("kiln_plate", "Kiln Plate", "▦",
    "Start each combat with 8 Block.", { startBlock: 8 }),
  spark_coil: defineRelic("spark_coil", "Spark Coil", "⚡",
    "Chainfire ignites at Chain x3 instead of x4.", { igniteAtChain: 3 }),
  gilded_tongs: defineRelic("gilded_tongs", "Gilded Tongs", "◈",
    "Gain 30% more gold from battles.", { goldBonusPercent: 30 }),
  deep_pockets: defineRelic("deep_pockets", "Deep Pockets", "▤",
    "Draw 1 extra card on the first turn of each combat.", { firstTurnDraw: 1 }),
  phoenix_feather: defineRelic("phoenix_feather", "Phoenix Feather", "🪶",
    "Heal 14 HP after defeating an Elite or Boss.", { healAfterElite: 14 }),
  whetstone: defineRelic("whetstone", "Ember Whetstone", "◆",
    "Start each combat with 1 Strength.", { startStrength: 1 }),
  bellows: defineRelic("bellows", "Bellows", "≋",
    "Chainfire ignition applies 2 extra Ember.", { igniteEmberBonus: 2 }),
  merchant_seal: defineRelic("merchant_seal", "Merchant's Seal", "⬣",
    "Shop prices are 25% lower.", { shopDiscountPercent: 25 }),
  warm_bedroll: defineRelic("warm_bedroll", "Warm Bedroll", "☾",
    "Resting heals 50% of Max HP instead of 30%.", { restHealPercent: 50 }),
  chain_link: defineRelic("chain_link", "First Link", "⛓",
    "Your first card each turn starts the Chain at x2.", { chainStartsAt: 2 }),
  glass_eye: defineRelic("glass_eye", "Glass Eye", "◉",
    "Card rewards offer 4 choices instead of 3.", { rewardChoices: 4 }),
};

export function listRelicIds() {
  return Object.keys(RELIC_DEFS);
}
