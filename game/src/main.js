// main.js — Ember Archive's game flow: run state, screen routing, input,
// combat animation playback and the ?shot=1..4 screenshot staging.
// The rules live in combat.js/cards.js/enemies.js/map.js; the markup lives
// in render.js. This module wires them together and owns the run.

import { mulberry32, pick, randInt, sampleDistinct, seedFrom } from './rng.js';
import {
  cardDef, cardPrice, makeCard, rollCardRewards, starterDeck, upgradableCards,
} from './cards.js';
import { buildEncounter } from './enemies.js';
import { availableNodes, generateMap } from './map.js';
import { POTION_DB, RELIC_DB, aggregateRelics, shopPrice, unownedRelics } from './relics.js';
import {
  createCombat, endTurn, playCard, snapshotState, usePotion,
} from './combat.js';
import { SoundBank } from './audio.js';
import {
  cardPickerHTML, combatHTML, deckOverlayHTML, endHTML, esc, eventHTML,
  helpOverlayHTML, mapHTML, restHTML, rewardHTML, shopHTML, titleHTML,
  topBarHTML, treasureHTML,
} from './render.js';

const app = document.getElementById('app');
const stage = document.getElementById('stage');
const floaterLayer = document.getElementById('floaters');
const sound = new SoundBank();

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');

const ui = {
  screen: 'title',
  overlay: null,
  muted: false,
  busy: false,
  selectedIndex: null,
  targeting: null, // {kind:'card'|'potion', index}
  targetUid: null,
  potionIndex: null,
  seedLabel: params.get('seed') || 'EMBER-1',
  runCount: 0,
};

let run = null;
let combat = null;
let snap = null;
let combatNodeType = 'battle';
let reward = null;
let shop = null;
let eventState = null;
let treasureRelic = null;
let picker = null;
let endVictory = false;

// ---- Run lifecycle -----------------------------------------------------------

/** Start a fresh run from a seed label: same seed, same library. */
function newRun(seedLabel) {
  const label = (seedLabel || 'EMBER-1').trim() || 'EMBER-1';
  ui.seedLabel = label;
  const rng = mulberry32(seedFrom(label));
  run = {
    seedLabel: label,
    rng,
    hp: 75,
    maxHp: 75,
    gold: 60,
    deck: starterDeck(),
    relics: [],
    potions: ['healing-draught'],
    map: generateMap(rng),
    currentNodeId: null,
    floor: 0,
    availableIds: [],
    stats: { battlesWon: 0, elitesWon: 0, turns: 0 },
  };
  run.availableIds = availableNodes(run.map, null).map((n) => n.id);
  combat = null;
  snap = null;
  ui.screen = 'map';
  ui.overlay = null;
  resetSelection();
  render();
}

/** Add a relic, applying one-time pickup effects such as Iron Binding. */
function addRelic(relicId) {
  if (!relicId || run.relics.includes(relicId)) return;
  run.relics.push(relicId);
  const mods = RELIC_DB[relicId].mods;
  if (mods.maxHpOnPickup) {
    run.maxHp += mods.maxHpOnPickup;
    run.hp += mods.maxHpOnPickup;
  }
}

/** Travel to a map node and open whatever room waits there. */
function travelTo(nodeId) {
  const node = run.map.nodes[nodeId];
  if (!node || !run.availableIds.includes(nodeId)) return;
  node.visited = true;
  run.currentNodeId = nodeId;
  run.floor = node.floor;
  run.availableIds = node.edges.slice();
  sound.click();
  switch (node.type) {
    case 'battle':
    case 'elite':
    case 'boss':
      startCombat(node.type);
      break;
    case 'rest':
      ui.screen = 'rest';
      render();
      break;
    case 'shop':
      shop = buildShop();
      ui.screen = 'shop';
      render();
      break;
    case 'event':
      eventState = buildEvent();
      ui.screen = 'event';
      render();
      break;
    case 'treasure': {
      const pool = unownedRelics(run.relics);
      if (pool.length === 0) {
        run.gold += 100;
        ui.screen = 'map';
      } else {
        treasureRelic = pick(run.rng, pool);
        ui.screen = 'treasure';
      }
      render();
      break;
    }
    default:
      ui.screen = 'map';
      render();
  }
}

// ---- Combat flow ---------------------------------------------------------------

