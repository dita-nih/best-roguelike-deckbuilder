// render.js — every screen of Ember Archive as HTML strings.
// main.js owns state and input; this module only turns state into markup:
// the combat stage with its fanned hand, the branching map, rewards, the
// shop, rest and event rooms, overlays, and the title and end screens.
// Interactive elements carry data-action attributes for main.js to handle.

import { cardDef, cardName } from './cards.js';
import { intentText } from './enemies.js';
import { NODE_INFO } from './map.js';
import { POTION_DB, RELIC_DB } from './relics.js';
import {
  NODE_ICONS, POWER_INFO, STATUS_INFO, cardArtSVG, enemyArtSVG, iconSVG, intentIcon, playerArtSVG,
} from './art.js';

/** Escape text that came from game data before it enters markup. */
export function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/** One card face. Options: playable glow, selected lift, keyboard number, price tag. */
export function cardHTML(card, { playable = false, selected = false, keyHint = null, price = null, sold = false, dataAction = null, dataIndex = null } = {}) {
  const def = cardDef(card);
  const classes = ['card', `rarity-${def.rarity}`, `type-${def.type}`];
  if (playable) classes.push('playable');
  if (selected) classes.push('selected');
  if (sold) classes.push('sold');
  const attrs = dataAction ? ` data-action="${dataAction}" data-index="${dataIndex}"` : '';
  const keyBadge = keyHint !== null ? `<span class="card-key">${keyHint}</span>` : '';
  const priceTag = price !== null ? `<span class="card-price">${iconSVG('coin', 15)} ${price}</span>` : '';
  const exhaustTag = def.exhaust ? '<span class="card-tag">Exhaust</span>' : '';
  return `<div class="${classes.join(' ')}"${attrs} title="${esc(cardName(card))} — ${esc(def.text)}">
    <div class="card-cost">${def.cost}</div>
    <div class="card-name">${esc(cardName(card))}</div>
    <div class="card-art">${cardArtSVG(def)}</div>
    <div class="card-type">${def.type}${exhaustTag}</div>
    <div class="card-text">${esc(def.text)}</div>
    ${keyBadge}${priceTag}
  </div>`;
}

/** Status chips (Scorched, Exposed, Dimmed, Might) with counts and tooltips. */
export function statusChipsHTML(statuses) {
  const chips = [];
  for (const [key, info] of Object.entries(STATUS_INFO)) {
    const value = statuses[key] || 0;
    if (value > 0) {
      chips.push(`<span class="status-chip status-${key}" title="${info.label}: ${esc(info.desc)}">${iconSVG(info.icon, 14)} ${value}</span>`);
    }
  }
  return chips.length ? `<div class="status-row">${chips.join('')}</div>` : '';
}

/** Power chips beside the player (Scribe Stance, Eternal Flame, ...). */
export function powerChipsHTML(powers) {
  const chips = [];
  for (const [key, info] of Object.entries(POWER_INFO)) {
    const value = powers[key] || 0;
    if (value > 0) {
      chips.push(`<span class="power-chip" title="${info.label}: ${esc(info.desc)}">${iconSVG('flame', 13)} ${info.label} ${value}</span>`);
    }
  }
  return chips.length ? `<div class="power-row">${chips.join('')}</div>` : '';
}

/** An HP bar with numbers; red under a third, amber under two thirds. */
export function hpBarHTML(hp, maxHp, { wide = false } = {}) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const tone = pct <= 30 ? 'hp-low' : pct <= 60 ? 'hp-mid' : 'hp-high';
  return `<div class="hp-bar ${tone}${wide ? ' hp-wide' : ''}"><div class="hp-fill" style="width:${pct}%"></div><span class="hp-text">${hp} / ${maxHp}</span></div>`;
}

/** A Block badge: shield icon with the absorbed amount. */
export function blockBadgeHTML(block) {
  if (!block) return '';
  return `<span class="block-badge" title="Block absorbs damage. It expires at the start of the owner's next turn.">${iconSVG('shield', 15)} ${block}</span>`;
}

