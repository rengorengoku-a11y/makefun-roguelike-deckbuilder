// Rendering for Emberline: Chainfire. Pure string templates over engine
// state; main.js owns events via data-action attributes. All art is inline
// SVG/CSS drawn in code — no images, no fonts, no network.

import { getCardView } from "./cards.js";
import { RELIC_DEFS } from "./relics.js";
import { NODE_ICONS, NODE_LABELS } from "./mapgen.js";
import { describeIntent, intentIcon } from "./enemies.js";
import { ACT_NAMES, previewStrikeDamage, getReachableNodes } from "./engine.js";

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

const TYPE_ICONS = { Strike: "⚔", Skill: "🛡", Power: "✦", Wild: "🌀" };

export function renderApp(run, ui) {
  let body = "";
  if (run.screen === "title") body = renderTitleScreen(run);
  else if (run.screen === "map") body = renderMapScreen(run);
  else if (run.screen === "combat") body = renderCombatScreen(run, ui);
  else if (run.screen === "reward") body = renderRewardScreen(run, ui);
  else if (run.screen === "shop") body = renderShopScreen(run, ui);
  else if (run.screen === "rest") body = renderRestScreen(run, ui);
  else if (run.screen === "event") body = renderEventScreen(run);
  else if (run.screen === "win") body = renderEndScreen(run, true);
  else if (run.screen === "lose") body = renderEndScreen(run, false);
  const overlays = (ui.showDeck ? renderDeckOverlay(run) : "")
    + (ui.showHelp ? renderHelpOverlay() : "");
  return `<div class="stage act-${run.act} screen-${run.screen}">
    ${renderBackground(run)}
    ${run.screen === "title" ? "" : renderTopBar(run, ui)}
    ${body}
    ${overlays}
  </div>`;
}

export function renderBackground(run) {
  const embers = Array.from({ length: 26 }, (_, i) => {
    const left = (i * 37 + 11) % 100;
    const top = (i * 53 + 7) % 100;
    const size = 2 + (i % 4);
    return `<span class="ember-dot" style="left:${left}%;top:${top}%;width:${size}px;height:${size}px"></span>`;
  }).join("");
  const silhouettes = run.act === 1
    ? `<svg class="bg-silhouette" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 720 L0 520 L180 430 L340 540 L520 400 L700 540 L880 430 L1060 560 L1280 460 L1280 720 Z" fill="rgba(20,8,6,0.55)"/>
        <path d="M0 720 L0 620 L240 540 L470 640 L720 530 L960 650 L1280 570 L1280 720 Z" fill="rgba(10,4,4,0.75)"/>
        <circle cx="1080" cy="130" r="62" fill="rgba(255,150,60,0.5)"/>
        <circle cx="1080" cy="130" r="96" fill="rgba(255,110,40,0.18)"/>
      </svg>`
    : `<svg class="bg-silhouette" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 720 L120 380 L260 720 Z M300 720 L470 300 L620 720 Z M700 720 L860 360 L1010 720 Z M1020 720 L1170 420 L1280 720 Z" fill="rgba(16,30,60,0.5)"/>
        <path d="M0 720 L0 640 L320 570 L640 660 L960 580 L1280 650 L1280 720 Z" fill="rgba(6,12,30,0.8)"/>
        <circle cx="190" cy="120" r="48" fill="rgba(170,220,255,0.45)"/>
        <circle cx="190" cy="120" r="82" fill="rgba(120,190,255,0.16)"/>
      </svg>`;
  return `<div class="bg-layer">${silhouettes}${embers}</div>`;
}

export function renderTopBar(run, ui) {
  const player = run.player;
  const hpPercent = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
  const relics = player.relics.map((id) => {
    const relic = RELIC_DEFS[id];
    return `<span class="relic-chip" title="${escapeHtml(relic.name)} — ${escapeHtml(relic.description)}">${relic.icon}</span>`;
  }).join("");
  return `<header class="topbar">
    <div class="topbar-brand">🔥 EMBERLINE</div>
    <div class="topbar-hp" title="Health">
      <span class="hp-heart">♥</span>
      <span class="hp-bar"><span class="hp-fill" style="width:${hpPercent}%"></span></span>
      <strong>${player.hp}/${player.maxHp}</strong>
    </div>
    <div class="topbar-gold" title="Gold">◈ ${player.gold}</div>
    <button class="topbar-btn" data-action="toggle-deck" title="View deck">🂠 Deck ${player.deck.length}</button>
    <div class="topbar-relics">${relics || '<span class="relic-none">no relics yet</span>'}</div>
    <div class="topbar-act">${ACT_NAMES[run.act]}</div>
    <div class="topbar-seed">seed ${escapeHtml(run.seed)}</div>
    <button class="topbar-btn" data-action="toggle-help" title="How to play">?</button>
    <button class="topbar-btn" data-action="toggle-mute" title="Sound on/off">${ui.muted ? "🔇" : "🔊"}</button>
  </header>`;
}

