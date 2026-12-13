// Branching node-map generation for one act.
// Rows run bottom (row 0, first fights) to top (boss). Every node links to
// one or two nodes in the next row; every node in a row has at least one
// incoming link, so the boss is always reachable from every start node.

export const NODE_TYPES = ["battle", "elite", "rest", "shop", "event", "treasure", "boss"];

export const NODE_LABELS = {
  battle: "Battle", elite: "Elite", rest: "Rest", shop: "Shop",
  event: "Event", treasure: "Treasure", boss: "Boss",
};

export const NODE_ICONS = {
  battle: "⚔", elite: "☠", rest: "🔥", shop: "◈",
  event: "?", treasure: "✦", boss: "♛",
};

function pickNodeType(rng, row, totalRows) {
  if (row === 0) return "battle";
  if (row === totalRows - 2) return "rest";
  const roll = rng.nextFloat();
  if (row >= 2 && roll < 0.14) return "elite";
  if (roll < 0.24) return "event";
  if (roll < 0.33) return "rest";
  if (roll < 0.41) return "shop";
  if (roll < 0.47) return "treasure";
  return "battle";
}

export function generateActMap(rng, act) {
  const totalRows = 8;
  const rows = [];
  let nextId = 0;
  for (let row = 0; row < totalRows; row++) {
    const isBossRow = row === totalRows - 1;
    const count = isBossRow ? 1 : rng.nextInt(2, 4);
    const nodes = [];
    for (let col = 0; col < count; col++) {
      const spread = count === 1 ? 0.5 : 0.14 + (0.72 * col) / (count - 1);
      const jitter = isBossRow ? 0 : (rng.nextFloat() - 0.5) * 0.07;
      nodes.push({
        id: nextId++,
        row,
        col,
        x: Math.min(0.92, Math.max(0.08, spread + jitter)),
        y: row / (totalRows - 1),
        type: isBossRow ? "boss" : pickNodeType(rng, row, totalRows),
        next: [],
        visited: false,
      });
    }
    rows.push(nodes);
  }
  // Guarantee at least one shop and one elite per act.
  ensureNodeType(rng, rows, "shop");
  ensureNodeType(rng, rows, "elite");
  // Link each row to the next.
  for (let row = 0; row < totalRows - 1; row++) {
    const current = rows[row];
    const above = rows[row + 1];
    for (const node of current) {
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted.length > 1 && rng.chance(0.55)) node.next.push(sorted[1].id);
      node.next = [...new Set(node.next)].sort((a, b) => a - b);
    }
    // Every node above must be reachable from somewhere below.
    for (const target of above) {
      const hasIncoming = current.some((n) => n.next.includes(target.id));
      if (!hasIncoming) {
        const nearest = [...current].sort(
          (a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next.push(target.id);
        nearest.next.sort((a, b) => a - b);
      }
    }
  }
  const allNodes = rows.flat();
  return { act, rows, nodes: allNodes, bossId: rows[totalRows - 1][0].id };
}

function ensureNodeType(rng, rows, type) {
  const all = rows.flat();
  if (all.some((n) => n.type === type)) return;
  const candidates = all.filter((n) => n.row >= 2 && n.row <= 5 && n.type === "battle");
  if (candidates.length) rng.pickOne(candidates).type = type;
}

export function findNode(map, nodeId) {
  return map.nodes.find((n) => n.id === nodeId) || null;
}

export function reachableNodeIds(map, currentNodeId) {
  if (currentNodeId === null || currentNodeId === undefined) {
    return map.rows[0].map((n) => n.id);
  }
  const current = findNode(map, currentNodeId);
  return current ? [...current.next] : [];
}

export function isBossReachableFromEveryStart(map) {
  for (const start of map.rows[0]) {
    const seen = new Set();
    const stack = [start.id];
    let reachedBoss = false;
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      if (id === map.bossId) reachedBoss = true;
      const node = findNode(map, id);
      if (node) stack.push(...node.next);
    }
    if (!reachedBoss) return false;
  }
  return true;
}

export function areAllNodesReachable(map) {
  const seen = new Set();
  const stack = map.rows[0].map((n) => n.id);
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    const node = findNode(map, id);
    if (node) stack.push(...node.next);
  }
  return seen.size === map.nodes.length;
}
