// combat.js — the turn-based battle engine of Ember Archive.
// Pure game logic with no DOM access: it mutates a combat state and reports
// everything that happened as events. The renderer replays those events as
// floating numbers and flashes; the Node test suite asserts on the same API.
//
// Turn shape: the player spends Energy on cards from a five-card hand, then
// ends the turn. Enemies act on the intents they showed during the player's
// turn, then pick fresh intents. Block absorbs damage and expires at the
// start of its owner's next turn. Scorched burns at the start of a turn and
// fades by one; Exposed (+50% damage taken) and Dimmed (-25% damage dealt)
// fade at the end of their owner's turn; Might is permanent.

import { cardDef, makeCard } from './cards.js';
import { ENEMY_DB, chooseIntent, modifiedAttack, moveKey } from './enemies.js';
import { aggregateRelics } from './relics.js';
import { randInt, shuffle } from './rng.js';

export const BASE_ENERGY = 3;
export const BASE_DRAW = 5;
export const MAX_HAND = 10;

function freshStatuses() {
  return { scorched: 0, exposed: 0, dimmed: 0, might: 0 };
}

let nextEnemyUid = 1;

function makeEnemy(rng, defId) {
  const def = ENEMY_DB[defId];
  const hp = randInt(rng, def.hp[0], def.hp[1]);
  return {
    uid: nextEnemyUid++,
    defId,
    name: def.name,
    art: def.art,
    hp,
    maxHp: hp,
    block: 0,
    statuses: freshStatuses(),
    intent: null,
    moveHistory: [],
    enraged: false,
  };
}

/** A plain-data copy of the state the renderer can draw (the rng stays out). */
export function snapshotState(state) {
  return {
    turn: state.turn,
    over: state.over,
    result: state.result,
    player: {
      hp: state.player.hp,
      maxHp: state.player.maxHp,
      block: state.player.block,
      energy: state.player.energy,
      maxEnergy: state.player.maxEnergy,
      statuses: { ...state.player.statuses },
      powers: { ...state.player.powers },
    },
    enemies: state.enemies.map((e) => ({
      uid: e.uid, defId: e.defId, name: e.name, art: e.art,
      hp: e.hp, maxHp: e.maxHp, block: e.block,
      statuses: { ...e.statuses },
      intent: e.intent ? { ...e.intent } : null,
    })),
    hand: state.hand.map((c) => ({ ...c })),
    drawCount: state.drawPile.length,
    discardCount: state.discardPile.length,
    exhaustCount: state.exhaustPile.length,
    playedPowers: state.playedPowers.map((c) => ({ ...c })),
    cardsPlayedThisTurn: state.cardsPlayedThisTurn,
  };
}

/**
 * Start a battle. `deck` is copied and shuffled; `encounter` lists enemy ids.
 * Returns the state with the opening hand already drawn.
 */
export function createCombat({ deck, hp, maxHp, relicIds = [], encounter, rng }) {
  const mods = aggregateRelics(relicIds);
  const state = {
    rng,
    mods,
    turn: 0,
    over: false,
    result: null,
    player: {
      hp, maxHp, block: mods.startBlock,
      energy: BASE_ENERGY, maxEnergy: BASE_ENERGY,
      statuses: freshStatuses(), powers: {},
    },
    enemies: encounter.map((id) => makeEnemy(rng, id)),
    drawPile: shuffle(rng, deck.map((c) => ({ ...c }))),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    playedPowers: [],
    cardsPlayedThisTurn: 0,
    firstAttackUsed: false,
    reviveUsed: false,
  };
  for (const enemy of state.enemies) {
    enemy.intent = chooseIntent(rng, enemy, state.enemies.length);
  }
  startPlayerTurn(state, () => {}, { first: true });
  return state;
}

/** Emit an event and hand the listener a renderable snapshot of this moment. */
function emit(state, onEvent, event) {
  if (onEvent) onEvent(event, snapshotState(state));
}

/** Draw `count` cards, reshuffling the discard pile when the draw pile runs out. */
export function drawCards(state, count, onEvent = () => {}) {
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= MAX_HAND) return;
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) return;
      state.drawPile = shuffle(state.rng, state.discardPile);
      state.discardPile = [];
      emit(state, onEvent, { type: 'reshuffle' });
    }
    const card = state.drawPile.pop();
    state.hand.push(card);
    emit(state, onEvent, { type: 'draw', cardId: card.id });
  }
}

/** Damage after the attacker's Might and Dimmed, before the target's Exposed. */
function playerDamage(state, base) {
  let dmg = base + state.player.statuses.might;
  if (state.player.statuses.dimmed > 0) dmg = Math.floor(dmg * 0.75);
  return Math.max(0, dmg);
}

