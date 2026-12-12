// art.js — all of Ember Archive's artwork, drawn as inline SVG strings.
// Card faces get a glyph on a rarity-tinted gradient; every enemy is a
// distinct silhouette with glowing eyes; UI icons share one stroke style.
// No image files, no network: the whole bestiary ships as code.

const GLYPHS = {
  flame: '<path d="M50 6C58 26 76 36 76 58a26 26 0 1 1-52 0c0-10 5-17 10-24 2 6 5 9 9 11C42 33 44 18 50 6z"/><path d="M50 44c4 8 12 12 12 21a12 12 0 1 1-24 0c0-7 6-12 12-21z" fill="#ffe9a8"/>',
  shield: '<path d="M50 8l34 10v26c0 24-15 38-34 48C31 82 16 68 16 44V18z"/><path d="M50 22l20 6v16c0 15-9 25-20 32-11-7-20-17-20-32V28z" fill="#dff3ff" opacity=".55"/>',
  sword: '<path d="M72 8l12 4-4 12-44 44-8-8z"/><path d="M28 56l16 16-6 6-16-16z" fill="#ffe9a8"/><path d="M22 74l10 10-8 8-10-10z"/>',
  book: '<path d="M50 26c-8-7-20-10-32-8v56c12-2 24 1 32 8 8-7 20-10 32-8V18c-12-2-24 1-32 8z"/><path d="M50 26v56" stroke="#3a2c14" stroke-width="4" fill="none"/><path d="M26 30c6-1 11 0 16 3M26 42c6-1 11 0 16 3M58 33c5-3 10-4 16-3M58 45c5-3 10-4 16-3" stroke="#3a2c14" stroke-width="3" fill="none" opacity=".6"/>',
  spark: '<path d="M50 4l9 37 37 9-37 9-9 37-9-37-37-9 37-9z"/>',
  sparks: '<path d="M30 12l5 20 20 5-20 5-5 20-5-20-20-5 20-5z"/><path d="M72 34l4 15 15 4-15 4-4 15-4-15-15-4 15-4z"/><path d="M44 62l3 12 12 3-12 3-3 12-3-12-12-3 12-3z"/>',
  lash: '<path d="M14 84C34 60 30 34 52 22c14-8 26-2 32 8" fill="none" stroke-width="7" stroke-linecap="round"/><path d="M84 30l10-16 2 20z"/><path d="M22 70l-8 14 16-4z" opacity=".7"/>',
  page: '<path d="M28 8h36l14 14v70H28z"/><path d="M64 8v14h14" fill="#ffffff" opacity=".5"/><path d="M38 36h30M38 50h30M38 64h20" stroke="#3a2c14" stroke-width="4" opacity=".55"/>',
  note: '<path d="M24 14h52v72H24z"/><path d="M34 32h32M34 46h32M34 60h20" stroke="#3a2c14" stroke-width="4" opacity=".55"/><path d="M62 66l14 14-6 6-14-14z" fill="#ffe9a8"/>',
  slam: '<path d="M50 8l14 30h18L56 62l8 30-14-12-14 12 8-30L18 38h18z"/><path d="M14 88h72" stroke-width="6" stroke-linecap="round"/>',
  veil: '<path d="M18 22c10 8 22 8 32 0s22-8 32 0v44c-10-8-22-8-32 0s-22 8-32 0z" opacity=".85"/><path d="M18 40c10 8 22 8 32 0s22-8 32 0M18 56c10 8 22 8 32 0s22-8 32 0" fill="none" stroke="#ffffff" stroke-width="3" opacity=".5"/>',
  mark: '<circle cx="50" cy="50" r="36" fill="none" stroke-width="7"/><circle cx="50" cy="50" r="20" fill="none" stroke-width="5" opacity=".7"/><path d="M50 34c3 7 9 10 9 16a9 9 0 1 1-18 0c0-6 5-9 9-16z" fill="#ffe9a8"/>',
  cut: '<path d="M16 78L78 16l6 6L22 84z"/><path d="M30 86L84 32l4 4L34 90z" opacity=".6"/>',
  quill: '<path d="M78 10C52 16 30 38 24 74l-6 14 12-4C62 76 80 48 78 10z"/><path d="M30 72C42 50 56 34 72 22" fill="none" stroke="#3a2c14" stroke-width="3" opacity=".5"/>',
  wind: '<path d="M14 34h44a12 12 0 1 0-12-12M8 54h58a12 12 0 1 1-12 12M20 74h30" fill="none" stroke-width="7" stroke-linecap="round"/>',
  ward: '<path d="M50 8l34 10v26c0 24-15 38-34 48C31 82 16 68 16 44V18z"/><path d="M50 30c4 9 12 13 12 22a12 12 0 1 1-24 0c0-8 7-13 12-22z" fill="#ffe9a8"/>',
  fan: '<path d="M50 88L14 34a44 44 0 0 1 72 0z"/><path d="M50 88L28 26M50 88V18M50 88l22-62" stroke="#3a2c14" stroke-width="3" opacity=".45"/>',
  avalanche: '<path d="M14 78l36-52 36 52z"/><path d="M30 78l20-30 20 30z" fill="#ffffff" opacity=".45"/><path d="M10 88h80" stroke-width="6" stroke-linecap="round"/>',
  index: '<path d="M26 12h48v76H26z"/><path d="M26 12h10v76H26z" fill="#3a2c14" opacity=".35"/><path d="M58 12v26l-8-6-8 6V12z" fill="#ffe9a8"/>',
  rain: '<path d="M26 44a18 18 0 1 1 6-35 22 22 0 0 1 40 6 16 16 0 0 1 2 29z"/><path d="M30 60l-4 14M50 60l-4 14M70 60l-4 14" stroke-width="6" stroke-linecap="round"/>',
  tome: '<path d="M24 10h52v80H24z"/><path d="M24 10h12v80H24z" fill="#3a2c14" opacity=".35"/><circle cx="58" cy="42" r="12" fill="#ffe9a8"/><path d="M46 68h24" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/>',
  volume: '<path d="M22 8h56v84H22z"/><path d="M22 26h56M22 74h56" stroke="#ffe9a8" stroke-width="5"/><path d="M40 42h20M40 54h20" stroke="#ffe9a8" stroke-width="4" opacity=".7"/>',
  brand: '<circle cx="50" cy="50" r="34" fill="none" stroke-width="7"/><path d="M50 26c5 11 14 15 14 25a14 14 0 1 1-28 0c0-9 8-15 14-25z"/>',
  phoenix: '<path d="M50 30c-4-12-18-20-32-18 6 8 8 14 8 22-6-2-10-6-14-10 2 16 12 28 26 32l-4 16 16-8 16 8-4-16c14-4 24-16 26-32-4 4-8 8-14 10 0-8 2-14 8-22-14-2-28 6-32 18z"/><circle cx="50" cy="34" r="7" fill="#ffe9a8"/>',
  eye: '<path d="M6 50c14-22 28-32 44-32s30 10 44 32c-14 22-28 32-44 32S20 72 6 50z"/><circle cx="50" cy="50" r="16" fill="#ffe9a8"/><circle cx="50" cy="50" r="7" fill="#3a2c14"/>',
  heart: '<path d="M50 88C20 64 12 44 12 30a19 19 0 0 1 38-6 19 19 0 0 1 38 6c0 14-8 34-38 58z"/><path d="M50 38c3 7 9 10 9 17a9 9 0 1 1-18 0c0-6 5-10 9-17z" fill="#ffe9a8"/>',
  ashfall: '<path d="M20 34a16 16 0 1 1 4-31 20 20 0 0 1 38 4 15 15 0 0 1 18 27z"/><circle cx="30" cy="56" r="4"/><circle cx="52" cy="66" r="4"/><circle cx="72" cy="54" r="4"/><circle cx="42" cy="82" r="4"/><circle cx="64" cy="84" r="4"/>',
  eternal: '<circle cx="50" cy="50" r="40" fill="none" stroke-width="6"/><path d="M50 24c5 12 15 17 15 28a15 15 0 1 1-30 0c0-10 9-16 15-28z"/>',
  chapter: '<path d="M50 24c-8-6-18-9-30-7v54c12-2 22 1 30 7 8-6 18-9 30-7V17c-12-2-22 1-30 7z"/><path d="M50 40l4 10 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1z" fill="#ffe9a8"/>',
  rising: '<path d="M50 22c-3-9-14-15-25-13 5 6 6 11 6 17-5-1-8-4-11-8 1 13 9 22 20 25l-3 12 13-6 13 6-3-12c11-3 19-12 20-25-3 4-6 7-11 8 0-6 1-11 6-17-11-2-22 4-25 13z"/><path d="M12 88h76" stroke-width="6" stroke-linecap="round"/>',
  star: '<path d="M50 6l12 28 30 3-23 20 7 30-26-16-26 16 7-30L8 37l30-3z"/>',
  flood: '<path d="M6 30c10-10 20-10 30 0s20 10 30 0 20-10 28 0v14c-8-10-18-10-28 0s-20 10-30 0-20-10-30 0z"/><path d="M6 58c10-10 20-10 30 0s20 10 30 0 20-10 28 0v14c-8-10-18-10-28 0s-20 10-30 0-20-10-30 0z" opacity=".65"/>',
  slowburn: '<circle cx="32" cy="72" r="12"/><circle cx="54" cy="78" r="14"/><circle cx="74" cy="70" r="10"/><path d="M50 22c4 9 11 12 11 20a11 11 0 1 1-22 0c0-7 6-11 11-20z" fill="#ffe9a8"/>',
  smudge: '<path d="M28 20h44v60H28z" opacity=".8"/><path d="M36 34c8 6 20-4 28 4M34 52c10 8 22-2 30 6M38 68c7 5 16-2 24 3" stroke="#2b2b2b" stroke-width="6" fill="none" opacity=".7"/>',
  kindle: '<path d="M20 78l24-8M80 78L56 70" stroke-width="8" stroke-linecap="round"/><path d="M50 18c4 10 13 14 13 24a13 13 0 1 1-26 0c0-9 8-14 13-24z"/>',
};