/** Open a battle for the current node. */
function startCombat(nodeType) {
  combatNodeType = nodeType;
  const encounter = buildEncounter(run.rng, nodeType, run.floor);
  combat = createCombat({
    deck: run.deck,
    hp: run.hp,
    maxHp: run.maxHp,
    relicIds: run.relics,
    encounter,
    rng: run.rng,
  });
  snap = snapshotState(combat);
  resetSelection();
  ui.screen = 'combat';
  render();
}

function resetSelection() {
  ui.selectedIndex = null;
  ui.targeting = null;
  ui.targetUid = null;
  ui.potionIndex = null;
}

/** Living enemy uids in display order, for keyboard targeting. */
function livingEnemyUids() {
  return snap ? snap.enemies.filter((e) => e.hp > 0).map((e) => e.uid) : [];
}

/** Collect combat events with snapshots so they can be replayed as animation. */
function collectFrames(action) {
  const frames = [];
  const result = action((event, snapshot) => frames.push({ event, snapshot }));
  return { result, frames };
}

/** Play a card from the hand, entering target mode first when it needs one. */
function attemptPlayCard(index) {
  if (ui.busy || !combat || combat.over) return;
  const card = combat.hand[index];
  if (!card) return;
  const def = cardDef(card);
  if (def.unplayable || combat.player.energy < def.cost) {
    sound.click();
    return;
  }
  if (def.target === 'enemy' && !(ui.targeting && ui.targeting.kind === 'card' && ui.targeting.index === index)) {
    ui.targeting = { kind: 'card', index };
    ui.selectedIndex = index;
    ui.targetUid = livingEnemyUids()[0] ?? null;
    sound.click();
    render();
    return;
  }
  const targetUid = def.target === 'enemy' ? ui.targetUid : null;
  const { result, frames } = collectFrames((onEvent) => playCard(combat, index, targetUid, onEvent));
  if (!result.ok) return;
  resetSelection();
  playFrames(frames, afterCombatAction);
}

/** Confirm the highlighted enemy as the target of the pending card or potion. */
function confirmTarget(uid) {
  if (!ui.targeting) return;
  if (ui.targeting.kind === 'card') {
    ui.targetUid = uid;
    attemptPlayCard(ui.targeting.index);
  } else {
    usePotionAt(ui.targeting.index, uid);
  }
}

/** Drink the potion at `index`, entering target mode first when it needs one. */
function attemptPotion(index) {
  if (ui.busy || !combat || combat.over) return;
  const potionId = run.potions[index];
  if (!potionId) return;
  const def = POTION_DB[potionId];
  if (def.target === 'enemy') {
    ui.targeting = { kind: 'potion', index };
    ui.potionIndex = index;
    ui.targetUid = livingEnemyUids()[0] ?? null;
    sound.click();
    render();
    return;
  }
  usePotionAt(index, null);
}

function usePotionAt(index, targetUid) {
  const potionId = run.potions[index];
  if (!potionId) return;
  const { result, frames } = collectFrames((onEvent) => usePotion(combat, POTION_DB[potionId], targetUid, onEvent));
  if (!result.ok) return;
  run.potions.splice(index, 1);
  resetSelection();
  playFrames(frames, afterCombatAction);
}

/** End the player's turn and let the enemies act on their intents. */
function attemptEndTurn() {
  if (ui.busy || !combat || combat.over) return;
  resetSelection();
  const { frames } = collectFrames((onEvent) => endTurn(combat, onEvent));
  playFrames(frames, afterCombatAction);
}

/** After any combat action: sync run HP and resolve victory or defeat. */
function afterCombatAction() {
  run.hp = combat.player.hp;
  if (!combat.over) {
    render();
    return;
  }
  run.stats.turns += combat.turn;
  if (combat.reviveUsed) {
    run.relics = run.relics.filter((id) => id !== 'phoenix-feather');
  }
  render();
  const won = combat.result === 'victory';
  setTimeout(() => {
    if (won) resolveVictory();
    else resolveDefeat();
  }, 950);
}

