// simulate.mjs — balance check: a greedy bot plays full runs in Node.
// It blocks against shown intents, focuses fire, takes rewards and rests
// when hurt. If this bot cannot win sometimes, the game is too hard.
// Run: node dev/simulate.mjs [runs]
import { mulberry32, pick, randInt, seedFrom } from '../game/src/rng.js';
import { cardDef, makeCard, rollCardRewards, starterDeck, upgradableCards } from '../game/src/cards.js';
import { buildEncounter, modifiedAttack } from '../game/src/enemies.js';
import { availableNodes, generateMap } from '../game/src/map.js';
import { POTION_DB, aggregateRelics, unownedRelics } from '../game/src/relics.js';
import { createCombat, endTurn, playCard, usePotion } from '../game/src/combat.js';

/** Incoming damage next enemy turn, from shown intents. */
function incomingDamage(state) {
  let total = 0;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || !enemy.intent || enemy.intent.kind !== 'attack') continue;
    let perHit = modifiedAttack(enemy.intent.dmg, enemy);
    if (state.player.statuses.exposed > 0) perHit = Math.floor(perHit * 1.5);
    total += perHit * (enemy.intent.hits || 1);
  }
  return total;
}

function effectAmount(def, kind) {
  return def.effects.filter((e) => e.kind === kind).reduce((sum, e) => sum + (e.amount || 0) * (e.hits || 1), 0);
}

/** One greedy combat: draw/energy first, block the intent, focus fire. */
function botCombat(state, run) {
  let guard = 0;
  while (!state.over && guard++ < 400) {
    // Drink a healing potion when desperate.
    if (state.player.hp <= 18) {
      const idx = run.potions.indexOf('healing-draught');
      if (idx !== -1) {
        usePotion(state, POTION_DB['healing-draught'], null);
        run.potions.splice(idx, 1);
        continue;
      }
    }
    // Guard Tonic when a big hit is coming and Block will not cover it.
    if (incomingDamage(state) - state.player.block >= 12) {
      const idx = run.potions.indexOf('guard-tonic');
      if (idx !== -1) {
        usePotion(state, POTION_DB['guard-tonic'], null);
        run.potions.splice(idx, 1);
        continue;
      }
    }
    // Ember Flask to finish a wounded enemy.
    const flaskTarget = state.enemies.find((e) => e.hp > 0 && e.hp <= 12);
    if (flaskTarget) {
      const idx = run.potions.indexOf('ember-flask');
      if (idx !== -1) {
        usePotion(state, POTION_DB['ember-flask'], flaskTarget.uid);
        run.potions.splice(idx, 1);
        continue;
      }
    }
    const playable = state.hand
      .map((card, i) => ({ card, i, def: cardDef(card) }))
      .filter(({ def }) => !def.unplayable && state.player.energy >= def.cost);
    if (playable.length === 0) {
      endTurn(state);
      continue;
    }
    const incoming = incomingDamage(state);
    const needsBlock = state.player.block < incoming;
    const drawCard = playable.find(({ def }) => effectAmount(def, 'draw') > 0 || effectAmount(def, 'energy') > 0);
    const blockCard = playable
      .filter(({ def }) => effectAmount(def, 'block') > 0)
      .sort((a, b) => effectAmount(b.def, 'block') - effectAmount(a.def, 'block'))[0];
    const powerCard = playable.find(({ def }) => def.type === 'power');
    const attacks = playable
      .filter(({ def }) => def.type === 'attack')
      .sort((a, b) => effectAmount(b.def, 'damage') - effectAmount(a.def, 'damage'));
    const statusCard = playable.find(({ def }) => effectAmount(def, 'scorched') > 0 || effectAmount(def, 'exposed') > 0 || effectAmount(def, 'might') > 0);
    let choice = null;
    if (needsBlock && blockCard && incoming - state.player.block >= 5) choice = blockCard;
    else if (drawCard) choice = drawCard;
    else if (powerCard && state.turn <= 3) choice = powerCard;
    else if (attacks.length) choice = attacks[0];
    else if (statusCard) choice = statusCard;
    else if (blockCard) choice = blockCard;
    else choice = playable[0];
    let targetUid = null;
    if (choice.def.target === 'enemy') {
      const alive = state.enemies.filter((e) => e.hp > 0);
      const scorched = alive.filter((e) => e.statuses.scorched > 0);
      const pool = choice.def.id === 'fan-the-flames' && scorched.length ? scorched : alive;
      targetUid = pool.sort((a, b) => a.hp - b.hp)[0].uid;
    }
    const result = playCard(state, choice.i, targetUid);
    if (!result.ok) endTurn(state);
  }
  return state;
}