const ART_TO_GLYPH = {
  flame: 'flame', shield: 'shield', spark: 'spark', lash: 'lash', page: 'page',
  book: 'book', sparks: 'sparks', kindle: 'kindle', note: 'note', slam: 'slam',
  veil: 'veil', mark: 'mark', cut: 'cut', quill: 'quill', wind: 'wind',
  ward: 'ward', fan: 'fan', avalanche: 'avalanche', index: 'index', rain: 'rain',
  tome: 'tome', volume: 'volume', brand: 'brand', phoenix: 'phoenix',
  stance: 'ward', living: 'eye', heart: 'heart', ashfall: 'ashfall',
  eternal: 'eternal', chapter: 'chapter', rising: 'rising', star: 'star',
  flood: 'flood', slowburn: 'slowburn', smudge: 'smudge',
};

const TYPE_GRADIENTS = {
  attack: ['#7a2410', '#c6501e', '#f59a3c'],
  skill: ['#123c4a', '#1f6f7a', '#4fc3b0'],
  power: ['#3a1c5e', '#6d3bb0', '#c99aff'],
  curse: ['#2e2e33', '#4a4a52', '#7a7a85'],
};

/** The illustrated window at the top of a card face. */
export function cardArtSVG(def) {
  const [deep, mid, bright] = TYPE_GRADIENTS[def.type] || TYPE_GRADIENTS.skill;
  const glyph = GLYPHS[ART_TO_GLYPH[def.art] || 'flame'];
  return `<svg viewBox="0 0 200 120" class="card-art-svg" aria-hidden="true">`
    + `<defs><linearGradient id="cg-${def.id}" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="${bright}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/>`
    + `</linearGradient></defs>`
    + `<rect width="200" height="120" fill="url(#cg-${def.id})"/>`
    + `<circle cx="168" cy="18" r="34" fill="#ffffff" opacity=".14"/><circle cx="24" cy="108" r="26" fill="#000000" opacity=".18"/>`
    + `<g transform="translate(50,10)" fill="#fff7e0" stroke="#fff7e0">${glyph}</g></svg>`;
}