/** Victory: bank the spoils and offer the card reward (or the end screen). */
function resolveVictory() {
  run.stats.battlesWon++;
  if (combatNodeType === 'elite') run.stats.elitesWon++;
  if (combatNodeType === 'boss') {
    endVictory = true;
    ui.screen = 'end';
    render();
    return;
  }
  const mods = aggregateRelics(run.relics);
  const baseGold = combatNodeType === 'elite' ? randInt(run.rng, 25, 40) : randInt(run.rng, 12, 22);
  const gold = Math.floor(baseGold * mods.goldMult);
  run.gold += gold;
  let healed = 0;
  if (mods.healAfterCombat > 0) {
    healed = Math.min(mods.healAfterCombat, run.maxHp - run.hp);
    run.hp += healed;
  }
  let potion = null;
  if (run.potions.length < 3 && run.rng() < 0.35) {
    potion = pick(run.rng, Object.keys(POTION_DB));
    run.potions.push(potion);
  }
  let relic = null;
  if (combatNodeType === 'elite') {
    const pool = unownedRelics(run.relics);
    if (pool.length > 0) {
      relic = pick(run.rng, pool);
      addRelic(relic);
    }
  }
  const cards = rollCardRewards(run.rng, { elite: combatNodeType === 'elite', floor: run.floor })
    .map((id) => makeCard(id, combatNodeType === 'elite' && run.rng() < 0.3));
  reward = { gold, potion, relic, healed, elite: combatNodeType === 'elite', cards, heading: null, after: 'map' };
  ui.screen = 'reward';
  sound.coin();
  render();
}

function resolveDefeat() {
  endVictory = false;
  ui.screen = 'end';
  render();
}

// ---- Combat animation playback ---------------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** How long each event lingers on screen before the next one plays. */
function frameDelay(event) {
  switch (event.type) {
    case 'damage': return 300;
    case 'death': return 380;
    case 'scorch': return 300;
    case 'enemyMove': return 240;
    case 'cardPlayed': return 150;
    case 'draw': return 45;
    case 'victory':
    case 'defeat': return 500;
    default: return 130;
  }
}

/** Replay collected combat frames: render each snapshot, float its numbers. */
async function playFrames(frames, done) {
  ui.busy = true;
  render();
  let drewThisBatch = false;
  for (const { event, snapshot } of frames) {
    snap = snapshot;
    render();
    spawnFloater(event);
    soundForEvent(event, drewThisBatch);
    if (event.type === 'draw') drewThisBatch = true;
    markHit(event);
    await sleep(frameDelay(event));
  }
  snap = snapshotState(combat);
  ui.busy = false;
  done();
}

/** Sound cue per combat event; draw sounds only once per batch. */
function soundForEvent(event, drewThisBatch) {
  switch (event.type) {
    case 'cardPlayed': sound.cardPlay(); break;
    case 'damage':
      if (event.targetUid === 'player') sound.hurt();
      else if (event.amount >= 12) sound.bigHit();
      else if (event.amount > 0) sound.hit();
      else sound.block();
      break;
    case 'blockGain': sound.block(); break;
    case 'scorch': sound.scorch(); break;
    case 'heal': sound.heal(); break;
    case 'draw': if (!drewThisBatch) sound.draw(); break;
    case 'power': sound.power(); break;
    case 'energy': sound.coin(); break;
    case 'potion': sound.heal(); break;
    case 'victory': sound.victory(); break;
    case 'defeat': sound.defeat(); break;
    case 'turn': sound.turn(); break;
    default: break;
  }
}

/** Stage-space centre of an element, for placing floating numbers. */
function elementCentre(selector) {
  const el = stage.querySelector(selector);
  if (!el) return null;
  const stageRect = stage.getBoundingClientRect();
  const scale = stageRect.width / 1280;
  const rect = el.getBoundingClientRect();
  return {
    x: (rect.left + rect.width / 2 - stageRect.left) / scale,
    y: (rect.top + rect.height / 2 - stageRect.top) / scale,
  };
}

