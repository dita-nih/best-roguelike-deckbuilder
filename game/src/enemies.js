// enemies.js — the ink-beasts and cinder wraiths of the Ember Archive.
// Each enemy has a hit-point range, a weighted move list and an art key for
// art.js. combat.js asks chooseIntent() for the move an enemy will make next;
// intentText() turns that move into the pill the player reads before the hit.
//
// Move kinds: attack {dmg, hits} · defend {block} · buff {might}
//             hex {dimmed?/exposed?/scorched?/curse?} · summon {summon: enemyId}

import { weightedPick } from './rng.js';

export const ENEMY_DB = {
  'ink-imp': {
    name: 'Ink Imp', hp: [18, 24], art: 'imp', tier: 1,
    moves: [
      { kind: 'attack', dmg: 5, weight: 5 },
      { kind: 'attack', dmg: 3, hits: 2, weight: 3 },
      { kind: 'buff', might: 1, weight: 2 },
    ],
  },
  'cinder-hound': {
    name: 'Cinder Hound', hp: [24, 30], art: 'hound', tier: 1,
    moves: [
      { kind: 'attack', dmg: 7, weight: 5 },
      { kind: 'attack', dmg: 4, hits: 2, weight: 3 },
      { kind: 'defend', block: 6, weight: 2 },
    ],
  },
  'paper-wraith': {
    name: 'Paper Wraith', hp: [17, 23], art: 'wraith', tier: 1,
    moves: [
      { kind: 'hex', dimmed: 1, weight: 3 },
      { kind: 'attack', dmg: 6, weight: 4 },
      { kind: 'attack', dmg: 9, weight: 2 },
    ],
  },
  'margin-bat': {
    name: 'Margin Bat', hp: [14, 19], art: 'bat', tier: 1,
    moves: [
      { kind: 'attack', dmg: 3, hits: 3, weight: 4 },
      { kind: 'attack', dmg: 5, weight: 4 },
      { kind: 'buff', might: 1, weight: 2 },
    ],
  },
  'blot-golem': {
    name: 'Blot Golem', hp: [33, 41], art: 'golem', tier: 2,
    moves: [
      { kind: 'attack', dmg: 10, weight: 4 },
      { kind: 'defend', block: 10, weight: 3 },
      { kind: 'attack', dmg: 6, hits: 2, weight: 3 },
    ],
  },
  'quill-revenant': {
    name: 'Quill Revenant', hp: [27, 33], art: 'revenant', tier: 2,
    moves: [
      { kind: 'attack', dmg: 8, weight: 4 },
      { kind: 'hex', scorched: 3, weight: 3 },
      { kind: 'defend', block: 8, weight: 2 },
    ],
  },
  'ash-serpent': {
    name: 'Ash Serpent', hp: [25, 31], art: 'serpent', tier: 2,
    moves: [
      { kind: 'attack', dmg: 5, hits: 2, weight: 4 },
      { kind: 'attack', dmg: 4, scorched: 2, weight: 3 },
      { kind: 'buff', might: 1, weight: 2 },
    ],
  },
  'index-knight': {
    name: 'Index Knight', hp: [54, 62], art: 'knight', tier: 3, elite: true,
    moves: [
      { kind: 'attack', dmg: 12, weight: 4 },
      { kind: 'defend', block: 12, might: 1, weight: 3 },
      { kind: 'attack', dmg: 6, hits: 3, weight: 3 },
    ],
  },
  cataloguer: {
    name: 'The Cataloguer', hp: [50, 58], art: 'cataloguer', tier: 3, elite: true,
    moves: [
      { kind: 'hex', exposed: 2, weight: 3 },
      { kind: 'attack', dmg: 10, weight: 4 },
      { kind: 'summon', summon: 'ink-imp', weight: 2 },
      { kind: 'buff', might: 2, weight: 2 },
    ],
  },
  'vellum-tyrant': {
    name: 'The Vellum Tyrant', hp: [132, 132], art: 'tyrant', tier: 4, boss: true,
    moves: [
      { kind: 'attack', dmg: 13, weight: 4 },
      { kind: 'attack', dmg: 7, hits: 3, weight: 3 },
      { kind: 'defend', block: 14, might: 2, weight: 2 },
      { kind: 'hex', exposed: 1, dimmed: 1, weight: 2 },
      { kind: 'summon', summon: 'margin-bat', weight: 2 },
    ],
    enragedMoves: [
      { kind: 'attack', dmg: 16, weight: 4 },
      { kind: 'attack', dmg: 8, hits: 3, weight: 3 },
      { kind: 'defend', block: 16, might: 2, weight: 2 },
      { kind: 'hex', exposed: 2, dimmed: 1, weight: 2 },
      { kind: 'summon', summon: 'margin-bat', weight: 1 },
    ],
  },
};