// ---- Creatures -------------------------------------------------------------
// Each enemy is a bold silhouette in its own palette with glowing eyes, so the
// three-enemy lineup reads instantly even at contact-sheet size.

const CREATURES = {
  imp: {
    body: '#4a2b6b', accent: '#b388ff', eye: '#ffd54f',
    svg: (c) => `<path d="M52 58C38 40 34 24 40 8c8 10 18 16 28 18z" fill="${c.body}"/><path d="M148 58c14-18 18-34 12-50-8 10-18 16-28 18z" fill="${c.body}"/>
      <ellipse cx="100" cy="118" rx="58" ry="56" fill="${c.body}"/>
      <ellipse cx="100" cy="140" rx="34" ry="30" fill="${c.accent}" opacity=".35"/>
      <path d="M44 160c-16 6-26 18-26 30 12 2 24-2 32-10z" fill="${c.body}"/>
      <path d="M156 160c16 6 26 18 26 30-12 2-24-2-32-10z" fill="${c.body}"/>
      <circle cx="78" cy="104" r="10" fill="${c.eye}"/><circle cx="122" cy="104" r="10" fill="${c.eye}"/>
      <circle cx="78" cy="106" r="4.5" fill="#1a1024"/><circle cx="122" cy="106" r="4.5" fill="#1a1024"/>
      <path d="M76 138c8 8 40 8 48 0l-6 12c-10 5-26 5-36 0z" fill="#1a1024"/>
      <path d="M84 142l4 8 4-8M108 142l4 8 4-8" fill="#fff7e0"/>`,
  },
  hound: {
    body: '#5e2413', accent: '#f59a3c', eye: '#ffe082',
    svg: (c) => `<path d="M164 92c16-10 24-28 22-48-12 8-20 20-24 34z" fill="${c.accent}"/>
      <path d="M168 100c10-4 16-14 16-26-8 4-14 12-16 22z" fill="#ffd54f"/>
      <path d="M58 96c30-16 76-16 104 2 10 8 12 26 4 38-30 14-76 14-106-2-10-10-10-28-2-38z" fill="${c.body}"/>
      <path d="M64 134l-4 40h16l4-38zM96 140l-2 34h16l2-34zM128 140l2 34h16l-2-34zM152 132l6 40h16l-6-42z" fill="${c.body}"/>
      <path d="M60 92C44 82 26 88 18 104c-6 12 0 26 14 30l34 6c10-14 8-36-6-48z" fill="${c.body}"/>
      <path d="M52 84c-4-14 2-26 12-32 4 12 2 24-4 34z" fill="${c.body}"/>
      <path d="M34 88c-8-8-10-18-6-28 8 6 12 14 12 24z" fill="${c.accent}"/>
      <circle cx="38" cy="106" r="6.5" fill="${c.eye}"/>
      <ellipse cx="20" cy="124" rx="7" ry="5" fill="#1a0d05"/>
      <path d="M16 132c8 5 20 5 28 0l-4 9c-7 3-15 3-20 0z" fill="#fff7e0"/>
      <path d="M84 94c8-6 22-8 32-4-6 5-14 7-22 6z" fill="${c.accent}"/>
      <path d="M104 106c5 5 6 12 4 18M128 104c5 5 6 12 4 18" stroke="${c.accent}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="88" cy="118" r="4" fill="${c.accent}"/><circle cx="142" cy="116" r="4" fill="${c.accent}"/>`,
  },
  wraith: {
    body: '#26355e', accent: '#7fb2ff', eye: '#b3e5fc',
    svg: (c) => `<path d="M100 14c34 0 52 26 52 58l8 96-20-14-14 18-12-16-14 16-12-16-14 16-14-18-20 14 8-96c0-32 18-58 52-58z" fill="${c.body}"/>
      <ellipse cx="100" cy="72" rx="30" ry="34" fill="#0d1526"/>
      <circle cx="88" cy="68" r="6" fill="${c.eye}"/><circle cx="112" cy="68" r="6" fill="${c.eye}"/>
      <path d="M88 92c6 4 18 4 24 0" stroke="${c.eye}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M52 118l-26 10 6 16 24-8zM148 118l26 10-6 16-24-8z" fill="${c.accent}" opacity=".75"/>
      <path d="M100 14c10 22 10 40 0 58-10-18-10-36 0-58z" fill="${c.accent}" opacity=".5"/>`,
  },
  bat: {
    body: '#3d2b52', accent: '#c99aff', eye: '#ffd54f',
    svg: (c) => `<path d="M86 88C58 56 30 44 6 48c12 6 18 14 20 24-7-3-13-3-20 1 8 6 12 12 13 20 6-4 12-5 18-3 4 6 10 10 18 11 8 1 20-4 31-13z" fill="${c.body}"/>
      <path d="M114 88c28-32 56-44 80-40-12 6-18 14-20 24 7-3 13-3 20 1-8 6-12 12-13 20-6-4-12-5-18-3-4 6-10 10-18 11-8 1-20-4-31-13z" fill="${c.body}"/>
      <path d="M86 88C66 66 44 56 26 56M114 88c20-22 42-32 60-32" stroke="${c.accent}" stroke-width="3" fill="none" opacity=".5"/>
      <ellipse cx="100" cy="116" rx="26" ry="34" fill="${c.body}"/>
      <path d="M82 88l-6-24 16 10zM118 88l6-24-16 10z" fill="${c.body}"/>
      <circle cx="90" cy="108" r="6" fill="${c.eye}"/><circle cx="110" cy="108" r="6" fill="${c.eye}"/>
      <path d="M90 126l4 8 4-8M102 126l4 8 4-8" fill="#fff7e0"/>
      <path d="M88 146l-4 16M112 146l4 16" stroke="${c.accent}" stroke-width="5" stroke-linecap="round"/>`,
  },
  golem: {
    body: '#33393f', accent: '#ffb74d', eye: '#ffcc80',
    svg: (c) => `<path d="M56 60h88v86H56z" fill="${c.body}"/>
      <path d="M72 22h56v40H72z" fill="${c.body}"/>
      <path d="M56 66L20 92l8 54 28-16zM144 66l36 26-8 54-28-16z" fill="${c.body}"/>
      <path d="M64 146h30v38H64zM106 146h30v38h-30z" fill="${c.body}"/>
      <circle cx="88" cy="42" r="6" fill="${c.eye}"/><circle cx="112" cy="42" r="6" fill="${c.eye}"/>
      <path d="M84 54h32" stroke="${c.eye}" stroke-width="4" stroke-linecap="round"/>
      <path d="M100 76l-10 22 12 10-8 24" stroke="${c.accent}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M66 92l14 8M134 92l-14 8" stroke="${c.accent}" stroke-width="4" stroke-linecap="round"/>
      <path d="M56 60h88v10H56z" fill="${c.accent}" opacity=".35"/>`,
  },
  revenant: {
    body: '#274036', accent: '#8be0b0', eye: '#ccffcc',
    svg: (c) => `<path d="M100 16c26 0 40 20 40 46l10 112-18-12-12 14-10-12-10 12-10-12-12 12-18-14 10-112c0-26 14-46 40-46z" fill="${c.body}"/>
      <ellipse cx="100" cy="64" rx="24" ry="28" fill="#0e1a13"/>
      <circle cx="90" cy="60" r="5.5" fill="${c.eye}"/><circle cx="110" cy="60" r="5.5" fill="${c.eye}"/>
      <path d="M150 30l14 120-10 2-12-118z" fill="${c.accent}"/>
      <path d="M150 30c8-12 20-18 30-18-2 12-10 22-22 28z" fill="${c.accent}" opacity=".8"/>
      <path d="M66 108h68" stroke="${c.accent}" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
  },
  serpent: {
    body: '#4a3a17', accent: '#ffd54f', eye: '#ff8a65',
    svg: (c) => `<path d="M40 176c30-6 24-34 52-40 26-6 20-30 44-40 20-8 16-28 30-44" fill="none" stroke="${c.body}" stroke-width="30" stroke-linecap="round"/>
      <path d="M40 176c30-6 24-34 52-40 26-6 20-30 44-40 20-8 16-28 30-44" fill="none" stroke="${c.accent}" stroke-width="6" stroke-linecap="round" opacity=".55"/>
      <ellipse cx="168" cy="46" rx="22" ry="17" fill="${c.body}"/>
      <circle cx="174" cy="40" r="5" fill="${c.eye}"/>
      <path d="M188 48l16-4-8 8 8 4z" fill="#ef5350"/>
      <path d="M156 30l-4-14 12 8zM170 26l2-14 10 10z" fill="${c.accent}"/>
      <path d="M66 140l8 10M100 112l8 10M132 84l8 10" stroke="${c.accent}" stroke-width="5" stroke-linecap="round"/>`,
  },
  knight: {
    body: '#3a4356', accent: '#ffd54f', eye: '#ffe082',
    svg: (c) => `<path d="M64 84h72v72H64z" fill="${c.body}"/>
      <path d="M70 30h60v52H70z" fill="${c.body}"/>
      <path d="M100 30c-2-14 6-22 18-24-2 10-8 18-18 24z" fill="#c62828"/>
      <path d="M78 56h44" stroke="${c.eye}" stroke-width="6" stroke-linecap="round"/>
      <path d="M100 62v16" stroke="${c.eye}" stroke-width="4" stroke-linecap="round"/>
      <path d="M28 92l30-10v46c0 20-12 32-30 40-18-8-30-20-30-40V82z" fill="${c.body}" transform="translate(24,10) scale(.85)"/>
      <path d="M52 118h12M58 106v24" stroke="${c.accent}" stroke-width="5" stroke-linecap="round"/>
      <path d="M150 60l34-34 6 6-34 34z" fill="#cfd8dc"/>
      <path d="M138 84l16 16-6 6-16-16z" fill="${c.accent}"/>
      <path d="M64 156h30v28H64zM106 156h30v28h-30z" fill="${c.body}"/>
      <path d="M84 100h32M84 118h32" stroke="${c.accent}" stroke-width="4" opacity=".7"/>`,
  },
  cataloguer: {
    body: '#4a2f1d', accent: '#ffcc80', eye: '#ffe0b2',
    svg: (c) => `<path d="M100 18c28 0 44 22 44 52l8 104h-24l-8-30-10 30h-20l-10-30-8 30H48l8-104c0-30 16-52 44-52z" fill="${c.body}"/>
      <ellipse cx="100" cy="66" rx="26" ry="30" fill="#1d1208"/>
      <circle cx="88" cy="62" r="10" fill="none" stroke="${c.accent}" stroke-width="3"/>
      <circle cx="112" cy="62" r="10" fill="none" stroke="${c.accent}" stroke-width="3"/>
      <circle cx="88" cy="62" r="3.5" fill="${c.eye}"/><circle cx="112" cy="62" r="3.5" fill="${c.eye}"/>
      <path d="M86 86c8 5 20 5 28 0" stroke="${c.eye}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M58 120c12-6 26-6 38 2 12-8 26-8 38-2v34c-12-6-26-6-38 2-12-8-26-8-38-2z" fill="#f3e9d2"/>
      <path d="M96 122v34" stroke="#8d6e63" stroke-width="3"/>
      <path d="M66 130c8-3 16-3 22 0M104 130c6-3 14-3 22 0" stroke="#8d6e63" stroke-width="3"/>
      <path d="M100 18l10-12 4 16z" fill="${c.accent}"/>`,
  },
  tyrant: {
    body: '#571f2e', accent: '#ffd54f', eye: '#ffecb3',
    svg: (c) => `<path d="M100 52c40 0 62 30 62 74l14 62H24l14-62c0-44 22-74 62-74z" fill="${c.body}"/>
      <path d="M38 126c20-14 42-20 62-20s42 6 62 20l6 30c-22-12-44-18-68-18s-46 6-68 18z" fill="#3d1220"/>
      <path d="M62 58c10 8 24 12 38 12s28-4 38-12l-6 18c-10 5-20 8-32 8s-22-3-32-8z" fill="${c.accent}" opacity=".85"/>
      <path d="M62 44l8-30 16 16 14-22 14 22 16-16 8 30z" fill="${c.accent}"/>
      <circle cx="70" cy="30" r="5" fill="#ef5350"/><circle cx="100" cy="22" r="6" fill="#4fc3f7"/><circle cx="130" cy="30" r="5" fill="#ba68c8"/>
      <ellipse cx="100" cy="86" rx="32" ry="36" fill="#20080f"/>
      <circle cx="86" cy="80" r="6.5" fill="${c.eye}"/><circle cx="114" cy="80" r="6.5" fill="${c.eye}"/>
      <path d="M84 104c10 6 22 6 32 0l-4 10c-8 3-16 3-24 0z" fill="#fff7e0"/>
      <path d="M100 124l-14 34h28z" fill="${c.accent}"/>
      <path d="M40 140c-16 4-26 14-28 28 12 2 24-2 32-10zM160 140c16 4 26 14 28 28-12 2-24-2-32-10z" fill="${c.body}"/>
      <path d="M164 96l8 64" stroke="${c.accent}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="163" cy="86" r="11" fill="${c.accent}"/>
      <path d="M60 150h80" stroke="${c.accent}" stroke-width="5" stroke-linecap="round" opacity=".8"/>`,
  },
};

/** A full enemy portrait SVG for the combat stage. */
export function enemyArtSVG(artKey) {
  const creature = CREATURES[artKey] || CREATURES.imp;
  return `<svg viewBox="0 0 200 200" class="enemy-svg" aria-hidden="true">`
    + `<ellipse cx="100" cy="186" rx="62" ry="10" fill="#000000" opacity=".35"/>`
    + creature.svg(creature)
    + `</svg>`;
}

/** The Archivist: hooded keeper with a lantern and a burning page. */
export function playerArtSVG() {
  return `<svg viewBox="0 0 200 200" class="player-svg" aria-hidden="true">`
    + `<ellipse cx="100" cy="186" rx="56" ry="10" fill="#000000" opacity=".35"/>`
    + `<path d="M100 22c30 0 46 24 46 54l10 100H44l10-100c0-30 16-54 46-54z" fill="#1f5f5b"/>`
    + `<path d="M100 22c30 0 46 24 46 54l2 20c-14-10-30-14-48-14s-34 4-48 14l2-20c0-30 16-54 46-54z" fill="#2b7a72"/>`
    + `<ellipse cx="100" cy="72" rx="27" ry="31" fill="#f2c79b"/>`
    + `<path d="M73 66c0-22 12-34 27-34s27 12 27 34c-8-12-16-16-27-16s-19 4-27 16z" fill="#14423f"/>`
    + `<circle cx="89" cy="74" r="4" fill="#263238"/><circle cx="111" cy="74" r="4" fill="#263238"/>`
    + `<path d="M90 90c6 4 14 4 20 0" stroke="#8d5a33" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    + `<path d="M58 128c12-6 26-6 38 2 12-8 26-8 38-2v32c-12-6-26-6-38 2-12-8-26-8-38-2z" fill="#f3e9d2"/>`
    + `<path d="M96 130v32" stroke="#8d6e63" stroke-width="3"/>`
    + `<path d="M100 138c3 6 8 8 8 14a8 8 0 1 1-16 0c0-5 4-8 8-14z" fill="#f59a3c"/>`
    + `<path d="M146 108h22v30h-22z" fill="#37474f"/><path d="M152 114h10v18h-10z" fill="#ffd54f"/><path d="M150 108c0-8 14-8 14 0" fill="none" stroke="#37474f" stroke-width="4"/>`
    + `<path d="M100 176h44M56 176h44" stroke="#ffd54f" stroke-width="5" stroke-linecap="round" opacity=".8"/>`
    + `</svg>`;
}

// ---- UI icons ---------------------------------------------------------------
// One stroke style (24x24, round caps) so intents, statuses, map nodes and
// relics all read as a single icon family.

const ICON_PATHS = {
  sword: '<path d="M5 19L17 7M14 4l6 6M17 4l3 3-3 3M4 14l6 6M7 21l-3-3 3-3"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',
  buff: '<path d="M5 15l7-7 7 7M5 20l7-7 7 7"/>',
  hex: '<path d="M12 4a8 8 0 1 1-8 8 6 6 0 1 0 6-6 4 4 0 1 1-4 4"/>',
  summon: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  heart: '<path d="M12 20C5 15 3 11 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 3-2 7-9 12z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9c-.6-1-1.6-1.5-3-1.5-1.7 0-3 1-3 2.3 0 3.4 6 1.8 6 4.4 0 1.3-1.3 2.3-3 2.3-1.4 0-2.5-.6-3.2-1.7"/>',
  deck: '<path d="M7 4h11v14H7z"/><path d="M4 7v13h11"/>',
  flame: '<path d="M12 3c1.5 4 5 6 5 10a5 5 0 1 1-10 0c0-2.4 1.4-4 2.5-6 .4 1.4 1.1 2.3 2.1 2.9C11 7.6 11.4 5.2 12 3z"/>',
  exposed: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  dimmed: '<path d="M5 9l7 7 7-7M5 4l7 7 7-7"/>',
  might: '<path d="M12 20V7M6 12l6-6 6 6M5 21h14"/>',
  skull: '<path d="M12 3a8 8 0 0 1 8 8c0 3-1.6 4.6-3 5.6V20H7v-3.4C5.6 15.6 4 14 4 11a8 8 0 0 1 8-8z"/><circle cx="8.6" cy="11.5" r="1.6"/><circle cx="15.4" cy="11.5" r="1.6"/><path d="M10 20v-2.4M14 20v-2.4"/>',
  campfire: '<path d="M12 4c1.2 3.4 4.2 5 4.2 8.4A4.2 4.2 0 1 1 7.8 12C7.8 9.6 9.4 8 10.6 6.4c.3 1.1.9 1.9 1.8 2.4C12 7 12.1 5.4 12 4z"/><path d="M4 20l16-3M4 17l16 3"/>',
  question: '<path d="M9 9.5A3.2 3.2 0 1 1 12 13v2.4"/><circle cx="12" cy="19" r="1.2"/>',
  chest: '<path d="M3 10h18v9H3z"/><path d="M3 10c0-3 4-5 9-5s9 2 9 5"/><path d="M12 10v4"/><circle cx="12" cy="15.5" r="1.4"/>',
  crown: '<path d="M4 18h16M4 18L3 8l5.5 4L12 5l3.5 7L21 8l-1 10z"/>',
  bookmark: '<path d="M7 3h10v18l-5-4-5 4z"/>',
  lens: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  inkstone: '<path d="M4 15c2-5 6-8 8-8s6 3 8 8c-2 3-5 5-8 5s-6-2-8-5z"/><circle cx="12" cy="13" r="2.4"/>',
  quill: '<path d="M19 4C11 6 6 12 5 19l-1 2 2-1C13 19 18 12 19 4z"/><path d="M7 17C9 12 12 9 16 7"/>',
  seal: '<circle cx="12" cy="10" r="6"/><path d="M8 15l-2 6 6-3 6 3-2-6"/>',
  purse: '<path d="M7 8h10l1.5 11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z"/><path d="M9 8c0-2.4 6-2.4 6 0M9 13h6"/>',
  binding: '<path d="M6 4h13v16H6z"/><path d="M6 4v16M6 8h13M6 16h13"/>',
  page: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 15h5"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.5 11.5L20 3M16 7l3 3M13.5 9.5l2.5 2.5"/>',
  feather: '<path d="M20 4C12 5 6 11 5 19c8-1 14-7 15-15z"/><path d="M5 19C8 13 12 9 17 7M5 19l-1 2"/>',
  'potion-red': '<path d="M10 3h4M11 3v5l-4.5 8A3 3 0 0 0 9 21h6a3 3 0 0 0 2.5-5L13 8V3"/>',
  'potion-orange': '<path d="M10 3h4M11 3v5l-4.5 8A3 3 0 0 0 9 21h6a3 3 0 0 0 2.5-5L13 8V3"/>',
  'potion-blue': '<path d="M10 3h4M11 3v5l-4.5 8A3 3 0 0 0 9 21h6a3 3 0 0 0 2.5-5L13 8V3"/>',
  energy: '<circle cx="12" cy="12" r="9"/><path d="M12 6c1 2.6 3.4 4 3.4 6.8A3.4 3.4 0 1 1 8.6 12C8.6 10 10 8.6 12 6z"/>',
  draw: '<path d="M4 17V7h12v10z"/><path d="M8 20h12V10"/>',
  discard: '<path d="M4 7h12v10H4z"/><path d="M8 4h12v10"/>',
  exhaust: '<path d="M12 4c1.2 3.4 4.2 5 4.2 8.4A4.2 4.2 0 1 1 7.8 12C7.8 9.6 9.4 8 10.6 6.4c.3 1.1.9 1.9 1.8 2.4C12 7 12.1 5.4 12 4z"/><path d="M5 5l14 14"/>',
  sound: '<path d="M4 10v4h3l5 4V6l-5 4z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>',
  mute: '<path d="M4 10v4h3l5 4V6l-5 4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.8 2.8 0 1 1 12 12.2v1.6"/><circle cx="12" cy="17" r="1.1"/>',
  check: '<path d="M4 12.5l5.5 5.5L20 6.5"/>',
  lock: '<path d="M6 11h12v9H6z"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>',
};

/** One UI icon as inline SVG; inherits the surrounding text color. */
export function iconSVG(name, size = 20) {
  const path = ICON_PATHS[name] || ICON_PATHS.flame;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

/** Icon + label for an enemy intent pill. */
export function intentIcon(move) {
  if (!move) return 'flame';
  if (move.kind === 'attack') return 'sword';
  if (move.kind === 'defend') return 'shield';
  if (move.kind === 'buff') return 'buff';
  if (move.kind === 'summon') return 'summon';
  return 'hex';
}

/** Status chip metadata: icon, label and the tooltip a player reads. */
export const STATUS_INFO = {
  scorched: { icon: 'flame', label: 'Scorched', desc: 'At the start of its turn, takes damage equal to Scorched, then Scorched drops by 1. Ignores Block.' },
  exposed: { icon: 'exposed', label: 'Exposed', desc: 'Takes 50% more damage. Drops by 1 at the end of its turn.' },
  dimmed: { icon: 'dimmed', label: 'Dimmed', desc: 'Deals 25% less damage. Drops by 1 at the end of its turn.' },
  might: { icon: 'might', label: 'Might', desc: 'Attacks deal this much extra damage per hit.' },
};

/** Map node icons by room type. */
export const NODE_ICONS = {
  battle: 'sword',
  elite: 'skull',
  rest: 'campfire',
  shop: 'coin',
  event: 'question',
  treasure: 'chest',
  boss: 'crown',
};

/** Power chip metadata shown beside the player in combat. */
export const POWER_INFO = {
  'scribe-stance': { label: 'Scribe Stance', desc: 'Gain Block at the start of your turn.' },
  'living-index': { label: 'Living Index', desc: 'Draw extra cards each turn.' },
  'ember-heart': { label: 'Ember Heart', desc: 'Scorched you apply is stronger.' },
  'eternal-flame': { label: 'Eternal Flame', desc: 'Gain extra Energy each turn.' },
  'slow-burn': { label: 'Slow Burn', desc: 'At end of turn, Scorched spreads to all enemies.' },
};
