// cards.js — the Ember Archive card library: every card the Archivist can hold,
// its cost, rarity, rules text and machine-readable effects, plus deck helpers
// (starter deck, reward rolls, upgrades). Combat reads `effects`; the renderer
// reads `text`. Upgraded cards use `up` overrides for cost, effects and text.
//
// Effect kinds understood by combat.js:
//   damage  {amount, hits?, all?, bonusVsScorched?, fromBlock?, perCardPlayed?}
//   block   {amount}        draw   {amount}        energy {amount}
//   scorched{amount, all?}  exposed{amount}        dimmed {amount, all?}
//   might   {amount}        heal   {amount}        doubleScorched {bonusDamage?}
//   exhaustRandom {energy, draw?}                  power  {power, amount}

import { pick, sampleDistinct, weightedPick } from './rng.js';

export const CARD_DB = {
  // ---- Starter cards ------------------------------------------------------
  'ember-strike': {
    name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', art: 'flame',
    text: 'Deal 6 damage.', effects: [{ kind: 'damage', amount: 6 }],
    up: { text: 'Deal 9 damage.', effects: [{ kind: 'damage', amount: 9 }] },
  },
  'archive-guard': {
    name: 'Archive Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'none', art: 'shield',
    text: 'Gain 5 Block.', effects: [{ kind: 'block', amount: 5 }],
    up: { text: 'Gain 8 Block.', effects: [{ kind: 'block', amount: 8 }] },
  },

  // ---- Common cards -------------------------------------------------------
  'cinder-jab': {
    name: 'Cinder Jab', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', art: 'spark',
    text: 'Deal 4 damage.', effects: [{ kind: 'damage', amount: 4 }],
    up: { text: 'Deal 6 damage.', effects: [{ kind: 'damage', amount: 6 }] },
  },
  'ink-lash': {
    name: 'Ink Lash', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'lash',
    text: 'Deal 7 damage. Apply 2 Scorched.',
    effects: [{ kind: 'damage', amount: 7 }, { kind: 'scorched', amount: 2 }],
    up: { text: 'Deal 9 damage. Apply 3 Scorched.', effects: [{ kind: 'damage', amount: 9 }, { kind: 'scorched', amount: 3 }] },
  },
  'page-shield': {
    name: 'Page Shield', cost: 1, type: 'skill', rarity: 'common', target: 'none', art: 'page',
    text: 'Gain 8 Block.', effects: [{ kind: 'block', amount: 8 }],
    up: { text: 'Gain 11 Block.', effects: [{ kind: 'block', amount: 11 }] },
  },
  'quick-study': {
    name: 'Quick Study', cost: 1, type: 'skill', rarity: 'common', target: 'none', art: 'book',
    text: 'Draw 2 cards.', effects: [{ kind: 'draw', amount: 2 }],
    up: { text: 'Draw 3 cards.', effects: [{ kind: 'draw', amount: 3 }] },
  },
  'spark-volley': {
    name: 'Spark Volley', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'sparks',
    text: 'Deal 3 damage 3 times.', effects: [{ kind: 'damage', amount: 3, hits: 3 }],
    up: { text: 'Deal 4 damage 3 times.', effects: [{ kind: 'damage', amount: 4, hits: 3 }] },
  },
  kindle: {
    name: 'Kindle', cost: 0, type: 'skill', rarity: 'common', target: 'none', art: 'kindle', exhaust: true,
    text: 'Gain 1 Energy. Exhaust.', effects: [{ kind: 'energy', amount: 1 }],
    up: { text: 'Gain 1 Energy. Draw 1 card. Exhaust.', effects: [{ kind: 'energy', amount: 1 }, { kind: 'draw', amount: 1 }] },
  },
  'margin-note': {
    name: 'Margin Note', cost: 0, type: 'skill', rarity: 'common', target: 'none', art: 'note',
    text: 'Draw 1 card.', effects: [{ kind: 'draw', amount: 1 }],
    up: { text: 'Draw 2 cards.', effects: [{ kind: 'draw', amount: 2 }] },
  },
  'soot-slam': {
    name: 'Soot Slam', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', art: 'slam',
    text: 'Deal 12 damage.', effects: [{ kind: 'damage', amount: 12 }],
    up: { text: 'Deal 16 damage.', effects: [{ kind: 'damage', amount: 16 }] },
  },
  'ash-veil': {
    name: 'Ash Veil', cost: 1, type: 'skill', rarity: 'common', target: 'none', art: 'veil',
    text: 'Gain 6 Block. Apply 1 Dimmed to ALL enemies.',
    effects: [{ kind: 'block', amount: 6 }, { kind: 'dimmed', amount: 1, all: true }],
    up: { text: 'Gain 8 Block. Apply 2 Dimmed to ALL enemies.', effects: [{ kind: 'block', amount: 8 }, { kind: 'dimmed', amount: 2, all: true }] },
  },
  'flare-mark': {
    name: 'Flare Mark', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', art: 'mark',
    text: 'Apply 2 Exposed.', effects: [{ kind: 'exposed', amount: 2 }],
    up: { text: 'Apply 3 Exposed.', effects: [{ kind: 'exposed', amount: 3 }] },
  },
  'paper-cut': {
    name: 'Paper Cut', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'cut',
    text: 'Deal 5 damage. Draw 1 card.',
    effects: [{ kind: 'damage', amount: 5 }, { kind: 'draw', amount: 1 }],
    up: { text: 'Deal 7 damage. Draw 1 card.', effects: [{ kind: 'damage', amount: 7 }, { kind: 'draw', amount: 1 }] },
  },
  rehearse: {
    name: 'Rehearse', cost: 1, type: 'skill', rarity: 'common', target: 'none', art: 'quill',
    text: 'Gain 1 Might.', effects: [{ kind: 'might', amount: 1 }],
    up: { text: 'Gain 2 Might.', effects: [{ kind: 'might', amount: 2 }] },
  },
  'second-wind': {
    name: 'Second Wind', cost: 1, type: 'skill', rarity: 'common', target: 'none', art: 'wind',
    text: 'Gain 5 Block. Heal 3 HP.',
    effects: [{ kind: 'block', amount: 5 }, { kind: 'heal', amount: 3 }],
    up: { text: 'Gain 8 Block. Heal 3 HP.', effects: [{ kind: 'block', amount: 8 }, { kind: 'heal', amount: 3 }] },
  },

  // ---- Uncommon cards -----------------------------------------------------
  'flame-ward': {
    name: 'Flame Ward', cost: 2, type: 'skill', rarity: 'uncommon', target: 'none', art: 'ward',
    text: 'Gain 12 Block.', effects: [{ kind: 'block', amount: 12 }],
    up: { text: 'Gain 16 Block.', effects: [{ kind: 'block', amount: 16 }] },
  },
  'fan-the-flames': {
    name: 'Fan the Flames', cost: 1, type: 'skill', rarity: 'uncommon', target: 'enemy', art: 'fan',
    text: 'Double the Scorched on an enemy.', effects: [{ kind: 'doubleScorched' }],
    up: { text: 'Deal 4 damage. Double the Scorched on an enemy.', effects: [{ kind: 'damage', amount: 4 }, { kind: 'doubleScorched' }] },
  },
  'paper-avalanche': {
    name: 'Paper Avalanche', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'avalanche',
    text: 'Deal damage equal to your Block.', effects: [{ kind: 'damage', fromBlock: true }],
    up: { text: 'Deal damage equal to your Block + 4.', effects: [{ kind: 'damage', fromBlock: true, amount: 4 }] },
  },
  'burning-index': {
    name: 'Burning Index', cost: 1, type: 'skill', rarity: 'uncommon', target: 'none', art: 'index',
    text: 'Exhaust a random card from your hand. Gain 2 Energy.',
    effects: [{ kind: 'exhaustRandom', energy: 2 }],
    up: { text: 'Exhaust a random card from your hand. Gain 2 Energy. Draw 1 card.', effects: [{ kind: 'exhaustRandom', energy: 2, draw: 1 }] },
  },
  'ember-rain': {
    name: 'Ember Rain', cost: 2, type: 'attack', rarity: 'uncommon', target: 'none', art: 'rain',
    text: 'Deal 8 damage to ALL enemies.', effects: [{ kind: 'damage', amount: 8, all: true }],
    up: { text: 'Deal 11 damage to ALL enemies.', effects: [{ kind: 'damage', amount: 11, all: true }] },
  },
  'deep-study': {
    name: 'Deep Study', cost: 2, type: 'skill', rarity: 'uncommon', target: 'none', art: 'tome',
    text: 'Draw 3 cards.', effects: [{ kind: 'draw', amount: 3 }],
    up: { text: 'Draw 4 cards.', effects: [{ kind: 'draw', amount: 4 }] },
  },
  'bound-volume': {
    name: 'Bound Volume', cost: 2, type: 'skill', rarity: 'uncommon', target: 'none', art: 'volume',
    text: 'Gain 10 Block and 1 Might.',
    effects: [{ kind: 'block', amount: 10 }, { kind: 'might', amount: 1 }],
    up: { text: 'Gain 14 Block and 1 Might.', effects: [{ kind: 'block', amount: 14 }, { kind: 'might', amount: 1 }] },
  },
  'searing-brand': {
    name: 'Searing Brand', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'brand',
    text: 'Deal 8 damage. Apply 1 Exposed.',
    effects: [{ kind: 'damage', amount: 8 }, { kind: 'exposed', amount: 1 }],
    up: { text: 'Deal 11 damage. Apply 2 Exposed.', effects: [{ kind: 'damage', amount: 11 }, { kind: 'exposed', amount: 2 }] },
  },
  'phoenix-spark': {
    name: 'Phoenix Spark', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'phoenix',
    text: 'Deal 6 damage. If the enemy is Scorched, deal 6 more.',
    effects: [{ kind: 'damage', amount: 6, bonusVsScorched: 6 }],
    up: { text: 'Deal 8 damage. If the enemy is Scorched, deal 8 more.', effects: [{ kind: 'damage', amount: 8, bonusVsScorched: 8 }] },
  },
  'scribe-stance': {
    name: 'Scribe Stance', cost: 1, type: 'power', rarity: 'uncommon', target: 'none', art: 'stance',
    text: 'Power: at the start of your turn, gain 3 Block.',
    effects: [{ kind: 'power', power: 'scribe-stance', amount: 3 }],
    up: { text: 'Power: at the start of your turn, gain 5 Block.', effects: [{ kind: 'power', power: 'scribe-stance', amount: 5 }] },
  },
  'living-index': {
    name: 'Living Index', cost: 2, type: 'power', rarity: 'uncommon', target: 'none', art: 'living',
    text: 'Power: draw 1 extra card each turn.',
    effects: [{ kind: 'power', power: 'living-index', amount: 1 }],
    up: { cost: 1, text: 'Power: draw 1 extra card each turn.', effects: [{ kind: 'power', power: 'living-index', amount: 1 }] },
  },
  'ember-heart': {
    name: 'Ember Heart', cost: 2, type: 'power', rarity: 'uncommon', target: 'none', art: 'heart',
    text: 'Power: Scorched you apply is increased by 1.',
    effects: [{ kind: 'power', power: 'ember-heart', amount: 1 }],
    up: { text: 'Power: Scorched you apply is increased by 2.', effects: [{ kind: 'power', power: 'ember-heart', amount: 2 }] },
  },

  // ---- Rare cards ---------------------------------------------------------
  ashfall: {
    name: 'Ashfall', cost: 3, type: 'attack', rarity: 'rare', target: 'none', art: 'ashfall',
    text: 'Deal 16 damage to ALL enemies. Apply 3 Scorched to ALL enemies.',
    effects: [{ kind: 'damage', amount: 16, all: true }, { kind: 'scorched', amount: 3, all: true }],
    up: { text: 'Deal 20 damage to ALL enemies. Apply 4 Scorched to ALL enemies.', effects: [{ kind: 'damage', amount: 20, all: true }, { kind: 'scorched', amount: 4, all: true }] },
  },
  'eternal-flame': {
    name: 'Eternal Flame', cost: 3, type: 'power', rarity: 'rare', target: 'none', art: 'eternal',
    text: 'Power: gain 1 extra Energy each turn.',
    effects: [{ kind: 'power', power: 'eternal-flame', amount: 1 }],
    up: { cost: 2, text: 'Power: gain 1 extra Energy each turn.', effects: [{ kind: 'power', power: 'eternal-flame', amount: 1 }] },
  },
  'closing-chapter': {
    name: 'Closing Chapter', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', art: 'chapter',
    text: 'Deal 10 damage, plus 3 for each card played this turn.',
    effects: [{ kind: 'damage', amount: 10, perCardPlayed: 3 }],
    up: { text: 'Deal 14 damage, plus 4 for each card played this turn.', effects: [{ kind: 'damage', amount: 14, perCardPlayed: 4 }] },
  },
  'phoenix-rising': {
    name: 'Phoenix Rising', cost: 2, type: 'skill', rarity: 'rare', target: 'none', art: 'rising', exhaust: true,
    text: 'Heal 8 HP. Gain 8 Block. Exhaust.',
    effects: [{ kind: 'heal', amount: 8 }, { kind: 'block', amount: 8 }],
    up: { text: 'Heal 12 HP. Gain 12 Block. Exhaust.', effects: [{ kind: 'heal', amount: 12 }, { kind: 'block', amount: 12 }] },
  },
  'falling-star-page': {
    name: 'Falling Star Page', cost: 3, type: 'attack', rarity: 'rare', target: 'enemy', art: 'star',
    text: 'Deal 28 damage.', effects: [{ kind: 'damage', amount: 28 }],
    up: { text: 'Deal 36 damage.', effects: [{ kind: 'damage', amount: 36 }] },
  },
  'ink-flood': {
    name: 'Ink Flood', cost: 2, type: 'skill', rarity: 'rare', target: 'none', art: 'flood',
    text: 'Apply 4 Scorched and 1 Dimmed to ALL enemies.',
    effects: [{ kind: 'scorched', amount: 4, all: true }, { kind: 'dimmed', amount: 1, all: true }],
    up: { text: 'Apply 6 Scorched and 2 Dimmed to ALL enemies.', effects: [{ kind: 'scorched', amount: 6, all: true }, { kind: 'dimmed', amount: 2, all: true }] },
  },
  'slow-burn': {
    name: 'Slow Burn', cost: 1, type: 'power', rarity: 'rare', target: 'none', art: 'slowburn',
    text: 'Power: at the end of your turn, apply 2 Scorched to ALL enemies.',
    effects: [{ kind: 'power', power: 'slow-burn', amount: 2 }],
    up: { text: 'Power: at the end of your turn, apply 3 Scorched to ALL enemies.', effects: [{ kind: 'power', power: 'slow-burn', amount: 3 }] },
  },

  // ---- Curse --------------------------------------------------------------
  'smudged-page': {
    name: 'Smudged Page', cost: 0, type: 'curse', rarity: 'curse', target: 'none', art: 'smudge', unplayable: true,
    text: 'Unplayable. A page too damaged to read.', effects: [],
    up: { text: 'Unplayable. A page too damaged to read.', effects: [] },
  },
};

