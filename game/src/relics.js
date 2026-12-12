// relics.js — permanent run bonuses (bookmarks, seals and keepsakes) and the
// three potions. Relic effects are gathered by aggregateRelics() into one
// modifiers object that combat.js and the run flow read, so each relic's rule
// lives in exactly one place.

export const RELIC_DB = {
  'brass-bookmark': {
    name: 'Brass Bookmark', icon: 'bookmark', price: 120,
    desc: 'Start each combat with 6 Block.', mods: { startBlock: 6 },
  },
  'glass-lens': {
    name: 'Glass Lens', icon: 'lens', price: 110,
    desc: 'Draw 1 extra card on the first turn of each combat.', mods: { firstTurnDraw: 1 },
  },
  'inkstone': {
    name: 'Inkstone', icon: 'inkstone', price: 130,
    desc: 'Gain 1 extra Energy on the first turn of each combat.', mods: { firstTurnEnergy: 1 },
  },
  'ember-quill': {
    name: 'Ember Quill', icon: 'quill', price: 120,
    desc: 'Scorched you apply is increased by 1.', mods: { scorchedBonus: 1 },
  },
  'wax-seal': {
    name: 'Wax Seal', icon: 'seal', price: 100,
    desc: 'Your first Attack each combat deals 3 extra damage.', mods: { firstAttackBonus: 3 },
  },
  'coin-purse': {
    name: 'Coin Purse', icon: 'purse', price: 90,
    desc: 'Gain 25% more gold from victories.', mods: { goldMult: 1.25 },
  },
  'iron-binding': {
    name: 'Iron Binding', icon: 'binding', price: 110,
    desc: 'Gain 10 Max HP when picked up.', mods: { maxHpOnPickup: 10 },
  },
  'lucky-page': {
    name: 'Lucky Page', icon: 'page', price: 95,
    desc: 'Heal 2 HP after each victory.', mods: { healAfterCombat: 2 },
  },
  'skeleton-key': {
    name: 'Skeleton Key', icon: 'key', price: 100,
    desc: 'Shop prices are 20% lower.', mods: { shopDiscount: 0.8 },
  },
  'phoenix-feather': {
    name: 'Phoenix Feather', icon: 'feather', price: 160,
    desc: 'The first time you would die, revive at half HP instead.', mods: { revive: true },
  },
};

export const POTION_DB = {
  'healing-draught': {
    name: 'Healing Draught', icon: 'potion-red', price: 50, target: 'none',
    desc: 'Heal 15 HP.', effect: { kind: 'heal', amount: 15 },
  },
  'ember-flask': {
    name: 'Ember Flask', icon: 'potion-orange', price: 45, target: 'enemy',
    desc: 'Deal 12 damage to an enemy.', effect: { kind: 'damage', amount: 12 },
  },
  'guard-tonic': {
    name: 'Guard Tonic', icon: 'potion-blue', price: 40, target: 'none',
    desc: 'Gain 12 Block.', effect: { kind: 'block', amount: 12 },
  },
};

export const MAX_POTIONS = 3;

/**
 * Fold every owned relic into one modifiers object with safe defaults.
 * combat.js and main.js read these fields instead of checking relic ids.
 */
export function aggregateRelics(relicIds) {
  const mods = {
    startBlock: 0,
    firstTurnDraw: 0,
    firstTurnEnergy: 0,
    scorchedBonus: 0,
    firstAttackBonus: 0,
    goldMult: 1,
    healAfterCombat: 0,
    shopDiscount: 1,
    revive: false,
  };
  for (const id of relicIds) {
    const relic = RELIC_DB[id];
    if (!relic) continue;
    for (const [key, value] of Object.entries(relic.mods)) {
      if (key === 'maxHpOnPickup') continue; // applied once at pickup, not per combat
      if (key === 'goldMult' || key === 'shopDiscount') mods[key] *= value;
      else if (key === 'revive') mods.revive = mods.revive || value;
      else mods[key] = (mods[key] ?? 0) + value;
    }
  }
  return mods;
}

/** Relics the run does not own yet, for elite drops, treasure and shops. */
export function unownedRelics(relicIds) {
  return Object.keys(RELIC_DB).filter((id) => !relicIds.includes(id));
}

/** Apply a shop price after the Skeleton Key discount, rounded down. */
export function shopPrice(base, mods) {
  return Math.max(1, Math.floor(base * mods.shopDiscount));
}