/** One enemy on the stage: intent pill, portrait, HP bar, Block, statuses. */
export function enemyHTML(enemy, { targetable = false, targeted = false } = {}) {
  const dead = enemy.hp <= 0;
  const boss = enemy.defId === 'vellum-tyrant';
  const move = enemy.intent;
  const intentClass = move ? `intent-${move.kind}` : '';
  const intent = dead ? '' : `<div class="intent-pill ${intentClass}" title="This enemy will act on this intent after your turn.">${iconSVG(intentIcon(move), 17)}<span>${esc(intentText(move, enemy))}</span></div>`;
  const classes = ['enemy', boss ? 'enemy-boss' : '', dead ? 'enemy-dead' : '', targetable ? 'enemy-targetable' : '', targeted ? 'enemy-targeted' : ''].join(' ');
  const attrs = targetable && !dead ? ` data-action="target-enemy" data-uid="${enemy.uid}"` : '';
  return `<div class="${classes}" data-enemy-uid="${enemy.uid}"${attrs}>
    ${intent}
    <div class="enemy-art">${enemyArtSVG(enemy.art)}</div>
    <div class="enemy-name">${esc(enemy.name)}</div>
    <div class="enemy-hp-row">${hpBarHTML(enemy.hp, enemy.maxHp)}${blockBadgeHTML(enemy.block)}</div>
    ${statusChipsHTML(enemy.statuses)}
  </div>`;
}

/** The Archivist panel: portrait, HP, Block, statuses and active powers. */
export function playerPanelHTML(snap) {
  const p = snap.player;
  return `<div class="player-panel" data-player-panel>
    <div class="player-art">${playerArtSVG()}</div>
    <div class="player-name">The Archivist</div>
    <div class="enemy-hp-row">${hpBarHTML(p.hp, p.maxHp, { wide: true })}${blockBadgeHTML(p.block)}</div>
    ${statusChipsHTML(p.statuses)}
    ${powerChipsHTML(p.powers)}
  </div>`;
}

/** A pile counter (draw, discard, exhaust) with its icon and count. */
export function pileHTML(kind, count, label) {
  return `<div class="pile pile-${kind}" title="${label}: ${count} card${count === 1 ? '' : 's'}">
    <div class="pile-stack">${iconSVG(kind === 'draw' ? 'draw' : kind === 'discard' ? 'discard' : 'exhaust', 26)}</div>
    <div class="pile-count">${count}</div><div class="pile-label">${label}</div></div>`;
}

/** The fanned hand: cards overlap and tilt, the selected one stands tall. */
export function handHTML(snap, ui) {
  const count = snap.hand.length;
  const overlap = count <= 5 ? -6 : count <= 7 ? -22 : -36;
  const cards = snap.hand.map((card, i) => {
    const def = cardDef(card);
    const playable = !ui.busy && !snap.over && !def.unplayable && snap.player.energy >= def.cost;
    const mid = (count - 1) / 2;
    const rot = (i - mid) * 4;
    const lift = Math.abs(i - mid) * 7;
    const style = `style="--rot:${rot}deg;--lift:${lift}px;margin:0 ${overlap}px;z-index:${ui.selectedIndex === i ? 30 : i + 1}"`;
    return `<div class="hand-slot" ${style}>${cardHTML(card, {
      playable,
      selected: ui.selectedIndex === i,
      keyHint: i + 1,
      dataAction: 'play-card',
      dataIndex: i,
    })}</div>`;
  });
  return `<div class="hand">${cards.join('')}</div>`;
}

