// Enemy definitions. Each enemy cycles through an intent pattern; the
// intent shown above the enemy is exactly what it will do on its turn.
// Intent kinds: attack, defend, buff (Strength), weaken (Weak on player),
// expose (Vulnerable on player), burn (Ember on player), charge (big hit
// next), summon (call a minion), heal.

function defineEnemy(id, name, act, tier, hp, art, hue, pattern, phasePattern) {
  return { id, name, act, tier, hp, art, hue, pattern, phasePattern: phasePattern || null };
}

export const ENEMY_DEFS = {
  ash_imp: defineEnemy("ash_imp", "Ash Imp", 1, "normal", 26, "imp", 18, [
    { kind: "attack", value: 6 }, { kind: "attack", value: 7 }, { kind: "burn", value: 2 },
  ]),
  cinder_hound: defineEnemy("cinder_hound", "Cinder Hound", 1, "normal", 32, "hound", 28, [
    { kind: "attack", value: 8 }, { kind: "attack", value: 5, hits: 2 }, { kind: "buff", value: 1 },
  ]),
  slag_brute: defineEnemy("slag_brute", "Slag Brute", 1, "normal", 46, "brute", 8, [
    { kind: "charge", value: 0 }, { kind: "attack", value: 13 }, { kind: "defend", value: 10 },
  ]),
  tide_wraith: defineEnemy("tide_wraith", "Tide Wraith", 1, "normal", 30, "wraith", 205, [
    { kind: "weaken", value: 2 }, { kind: "attack", value: 9 }, { kind: "defend", value: 8 },
  ]),
  ember_cultist: defineEnemy("ember_cultist", "Ember Cultist", 1, "normal", 34, "cultist", 350, [
    { kind: "buff", value: 2 }, { kind: "attack", value: 8 }, { kind: "burn", value: 3 },
  ]),
  glass_stalker: defineEnemy("glass_stalker", "Glass Stalker", 2, "normal", 38, "stalker", 185, [
    { kind: "attack", value: 10 }, { kind: "expose", value: 2 }, { kind: "attack", value: 6, hits: 2 },
  ]),
  shard_golem: defineEnemy("shard_golem", "Shard Golem", 2, "normal", 56, "golem", 160, [
    { kind: "defend", value: 14 }, { kind: "attack", value: 13 }, { kind: "attack", value: 13 },
  ]),
  prism_witch: defineEnemy("prism_witch", "Prism Witch", 2, "normal", 40, "witch", 275, [
    { kind: "weaken", value: 2 }, { kind: "attack", value: 11 }, { kind: "heal", value: 8 },
  ]),
  mirror_knight: defineEnemy("mirror_knight", "Mirror Knight", 2, "normal", 50, "knight", 220, [
    { kind: "defend", value: 12 }, { kind: "attack", value: 12 }, { kind: "buff", value: 1 },
  ]),
  deep_maw: defineEnemy("deep_maw", "Deep Maw", 2, "normal", 52, "maw", 320, [
    { kind: "attack", value: 9, hits: 2 }, { kind: "charge", value: 0 }, { kind: "attack", value: 19 },
  ]),

  furnace_knight: defineEnemy("furnace_knight", "Furnace Knight", 1, "elite", 74, "knight", 24, [
    { kind: "attack", value: 12 }, { kind: "defend", value: 14 }, { kind: "attack", value: 8, hits: 2 },
    { kind: "buff", value: 2 },
  ]),
  glass_warden: defineEnemy("glass_warden", "Glass Warden", 2, "elite", 90, "warden", 195, [
    { kind: "expose", value: 2 }, { kind: "attack", value: 15 }, { kind: "defend", value: 16 },
    { kind: "attack", value: 9, hits: 2 },
  ]),

  ashen_tyrant: defineEnemy("ashen_tyrant", "The Ashen Tyrant", 1, "boss", 112, "tyrant", 12, [
    { kind: "attack", value: 13 }, { kind: "summon", value: 0 }, { kind: "burn", value: 3 },
    { kind: "attack", value: 9, hits: 2 }, { kind: "defend", value: 14 },
  ], [
    { kind: "buff", value: 2 }, { kind: "attack", value: 16 }, { kind: "attack", value: 10, hits: 2 },
    { kind: "burn", value: 4 },
  ]),
  glass_sovereign: defineEnemy("glass_sovereign", "The Glass Sovereign", 2, "boss", 148, "sovereign", 265, [
    { kind: "expose", value: 2 }, { kind: "attack", value: 15 }, { kind: "defend", value: 18 },
    { kind: "attack", value: 10, hits: 2 }, { kind: "summon", value: 0 },
  ], [
    { kind: "buff", value: 2 }, { kind: "attack", value: 18 }, { kind: "weaken", value: 2 },
    { kind: "attack", value: 12, hits: 2 },
  ]),
};

export function listEnemyIds(act, tier) {
  return Object.values(ENEMY_DEFS)
    .filter((e) => e.act === act && e.tier === tier)
    .map((e) => e.id);
}

export function describeIntent(intent) {
  if (!intent) return "";
  switch (intent.kind) {
    case "attack": return intent.hits > 1 ? intent.value + " x " + intent.hits : String(intent.value);
    case "defend": return "Block " + intent.value;
    case "buff": return "Strength +" + intent.value;
    case "weaken": return "Weak " + intent.value;
    case "expose": return "Vulnerable " + intent.value;
    case "burn": return "Ember " + intent.value;
    case "charge": return "Charging…";
    case "summon": return "Summon";
    case "heal": return "Heal " + intent.value;
    default: return intent.kind;
  }
}

export function intentIcon(intent) {
  if (!intent) return "?";
  switch (intent.kind) {
    case "attack": return "⚔";
    case "defend": return "🛡";
    case "buff": return "▲";
    case "weaken": return "▼";
    case "expose": return "◎";
    case "burn": return "🔥";
    case "charge": return "◉";
    case "summon": return "✦";
    case "heal": return "✚";
    default: return "?";
  }
}