/** Deal damage to an enemy through its Block; returns HP actually lost. */
function damageEnemy(state, enemy, rawAmount, onEvent, source = 'card') {
  if (enemy.hp <= 0) return 0;
  let amount = rawAmount;
  if (enemy.statuses.exposed > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const lost = amount - blocked;
  enemy.hp = Math.max(0, enemy.hp - lost);
  emit(state, onEvent, { type: 'damage', targetUid: enemy.uid, amount: lost, blocked, source });
  if (enemy.hp <= 0) emit(state, onEvent, { type: 'death', targetUid: enemy.uid, name: enemy.name });
  return lost;
}

/** Deal damage to the player through Block; returns HP actually lost. */
function damagePlayer(state, rawAmount, onEvent, source = 'enemy') {
  let amount = rawAmount;
  if (state.player.statuses.exposed > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(state.player.block, amount);
  state.player.block -= blocked;
  const lost = amount - blocked;
  state.player.hp = Math.max(0, state.player.hp - lost);
  emit(state, onEvent, { type: 'damage', targetUid: 'player', amount: lost, blocked, source });
  return lost;
}

/** Scorched burn at the start of a turn: ignores Block, then fades by one. */
function tickScorched(state, target, onEvent) {
  const stacks = target.statuses.scorched;
  if (stacks <= 0) return;
  target.statuses.scorched = stacks - 1;
  if (target === state.player) {
    state.player.hp = Math.max(0, state.player.hp - stacks);
    emit(state, onEvent, { type: 'scorch', targetUid: 'player', amount: stacks });
  } else {
    target.hp = Math.max(0, target.hp - stacks);
    emit(state, onEvent, { type: 'scorch', targetUid: target.uid, amount: stacks });
    if (target.hp <= 0) emit(state, onEvent, { type: 'death', targetUid: target.uid, name: target.name });
  }
}

/** End the battle when a side is wiped out; the Phoenix Feather may intervene. */
function checkCombatEnd(state, onEvent) {
  if (state.over) return true;
  if (state.enemies.every((e) => e.hp <= 0)) {
    state.over = true;
    state.result = 'victory';
    emit(state, onEvent, { type: 'victory' });
    return true;
  }
  if (state.player.hp <= 0) {
    if (state.mods.revive && !state.reviveUsed) {
      state.reviveUsed = true;
      state.player.hp = Math.floor(state.player.maxHp / 2);
      emit(state, onEvent, { type: 'revive', amount: state.player.hp });
      return false;
    }
    state.over = true;
    state.result = 'defeat';
    emit(state, onEvent, { type: 'defeat' });
    return true;
  }
  return false;
}

function livingEnemies(state) {
  return state.enemies.filter((e) => e.hp > 0);
}

/** Extra Scorched from the Ember Quill relic and the Ember Heart power. */
function scorchedBonus(state) {
  return state.mods.scorchedBonus + (state.player.powers['ember-heart'] || 0);
}

/** Apply one card effect. Returns false when the battle ended mid-effect. */
function applyEffect(state, effect, card, target, onEvent) {
  const targets = effect.all ? livingEnemies(state) : target ? [target] : [];
  switch (effect.kind) {
    case 'damage': {
      let base = effect.fromBlock ? state.player.block + (effect.amount || 0) : effect.amount || 0;
      if (effect.perCardPlayed) base += effect.perCardPlayed * state.cardsPlayedThisTurn;
      const hits = effect.hits || 1;
      for (const enemy of targets) {
        for (let h = 0; h < hits; h++) {
          if (enemy.hp <= 0) break;
          let amount = base;
          if (effect.bonusVsScorched && enemy.statuses.scorched > 0) amount += effect.bonusVsScorched;
          amount = playerDamage(state, amount);
          if (card && cardDef(card).type === 'attack' && !state.firstAttackUsed && state.mods.firstAttackBonus > 0) {
            amount += state.mods.firstAttackBonus;
            state.firstAttackUsed = true;
          }
          damageEnemy(state, enemy, amount, onEvent);
          if (checkCombatEnd(state, onEvent)) return false;
        }
      }
      return true;
    }
    case 'block':
      state.player.block += effect.amount;
      emit(state, onEvent, { type: 'blockGain', targetUid: 'player', amount: effect.amount });
      return true;
    case 'draw':
      drawCards(state, effect.amount, onEvent);
      return true;
    case 'energy':
      state.player.energy += effect.amount;
      emit(state, onEvent, { type: 'energy', amount: effect.amount });
      return true;
    case 'scorched':
      for (const enemy of targets) {
        enemy.statuses.scorched += effect.amount + scorchedBonus(state);
        emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'scorched', amount: enemy.statuses.scorched });
      }
      return true;
    case 'exposed':
      for (const enemy of targets) {
        enemy.statuses.exposed += effect.amount;
        emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'exposed', amount: enemy.statuses.exposed });
      }
      return true;
    case 'dimmed':
      for (const enemy of targets) {
        enemy.statuses.dimmed += effect.amount;
        emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'dimmed', amount: enemy.statuses.dimmed });
      }
      return true;
    case 'might':
      state.player.statuses.might += effect.amount;
      emit(state, onEvent, { type: 'status', targetUid: 'player', status: 'might', amount: state.player.statuses.might });
      return true;
    case 'heal': {
      const healed = Math.min(effect.amount, state.player.maxHp - state.player.hp);
      state.player.hp += healed;
      emit(state, onEvent, { type: 'heal', targetUid: 'player', amount: healed });
      return true;
    }
    case 'doubleScorched':
      for (const enemy of targets) {
        enemy.statuses.scorched *= 2;
        emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'scorched', amount: enemy.statuses.scorched });
      }
      return true;
    case 'exhaustRandom': {
      const candidates = state.hand.filter((c) => c !== card);
      if (candidates.length > 0) {
        const victim = candidates[Math.floor(state.rng() * candidates.length)];
        state.hand = state.hand.filter((c) => c !== victim);
        state.exhaustPile.push(victim);
        emit(state, onEvent, { type: 'exhaust', cardId: victim.id });
      }
      if (effect.energy) {
        state.player.energy += effect.energy;
        emit(state, onEvent, { type: 'energy', amount: effect.energy });
      }
      if (effect.draw) drawCards(state, effect.draw, onEvent);
      return true;
    }
    case 'power':
      state.player.powers[effect.power] = (state.player.powers[effect.power] || 0) + effect.amount;
      emit(state, onEvent, { type: 'power', power: effect.power, amount: state.player.powers[effect.power] });
      return true;
    default:
      return true;
  }
}