/** The whole combat screen: stage, energy orb, piles, hand, End Turn. */
export function combatHTML(snap, ui) {
  const bossFight = snap.enemies.some((e) => e.defId === 'vellum-tyrant');
  const enemies = snap.enemies.map((enemy) => enemyHTML(enemy, {
    targetable: ui.targeting !== null && !ui.busy,
    targeted: ui.targetUid === enemy.uid,
  })).join('');
  const targetingHint = ui.targeting !== null
    ? '<div class="targeting-hint">Choose a target — click an enemy, or use ← → and Enter. Esc cancels.</div>'
    : '';
  const turnLabel = snap.over
    ? (snap.result === 'victory' ? 'Victory!' : 'Defeat')
    : `Turn ${snap.turn}`;
  return `<section class="screen combat-screen${bossFight ? ' boss-screen' : ''}">
    <div class="combat-stage">
      ${playerPanelHTML(snap)}
      <div class="enemy-row">${enemies}</div>
    </div>
    ${targetingHint}
    <div class="combat-bottom">
      <div class="energy-orb" title="Energy: spend it to play cards. It refills each turn.">
        <div class="energy-value">${snap.player.energy}<span class="energy-max">/${snap.player.maxEnergy + (snap.player.powers['eternal-flame'] || 0)}</span></div>
        <div class="energy-label">ENERGY</div>
      </div>
      ${pileHTML('draw', snap.drawCount, 'Draw')}
      ${handHTML(snap, ui)}
      <div class="combat-side">
        ${pileHTML('discard', snap.discardCount, 'Discard')}
        ${pileHTML('exhaust', snap.exhaustCount, 'Exhaust')}
      </div>
      <div class="turn-box">
        <div class="turn-label">${turnLabel}</div>
        <button class="btn btn-end-turn" data-action="end-turn" ${ui.busy || snap.over ? 'disabled' : ''}>End Turn</button>
        <div class="turn-hint">E or Space</div>
      </div>
    </div>
  </section>`;
}

/** The persistent top bar: HP, gold, floor, deck, relics, potions, seed. */
export function topBarHTML(run, ui) {
  const relics = run.relics.map((id) => {
    const relic = RELIC_DB[id];
    return `<span class="relic-chip" title="${esc(relic.name)} — ${esc(relic.desc)}">${iconSVG(relic.icon, 18)}</span>`;
  }).join('');
  const potions = run.potions.map((id, i) => {
    const potion = POTION_DB[id];
    const usable = ui.screen === 'combat' && !ui.busy;
    return `<button class="potion-chip${ui.potionIndex === i ? ' potion-selected' : ''}" data-action="use-potion" data-index="${i}" ${usable ? '' : 'disabled'} title="${esc(potion.name)} — ${esc(potion.desc)}${usable ? ' Click to use.' : ''}">${iconSVG(potion.icon, 19)}</button>`;
  }).join('');
  const emptySlots = Array.from({ length: 3 - run.potions.length }, () => '<span class="potion-chip potion-empty"></span>').join('');
  return `<header class="top-bar">
    <div class="top-left">
      <span class="top-stat top-hp" title="Hit points. Reach 0 and the run ends.">${iconSVG('heart', 17)} ${run.hp} / ${run.maxHp}</span>
      <span class="top-stat top-gold" title="Gold: spend it in shops.">${iconSVG('coin', 17)} ${run.gold}</span>
      <span class="top-stat" title="Current floor of the library.">Floor ${run.floor} / 16</span>
      <button class="top-stat top-button" data-action="deck-open" title="View your deck (D)">${iconSVG('deck', 17)} Deck ${run.deck.length}</button>
    </div>
    <div class="top-relics" title="Relics">${relics || '<span class="top-empty">No relics yet</span>'}</div>
    <div class="top-right">
      <div class="top-potions" title="Potions">${potions}${emptySlots}</div>
      <span class="top-seed" title="Run seed">Seed ${esc(run.seedLabel)}</span>
      <button class="icon-button" data-action="mute" title="Sound on/off (M)">${iconSVG(ui.muted ? 'mute' : 'sound', 18)}</button>
      <button class="icon-button" data-action="help-open" title="How to play (H)">${iconSVG('help', 18)}</button>
    </div>
  </header>`;
}

/** Pixel position of a map node inside the map panel. */
function mapNodePos(node) {
  const x = 90 + node.col * 150;
  const y = 650 - (node.floor - 1) * 39;
  return { x, y };
}

