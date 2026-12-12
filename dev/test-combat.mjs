// test-combat.mjs — Node test suite for Ember Archive's game logic.
// Run: node dev/test-combat.mjs   (exits non-zero on the first failure)
import assert from 'node:assert/strict';
import { mulberry32, seedFrom } from '../game/src/rng.js';
import { CARD_DB, makeCard, rollCardRewards, starterDeck } from '../game/src/cards.js';
import { bossReachableFromAll, generateMap } from '../game/src/map.js';
import { aggregateRelics } from '../game/src/relics.js';
import {
  createCombat, drawCards, endTurn, playCard,
} from '../game/src/combat.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

function freshCombat(seed = 'TEST-1', encounter = ['ink-imp']) {
  return createCombat({
    deck: starterDeck(), hp: 75, maxHp: 75, relicIds: [], encounter, rng: mulberry32(seedFrom(seed)),
  });
}

check('card library holds 30+ playable cards plus a curse', () => {
  const playable = Object.values(CARD_DB).filter((c) => c.type !== 'curse');
  assert.ok(playable.length >= 30, `only ${playable.length} playable cards`);
  assert.ok(CARD_DB['smudged-page'], 'curse missing');
});

check('combat opens with 3 energy and a 5-card hand', () => {
  const state = freshCombat();
  assert.equal(state.player.energy, 3);
  assert.equal(state.hand.length, 5);
  assert.equal(state.drawPile.length, 5);
  assert.ok(state.enemies[0].intent, 'enemy shows an intent');
});

check('playing a card spends energy and deals its damage', () => {
  const state = freshCombat();
  state.hand = [makeCard('ember-strike')];
  const hpBefore = state.enemies[0].hp;
  const result = playCard(state, 0, state.enemies[0].uid);
  assert.equal(result.ok, true);
  assert.equal(state.player.energy, 2);
  assert.equal(state.enemies[0].hp, hpBefore - 6);
  assert.equal(state.discardPile.length, 1);
});

check('a card that costs too much energy is refused without side effects', () => {
  const state = freshCombat();
  state.hand = [makeCard('falling-star-page')];
  state.player.energy = 2;
  const hpBefore = state.enemies[0].hp;
  const result = playCard(state, 0, state.enemies[0].uid);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'energy');
  assert.equal(state.enemies[0].hp, hpBefore);
  assert.equal(state.hand.length, 1);
});

check('block absorbs damage before HP does', () => {
  const state = freshCombat();
  state.enemies[0].block = 10;
  state.hand = [makeCard('soot-slam')];
  const hpBefore = state.enemies[0].hp;
  playCard(state, 0, state.enemies[0].uid);
  assert.equal(state.enemies[0].hp, hpBefore - 2);
  assert.equal(state.enemies[0].block, 0);
});

check('Exposed multiplies damage taken by 1.5 (floored)', () => {
  const state = freshCombat();
  state.enemies[0].statuses.exposed = 2;
  state.hand = [makeCard('ember-strike')];
  const hpBefore = state.enemies[0].hp;
  playCard(state, 0, state.enemies[0].uid);
  assert.equal(state.enemies[0].hp, hpBefore - 9);
});

check('Might adds damage per hit and Dimmed cuts it by a quarter', () => {
  const state = freshCombat();
  state.player.statuses.might = 2;
  state.hand = [makeCard('spark-volley')];
  const hpBefore = state.enemies[0].hp;
  playCard(state, 0, state.enemies[0].uid);
  assert.equal(state.enemies[0].hp, hpBefore - 15); // (3+2) x3
  const dimmed = freshCombat('TEST-2');
  dimmed.player.statuses.dimmed = 1;
  dimmed.hand = [makeCard('soot-slam')];
  const hp2 = dimmed.enemies[0].hp;
  playCard(dimmed, 0, dimmed.enemies[0].uid);
  assert.equal(dimmed.enemies[0].hp, hp2 - 9); // floor(12 * 0.75)
});

check('Scorched burns at turn start, ignores Block, then fades', () => {
  const state = freshCombat();
  const enemy = state.enemies[0];
  enemy.block = 20;
  enemy.statuses.scorched = 3;
  const hpBefore = enemy.hp;
  endTurn(state);
  assert.equal(enemy.hp, hpBefore - 3);
  assert.equal(enemy.statuses.scorched, 2);
});

check('enemy intent executes against player Block on end turn', () => {
  const state = freshCombat();
  state.enemies[0].intent = { kind: 'attack', dmg: 7 };
  state.player.block = 5;
  endTurn(state);
  assert.equal(state.player.hp, 73); // 7 - 5 blocked
  assert.equal(state.player.block, 0); // expired at new turn start
  assert.ok(state.enemies[0].intent, 'a fresh intent is chosen');
});

check('drawing past an empty pile reshuffles the discard', () => {
  const state = freshCombat();
  state.drawPile = [];
  state.discardPile = [makeCard('ember-strike'), makeCard('archive-guard')];
  state.hand = [];
  let reshuffled = false;
  drawCards(state, 2, (event) => { if (event.type === 'reshuffle') reshuffled = true; });
  assert.equal(reshuffled, true);
  assert.equal(state.hand.length, 2);
  assert.equal(state.discardPile.length, 0);
});

check('killing the last enemy wins the combat', () => {
  const state = freshCombat();
  state.enemies[0].hp = 4;
  state.hand = [makeCard('ember-strike')];
  playCard(state, 0, state.enemies[0].uid);
  assert.equal(state.over, true);
  assert.equal(state.result, 'victory');
});