/**
 * Play the card at `handIndex`, optionally at enemy `targetUid`.
 * Returns {ok:true} or {ok:false, reason} without touching the state.
 */
export function playCard(state, handIndex, targetUid = null, onEvent = () => {}) {
  if (state.over) return { ok: false, reason: 'over' };
  const card = state.hand[handIndex];
  if (!card) return { ok: false, reason: 'no-card' };
  const def = cardDef(card);
  if (def.unplayable) return { ok: false, reason: 'unplayable' };
  if (state.player.energy < def.cost) return { ok: false, reason: 'energy' };
  let target = null;
  if (def.target === 'enemy') {
    target = state.enemies.find((e) => e.uid === targetUid && e.hp > 0) || null;
    if (!target) return { ok: false, reason: 'target' };
  }
  state.player.energy -= def.cost;
  state.hand.splice(handIndex, 1);
  emit(state, onEvent, { type: 'cardPlayed', cardId: card.id, targetUid });
  let alive = true;
  for (const effect of def.effects) {
    alive = applyEffect(state, effect, card, target, onEvent);
    if (!alive) break;
  }
  state.cardsPlayedThisTurn++;
  if (def.type === 'power') state.playedPowers.push(card);
  else if (def.exhaust) state.exhaustPile.push(card);
  else state.discardPile.push(card);
  emit(state, onEvent, { type: 'cardResolved', cardId: card.id });
  return { ok: true };
}

/** Drink a potion (the run layer removes it from the belt on success). */
export function usePotion(state, potionDef, targetUid = null, onEvent = () => {}) {
  if (state.over) return { ok: false, reason: 'over' };
  let target = null;
  if (potionDef.target === 'enemy') {
    target = state.enemies.find((e) => e.uid === targetUid && e.hp > 0) || null;
    if (!target) return { ok: false, reason: 'target' };
  }
  emit(state, onEvent, { type: 'potion', name: potionDef.name });
  applyEffect(state, potionDef.effect, null, target, onEvent);
  checkCombatEnd(state, onEvent);
  return { ok: true };
}

/** Begin the player's turn: expire Block, burn Scorched, refill Energy, draw. */
export function startPlayerTurn(state, onEvent = () => {}, { first = false } = {}) {
  state.turn++;
  state.cardsPlayedThisTurn = 0;
  if (!first) state.player.block = 0;
  tickScorched(state, state.player, onEvent);
  if (checkCombatEnd(state, onEvent)) return;
  const stance = state.player.powers['scribe-stance'] || 0;
  if (stance > 0) {
    state.player.block += stance;
    emit(state, onEvent, { type: 'blockGain', targetUid: 'player', amount: stance });
  }
  state.player.energy = state.player.maxEnergy + (state.player.powers['eternal-flame'] || 0);
  if (first) state.player.energy += state.mods.firstTurnEnergy;
  const drawCount = BASE_DRAW + (state.player.powers['living-index'] || 0) + (first ? state.mods.firstTurnDraw : 0);
  emit(state, onEvent, { type: 'turn', turn: state.turn });
  drawCards(state, drawCount, onEvent);
}