/** A floating number or label above the player or an enemy. */
function spawnFloater(event) {
  let text = null;
  let cls = 'floater';
  let selector = null;
  const targetSelector = (uid) => (uid === 'player' ? '[data-player-panel] .player-art' : `[data-enemy-uid="${uid}"] .enemy-art`);
  switch (event.type) {
    case 'damage':
      selector = targetSelector(event.targetUid);
      if (event.amount > 0) {
        text = `-${event.amount}`;
        cls += event.targetUid === 'player' ? ' floater-player' : '';
      } else if (event.blocked > 0) {
        text = 'Blocked';
        cls += ' floater-block';
      }
      break;
    case 'blockGain':
      selector = targetSelector(event.targetUid);
      text = `+${event.amount} Block`;
      cls += ' floater-block';
      break;
    case 'heal':
      selector = targetSelector('player');
      text = `+${event.amount} HP`;
      cls += ' floater-heal';
      break;
    case 'scorch':
      selector = targetSelector(event.targetUid);
      text = `Scorched -${event.amount}`;
      cls += ' floater-scorch';
      break;
    case 'status':
      selector = targetSelector(event.targetUid);
      text = `${event.status[0].toUpperCase()}${event.status.slice(1)} ${event.amount}`;
      cls += ' floater-status';
      break;
    case 'energy':
      selector = '.energy-orb';
      text = `+${event.amount} Energy`;
      cls += ' floater-energy';
      break;
    case 'revive':
      selector = targetSelector('player');
      text = 'Phoenix Feather!';
      cls += ' floater-heal';
      break;
    case 'enrage':
      selector = targetSelector(event.targetUid);
      text = 'ENRAGED';
      cls += ' floater-scorch';
      break;
    default:
      break;
  }
  if (!text || !selector) return;
  const centre = elementCentre(selector);
  if (!centre) return;
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  el.style.left = `${centre.x}px`;
  el.style.top = `${centre.y - 30}px`;
  floaterLayer.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

/** Shake and flash the combatant an event just struck. */
function markHit(event) {
  if (event.type !== 'damage' && event.type !== 'scorch' && event.type !== 'death') return;
  const selector = event.targetUid === 'player' ? '[data-player-panel] .player-art' : `[data-enemy-uid="${event.targetUid}"] .enemy-art`;
  const el = stage.querySelector(selector);
  if (!el) return;
  el.classList.remove('shake', 'flash');
  void el.offsetWidth;
  el.classList.add('shake', 'flash');
}

// ---- Shops, rests, events -----------------------------------------------------------

/** Stock a shop: three cards, two relics, two potions, one card removal. */
function buildShop() {
  const mods = aggregateRelics(run.relics);
  const price = (base) => shopPrice(base, mods);
  const cards = rollCardRewards(run.rng, { floor: run.floor }).map((id) => ({
    card: makeCard(id), price: price(cardPrice(id)), sold: false,
  }));
  const relics = sampleDistinct(run.rng, unownedRelics(run.relics), 2).map((id) => ({
    id, price: price(RELIC_DB[id].price), sold: false,
  }));
  const potions = sampleDistinct(run.rng, Object.keys(POTION_DB), 2).map((id) => ({
    id, price: price(POTION_DB[id].price), sold: false,
  }));
  return { cards, relics, potions, removePrice: price(75), removed: false };
}

/** Open the card picker for a shop removal or a rest-site upgrade. */
function openPicker(config) {
  picker = config;
  ui.screen = 'picker';
  render();
}

function backToMap() {
  picker = null;
  ui.screen = 'map';
  render();
}

/** The five story events, each a trade-off the player weighs. */
function buildEvent() {
  const events = [
    {
      title: 'The Burning Shelf',
      text: 'A whole shelf of first editions is curling into flame. Something brass glints in the heart of the fire — a relic, if you are quick and willing to burn for it.',
      choices: [
        { label: 'Reach into the flames', desc: 'Lose 8 HP. Gain a random relic.', apply: () => { run.hp = Math.max(1, run.hp - 8); const pool = unownedRelics(run.relics); if (pool.length) addRelic(pick(run.rng, pool)); } },
        { label: 'Salvage the cool pages', desc: 'Heal 12 HP.', apply: () => { run.hp = Math.min(run.maxHp, run.hp + 12); } },
        { label: 'Let it burn', desc: 'Gain 30 gold from the melted fittings.', apply: () => { run.gold += 30; } },
      ],
    },
    {
      title: 'Ghost in the Margins',
      text: 'A previous Archivist annotates the air beside you, eager to help — or to gossip. Its quill hovers, waiting for your answer.',
      choices: [
        { label: 'Let it annotate you', desc: 'Upgrade a random card in your deck.', apply: () => { const pool = upgradableCards(run.deck); if (pool.length) pick(run.rng, pool).upgraded = true; } },
        { label: 'Ask for its story', desc: 'Gain 45 gold. Add a Smudged Page (curse) to your deck.', apply: () => { run.gold += 45; run.deck.push(makeCard('smudged-page')); } },
        { label: 'Banish it', desc: 'Remove a card from your deck.', apply: () => openPicker({ title: 'Banish the Ghost', subtitle: 'Choose a card to remove from your deck.', cards: run.deck, onPick: (card) => { run.deck = run.deck.filter((c) => c.uid !== card.uid); backToMap(); } }) },
      ],
    },
    {
      title: 'The Inkwell Shrine',
      text: 'A black well in a stone lectern, older than the library. Readers once drank deep and wrote wonders. The ink still glistens.',
      choices: [
        { label: 'Drink deep', desc: 'Lose 6 HP. Gain a random rare card.', apply: () => { run.hp = Math.max(1, run.hp - 6); run.deck.push(makeCard(pick(run.rng, ['ashfall', 'eternal-flame', 'closing-chapter', 'falling-star-page', 'ink-flood', 'slow-burn', 'phoenix-rising']))); } },
        { label: 'Offer gold', desc: 'Pay 40 gold. Heal 20 HP.', disabled: run.gold < 40, apply: () => { run.gold -= 40; run.hp = Math.min(run.maxHp, run.hp + 20); } },
        { label: 'Walk away', desc: 'Nothing happens. The ink keeps glistening.', apply: () => {} },
      ],
    },
    {
      title: 'Collapsed Stair',
      text: 'The stair to the next floor is a spill of marble and torn bindings. Somewhere in the rubble, glass clinks — a potion, maybe, and coin.',
      choices: [
        { label: 'Climb the rubble', desc: 'Lose 5 HP. Gain a potion and 25 gold.', apply: () => { run.hp = Math.max(1, run.hp - 5); run.gold += 25; if (run.potions.length < 3) run.potions.push(pick(run.rng, Object.keys(POTION_DB))); } },
        { label: 'Take the long way', desc: 'Heal 6 HP on the quiet detour.', apply: () => { run.hp = Math.min(run.maxHp, run.hp + 6); } },
        { label: 'Search the debris', desc: 'Gain a random uncommon card.', apply: () => { run.deck.push(makeCard(pick(run.rng, ['flame-ward', 'fan-the-flames', 'paper-avalanche', 'ember-rain', 'deep-study', 'bound-volume', 'searing-brand', 'phoenix-spark']))); } },
      ],
    },
    {
      title: 'A Page Out of Place',
      text: 'One loose page lies face-up on the landing, glowing faintly at the edges. It is not from any book you shelved. It wants to be read.',
      choices: [
        { label: 'Read it aloud', desc: 'Choose 1 of 3 cards to add to your deck.', apply: () => { reward = { gold: 0, potion: null, relic: null, healed: 0, elite: false, heading: 'The Page Speaks', cards: rollCardRewards(run.rng, { floor: run.floor }).map((id) => makeCard(id)), after: 'map' }; ui.screen = 'reward'; render(); } },
        { label: 'Tear it out', desc: 'Remove a card from your deck. Gain 20 gold.', apply: () => { run.gold += 20; openPicker({ title: 'Tear It Out', subtitle: 'Choose a card to remove from your deck.', cards: run.deck, onPick: (card) => { run.deck = run.deck.filter((c) => c.uid !== card.uid); backToMap(); } }); } },
        { label: 'Leave it be', desc: 'Heal 8 HP. Some pages are best unread.', apply: () => { run.hp = Math.min(run.maxHp, run.hp + 8); } },
      ],
    },
  ];
  return pick(run.rng, events);
}

// ---- Input ---------------------------------------------------------------------------

/** Next seed label after a run ends: EMBER-1 becomes EMBER-2, and so on. */
function nextSeedLabel(label) {
  const match = /^(.*?)(\d+)$/.exec(label);
  if (match) return `${match[1]}${Number(match[2]) + 1}`;
  return `${label}-2`;
}

/** Every click in the game funnels through data-action attributes. */
function onClick(event) {
  sound.ensureContext();
  const overlayEl = event.target.closest('.overlay');
  if (overlayEl && event.target === overlayEl) {
    ui.overlay = null;
    render();
    return;
  }
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const index = el.dataset.index !== undefined ? Number(el.dataset.index) : null;
  switch (action) {
    case 'new-run': {
      const input = document.querySelector('[data-seed-input]');
      const label = ui.screen === 'title' && input ? input.value : nextSeedLabel(ui.seedLabel);
      ui.runCount++;
      newRun(label);
      break;
    }
    case 'help-open': ui.overlay = 'help'; render(); break;
    case 'deck-open': ui.overlay = 'deck'; render(); break;
    case 'overlay-close': ui.overlay = null; render(); break;
    case 'mute':
      ui.muted = !ui.muted;
      sound.setMuted(ui.muted);
      render();
      break;
    case 'map-node': travelTo(el.dataset.id); break;
    case 'play-card': attemptPlayCard(index); break;
    case 'target-enemy': confirmTarget(Number(el.dataset.uid)); break;
    case 'end-turn': attemptEndTurn(); break;
    case 'use-potion': attemptPotion(index); break;
    case 'reward-card':
      run.deck.push(reward.cards[index]);
      sound.coin();
      backToMap();
      break;
    case 'reward-skip': backToMap(); break;
    case 'shop-buy-card': {
      const item = shop.cards[index];
      if (!item.sold && run.gold >= item.price) {
        run.gold -= item.price;
        item.sold = true;
        run.deck.push(item.card);
        sound.coin();
        render();
      }
      break;
    }
    case 'shop-buy-relic': {
      const item = shop.relics[index];
      if (!item.sold && run.gold >= item.price) {
        run.gold -= item.price;
        item.sold = true;
        addRelic(item.id);
        sound.power();
        render();
      }
      break;
    }
    case 'shop-buy-potion': {
      const item = shop.potions[index];
      if (!item.sold && run.gold >= item.price && run.potions.length < 3) {
        run.gold -= item.price;
        item.sold = true;
        run.potions.push(item.id);
        sound.coin();
        render();
      }
      break;
    }
    case 'shop-remove':
      openPicker({
        title: 'Remove a Card',
        subtitle: `The vendor burns one page from your deck for ${shop.removePrice} gold.`,
        cards: run.deck,
        backTo: 'shop',
        onPick: (card) => {
          run.gold -= shop.removePrice;
          shop.removed = true;
          run.deck = run.deck.filter((c) => c.uid !== card.uid);
          picker = null;
          ui.screen = 'shop';
          render();
        },
      });
      break;
    case 'leave-shop': backToMap(); break;
    case 'picker-choose': {
      const card = picker.cards.find((c) => c.uid === index);
      if (card) picker.onPick(card);
      break;
    }
    case 'picker-back':
      if (picker && picker.backTo) {
        ui.screen = picker.backTo;
        picker = null;
        render();
      } else backToMap();
      break;
    case 'rest-heal':
      run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
      sound.heal();
      backToMap();
      break;
    case 'rest-upgrade':
      openPicker({
        title: 'Upgrade a Card',
        subtitle: 'Choose a card to upgrade to its stronger + version.',
        cards: upgradableCards(run.deck),
        backTo: 'rest',
        onPick: (card) => { card.upgraded = true; sound.power(); backToMap(); },
      });
      break;
    case 'event-choice': {
      const choice = eventState.choices[index];
      if (choice && !choice.disabled) {
        choice.apply();
        if (ui.screen === 'event') backToMap();
      }
      break;
    }
    case 'treasure-take':
      addRelic(treasureRelic);
      sound.power();
      backToMap();
      break;
    default:
      break;
  }
}

/** Keyboard play: numbers for cards, arrows + Enter for targets, E ends turn. */
function onKeydown(event) {
  if (event.target && event.target.tagName === 'INPUT') {
    if (event.key === 'Enter') {
      ui.runCount++;
      newRun(event.target.value);
    }
    return;
  }
  const key = event.key;
  if (key === 'Escape') {
    if (ui.overlay) { ui.overlay = null; render(); }
    else if (ui.targeting) { resetSelection(); render(); }
    return;
  }
  if (key === 'm' || key === 'M') {
    ui.muted = !ui.muted;
    sound.setMuted(ui.muted);
    render();
    return;
  }
  if (key === 'h' || key === 'H') {
    ui.overlay = ui.overlay === 'help' ? null : 'help';
    render();
    return;
  }
  if ((key === 'd' || key === 'D') && run) {
    ui.overlay = ui.overlay === 'deck' ? null : 'deck';
    render();
    return;
  }
  if (ui.screen !== 'combat' || ui.overlay) return;
  if (ui.targeting) {
    const uids = livingEnemyUids();
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      const step = key === 'ArrowRight' ? 1 : -1;
      const at = Math.max(0, uids.indexOf(ui.targetUid));
      ui.targetUid = uids[(at + step + uids.length) % uids.length];
      render();
      event.preventDefault();
      return;
    }
    if (key === 'Enter') {
      confirmTarget(ui.targetUid);
      return;
    }
    const n = Number(key);
    if (n >= 1 && n <= uids.length) {
      confirmTarget(uids[n - 1]);
      return;
    }
    return;
  }
  if (key === 'e' || key === 'E' || key === ' ') {
    attemptEndTurn();
    event.preventDefault();
    return;
  }
  const n = Number(key);
  if (n >= 1 && n <= 9) attemptPlayCard(n - 1);
}