/** The branching map: paths, room icons, visited trail, legend and run stats. */
export function mapHTML(run) {
  const map = run.map;
  const available = new Set(run.availableIds);
  const paths = [];
  const nodes = [];
  for (const id of Object.keys(map.nodes)) {
    const node = map.nodes[id];
    const from = mapNodePos(node);
    for (const edgeId of node.edges) {
      const to = mapNodePos(map.nodes[edgeId]);
      const walked = node.visited && map.nodes[edgeId].visited;
      const open = run.currentNodeId === id && available.has(edgeId);
      paths.push(`<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="map-path${walked ? ' map-path-walked' : ''}${open ? ' map-path-open' : ''}"/>`);
    }
  }
  for (const id of Object.keys(map.nodes)) {
    const node = map.nodes[id];
    const { x, y } = mapNodePos(node);
    const isCurrent = run.currentNodeId === id;
    const isAvailable = available.has(id);
    const state = isCurrent ? 'node-current' : isAvailable ? 'node-available' : node.visited ? 'node-visited' : 'node-locked';
    const r = node.type === 'boss' ? 26 : 19;
    nodes.push(`<g class="map-node node-${node.type} ${state}" data-action="map-node" data-id="${id}" transform="translate(${x},${y})">
      <title>${NODE_INFO[node.type].label} — Floor ${node.floor}. ${NODE_INFO[node.type].desc}${isAvailable ? ' Click to travel.' : ''}</title>
      <circle r="${r}" class="node-disc"/>
      <g class="node-icon" transform="translate(-11,-11) scale(0.92)">${iconSVG(NODE_ICONS[node.type], 24)}</g>
      ${node.visited && !isCurrent ? '<g class="node-check" transform="translate(9,-20) scale(0.55)">' + iconSVG('check', 24) + '</g>' : ''}
      ${isCurrent ? '<circle r="' + (r + 7) + '" class="node-ring"/>' : ''}
    </g>`);
  }
  const legend = Object.entries(NODE_INFO).map(([type, info]) =>
    `<div class="legend-row"><span class="legend-icon node-${type}">${iconSVG(NODE_ICONS[type], 16)}</span><span><strong>${info.label}</strong> — ${info.desc}</span></div>`,
  ).join('');
  const nextFloor = run.floor + 1;
  return `<section class="screen map-screen">
    <div class="map-panel">
      <svg viewBox="0 0 780 680" class="map-svg" role="img" aria-label="Map of the burning library">
        ${paths.join('')}${nodes.join('')}
        <text x="390" y="24" class="map-boss-label">THE VELLUM TYRANT</text>
      </svg>
    </div>
    <aside class="map-side">
      <h2 class="panel-title">The Burning Stacks</h2>
      <p class="panel-text">Choose your next room. Every path climbs to the boss on floor 16; the rooms you pick decide what your deck becomes.</p>
      <div class="map-stats">
        <div><span>Floor</span><strong>${run.floor} / 16</strong></div>
        <div><span>Next floor</span><strong>${Math.min(nextFloor, 16)}</strong></div>
        <div><span>Deck</span><strong>${run.deck.length} cards</strong></div>
        <div><span>Relics</span><strong>${run.relics.length}</strong></div>
        <div><span>Battles won</span><strong>${run.stats.battlesWon}</strong></div>
        <div><span>Gold</span><strong>${run.gold}</strong></div>
      </div>
      <h3 class="panel-subtitle">Room guide</h3>
      <div class="legend">${legend}</div>
    </aside>
  </section>`;
}

/** Post-combat rewards: gold, maybe a potion or relic, and a 1-of-3 card pick. */
export function rewardHTML(reward) {
  const cards = reward.cards.map((card, i) => cardHTML(card, { dataAction: 'reward-card', dataIndex: i })).join('');
  const bonusLines = [];
  bonusLines.push(`<span class="reward-line">${iconSVG('coin', 16)} +${reward.gold} gold</span>`);
  if (reward.potion) bonusLines.push(`<span class="reward-line">${iconSVG(POTION_DB[reward.potion].icon, 16)} ${esc(POTION_DB[reward.potion].name)}</span>`);
  if (reward.relic) bonusLines.push(`<span class="reward-line">${iconSVG(RELIC_DB[reward.relic].icon, 16)} Relic: ${esc(RELIC_DB[reward.relic].name)}</span>`);
  if (reward.healed) bonusLines.push(`<span class="reward-line">${iconSVG('heart', 16)} Healed ${reward.healed} HP</span>`);
  return `<section class="screen reward-screen">
    <h2 class="screen-title">${esc(reward.heading || (reward.elite ? 'Elite Defeated!' : 'Victory!'))}</h2>
    <div class="reward-bonuses">${bonusLines.join('')}</div>
    <p class="screen-subtitle">Choose a card to add to your deck — or skip to keep it lean.</p>
    <div class="reward-cards">${cards}</div>
    <button class="btn btn-ghost" data-action="reward-skip">Skip card</button>
  </section>`;
}

