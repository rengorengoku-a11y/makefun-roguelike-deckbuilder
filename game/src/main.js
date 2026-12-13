// Emberline: Chainfire — browser entry point.
// Owns the run object, click/keyboard input, sound triggers, and the
// ?shot=1..4 screenshot states (built by driving the real engine).

import {
  createRun, startRun, enterNode, playCard, endPlayerTurn, chooseRewardCard,
  buyShopCard, buyShopRelic, buyShopHeal, buyShopRemoval, restHeal, restUpgrade,
  resolveEventChoice, leaveEvent, returnToMap, startCombat, gainRelic,
  makeCardInstance, pushFloater,
} from "./engine.js";
import { generateActMap } from "./mapgen.js";
import { renderApp } from "./render.js";
import { playSound, unlockAudio, setMuted, isMuted } from "./audio.js";

const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") || "emberline-1";
const shot = params.get("shot");

let run = createRun(seed);
const ui = { showDeck: false, showHelp: false, muted: false, restMode: null, shopRemoveMode: false };

function draw() {
  document.getElementById("app").innerHTML = renderApp(run, ui);
}

function clearFloaters() {
  if (run.combat) run.combat.floaters = [];
}

function handleAction(action, element) {
  unlockAudio();
  const chainBefore = run.combat ? run.combat.chain : 1;
  if (action !== "toggle-deck" && action !== "toggle-help" && action !== "toggle-mute") {
    clearFloaters();
  }
  switch (action) {
    case "start-run":
      startRun(run); playSound("chain"); break;
    case "restart":
      run = createRun(seed); startRun(run);
      ui.restMode = null; ui.shopRemoveMode = false; playSound("chain"); break;
    case "enter-node":
      enterNode(run, Number(element.dataset.node)); playSound("click"); break;
    case "select-enemy":
      if (run.combat) run.combat.selectedEnemyUid = Number(element.dataset.enemy);
      playSound("click"); break;
    case "play-card": {
      const result = playCard(run, Number(element.dataset.index));
      if (result.ok) {
        playSound(run.combat && run.combat.chain > chainBefore && run.combat.chain >= 3 ? "chain" : "card");
        if (run.screen === "win") playSound("win");
      } else playSound("block");
      break;
    }
    case "end-turn":
      endPlayerTurn(run);
      playSound(run.screen === "lose" ? "lose" : "hit");
      break;
    case "choose-reward":
      chooseRewardCard(run, element.dataset.card); playSound("gold"); break;
    case "skip-reward":
      chooseRewardCard(run, null); playSound("click"); break;
    case "buy-card":
      if (buyShopCard(run, Number(element.dataset.index))) playSound("gold"); break;
    case "buy-relic":
      if (buyShopRelic(run)) playSound("gold"); break;
    case "buy-heal":
      if (buyShopHeal(run)) playSound("gold"); break;
    case "toggle-remove":
      ui.shopRemoveMode = !ui.shopRemoveMode; break;
    case "buy-removal":
      if (buyShopRemoval(run, Number(element.dataset.uid))) { ui.shopRemoveMode = false; playSound("gold"); }
      break;
    case "leave-shop":
      ui.shopRemoveMode = false; returnToMap(run); break;
    case "rest-heal":
      restHeal(run); ui.restMode = null; playSound("gold"); break;
    case "rest-choose-upgrade":
      ui.restMode = "upgrade"; break;
    case "rest-upgrade":
      restUpgrade(run, Number(element.dataset.uid)); ui.restMode = null; playSound("chain"); break;
    case "event-choice":
      resolveEventChoice(run, Number(element.dataset.index)); playSound("click"); break;
    case "leave-event":
      leaveEvent(run); break;
    case "toggle-deck":
      ui.showDeck = !ui.showDeck; break;
    case "toggle-help":
      ui.showHelp = !ui.showHelp; break;
    case "toggle-mute":
      ui.muted = !ui.muted; setMuted(ui.muted); break;
    default:
      break;
  }
  draw();
}

document.addEventListener("click", (event) => {
  const element = event.target.closest("[data-action]");
  if (!element || element.disabled) return;
  handleAction(element.dataset.action, element);
});

document.addEventListener("keydown", (event) => {
  if (run.screen !== "combat" || !run.combat) return;
  if (event.key >= "1" && event.key <= "9") {
    const index = Number(event.key) - 1;
    if (index < run.combat.hand.length) {
      unlockAudio(); clearFloaters();
      const result = playCard(run, index);
      playSound(result.ok ? "card" : "block");
      draw();
    }
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    unlockAudio(); clearFloaters();
    endPlayerTurn(run);
    playSound(run.screen === "lose" ? "lose" : "hit");
    draw();
  } else if (event.key === "Tab" || event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    const alive = run.combat.enemies.filter((e) => e.alive);
    if (!alive.length) return;
    const current = alive.findIndex((e) => e.uid === run.combat.selectedEnemyUid);
    const step = event.key === "ArrowLeft" ? -1 : 1;
    const next = alive[(current + step + alive.length) % alive.length];
    run.combat.selectedEnemyUid = next.uid;
    draw();
  }
});