// ---- Rendering ------------------------------------------------------------------------

/** Draw the current screen (plus top bar and any overlay) into #app. */
function render() {
  let html = '';
  if (run && ui.screen !== 'title') {
    html += topBarHTML(run, ui);
  }
  switch (ui.screen) {
    case 'title': html += titleHTML(ui.seedLabel); break;
    case 'map': html += mapHTML(run); break;
    case 'combat': html += combatHTML(snap, ui); break;
    case 'reward': html += rewardHTML(reward); break;
    case 'shop': html += shopHTML(shop, run); break;
    case 'picker':
      html += cardPickerHTML({
        title: picker.title,
        subtitle: picker.subtitle,
        cards: picker.cards,
        action: 'picker-choose',
        backAction: 'picker-back',
      });
      break;
    case 'rest': html += restHTML(run); break;
    case 'event': html += eventHTML(eventState); break;
    case 'treasure': html += treasureHTML(treasureRelic); break;
    case 'end': html += endHTML(run, endVictory); break;
    default: html += titleHTML(ui.seedLabel);
  }
  if (ui.overlay === 'deck' && run) html += deckOverlayHTML(run);
  if (ui.overlay === 'help') html += helpOverlayHTML();
  app.innerHTML = html;
}

// ---- Ember particles and stage scaling ---------------------------------------------------