export function renderTitleScreen(run) {
  return `<main class="title-screen">
    <div class="title-flame">🔥</div>
    <h1 class="game-title">EMBERLINE</h1>
    <div class="game-subtitle">— CHAINFIRE —</div>
    <p class="title-tagline">A roguelike deckbuilder where <strong>variety is power</strong>.</p>
    <div class="chainfire-explainer">
      <div class="explainer-step"><span class="type-chip type-Strike">⚔ Strike</span> play a card</div>
      <div class="explainer-arrow">→ different type →</div>
      <div class="explainer-step"><span class="type-chip type-Skill">🛡 Skill</span> Chain rises</div>
      <div class="explainer-arrow">→ again →</div>
      <div class="explainer-step chainfire-step">🔥 CHAIN x4 = CHAINFIRE<br><small>+1 Energy, ignite all enemies</small></div>
    </div>
    <p class="title-rules">Alternate card types to raise the Chain — every level adds <strong>+25% Strike damage</strong>.
    Repeat a type and the Chain breaks. Climb two acts, draft 24+ cards, gather relics, slay the Glass Sovereign.</p>
    <div class="title-actions">
      <button class="big-btn primary" data-action="start-run">▶ Start Run</button>
      <button class="big-btn" data-action="toggle-help">How to Play</button>
    </div>
    <div class="title-seed">seed <strong>${escapeHtml(run.seed)}</strong> · same seed, same climb</div>
  </main>`;
}

export function renderMapScreen(run) {
  const reachable = new Set(getReachableNodes(run).map((n) => n.id));
  const map = run.map;
  const mapTop = (node) => 9 + (1 - node.y) * 82;
  const lines = [];
  for (const node of map.nodes) {
    for (const nextId of node.next) {
      const target = map.nodes.find((n) => n.id === nextId);
      const taken = node.visited && target.visited;
      const open = node.id === run.currentNodeId && reachable.has(nextId);
      lines.push(`<line x1="${node.x * 100}" y1="${mapTop(node)}" x2="${target.x * 100}" y2="${mapTop(target)}"
        class="map-line ${taken ? "taken" : ""} ${open ? "open" : ""}" />`);
    }
  }
  const nodes = map.nodes.map((node) => {
    const isReachable = reachable.has(node.id);
    const isCurrent = node.id === run.currentNodeId;
    const classes = ["map-node", "node-" + node.type,
      isReachable ? "reachable" : "", node.visited ? "visited" : "", isCurrent ? "current" : ""].join(" ");
    return `<button class="${classes}" style="left:${node.x * 100}%;top:${mapTop(node)}%"
      ${isReachable ? `data-action="enter-node" data-node="${node.id}"` : "disabled"}
      title="${NODE_LABELS[node.type]}">
      <span class="node-icon">${NODE_ICONS[node.type]}</span>
      <span class="node-label">${NODE_LABELS[node.type]}</span>
    </button>`;
  }).join("");
  return `<main class="map-screen">
    <div class="screen-heading">
      <h2>${ACT_NAMES[run.act]}</h2>
      <p>${escapeHtml(run.message || "Choose the next step of the climb. The boss waits at the top.")}</p>
    </div>
    <div class="map-board">
      <svg class="map-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines.join("")}</svg>
      ${nodes}
    </div>
    <div class="map-legend">
      <span>⚔ Battle</span><span>☠ Elite = relic</span><span>🔥 Rest</span>
      <span>◈ Shop</span><span>? Event</span><span>✦ Treasure</span><span>♛ Boss</span>
    </div>
  </main>`;
}