/** One enemy carries out the intent it showed, then chooses the next. */
function enemyActs(state, enemy, onEvent) {
  enemy.block = 0;
  tickScorched(state, enemy, onEvent);
  if (checkCombatEnd(state, onEvent)) return;
  if (enemy.hp <= 0) return;
  const move = enemy.intent;
  emit(state, onEvent, { type: 'enemyMove', targetUid: enemy.uid, move: move ? { ...move } : null });
  if (move) {
    switch (move.kind) {
      case 'attack': {
        const hits = move.hits || 1;
        for (let h = 0; h < hits; h++) {
          damagePlayer(state, modifiedAttack(move.dmg, enemy), onEvent);
          if (checkCombatEnd(state, onEvent)) return;
        }
        if (move.scorched) {
          state.player.statuses.scorched += move.scorched;
          emit(state, onEvent, { type: 'status', targetUid: 'player', status: 'scorched', amount: state.player.statuses.scorched });
        }
        break;
      }
      case 'defend':
        enemy.block += move.block || 0;
        emit(state, onEvent, { type: 'blockGain', targetUid: enemy.uid, amount: move.block || 0 });
        if (move.might) {
          enemy.statuses.might += move.might;
          emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'might', amount: enemy.statuses.might });
        }
        break;
      case 'buff':
        enemy.statuses.might += move.might || 0;
        emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'might', amount: enemy.statuses.might });
        break;
      case 'hex':
        if (move.dimmed) {
          state.player.statuses.dimmed += move.dimmed;
          emit(state, onEvent, { type: 'status', targetUid: 'player', status: 'dimmed', amount: state.player.statuses.dimmed });
        }
        if (move.exposed) {
          state.player.statuses.exposed += move.exposed;
          emit(state, onEvent, { type: 'status', targetUid: 'player', status: 'exposed', amount: state.player.statuses.exposed });
        }
        if (move.scorched) {
          state.player.statuses.scorched += move.scorched;
          emit(state, onEvent, { type: 'status', targetUid: 'player', status: 'scorched', amount: state.player.statuses.scorched });
        }
        break;
      case 'summon': {
        const ally = makeEnemy(state.rng, move.summon);
        ally.intent = chooseIntent(state.rng, ally, state.enemies.length + 1);
        state.enemies.push(ally);
        emit(state, onEvent, { type: 'summon', targetUid: ally.uid, name: ally.name });
        break;
      }
      default:
        break;
    }
    enemy.moveHistory.push(moveKey(move));
  }
  if (enemy.statuses.exposed > 0) enemy.statuses.exposed--;
  if (enemy.statuses.dimmed > 0) enemy.statuses.dimmed--;
  const def = ENEMY_DB[enemy.defId];
  if (def.boss && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
    enemy.enraged = true;
    emit(state, onEvent, { type: 'enrage', targetUid: enemy.uid });
  }
  enemy.intent = chooseIntent(state.rng, enemy, livingEnemies(state).length);
  emit(state, onEvent, { type: 'intent', targetUid: enemy.uid });
}

/**
 * End the player's turn: Slow Burn smoulders, the hand is discarded, every
 * enemy acts on its shown intent, and a fresh player turn begins.
 */
export function endTurn(state, onEvent = () => {}) {
  if (state.over) return;
  const slowBurn = state.player.powers['slow-burn'] || 0;
  if (slowBurn > 0) {
    for (const enemy of livingEnemies(state)) {
      enemy.statuses.scorched += slowBurn + scorchedBonus(state);
      emit(state, onEvent, { type: 'status', targetUid: enemy.uid, status: 'scorched', amount: enemy.statuses.scorched });
    }
  }
  if (state.player.statuses.exposed > 0) state.player.statuses.exposed--;
  if (state.player.statuses.dimmed > 0) state.player.statuses.dimmed--;
  state.discardPile.push(...state.hand);
  state.hand = [];
  emit(state, onEvent, { type: 'discardHand' });
  for (const enemy of [...state.enemies]) {
    if (state.over) return;
    if (enemy.hp > 0) enemyActs(state, enemy, onEvent);
  }
  if (!state.over) startPlayerTurn(state, onEvent);
}

/** Add a curse card to the discard pile (events and hexes use this). */
export function addCurseToDiscard(state, onEvent = () => {}) {
  state.discardPile.push(makeCard('smudged-page'));
  emit(state, onEvent, { type: 'curse' });
}