/** The shop: cards, relics and potions for gold, plus card removal. */
export function shopHTML(shop, run) {
  const cardRow = shop.cards.map((item, i) => item.sold
    ? `<div class="shop-slot shop-sold">Sold</div>`
    : `<div class="shop-slot">${cardHTML(item.card, { price: item.price, dataAction: 'shop-buy-card', dataIndex: i })}<div class="shop-buy ${run.gold >= item.price ? '' : 'shop-cant'}">${run.gold >= item.price ? 'Click card to buy' : 'Not enough gold'}</div></div>`,
  ).join('');
  const relicRow = shop.relics.map((item, i) => item.sold
    ? `<div class="shop-item shop-sold">Sold</div>`
    : `<button class="shop-item" data-action="shop-buy-relic" data-index="${i}" ${run.gold >= item.price ? '' : 'disabled'} title="${esc(RELIC_DB[item.id].desc)}">
        <span class="shop-item-icon">${iconSVG(RELIC_DB[item.id].icon, 26)}</span>
        <span class="shop-item-name">${esc(RELIC_DB[item.id].name)}</span>
        <span class="shop-item-desc">${esc(RELIC_DB[item.id].desc)}</span>
        <span class="shop-item-price">${iconSVG('coin', 14)} ${item.price}</span></button>`,
  ).join('');
  const potionRow = shop.potions.map((item, i) => item.sold
    ? `<div class="shop-item shop-sold">Sold</div>`
    : `<button class="shop-item" data-action="shop-buy-potion" data-index="${i}" ${run.gold >= item.price && run.potions.length < 3 ? '' : 'disabled'} title="${esc(POTION_DB[item.id].desc)}">
        <span class="shop-item-icon">${iconSVG(POTION_DB[item.id].icon, 26)}</span>
        <span class="shop-item-name">${esc(POTION_DB[item.id].name)}</span>
        <span class="shop-item-desc">${esc(POTION_DB[item.id].desc)}</span>
        <span class="shop-item-price">${iconSVG('coin', 14)} ${item.price}</span></button>`,
  ).join('');
  return `<section class="screen shop-screen">
    <h2 class="screen-title">The Margin Market</h2>
    <p class="screen-subtitle">A hooded vendor trades in pages and potions. You hold <strong>${run.gold} gold</strong>.</p>
    <div class="shop-cards">${cardRow}</div>
    <div class="shop-row">${relicRow}${potionRow}</div>
    <div class="shop-actions">
      <button class="btn" data-action="shop-remove" ${run.gold >= shop.removePrice && !shop.removed ? '' : 'disabled'}>Remove a card — ${shop.removePrice} gold</button>
      <button class="btn btn-primary" data-action="leave-shop">Leave shop</button>
    </div>
  </section>`;
}

/** Card picker used for shop removal and rest-site upgrades. */
export function cardPickerHTML({ title, subtitle, cards, action, backAction }) {
  const grid = cards.map((card) => `<div class="picker-slot">${cardHTML(card, { dataAction: action, dataIndex: card.uid })}</div>`).join('');
  return `<section class="screen picker-screen">
    <h2 class="screen-title">${esc(title)}</h2>
    <p class="screen-subtitle">${esc(subtitle)}</p>
    <div class="picker-grid">${grid || '<p class="screen-subtitle">No eligible cards.</p>'}</div>
    <button class="btn btn-ghost" data-action="${backAction}">Back</button>
  </section>`;
}