/** Rough card value for reward picks: rarity, then damage/block per energy. */
function cardValue(card) {
  const def = cardDef(card);
  const rarityScore = { rare: 30, uncommon: 18, common: 8, starter: 0, curse: -50 }[def.rarity] || 0;
  const output = effectAmount(def, 'damage') + effectAmount(def, 'block') * 0.9
    + effectAmount(def, 'draw') * 4 + effectAmount(def, 'scorched') * 2 + effectAmount(def, 'might') * 5;
  return rarityScore + output / Math.max(1, def.cost) + (def.type === 'power' ? 9 : 0);
}

function botRun(seedLabel) {
  const rng = mulberry32(seedFrom(seedLabel));
  const run = {
    rng, hp: 75, maxHp: 75, gold: 60,
    deck: starterDeck(), relics: [], potions: ['healing-draught'],
    map: generateMap(rng), currentNodeId: null, floor: 0,
  };
  let available = availableNodes(run.map, null);
  while (true) {
    // Choose a node: rest when hurt, elites when healthy and past floor 6.
    const byType = (t) => available.find((n) => n.type === t);
    let node = null;
    if (run.hp < run.maxHp * 0.45 && byType('rest')) node = byType('rest');
    else if (byType('treasure')) node = byType('treasure');
    else if (run.hp > run.maxHp * 0.6 && run.floor >= 6 && byType('elite')) node = byType('elite');
    else if (byType('shop') && run.gold >= 120) node = byType('shop');
    else node = byType('battle') || available[0];
    node.visited = true;
    run.currentNodeId = node.id;
    run.floor = node.floor;
    available = node.edges.map((id) => run.map.nodes[id]);

    if (node.type === 'rest') {
      if (run.hp < run.maxHp * 0.65) run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
      else {
        const pool = upgradableCards(run.deck);
        if (pool.length) pool.sort((a, b) => cardValue(b) - cardValue(a))[0].upgraded = true;
      }
      continue;
    }
    if (node.type === 'treasure') {
      const pool = unownedRelics(run.relics);
      if (pool.length) run.relics.push(pick(rng, pool));
      continue;
    }
    if (node.type === 'shop') {
      const relicPool = unownedRelics(run.relics);
      if (relicPool.length && run.gold >= 130) {
        run.relics.push(pick(rng, relicPool));
        run.gold -= 115;
      } else {
        const offers = rollCardRewards(rng, { floor: run.floor }).map((id) => makeCard(id));
        offers.sort((a, b) => cardValue(b) - cardValue(a));
        if (run.gold >= 75 && cardValue(offers[0]) > 14) {
          run.deck.push(offers[0]);
          run.gold -= 75;
        }
      }
      if (run.potions.length < 3 && run.gold >= 50) {
        run.potions.push('healing-draught');
        run.gold -= 50;
      }
      continue;
    }
    if (node.type === 'event') {
      if (run.hp < run.maxHp * 0.5) run.hp = Math.min(run.maxHp, run.hp + 12);
      else run.gold += 25;
      continue;
    }
    // battle / elite / boss
    const encounter = buildEncounter(rng, node.type, run.floor);
    const state = createCombat({
      deck: run.deck, hp: run.hp, maxHp: run.maxHp, relicIds: run.relics, encounter, rng,
    });
    botCombat(state, run);
    run.hp = state.player.hp;
    if (state.reviveUsed) run.relics = run.relics.filter((id) => id !== 'phoenix-feather');
    if (state.result !== 'victory') return { won: false, floor: run.floor, hp: run.hp };
    if (node.type === 'boss') return { won: true, floor: 16, hp: run.hp };
    const mods = aggregateRelics(run.relics);
    run.gold += Math.floor((node.type === 'elite' ? randInt(rng, 25, 40) : randInt(rng, 12, 22)) * mods.goldMult);
    run.hp = Math.min(run.maxHp, run.hp + mods.healAfterCombat);
    if (run.potions.length < 3 && rng() < 0.35) run.potions.push(pick(rng, Object.keys(POTION_DB)));
    if (node.type === 'elite') {
      const pool = unownedRelics(run.relics);
      if (pool.length) run.relics.push(pick(rng, pool));
    }
    const offers = rollCardRewards(rng, { elite: node.type === 'elite', floor: run.floor }).map((id) => makeCard(id));
    offers.sort((a, b) => cardValue(b) - cardValue(a));
    if (cardValue(offers[0]) > 10) run.deck.push(offers[0]);
  }
}

const runs = Number(process.argv[2] || 40);
let wins = 0;
const deathFloors = [];
for (let i = 0; i < runs; i++) {
  const result = botRun(`SIM-${i + 1}`);
  if (result.won) wins++;
  else deathFloors.push(result.floor);
}
deathFloors.sort((a, b) => a - b);
const medianDeath = deathFloors.length ? deathFloors[Math.floor(deathFloors.length / 2)] : 16;
console.log(`runs: ${runs}, wins: ${wins} (${Math.round((wins / runs) * 100)}%), median death floor: ${medianDeath}`);
console.log(`death floors: ${deathFloors.join(', ') || 'none'}`);