/** Drifting embers over the library backdrop; one static frame in shot mode. */
function startEmbers(staticFrame) {
  const canvas = document.getElementById('embers');
  const ctx = canvas.getContext('2d');
  canvas.width = 1280;
  canvas.height = 720;
  const rng = mulberry32(20261212);
  const particles = Array.from({ length: 70 }, () => ({
    x: rng() * 1280,
    y: rng() * 720,
    r: 1 + rng() * 2.6,
    speed: 0.25 + rng() * 0.7,
    sway: rng() * Math.PI * 2,
    warm: rng(),
  }));
  let frame = 0;
  const draw = () => {
    ctx.clearRect(0, 0, 1280, 720);
    for (const p of particles) {
      const x = p.x + Math.sin(p.sway + frame * 0.02) * 14;
      const y = ((p.y - frame * p.speed) % 740 + 740) % 740 - 10;
      ctx.beginPath();
      ctx.arc(x, y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.warm > 0.4 ? 'rgba(245,168,60,0.75)' : 'rgba(226,96,30,0.6)';
      ctx.fill();
    }
    frame++;
  };
  if (staticFrame) {
    for (let i = 0; i < 90; i++) draw();
    return;
  }
  const loop = () => {
    draw();
    requestAnimationFrame(loop);
  };
  loop();
}

/** Scale the fixed 1280x720 stage to fit the window, keeping its aspect. */
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  const wrap = document.getElementById('stage-wrap');
  wrap.style.width = `${1280 * scale}px`;
  wrap.style.height = `${720 * scale}px`;
  stage.style.transform = `scale(${scale})`;
  stage.style.transformOrigin = 'top left';
}