check('lethal enemy damage loses the combat', () => {
  const state = freshCombat();
  state.player.hp = 3;
  state.enemies[0].intent = { kind: 'attack', dmg: 9 };
  endTurn(state);
  assert.equal(state.over, true);
  assert.equal(state.result, 'defeat');
});

check('Phoenix Feather revives once at half HP', () => {
  const state = createCombat({
    deck: starterDeck(), hp: 75, maxHp: 75, relicIds: ['phoenix-feather'],
    encounter: ['ink-imp'], rng: mulberry32(seedFrom('TEST-3')),
  });
  state.player.hp = 2;
  state.enemies[0].intent = { kind: 'attack', dmg: 9 };
  endTurn(state);
  assert.equal(state.over, false);
  assert.equal(state.player.hp, 37);
  assert.equal(state.reviveUsed, true);
});

check('powers persist and reshape later turns', () => {
  const state = freshCombat();
  state.discardPile.push(...state.hand); // keep the whole deck in circulation
  state.hand = [makeCard('scribe-stance'), makeCard('living-index')];
  state.player.energy = 3;
  playCard(state, 0, null);
  playCard(state, 0, null);
  assert.equal(state.playedPowers.length, 2);
  endTurn(state);
  assert.equal(state.player.block, 3); // Scribe Stance
  assert.equal(state.hand.length, 6); // Living Index draw
});

check('Paper Avalanche deals damage equal to current Block', () => {
  const state = freshCombat();
  state.player.block = 11;
  state.hand = [makeCard('paper-avalanche')];
  const hpBefore = state.enemies[0].hp;
  playCard(state, 0, state.enemies[0].uid);
  assert.equal(state.enemies[0].hp, hpBefore - 11);
});

check('reward rolls offer three distinct cards', () => {
  const rng = mulberry32(seedFrom('REWARD'));
  for (let i = 0; i < 25; i++) {
    const ids = rollCardRewards(rng, { elite: i % 2 === 0, floor: 8 });
    assert.equal(ids.length, 3);
    assert.equal(new Set(ids).size, 3);
  }
});

check('every generated map reaches the boss from every start', () => {
  for (let s = 0; s < 30; s++) {
    const map = generateMap(mulberry32(seedFrom(`MAP-${s}`)));
    assert.equal(bossReachableFromAll(map), true, `seed MAP-${s} strands a start node`);
    assert.equal(map.nodes.boss.floor, 16);
    const types = Object.values(map.nodes).map((n) => n.type);
    assert.ok(types.filter((t) => t === 'shop').length >= 2, 'needs two shops');
    assert.ok(types.filter((t) => t === 'treasure').length >= 1, 'needs a treasure');
    assert.ok(types.filter((t) => t === 'elite').length >= 2, 'needs two elites');
  }
});

check('relic aggregation folds modifiers together', () => {
  const mods = aggregateRelics(['brass-bookmark', 'ember-quill', 'coin-purse', 'skeleton-key']);
  assert.equal(mods.startBlock, 6);
  assert.equal(mods.scorchedBonus, 1);
  assert.equal(mods.goldMult, 1.25);
  assert.equal(mods.shopDiscount, 0.8);
});

check('the same seed replays the same combat, byte for byte', () => {
  const script = (seed) => {
    const state = freshCombat(seed, ['cinder-hound', 'paper-wraith']);
    const trace = [];
    for (let turn = 0; turn < 4 && !state.over; turn++) {
      let guard = 0;
      while (!state.over && guard++ < 8) {
        const idx = state.hand.findIndex((c) => c.id !== 'smudged-page');
        if (idx === -1) break;
        const def = state.hand[idx];
        const target = state.enemies.find((e) => e.hp > 0);
        const before = state.player.energy;
        const result = playCard(state, idx, target ? target.uid : null);
        if (!result.ok) break;
        trace.push(`${def.id}:${before}->${state.player.energy}`);
      }
      if (!state.over) endTurn(state);
      trace.push(`hp=${state.player.hp}|${state.enemies.map((e) => e.hp).join(',')}`);
    }
    return trace.join(';');
  };
  assert.equal(script('DETERMINISM'), script('DETERMINISM'));
});

check('an auto-played run of battles terminates (no infinite combat)', () => {
  const rng = mulberry32(seedFrom('MARATHON'));
  let deck = starterDeck();
  let hp = 75;
  for (let floor = 1; floor <= 10 && hp > 0; floor++) {
    const state = createCombat({
      deck, hp, maxHp: 75, relicIds: [], encounter: floor > 5 ? ['blot-golem'] : ['ink-imp'], rng,
    });
    let turns = 0;
    while (!state.over && turns++ < 60) {
      let guard = 0;
      while (!state.over && guard++ < 10) {
        const playable = state.hand.findIndex((c) => {
          const cost = CARD_DB[c.id].cost;
          return !CARD_DB[c.id].unplayable && state.player.energy >= cost;
        });
        if (playable === -1) break;
        const target = state.enemies.find((e) => e.hp > 0);
        if (!playCard(state, playable, target ? target.uid : null).ok) break;
      }
      if (!state.over) endTurn(state);
    }
    assert.ok(state.over, `floor ${floor} combat never ended`);
    hp = state.player.hp;
    if (state.result === 'victory') {
      const reward = rollCardRewards(rng, { floor });
      deck = [...deck, makeCard(reward[0])];
    }
  }
});

console.log(`\nAll ${passed} checks passed.`);