export function renderChainMeter(run) {
  const combat = run.combat;
  const pips = Array.from({ length: 6 }, (_, i) =>
    `<span class="chain-pip ${i < combat.chain ? "lit" : ""}">${i < combat.chain ? "🔥" : "·"}</span>`).join("");
  const ignited = combat.ignitedThisTurn;
  const hint = combat.lastType === null
    ? "Play any card to start the Chain"
    : `Next: play a different type than ${combat.lastType} to raise the Chain`;
  return `<div class="chain-meter ${combat.chain >= 4 ? "chainfire-active" : ""}">
    <div class="chain-label">CHAIN</div>
    <div class="chain-value">x${combat.chain}</div>
    <div class="chain-pips">${pips}</div>
    <div class="chain-detail">
      <div class="chain-bonus">Strike damage +${Math.round((combat.chain - 1) * (combat.chainBonusDoubled ? 50 : 25))}%</div>
      <div class="chain-hint">${ignited ? "🔥 CHAINFIRE ignited this turn!" : escapeHtml(hint)}</div>
    </div>
  </div>`;
}

export function renderStatusChips(entity, isPlayer) {
  const chips = [];
  if (entity.block > 0) chips.push(`<span class="status-chip block-chip">🛡 ${entity.block}</span>`);
  if (entity.strength) chips.push(`<span class="status-chip buff-chip">▲ Str ${entity.strength}</span>`);
  if (entity.ember > 0) chips.push(`<span class="status-chip burn-chip">🔥 Ember ${entity.ember}</span>`);
  if (entity.vulnerable > 0) chips.push(`<span class="status-chip debuff-chip">◎ Vuln ${entity.vulnerable}</span>`);
  if (entity.weak > 0) chips.push(`<span class="status-chip debuff-chip">▼ Weak ${entity.weak}</span>`);
  if (isPlayer && entity.thorns > 0) chips.push(`<span class="status-chip buff-chip">✦ Thorns ${entity.thorns}</span>`);
  return chips.length ? `<div class="status-row">${chips.join("")}</div>` : "";
}

export function renderFloaters(run, target) {
  return run.combat.floaters
    .filter((f) => f.target === target)
    .slice(-3)
    .map((f, i) => `<span class="floater floater-${f.kind}" style="--floater-i:${i}">${escapeHtml(f.text)}</span>`)
    .join("");
}

export function playerArtSvg() {
  return `<svg class="fighter-art" viewBox="0 0 160 190" aria-hidden="true">
    <path d="M80 14 C52 30 44 62 48 96 L34 178 L126 178 L112 96 C116 62 108 30 80 14 Z" fill="#3a1c2e"/>
    <path d="M80 14 C60 28 54 54 58 84 L102 84 C106 54 100 28 80 14 Z" fill="#57253c"/>
    <circle cx="80" cy="58" r="21" fill="#f2c49b"/>
    <path d="M58 52 C66 34 94 34 102 52 C92 44 68 44 58 52 Z" fill="#241222"/>
    <circle cx="72" cy="59" r="3" fill="#241222"/><circle cx="88" cy="59" r="3" fill="#241222"/>
    <path d="M80 92 L66 150 L94 150 Z" fill="#ff7a2f"/>
    <path d="M80 104 L72 142 L88 142 Z" fill="#ffd23f"/>
    <path d="M112 92 L146 60 L152 66 L120 106 Z" fill="#cfd8e3"/>
    <circle cx="48" cy="118" r="10" fill="#ff9a3f" opacity="0.85"/>
    <circle cx="48" cy="118" r="5" fill="#ffe08a"/>
  </svg>`;
}