// ---- Screenshot staging (?shot=1..4) -------------------------------------------------------

/** Build a mid-run state shared by the staged screenshots. */
function stagedRun() {
  newRun('EMBER-7');
  run.gold = 143;
  run.relics = ['brass-bookmark', 'ember-quill', 'glass-lens'];
  run.potions = ['healing-draught', 'ember-flask'];
  run.deck = [
    ...starterDeck(),
    makeCard('ink-lash'), makeCard('fan-the-flames'), makeCard('spark-volley'),
    makeCard('page-shield'), makeCard('ember-rain'), makeCard('scribe-stance'),
    makeCard('searing-brand'), makeCard('quick-study'),
  ];
  run.stats.battlesWon = 6;
}

/** Shot 1 (cover): mid-combat against two enemies, a Scorched synergy in hand. */
function stageShot1() {
  stagedRun();
  run.floor = 7;
  run.hp = 52;
  combatNodeType = 'battle';
  combat = createCombat({
    deck: run.deck, hp: 52, maxHp: 75, relicIds: run.relics,
    encounter: ['cinder-hound', 'paper-wraith'], rng: run.rng,
  });
  combat.turn = 3;
  combat.player.hp = 52;
  combat.player.block = 8;
  combat.player.energy = 3;
  combat.player.powers = { 'scribe-stance': 3 };
  combat.hand = [makeCard('ember-strike'), makeCard('ink-lash'), makeCard('page-shield'), makeCard('spark-volley'), makeCard('fan-the-flames')];
  combat.drawPile = run.deck.slice(0, 11).map((c) => ({ ...c }));
  combat.discardPile = run.deck.slice(11, 16).map((c) => ({ ...c }));
  combat.exhaustPile = [makeCard('kindle')];
  const [hound, wraith] = combat.enemies;
  hound.hp = 19; hound.maxHp = 27;
  hound.intent = { kind: 'attack', dmg: 7 };
  wraith.hp = 21; wraith.maxHp = 21;
  wraith.intent = { kind: 'hex', dimmed: 1 };
  wraith.statuses.scorched = 2;
  snap = snapshotState(combat);
  ui.screen = 'combat';
  render();
}