/** The rest site: heal a third of Max HP, or upgrade one card. */
export function restHTML(run) {
  const healAmount = Math.floor(run.maxHp * 0.3);
  return `<section class="screen rest-screen">
    <h2 class="screen-title">A Quiet Reading Nook</h2>
    <p class="screen-subtitle">Embers drift past the shelves. Rest, or sharpen a page of your deck. HP ${run.hp} / ${run.maxHp}.</p>
    <div class="choice-row">
      <button class="choice-card" data-action="rest-heal">
        <span class="choice-icon">${iconSVG('campfire', 40)}</span>
        <span class="choice-name">Rest</span>
        <span class="choice-desc">Heal ${healAmount} HP (30% of Max HP).</span>
      </button>
      <button class="choice-card" data-action="rest-upgrade">
        <span class="choice-icon">${iconSVG('quill', 40)}</span>
        <span class="choice-name">Upgrade</span>
        <span class="choice-desc">Upgrade one card in your deck (+ version).</span>
      </button>
    </div>
  </section>`;
}

/** A story event with trade-off choices. */
export function eventHTML(event) {
  const choices = event.choices.map((choice, i) =>
    `<button class="choice-card choice-wide" data-action="event-choice" data-index="${i}" ${choice.disabled ? 'disabled' : ''}>
      <span class="choice-name">${esc(choice.label)}</span>
      <span class="choice-desc">${esc(choice.desc)}</span>
    </button>`,
  ).join('');
  return `<section class="screen event-screen">
    <h2 class="screen-title">${esc(event.title)}</h2>
    <p class="event-text">${esc(event.text)}</p>
    <div class="choice-row choice-column">${choices}</div>
  </section>`;
}

/** Treasure room: a relic reveal. */
export function treasureHTML(relicId) {
  const relic = RELIC_DB[relicId];
  return `<section class="screen treasure-screen">
    <h2 class="screen-title">Sealed Cache</h2>
    <p class="screen-subtitle">Inside the fireproof box, untouched by the flames:</p>
    <div class="treasure-relic">
      <span class="treasure-icon">${iconSVG(relic.icon, 54)}</span>
      <span class="treasure-name">${esc(relic.name)}</span>
      <span class="treasure-desc">${esc(relic.desc)}</span>
    </div>
    <button class="btn btn-primary" data-action="treasure-take">Take the relic</button>
  </section>`;
}

/** Full deck overlay: every card, grouped and counted. */
export function deckOverlayHTML(run) {
  const sorted = [...run.deck].sort((a, b) => {
    const da = cardDef(a); const db = cardDef(b);
    const order = { attack: 0, skill: 1, power: 2, curse: 3 };
    return order[da.type] - order[db.type] || da.cost - db.cost || da.name.localeCompare(db.name);
  });
  const grid = sorted.map((card) => `<div class="picker-slot">${cardHTML(card)}</div>`).join('');
  return `<div class="overlay" data-action="overlay-backdrop">
    <div class="overlay-panel overlay-wide">
      <div class="overlay-head"><h2>Your Deck — ${run.deck.length} cards</h2><button class="icon-button" data-action="overlay-close" title="Close (Esc)">✕</button></div>
      <div class="picker-grid deck-grid">${grid}</div>
    </div>
  </div>`;
}

/** How-to-play overlay: the loop, statuses, controls. */
export function helpOverlayHTML() {
  const statusRows = Object.entries(STATUS_INFO).map(([key, info]) =>
    `<div class="help-row"><span class="status-chip status-${key}">${iconSVG(info.icon, 14)} ${info.label}</span><span>${esc(info.desc)}</span></div>`,
  ).join('');
  return `<div class="overlay" data-action="overlay-backdrop">
    <div class="overlay-panel">
      <div class="overlay-head"><h2>How to Play</h2><button class="icon-button" data-action="overlay-close" title="Close (Esc)">✕</button></div>
      <div class="help-body">
        <p>You are the last <strong>Archivist</strong> of a burning sky-library. Climb 16 floors of branching rooms, build a deck from the cards you win, and defeat <strong>The Vellum Tyrant</strong>.</p>
        <h3>Combat</h3>
        <p>Each turn you draw 5 cards and gain <strong>3 Energy</strong>. Click a card to play it; cards with an enemy target then ask you to click an enemy. <strong>Block</strong> absorbs damage and expires at the start of your next turn. The pill above each enemy is its <strong>intent</strong> — plan your Block and damage around it. End your turn when your plan is spent.</p>
        <h3>Statuses</h3>
        ${statusRows}
        <h3>The climb</h3>
        <p>After each victory, take gold and choose 1 of 3 cards (or skip). Elites and treasure rooms grant <strong>relics</strong> with permanent effects. Shops sell cards, relics and potions, and can remove a card. Rest sites heal or upgrade a card. HP carries between rooms — there is no free recovery.</p>
        <h3>Controls</h3>
        <p><strong>Mouse:</strong> click cards, enemies, rooms and buttons. <strong>Keys:</strong> 1–9 play a card, ← → + Enter pick a target, E or Space ends the turn, D views the deck, H help, M mute, Esc cancels.</p>
      </div>
    </div>
  </div>`;
}