export function enemyArtSvg(enemy) {
  const hue = enemy.hue;
  const body = `hsl(${hue} 55% 32%)`;
  const dark = `hsl(${hue} 60% 20%)`;
  const glow = `hsl(${hue} 95% 65%)`;
  const big = enemy.tier === "boss" ? "boss-art" : enemy.tier === "elite" ? "elite-art" : "";
  let extra = "";
  if (enemy.art === "imp" || enemy.art === "cultist" || enemy.art === "witch") {
    extra = `<path d="M45 44 L30 12 L62 30 Z M115 44 L130 12 L98 30 Z" fill="${dark}"/>
      <path d="M52 150 L80 96 L108 150 L118 182 L42 182 Z" fill="${dark}"/>`;
  } else if (enemy.art === "hound" || enemy.art === "stalker" || enemy.art === "maw") {
    extra = `<path d="M18 118 L52 84 L128 84 L146 122 L118 150 L42 150 Z" fill="${dark}"/>
      <path d="M52 132 L62 150 L72 132 L84 150 L94 132 L104 150 L112 132" stroke="#fff" stroke-width="5" fill="none"/>`;
  } else if (enemy.art === "golem" || enemy.art === "brute" || enemy.art === "warden") {
    extra = `<path d="M30 182 L38 84 L62 52 L98 52 L122 84 L130 182 Z" fill="${dark}"/>
      <path d="M38 100 L8 150 L30 160 L48 120 Z M122 100 L152 150 L130 160 L112 120 Z" fill="${body}"/>`;
  } else if (enemy.art === "wraith" || enemy.art === "sovereign") {
    extra = `<path d="M80 8 L104 52 L96 120 L112 182 L80 158 L48 182 L64 120 L56 52 Z" fill="${dark}" opacity="0.92"/>
      <path d="M58 34 L80 6 L102 34 L92 48 L80 30 L68 48 Z" fill="${glow}"/>`;
  } else {
    extra = `<path d="M44 182 L54 78 L106 78 L116 182 Z" fill="${dark}"/>
      <path d="M108 84 L148 40 L156 50 L120 102 Z" fill="#cfd8e3"/>
      <path d="M52 78 L80 44 L108 78 L96 92 L64 92 Z" fill="${body}"/>`;
  }
  const halo = enemy.tier === "normal" ? "" :
    `<circle cx="80" cy="88" r="72" fill="none" stroke="${glow}" stroke-width="3" opacity="0.55"/>
     <path d="M80 2 L92 34 L126 14 L116 48 L152 44 L128 70 L156 92 L122 100 L140 132 L106 122 L108 158 L84 132 L62 160 L56 124 L22 136 L38 104 L4 92 L34 72 L10 44 L46 50 L36 14 L68 36 Z"
       fill="${dark}" opacity="0.8"/>`;
  return `<svg class="fighter-art ${big}" viewBox="0 0 160 190" aria-hidden="true">
    ${halo}
    ${extra}
    <ellipse cx="80" cy="88" rx="40" ry="46" fill="${body}"/>
    <ellipse cx="80" cy="106" rx="24" ry="28" fill="${dark}" opacity="0.55"/>
    <path d="M44 66 Q64 52 76 66 M84 66 Q96 52 116 66" stroke="${dark}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="64" cy="80" r="7" fill="${glow}"/><circle cx="96" cy="80" r="7" fill="${glow}"/>
    <circle cx="64" cy="80" r="3" fill="#14080c"/><circle cx="96" cy="80" r="3" fill="#14080c"/>
    <path d="M62 114 Q80 126 98 114" stroke="${glow}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M68 118 L74 130 L80 118 L86 130 L92 118" stroke="#fff" stroke-width="3.5" fill="none"/>
    <circle cx="80" cy="144" r="9" fill="${glow}" opacity="0.9"/>
  </svg>`;
}

export function renderEnemy(run, enemy) {
  const combat = run.combat;
  const hpPercent = Math.max(0, Math.round((enemy.hp / enemy.maxHp) * 100));
  const selected = combat.selectedEnemyUid === enemy.uid && enemy.alive;
  const intent = enemy.intent;
  return `<div class="enemy ${enemy.alive ? "" : "enemy-dead"} ${selected ? "enemy-selected" : ""} tier-${enemy.tier}"
      ${enemy.alive ? `data-action="select-enemy" data-enemy="${enemy.uid}"` : ""} title="Click to target">
    <div class="intent-badge intent-${intent.kind}">${intentIcon(intent)} ${escapeHtml(describeIntent(intent))}</div>
    <div class="fighter-wrap">${enemyArtSvg(enemy)}${renderFloaters(run, "enemy-" + enemy.uid)}</div>
    <div class="fighter-name">${escapeHtml(enemy.name)}${enemy.phase === 2 ? ' <span class="phase-tag">PHASE II</span>' : ""}</div>
    <div class="hp-bar enemy-hp"><span class="hp-fill enemy-fill" style="width:${hpPercent}%"></span>
      <span class="hp-text">${enemy.hp}/${enemy.maxHp}</span></div>
    ${renderStatusChips(enemy, false)}
    ${selected ? '<div class="target-marker">▼ TARGET</div>' : ""}
  </div>`;
}