/** Shot 2: the branching map at floor 6 with a walked trail. */
function stageShot2() {
  stagedRun();
  run.hp = 58;
  run.gold = 121;
  run.stats.battlesWon = 5;
  let nodeId = run.availableIds[0];
  for (let step = 0; step < 6; step++) {
    const node = run.map.nodes[nodeId];
    node.visited = true;
    run.currentNodeId = nodeId;
    run.floor = node.floor;
    run.availableIds = node.edges.slice();
    if (step < 5) nodeId = node.edges[node.edges.length - 1];
  }
  ui.screen = 'map';
  render();
}

/** Shot 3: the card reward choice after a victory. */
function stageShot3() {
  stagedRun();
  run.floor = 8;
  run.hp = 44;
  run.gold = 96;
  run.relics = ['wax-seal', 'coin-purse'];
  reward = {
    gold: 47, potion: 'guard-tonic', relic: null, healed: 2, elite: false, heading: null,
    cards: [makeCard('ashfall'), makeCard('fan-the-flames'), makeCard('bound-volume')],
    after: 'map',
  };
  ui.screen = 'reward';
  render();
}

/** Shot 4: the boss fight, late and dangerous. */
function stageShot4() {
  stagedRun();
  run.floor = 16;
  run.hp = 23;
  run.gold = 210;
  run.relics = ['brass-bookmark', 'phoenix-feather', 'ember-quill', 'glass-lens'];
  run.potions = ['healing-draught', 'guard-tonic'];
  run.stats.battlesWon = 13;
  run.stats.elitesWon = 2;
  combatNodeType = 'boss';
  combat = createCombat({
    deck: run.deck, hp: 23, maxHp: 75, relicIds: run.relics,
    encounter: ['vellum-tyrant', 'margin-bat'], rng: run.rng,
  });
  combat.turn = 5;
  combat.player.hp = 23;
  combat.player.block = 14;
  combat.player.energy = 2;
  combat.player.statuses.might = 1;
  combat.player.powers = { 'eternal-flame': 1, 'living-index': 1, 'scribe-stance': 3 };
  combat.cardsPlayedThisTurn = 2;
  combat.hand = [
    makeCard('closing-chapter'), makeCard('falling-star-page'), makeCard('phoenix-rising'),
    makeCard('ember-strike', true), makeCard('ink-lash'),
  ];
  combat.drawPile = run.deck.slice(0, 9).map((c) => ({ ...c }));
  combat.discardPile = run.deck.slice(9, 16).map((c) => ({ ...c }));
  combat.exhaustPile = [makeCard('kindle'), makeCard('burning-index')];
  const [tyrant, bat] = combat.enemies;
  tyrant.hp = 88; tyrant.maxHp = 132;
  tyrant.intent = { kind: 'attack', dmg: 7, hits: 3 };
  tyrant.statuses.scorched = 3;
  bat.hp = 14; bat.maxHp = 17;
  bat.intent = { kind: 'attack', dmg: 3, hits: 3 };
  snap = snapshotState(combat);
  ui.screen = 'combat';
  render();
}

// ---- Boot -----------------------------------------------------------------------------------

function boot() {
  fitStage();
  window.addEventListener('resize', fitStage);
  app.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeydown);
  const shot = shotParam ? Number(shotParam) : 0;
  if (shot >= 1 && shot <= 4) {
    stage.classList.add('no-anim');
    startEmbers(true);
    [stageShot1, stageShot2, stageShot3, stageShot4][shot - 1]();
    window.__shotReady = true;
  } else {
    startEmbers(false);
    ui.screen = 'title';
    render();
  }
}

boot();