let nextUid = 1;

/** Create one physical card instance for a deck, hand or pile. */
export function makeCard(id, upgraded = false) {
  if (!CARD_DB[id]) throw new Error(`unknown card: ${id}`);
  return { uid: nextUid++, id, upgraded };
}

/** The definition of a card instance, with upgrade overrides applied. */
export function cardDef(card) {
  const base = CARD_DB[card.id];
  if (!card.upgraded || !base.up) return { ...base, id: card.id, upgraded: card.upgraded };
  return {
    ...base,
    id: card.id,
    upgraded: true,
    cost: base.up.cost ?? base.cost,
    text: base.up.text ?? base.text,
    effects: base.up.effects ?? base.effects,
  };
}

/** Display name with the upgrade marker, e.g. "Ember Strike+". */
export function cardName(card) {
  return CARD_DB[card.id].name + (card.upgraded ? '+' : '');
}

/** The ten-card deck every run begins with. */
export function starterDeck() {
  const deck = [];
  for (let i = 0; i < 5; i++) deck.push(makeCard('ember-strike'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('archive-guard'));
  deck.push(makeCard('cinder-jab'));
  return deck;
}

/** All card ids of one rarity, for reward and shop rolls. */
export function cardsOfRarity(rarity) {
  return Object.keys(CARD_DB).filter((id) => CARD_DB[id].rarity === rarity);
}

/** Roll one reward rarity; later floors and elites lean rarer. */
export function rollRarity(rng, { elite = false, floor = 1 } = {}) {
  const rareWeight = (elite ? 10 : 3) + Math.floor(floor / 5);
  const uncommonWeight = elite ? 40 : 30;
  return weightedPick(rng, [['common', 100 - rareWeight - uncommonWeight], ['uncommon', uncommonWeight], ['rare', rareWeight]]);
}

/** Three distinct card ids offered after a victory (or in a shop row). */
export function rollCardRewards(rng, { elite = false, floor = 1, count = 3 } = {}) {
  const ids = [];
  let guard = 0;
  while (ids.length < count && guard++ < 60) {
    const id = pick(rng, cardsOfRarity(rollRarity(rng, { elite, floor })));
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Shop price in gold for a card id. */
export function cardPrice(id) {
  const rarity = CARD_DB[id].rarity;
  if (rarity === 'rare') return 150;
  if (rarity === 'uncommon') return 75;
  return 45;
}

/** Cards in a deck that can still be upgraded (not curses, not already +). */
export function upgradableCards(deck) {
  return deck.filter((card) => !card.upgraded && CARD_DB[card.id].type !== 'curse');
}

/** Pick `count` distinct reward cards for a treasure or event bonus. */
export function bonusCardChoices(rng, floor) {
  return sampleDistinct(rng, [...cardsOfRarity('uncommon'), ...cardsOfRarity('rare')], 3)
    .map((id) => makeCard(id, floor >= 10 && rng() < 0.4));
}