export function renderCard(run, instance, options) {
  const opts = options || {};
  const card = getCardView(instance);
  const combat = run.combat;
  let damageNote = "";
  if (combat && !opts.ignoreEnergy && card.type === "Strike" && card.effects.damage && combat.chain > 1) {
    damageNote = `<div class="card-chain-note">Chain x${combat.chain}: deals ${previewStrikeDamage(run, card.effects.damage)}${card.effects.hits > 1 ? "×" + card.effects.hits : ""}</div>`;
  }
  const affordable = !combat || opts.ignoreEnergy || card.cost <= combat.energy;
  const attrs = opts.action
    ? `data-action="${opts.action}" ${opts.dataAttrs || ""}`
    : "";
  return `<button class="game-card type-${card.type} rarity-${card.rarity} ${affordable ? "" : "card-unaffordable"} ${opts.small ? "card-small" : ""}"
      ${attrs} ${opts.disabled ? "disabled" : ""} title="${escapeHtml(card.name)} — ${escapeHtml(card.text)}">
    <span class="card-cost">${card.cost}</span>
    <span class="card-name">${escapeHtml(card.name)}</span>
    <span class="card-art">${TYPE_ICONS[card.type]}</span>
    <span class="card-type">${TYPE_ICONS[card.type]} ${card.type}${card.target === "all" ? " · ALL" : card.target === "enemy" ? " · target" : ""}</span>
    <span class="card-text">${escapeHtml(card.text)}</span>
    ${damageNote}
    <span class="card-rarity">${card.rarity}</span>
  </button>`;
}

export function renderCombatScreen(run, ui) {
  const combat = run.combat;
  const player = run.player;
  const hpPercent = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
  const energyOrbs = Array.from({ length: Math.max(combat.maxEnergy, combat.energy) }, (_, i) =>
    `<span class="energy-orb ${i < combat.energy ? "full" : ""}">${i < combat.energy ? "◆" : "◇"}</span>`).join("");
  const hand = combat.hand.map((instance, index) =>
    renderCard(run, instance, { action: "play-card", dataAttrs: `data-index="${index}"` })).join("");
  const lastLog = combat.log.slice(-2).join(" ");
  return `<main class="combat-screen">
    <section class="battlefield">
      <div class="player-side">
        <div class="turn-banner">Turn ${combat.turn}</div>
        <div class="fighter-wrap">${playerArtSvg()}${renderFloaters(run, "player")}</div>
        <div class="fighter-name">The Emberline Walker</div>
        <div class="hp-bar player-hp"><span class="hp-fill" style="width:${hpPercent}%"></span>
          <span class="hp-text">${player.hp}/${player.maxHp}</span></div>
        ${renderStatusChips(combat, true)}
      </div>
      <div class="vs-flame">🔥</div>
      <div class="enemy-side">${combat.enemies.map((e) => renderEnemy(run, e)).join("")}</div>
    </section>
    <section class="combat-controls">
      ${renderChainMeter(run)}
      <div class="energy-box">
        <div class="energy-label">ENERGY ${combat.energy}/${combat.maxEnergy}</div>
        <div class="energy-orbs">${energyOrbs}</div>
        <div class="pile-counts">
          <span title="Draw pile">🂠 Draw ${combat.drawPile.length}</span>
          <span title="Discard pile">♻ Discard ${combat.discardPile.length}</span>
          <span title="Exhaust pile">✕ Exhaust ${combat.exhaustPile.length}</span>
        </div>
      </div>
      <div class="combat-log">${escapeHtml(lastLog)}</div>
      <button class="end-turn-btn" data-action="end-turn">End Turn ⏎</button>
    </section>
    <section class="hand-row">${hand || '<div class="hand-empty">No cards in hand — End Turn</div>'}</section>
    <div class="combat-hint">Click a card to play it · click an enemy to target · keys 1-9 play · Enter ends turn</div>
  </main>`;
}