/** Title screen: logo, pitch, seed entry and the controls summary. */
export function titleHTML(seedLabel) {
  return `<section class="screen title-screen">
    <div class="title-emblem">${iconSVG('flame', 64)}</div>
    <h1 class="game-title">EMBER ARCHIVE</h1>
    <p class="game-subtitle">A roguelike deckbuilder in a burning sky-library</p>
    <p class="title-pitch">You are the last Archivist. Ink-beasts nest in the stacks, cinder wraiths guard the stairs, and on the sixteenth floor the Vellum Tyrant is rewriting the catalogue with your name in it. Build a deck of spells and pages, read every enemy's intent, and climb.</p>
    <div class="title-actions">
      <label class="seed-label">Run seed <input class="seed-input" data-seed-input value="${esc(seedLabel)}" maxlength="24" spellcheck="false"></label>
      <button class="btn btn-primary btn-big" data-action="new-run">Begin the Climb</button>
      <button class="btn btn-ghost" data-action="help-open">How to Play</button>
    </div>
    <div class="title-features">
      <span>${iconSVG('deck', 16)} 35 cards to build with</span>
      <span>${iconSVG('sword', 16)} Readable enemy intents</span>
      <span>${iconSVG('crown', 16)} Branching map, boss at the top</span>
      <span>${iconSVG('bookmark', 16)} Relics, potions, shops, events</span>
    </div>
    <p class="title-controls">Mouse + keyboard · 1–9 play cards · E ends turn · D deck · H help · M mute</p>
  </section>`;
}

/** Run summary for victory and defeat, with score. */
export function endHTML(run, victory) {
  const score = computeScore(run, victory);
  return `<section class="screen end-screen ${victory ? 'end-victory' : 'end-defeat'}">
    <h2 class="screen-title">${victory ? 'The Archive Endures!' : 'The Pages Scatter...'}</h2>
    <p class="screen-subtitle">${victory
      ? 'The Vellum Tyrant\'s crown cracks, and the catalogue writes itself anew — with you as its keeper.'
      : `The Archivist fell on floor ${run.floor}. The library keeps burning, but every run teaches the shelves a new shape.`}</p>
    <div class="end-stats">
      <div><span>Floors climbed</span><strong>${run.floor} / 16</strong></div>
      <div><span>Battles won</span><strong>${run.stats.battlesWon}</strong></div>
      <div><span>Elites felled</span><strong>${run.stats.elitesWon}</strong></div>
      <div><span>Cards in deck</span><strong>${run.deck.length}</strong></div>
      <div><span>Relics held</span><strong>${run.relics.length}</strong></div>
      <div><span>Gold held</span><strong>${run.gold}</strong></div>
      <div><span>Turns taken</span><strong>${run.stats.turns}</strong></div>
      <div><span>Seed</span><strong>${esc(run.seedLabel)}</strong></div>
    </div>
    <div class="end-score">Score <strong>${score}</strong></div>
    <div class="title-actions">
      <button class="btn btn-primary btn-big" data-action="new-run">New Run</button>
      <button class="btn btn-ghost" data-action="deck-open">View Final Deck</button>
    </div>
  </section>`;
}

/** Run score: progress, victories, deck growth and remaining health. */
export function computeScore(run, victory) {
  let score = run.floor * 40 + run.stats.battlesWon * 25 + run.stats.elitesWon * 60;
  score += run.relics.length * 30 + Math.max(0, run.deck.length - 10) * 8 + run.gold;
  if (victory) score += 500 + run.hp * 4;
  return score;
}