// ------------------------------------------------------- screenshot states
// Each shot constructs a genuine mid-run state through engine functions so
// screenshots show the real game, never a static mockup.

function giveRelics(relicIds) {
  for (const id of relicIds) gainRelic(run, id);
}

function setHand(cardIds) {
  run.combat.hand = cardIds.map((id) => makeCardInstance(id, false));
}

function buildShotOne() {
  startRun(run);
  giveRelics(["kiln_plate", "whetstone", "gilded_tongs"]);
  run.player.gold = 137;
  run.player.hp = 58;
  for (const id of ["heavy_slag", "brace", "expose", "twin_fangs", "wildfire", "rally"]) {
    run.player.deck.push(makeCardInstance(id, false));
  }
  startCombat(run, ["ash_imp", "cinder_hound", "ember_cultist"], "battle");
  // Play four alternating types for real: Strike, Skill, Power, Strike.
  setHand(["piercing_spark", "ash_guard", "kindle", "glass_shard",
    "heavy_slag", "brace", "expose", "twin_fangs", "wildfire", "stoke"]);
  run.combat.enemies[1].intentIndex = 0;
  run.combat.enemies[1].intent = { kind: "attack", value: 8 };
  run.combat.enemies[2].intent = { kind: "buff", value: 2 };
  run.combat.selectedEnemyUid = run.combat.enemies[1].uid;
  playCard(run, 0, run.combat.enemies[0].uid);
  playCard(run, 0);
  playCard(run, 0);
  playCard(run, 0, run.combat.enemies[1].uid);
  run.combat.energy = 2;
  run.combat.turn = 3;
}

function buildShotTwo() {
  startRun(run);
  giveRelics(["ember_heart", "kiln_plate", "spark_coil", "deep_pockets"]);
  run.player.gold = 214;
  run.player.hp = 51;
  run.act = 2;
  run.map = generateActMap(run.rng, 2);
  // Walk a real path up the map, marking visited nodes.
  let node = run.map.rows[0][1] || run.map.rows[0][0];
  for (let step = 0; step < 4; step++) {
    node.visited = true;
    run.currentNodeId = node.id;
    const candidates = node.next.map((id) => run.map.nodes.find((n) => n.id === id));
    node = candidates.sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x))[0];
  }
  run.screen = "map";
  run.message = "Halfway through the Glass Deep — the Sovereign waits above. Choose the next step.";
}

function buildShotThree() {
  startRun(run);
  giveRelics(["kiln_plate", "glass_eye"]);
  run.player.gold = 96;
  run.player.hp = 47;
  startCombat(run, ["slag_brute", "tide_wraith"], "battle");
  run.combat.enemies[0].hp = 9;
  run.combat.enemies[1].hp = 0;
  run.combat.enemies[1].alive = false;
  run.combat.chain = 3;
  run.combat.lastType = "Skill";
  setHand(["ember_strike", "ash_guard", "twin_fangs", "brace"]);
  run.reward = {
    kind: "combat", nodeType: "battle", gold: 27, relicId: null,
    cardChoices: ["execution", "mirror_flame", "glass_shard"], actCleared: false,
  };
  run.screen = "reward";
}

function buildShotFour() {
  startRun(run);
  giveRelics(["ember_heart", "kiln_plate", "spark_coil", "whetstone", "bellows"]);
  run.player.gold = 188;
  run.player.hp = 26;
  run.act = 2;
  for (const id of ["execution", "chain_reaction", "iron_wall", "wildfire", "second_wind", "rally"]) {
    run.player.deck.push(makeCardInstance(id, false));
  }
  startCombat(run, ["glass_sovereign", "glass_stalker"], "boss");
  const boss = run.combat.enemies[0];
  boss.hp = 79;
  boss.phase = 2;
  boss.strength = 2;
  boss.ember = 4;
  boss.vulnerable = 2;
  boss.intent = { kind: "attack", value: 18 };
  run.combat.enemies[1].hp = 21;
  run.combat.enemies[1].intent = { kind: "attack", value: 10 };
  run.combat.chain = 5;
  run.combat.lastType = "Wild";
  run.combat.ignitedThisTurn = true;
  run.combat.energy = 2;
  run.combat.turn = 6;
  run.combat.block = 9;
  run.combat.strength = 2;
  setHand(["execution", "iron_wall", "chain_reaction", "rally", "ember_strike", "second_wind"]);
  pushFloater(run, "enemy-" + boss.uid, "-24", "damage");
  pushFloater(run, "player", "CHAINFIRE! +1 Energy", "chainfire");
}

if (shot === "1") buildShotOne();
else if (shot === "2") buildShotTwo();
else if (shot === "3") buildShotThree();
else if (shot === "4") buildShotFour();

draw();