export function renderRewardScreen(run, ui) {
  const reward = run.reward;
  const relic = reward.relicId ? RELIC_DEFS[reward.relicId] : null;
  const behind = run.combat ? `<div class="dimmed-battlefield">${renderCombatScreen(run, ui)}</div>` : "";
  const choices = reward.cardChoices.map((defId) =>
    renderCard(run, { uid: 0, defId, upgraded: false },
      { action: "choose-reward", dataAttrs: `data-card="${defId}"`, ignoreEnergy: true })).join("");
  return `${behind}<main class="overlay-screen">
    <div class="panel reward-panel">
      <h2>${reward.kind === "treasure" ? "✦ Treasure!" : reward.actCleared ? "♛ Act Cleared!" : "⚔ Victory!"}</h2>
      <div class="reward-summary">
        <span class="reward-gold">◈ +${reward.gold} gold</span>
        ${relic ? `<span class="reward-relic">${relic.icon} <strong>${escapeHtml(relic.name)}</strong> — ${escapeHtml(relic.description)}</span>` : ""}
      </div>
      ${reward.cardChoices.length ? `<p class="panel-subtitle">Choose a card to add to your deck</p>
      <div class="card-choice-row">${choices}</div>
      <button class="big-btn" data-action="skip-reward">Skip card</button>`
      : `<button class="big-btn primary" data-action="skip-reward">Continue the climb</button>`}
    </div>
  </main>`;
}

export function renderShopScreen(run, ui) {
  const shop = run.shop;
  const cards = shop.cards.map((item, index) => `
    <div class="shop-item">
      ${renderCard(run, { uid: 0, defId: item.defId, upgraded: false }, { ignoreEnergy: true, disabled: true })}
      <button class="buy-btn" data-action="buy-card" data-index="${index}"
        ${item.sold || run.player.gold < item.price ? "disabled" : ""}>
        ${item.sold ? "Sold" : "Buy ◈ " + item.price}</button>
    </div>`).join("");
  const relic = shop.relicId ? RELIC_DEFS[shop.relicId] : null;
  const deckList = ui.shopRemoveMode
    ? `<div class="panel-subtitle">Choose a card to remove (◈ ${shop.removePrice})</div>
       <div class="deck-grid">${run.player.deck.map((instance) =>
        renderCard(run, instance, { small: true, action: "buy-removal", dataAttrs: `data-uid="${instance.uid}"`, ignoreEnergy: true })).join("")}</div>`
    : "";
  return `<main class="overlay-screen">
    <div class="panel shop-panel">
      <h2>◈ The Ashen Market</h2>
      <p class="panel-subtitle">You have ◈ ${run.player.gold} gold</p>
      <div class="card-choice-row">${cards}
        ${relic ? `<div class="shop-item"><div class="relic-card">
            <div class="relic-card-icon">${relic.icon}</div>
            <div class="relic-card-name">${escapeHtml(relic.name)}</div>
            <div class="relic-card-text">${escapeHtml(relic.description)}</div></div>
          <button class="buy-btn" data-action="buy-relic" ${shop.relicSold || run.player.gold < shop.relicPrice ? "disabled" : ""}>
            ${shop.relicSold ? "Sold" : "Buy ◈ " + shop.relicPrice}</button></div>` : ""}
      </div>
      <div class="shop-actions">
        <button class="big-btn" data-action="buy-heal" ${run.player.gold < shop.healPrice ? "disabled" : ""}>✚ Heal 24 HP — ◈ ${shop.healPrice}</button>
        <button class="big-btn" data-action="toggle-remove" ${shop.removed || run.player.gold < shop.removePrice ? "disabled" : ""}>
          ${shop.removed ? "Card removed" : "✕ Remove a card — ◈ " + shop.removePrice}</button>
        <button class="big-btn primary" data-action="leave-shop">Leave shop</button>
      </div>
      ${deckList}
    </div>
  </main>`;
}

export function renderRestScreen(run, ui) {
  const upgradeList = ui.restMode === "upgrade"
    ? `<div class="panel-subtitle">Choose a card to upgrade</div>
       <div class="deck-grid">${run.player.deck.filter((c) => !c.upgraded).map((instance) =>
        renderCard(run, instance, { small: true, action: "rest-upgrade", dataAttrs: `data-uid="${instance.uid}"`, ignoreEnergy: true })).join("")}</div>`
    : `<div class="rest-actions">
        <button class="big-btn primary" data-action="rest-heal">🔥 Rest — heal 30% HP</button>
        <button class="big-btn" data-action="rest-choose-upgrade">⚒ Smith — upgrade a card</button>
      </div>`;
  return `<main class="overlay-screen">
    <div class="panel rest-panel">
      <div class="rest-fire">🔥</div>
      <h2>A Quiet Fire</h2>
      <p class="panel-subtitle">HP ${run.player.hp}/${run.player.maxHp}. The Chain cools; you choose how to spend the calm.</p>
      ${upgradeList}
    </div>
  </main>`;
}