/** Enemy ids grouped for encounter building. */
export const ENEMY_TIERS = {
  1: ['ink-imp', 'cinder-hound', 'paper-wraith', 'margin-bat'],
  2: ['blot-golem', 'quill-revenant', 'ash-serpent'],
  elites: ['index-knight', 'cataloguer'],
  boss: 'vellum-tyrant',
};

/**
 * Pick the move an enemy intends to make. The same move never lands three
 * times in a row, summons stop once two allies stand, and the boss switches
 * to its enraged list below half health.
 */
export function chooseIntent(rng, enemy, livingEnemies) {
  const def = ENEMY_DB[enemy.defId];
  const enraged = def.boss && enemy.hp <= enemy.maxHp / 2;
  let moves = enraged && def.enragedMoves ? def.enragedMoves : def.moves;
  const lastTwo = enemy.moveHistory.slice(-2);
  if (lastTwo.length === 2 && lastTwo[0] === lastTwo[1]) {
    const filtered = moves.filter((m) => moveKey(m) !== lastTwo[0]);
    if (filtered.length > 0) moves = filtered;
  }
  if (livingEnemies >= 3) {
    const filtered = moves.filter((m) => m.kind !== 'summon');
    if (filtered.length > 0) moves = filtered;
  }
  const move = weightedPick(rng, moves.map((m) => [m, m.weight]));
  return { ...move };
}

/** Stable key for a move, used by the no-three-in-a-row rule. */
export function moveKey(move) {
  return `${move.kind}:${move.dmg ?? ''}:${move.hits ?? ''}:${move.block ?? ''}:${move.summon ?? ''}`;
}

/**
 * The intent pill text, e.g. "Attack 7×3". Attack numbers already include the
 * enemy's Might and Dimmed so the player can plan against the real hit.
 */
export function intentText(move, enemy) {
  if (!move) return '';
  switch (move.kind) {
    case 'attack': {
      const perHit = modifiedAttack(move.dmg, enemy);
      return move.hits && move.hits > 1 ? `Attack ${perHit}×${move.hits}` : `Attack ${perHit}`;
    }
    case 'defend':
      return move.might ? `Defend + Buff` : 'Defend';
    case 'buff':
      return 'Buff';
    case 'hex':
      if (move.scorched) return `Hex: Scorched ${move.scorched}`;
      if (move.exposed && move.dimmed) return 'Hex: Exposed + Dimmed';
      if (move.exposed) return `Hex: Exposed ${move.exposed}`;
      return `Hex: Dimmed ${move.dimmed ?? 1}`;
    case 'summon':
      return 'Summon';
    default:
      return move.kind;
  }
}

/** Damage one hit of an enemy attack will deal before the player's Block. */
export function modifiedAttack(base, enemy) {
  let dmg = base + (enemy.statuses.might || 0);
  if (enemy.statuses.dimmed > 0) dmg = Math.floor(dmg * 0.75);
  return Math.max(0, dmg);
}

/** Build the enemy group for a node: battles scale with floor, elites and the boss are fixed. */
export function buildEncounter(rng, nodeType, floor) {
  if (nodeType === 'boss') return [ENEMY_TIERS.boss];
  if (nodeType === 'elite') {
    return [weightedPick(rng, ENEMY_TIERS.elites.map((id) => [id, 1]))];
  }
  const tier1 = () => weightedPick(rng, ENEMY_TIERS[1].map((id) => [id, 1]));
  const tier2 = () => weightedPick(rng, ENEMY_TIERS[2].map((id) => [id, 1]));
  if (floor <= 2) return [tier1()];
  if (floor <= 5) return rng() < 0.55 ? [tier1(), tier1()] : [tier1()];
  if (floor <= 9) return rng() < 0.5 ? [tier2(), tier1()] : [tier2()];
  if (floor <= 12) return rng() < 0.5 ? [tier2(), tier2()] : [tier2(), tier1()];
  return rng() < 0.45 ? [tier2(), tier2(), tier1()] : [tier2(), tier2()];
}
