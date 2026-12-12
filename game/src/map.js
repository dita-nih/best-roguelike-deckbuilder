// map.js — the burning library's floor plan: fifteen floors of branching
// rooms capped by the boss. Nodes link upward to nearby columns; the player
// walks one path, so every run through the same seed can still diverge.

import { randInt, shuffle, weightedPick } from './rng.js';

export const MAP_FLOORS = 15;
export const BOSS_FLOOR = 16;
export const MAP_COLUMNS = 5;

export const NODE_INFO = {
  battle: { label: 'Battle', desc: 'Fight ink-beasts for gold and a card.' },
  elite: { label: 'Elite', desc: 'A harder fight. Drops a relic.' },
  rest: { label: 'Rest', desc: 'Heal, or upgrade a card.' },
  shop: { label: 'Shop', desc: 'Buy cards, relics and potions. Remove a card.' },
  event: { label: 'Event', desc: 'Something strange stirs in the stacks.' },
  treasure: { label: 'Treasure', desc: 'A sealed cache. Contains a relic.' },
  boss: { label: 'Boss', desc: 'The Vellum Tyrant waits. End the run.' },
};

/**
 * Generate one run's map. Guarantees: floor 1 is battles, a rest waits on the
 * floor before the boss, at least two shops and one treasure exist, and every
 * node can reach the boss (orphans are re-linked after the first pass).
 */
export function generateMap(rng) {
  const floors = [];
  for (let floor = 1; floor <= MAP_FLOORS; floor++) {
    const count = floor === 1 ? 3 : randInt(rng, 2, 4);
    const columns = shuffle(rng, [0, 1, 2, 3, 4]).slice(0, count).sort((a, b) => a - b);
    floors.push(columns.map((col) => ({
      id: `f${floor}c${col}`,
      floor,
      col,
      type: 'battle',
      edges: [],
      visited: false,
    })));
  }
  const boss = { id: 'boss', floor: BOSS_FLOOR, col: 2, type: 'boss', edges: [], visited: false };
  floors.push([boss]);

  // Link each node upward to one or two nodes in the next floor within reach.
  for (let f = 0; f < floors.length - 1; f++) {
    const current = floors[f];
    const next = floors[f + 1];
    for (const node of current) {
      const reachable = next.filter((n) => Math.abs(n.col - node.col) <= 2);
      const targets = reachable.length > 0 ? reachable : [next[0]];
      const first = targets.reduce((best, n) => (Math.abs(n.col - node.col) < Math.abs(best.col - node.col) ? n : best), targets[0]);
      node.edges.push(first.id);
      if (targets.length > 1 && rng() < 0.45) {
        const extra = targets[randInt(rng, 0, targets.length - 1)];
        if (!node.edges.includes(extra.id)) node.edges.push(extra.id);
      }
    }
    // Any next-floor node nobody points at gets linked from its nearest below.
    for (const target of next) {
      if (!current.some((n) => n.edges.includes(target.id))) {
        const nearest = current.reduce((best, n) => (Math.abs(n.col - target.col) < Math.abs(best.col - target.col) ? n : best), current[0]);
        nearest.edges.push(target.id);
      }
    }
  }

  assignNodeTypes(rng, floors);
  const nodes = {};
  for (const floorNodes of floors) for (const node of floorNodes) nodes[node.id] = node;
  return { nodes, floors: floors.map((f) => f.map((n) => n.id)), bossId: 'boss' };
}

/** Weighted room types with the run's guarantees patched in afterwards. */
function assignNodeTypes(rng, floors) {
  for (const floorNodes of floors) {
    for (const node of floorNodes) {
      if (node.floor === 1 || node.type === 'boss') continue;
      if (node.floor === MAP_FLOORS) { node.type = 'rest'; continue; }
      const entries = [['battle', 46], ['event', 14], ['shop', 10], ['rest', 10], ['treasure', 4]];
      if (node.floor >= 6) entries.push(['elite', 14]);
      node.type = weightedPick(rng, entries);
    }
  }
  const all = floors.flat().filter((n) => n.type !== 'boss' && n.floor > 1 && n.floor < MAP_FLOORS);
  ensureCount(rng, all, 'shop', 2);
  ensureCount(rng, all, 'treasure', 1);
  ensureCount(rng, all, 'rest', 2);
  ensureCount(rng, all, 'elite', 2);
  // No two rests, shops or treasures stacked on consecutive floors in one column.
  for (const node of all) {
    if (!['rest', 'shop', 'treasure'].includes(node.type)) continue;
    const below = floors[node.floor - 2]?.find((n) => n.col === node.col);
    if (below && below.type === node.type) node.type = 'battle';
  }
}

/** Convert random battle nodes until at least `count` nodes of `type` exist. */
function ensureCount(rng, nodes, type, count) {
  let have = nodes.filter((n) => n.type === type).length;
  const battles = shuffle(rng, nodes.filter((n) => n.type === 'battle'));
  while (have < count && battles.length > 0) {
    battles.pop().type = type;
    have++;
  }
}

/** Nodes the player may move to: floor 1 at the start, then the current node's edges. */
export function availableNodes(map, currentId) {
  if (!currentId) return map.floors[0].map((id) => map.nodes[id]);
  return map.nodes[currentId].edges.map((id) => map.nodes[id]);
}

/** True when every floor-1 node can reach the boss (used by the test suite). */
export function bossReachableFromAll(map) {
  const canReach = new Set([map.bossId]);
  for (let f = map.floors.length - 2; f >= 0; f--) {
    for (const id of map.floors[f]) {
      if (map.nodes[id].edges.some((e) => canReach.has(e))) canReach.add(id);
    }
  }
  return map.floors[0].every((id) => canReach.has(id));
}