export function renderEventScreen(run) {
  const event = run.event;
  const body = event.resolvedText
    ? `<p class="event-result">${escapeHtml(event.resolvedText)}</p>
       <button class="big-btn primary" data-action="leave-event">Continue the climb</button>`
    : `<div class="event-choices">${event.def.choices.map((choice, index) =>
        `<button class="big-btn event-choice" data-action="event-choice" data-index="${index}">${escapeHtml(choice.label)}</button>`).join("")}</div>`;
  return `<main class="overlay-screen">
    <div class="panel event-panel">
      <h2>? ${escapeHtml(event.def.title)}</h2>
      <p class="event-text">${escapeHtml(event.def.text)}</p>
      ${body}
    </div>
  </main>`;
}

export function renderEndScreen(run, won) {
  const stats = run.stats;
  return `<main class="overlay-screen">
    <div class="panel end-panel">
      <div class="end-icon">${won ? "♛" : "🕯"}</div>
      <h2>${won ? "THE CHAINFIRE ENDURES" : "THE EMBER DIES"}</h2>
      <p class="panel-subtitle">${won
        ? "The Glass Sovereign shatters into a thousand dawns. You climbed both acts and kept the Chain alive."
        : "Your climb ends here — but every seed is a new road. Alternate, ignite, ascend."}</p>
      <div class="end-stats">
        <span>Battles won <strong>${stats.battlesWon}</strong></span>
        <span>Elites slain <strong>${stats.elitesWon}</strong></span>
        <span>Best Chain <strong>x${stats.bestChain}</strong></span>
        <span>Cards played <strong>${stats.cardsPlayed}</strong></span>
        <span>Deck size <strong>${run.player.deck.length}</strong></span>
        <span>Relics <strong>${run.player.relics.length}</strong></span>
      </div>
      <button class="big-btn primary" data-action="restart">↻ New Run (same seed)</button>
    </div>
  </main>`;
}

export function renderDeckOverlay(run) {
  const sorted = [...run.player.deck].sort((a, b) =>
    getCardView(a).name.localeCompare(getCardView(b).name));
  return `<div class="modal-backdrop" data-action="toggle-deck">
    <div class="panel deck-panel">
      <h2>🂠 Your Deck (${run.player.deck.length} cards)</h2>
      <div class="deck-grid">${sorted.map((instance) =>
        renderCard(run, instance, { small: true, ignoreEnergy: true, disabled: true })).join("")}</div>
      <button class="big-btn primary" data-action="toggle-deck">Close</button>
    </div>
  </div>`;
}

export function renderHelpOverlay() {
  return `<div class="modal-backdrop" data-action="toggle-help">
    <div class="panel help-panel">
      <h2>🔥 How to Play — Chainfire</h2>
      <ul class="help-list">
        <li><strong>Chainfire:</strong> play a card whose type (⚔ Strike / 🛡 Skill / ✦ Power / 🌀 Wild)
          differs from the previous card to raise the Chain. Repeating a type resets it to x1.
          Wild cards always extend the Chain.</li>
        <li><strong>Chain bonus:</strong> Strike damage +25% per Chain level above x1.
          At <strong>Chain x4</strong> you gain +1 Energy and ignite every enemy with Ember.</li>
        <li><strong>Combat:</strong> 3 Energy and 5 cards per turn. Block absorbs damage and expires
          next turn. Enemy intent badges show exactly what they will do. Click an enemy to target it.</li>
        <li><strong>Status:</strong> 🔥 Ember burns each turn, ◎ Vulnerable takes +50% damage,
          ▼ Weak deals -25% damage, ▲ Strength adds damage.</li>
        <li><strong>The climb:</strong> pick nodes on the map — battles draft cards, elites and
          treasure grant relics, rest heals or upgrades, shops sell power. Two acts, two bosses.</li>
        <li><strong>Keys:</strong> 1-9 play a card, Enter/Space ends the turn, Tab switches target.</li>
      </ul>
      <button class="big-btn primary" data-action="toggle-help">Back to the climb</button>
    </div>
  </div>`;
}
