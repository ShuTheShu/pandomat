// Generates the panda sprites (3 views × 5 poses) from one set of shapes so that size, outline and
// colours never differ between poses. Style after the owner's reference images (round head, small
// body, slanted eye patches with highlights, blush); only the south view has eyes (AGENTS.md).
// Output: src/assets/sprites/panda[-<outfit>]-<view>[-<pose>].svg – committed source assets, documented in
// docs/legal/asset-licenses.md and assets-manifest.json. Run: node tools/generate-panda-sprites.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'sprites')
const VIEWBOX = '8 4 88 96' // shared by all views and poses (sprites.ts: aspect 96/88)

const C = {
  black: '#2d2b31',
  line: '#3b2f2a',
  white: '#fbf8f2',
  shade: '#ece5d8',
  inner: '#55505a',
  blush: '#f2a1b3',
  tongue: '#e0788f',
  tear: '#7cc4ee',
}

const r = (n) => Math.round(n * 10) / 10
const ellipse = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(rx)}" ry="${r(ry)}" fill="${fill}"${extra}/>`
const circle = (cx, cy, rad, fill, extra = '') =>
  `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rad)}" fill="${fill}"${extra}/>`
const rot = (deg, cx, cy) => ` transform="rotate(${r(deg)} ${r(cx)} ${r(cy)})"`
const outlined = (shapes) =>
  `<g stroke="${C.line}" stroke-width="3" stroke-linejoin="round">${shapes.join('')}</g>`

/** Pose parameters shared by all views. */
const POSES = {
  idle: { head: 0, footL: 0, footR: 0, arms: 'down', eyes: 'open', squash: 0 },
  stepA: { head: -1, footL: -4, footR: 1, arms: 'swingA', eyes: 'open', squash: 0 },
  stepB: { head: -1, footL: 1, footR: -4, arms: 'swingB', eyes: 'open', squash: 0 },
  bend: { head: 6, footL: 0, footR: 0, arms: 'reach', eyes: 'open', squash: 3 },
  happy: { head: -2, footL: 0, footR: 0, arms: 'up', eyes: 'happy', squash: 0 },
  // Finished, but the goal was not reached (owner feedback on the UX round): head down, eyes
  // looking down, a frown and a tear.
  sad: { head: 3, footL: 0, footR: 0, arms: 'down', eyes: 'sad', squash: 1 },
}

/** A tear below an eye (sad pose); drawn last, so no outfit covers it. */
function tear(x, y) {
  return path(
    `M${r(x)} ${r(y)} C${r(x + 3.8)} ${r(y + 5.2)} ${r(x + 4.4)} ${r(y + 8.2)} ${r(x)} ${r(y + 9.6)} C${r(x - 4.4)} ${r(y + 8.2)} ${r(x - 3.8)} ${r(y + 5.2)} ${r(x)} ${r(y)} Z`,
    C.tear,
    ` stroke="${C.line}" stroke-width="1.2" stroke-linejoin="round"`,
  )
}

function shadow() {
  return ellipse(50, 95.5, 28, 4.5, C.line, ' opacity="0.16"')
}

// Outfits (PD-042): the same panda with clothes on top. An outfit may recolour the body (suit) and
// the ears (hood) and adds shapes on the body and on the head; shapes inside the body or head are
// clipped to its outline, so every pose and view keeps the panda's size and silhouette.
const BODY_CLIP = 'pg-body'
const HEAD_CLIP = 'pg-head'
const clipped = (id, shapes) => `<g clip-path="url(#${id})">${shapes.join('')}</g>`
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`
const thin = (width, color = C.line) => ` stroke="${color}" stroke-width="${width}" stroke-linejoin="round"`
/** Shifts every number in a path by (dx, dy): x and y alternate, as in the paths below. */
const shift = (d, dx, dy) => {
  let i = 0
  return d.replace(/-?\d+(\.\d+)?/g, (n) => String(r(Number(n) + (i++ % 2 === 0 ? dx : dy))))
}

/** Body and head ellipses per view and pose, shared by the drawing and the clip paths. */
function frame(view, p) {
  const h = p.head
  const sq = p.squash
  const forward = p.arms === 'reach' ? 4 : 0
  return view === 'east'
    ? { body: [47, 72 + sq, 24, 19 - sq], head: [55 + forward, 42 + h, 31, 27], h, sq }
    : { body: [50, 72 + sq, 25, 19 - sq], head: [50, 42 + h, 33, 28], h, sq }
}

const NINJA = {
  suit: '#2f3a56',
  seam: '#1d2438',
  knot: '#4a5880',
  sash: '#d1394a',
  body(view, f) {
    const s = f.sq
    const band = clipped(BODY_CLIP, [
      `<rect x="0" y="${r(74 + s)}" width="100" height="7" fill="${this.sash}"/>`,
    ])
    const tails = {
      south: path(shift('M66 77 L80 86 L74 88 Z', 0, s), this.sash, thin(1.8)),
      east: path(shift('M27 77 L14 85 L20 88 Z', 0, s), this.sash, thin(1.8)),
      north: [
        path(shift('M50 77 L43 90 L47 91 Z', 0, s), this.sash, thin(1.8)),
        path(shift('M50 77 L57 89 L53 91 Z', 0, s), this.sash, thin(1.8)),
        circle(50, 77 + s, 3.5, this.sash, thin(1.8)),
      ].join(''),
    }
    return [band, tails[view]]
  },
  head(view, f) {
    const [cx, cy, rx, ry] = f.head
    const h = f.h
    const outline = ellipse(cx, cy, rx, ry, 'none', thin(3))
    if (view === 'north') {
      // The hood covers the whole back of the head; its knot sits at the back.
      return [
        path(
          `M${r(cx)} ${r(24 + h)} C${r(cx + 9)} ${r(26 + h)} ${r(cx + 15)} ${r(32 + h)} ${r(cx + 17)} ${r(40 + h)} L${r(cx + 12)} ${r(41 + h)} C${r(cx + 9)} ${r(34 + h)} ${r(cx + 5)} ${r(30 + h)} ${r(cx)} ${r(28 + h)} Z`,
          this.knot,
          thin(1.8),
        ),
        circle(cx, 24 + h, 4, this.knot, thin(1.8)),
      ]
    }
    // The mask leaves only a band around the eyes free.
    const top = `M${r(cx - 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 9)} Q${r(cx)} ${r(cy - 15)} ${r(cx - 40)} ${r(cy - 9)} Z`
    const bottom = `M${r(cx - 40)} ${r(cy + 7)} Q${r(cx)} ${r(cy + 13)} ${r(cx + 40)} ${r(cy + 7)} L${r(cx + 40)} ${r(cy + 40)} L${r(cx - 40)} ${r(cy + 40)} Z`
    const tail =
      view === 'south'
        ? 'M80 24 C88 20 92 22 95 18 C93 27 88 29 81 28 Z'
        : 'M27 26 C19 21 14 23 10 19 C12 28 18 31 26 31 Z'
    return [
      clipped(HEAD_CLIP, [
        path(top, this.suit),
        path(bottom, this.suit),
        path(
          `M${r(cx - 40)} ${r(cy - 9)} Q${r(cx)} ${r(cy - 15)} ${r(cx + 40)} ${r(cy - 9)}`,
          'none',
          thin(2, this.seam),
        ),
        path(
          `M${r(cx - 40)} ${r(cy + 7)} Q${r(cx)} ${r(cy + 13)} ${r(cx + 40)} ${r(cy + 7)}`,
          'none',
          thin(2, this.seam),
        ),
      ]),
      outline,
      path(shift(tail, 0, h), this.suit, thin(1.8)),
    ]
  },
}

const KARATE = {
  gi: '#f3f5f7',
  fold: '#6b7580',
  belt: '#2d2b31',
  band: '#d1394a',
  body(view, f) {
    const s = f.sq
    const lapels = {
      south: 'M38 54 L54 78 M62 54 L46 78',
      east: 'M61 55 L52 78',
      north: '',
    }[view]
    const knot = {
      south: path(shift('M48 79 L42 90 L46 91 L50 81 L54 91 L58 90 L52 79 Z', 0, s), this.belt, thin(1.2)),
      east: path(shift('M60 79 L57 90 L61 91 L63 81 Z', 0, s), this.belt, thin(1.2)),
      north: '',
    }[view]
    return [
      clipped(BODY_CLIP, [
        ...(lapels === '' ? [] : [path(shift(lapels, 0, s), 'none', thin(3.5, this.fold))]),
        `<rect x="0" y="${r(76 + s)}" width="100" height="6" fill="${this.belt}"/>`,
      ]),
      knot,
    ]
  },
  head(view, f) {
    const [cx, cy] = f.head
    const h = f.h
    const band = `M${r(cx - 40)} ${r(cy - 17)} Q${r(cx)} ${r(cy - 25)} ${r(cx + 40)} ${r(cy - 17)} L${r(cx + 40)} ${r(cy - 10)} Q${r(cx)} ${r(cy - 18)} ${r(cx - 40)} ${r(cy - 10)} Z`
    const ends = {
      south: path(shift('M80 27 C88 26 92 30 95 27 C93 35 87 35 81 32 Z', 0, h), this.band, thin(1.8)),
      east: path(shift('M27 27 C19 26 14 30 10 27 C12 35 19 35 26 32 Z', 0, h), this.band, thin(1.8)),
      north: [
        path(shift('M50 28 L45 42 L49 43 Z', 0, h), this.band, thin(1.8)),
        path(shift('M50 28 L56 41 L52 43 Z', 0, h), this.band, thin(1.8)),
        circle(50, 28 + h, 3.5, this.band, thin(1.8)),
      ].join(''),
    }[view]
    return [
      clipped(HEAD_CLIP, [
        path(band, this.band),
        path(
          `M${r(cx - 40)} ${r(cy - 17)} Q${r(cx)} ${r(cy - 25)} ${r(cx + 40)} ${r(cy - 17)}`,
          'none',
          thin(1.5),
        ),
      ]),
      ends,
    ]
  },
}

/** A cherry blossom (the collectible before PD-041) as hair decoration, centred at (cx, cy). */
function hairBlossom(cx, cy, size) {
  const k = size / 42
  const petal = (deg) =>
    `<path d="M0 -7 C-15 -14 -18 -33 -7 -42 L0 -36 L7 -42 C18 -33 15 -14 0 -7 Z" transform="rotate(${deg})"/>`
  return [
    `<g transform="translate(${r(cx)} ${r(cy)}) scale(${r(k * 100) / 100})" fill="#f7b6c6" stroke="#c4587a" stroke-width="${r(1.8 / k)}" stroke-linejoin="round">${[0, 72, 144, 216, 288].map(petal).join('')}</g>`,
    circle(cx, cy, size * 0.24, '#fbe08f', thin(1.6, '#c98f2a')),
  ].join('')
}

const GIRL = {
  lash: C.black,
  body() {
    return []
  },
  head(view, f) {
    const h = f.h
    const line = (d) =>
      path(shift(d, 0, h), 'none', ` stroke="${this.lash}" stroke-width="1.8" stroke-linecap="round"`)
    if (view === 'south')
      return [
        // Three lashes above the outer side of each eye patch.
        line('M30 37 L26.5 34.5 M32.5 34.5 L30 31 M35.5 33 L34.5 29'),
        line('M70 37 L73.5 34.5 M67.5 34.5 L70 31 M64.5 33 L65.5 29'),
        hairBlossom(34, 21 + h, 13),
      ]
    if (view === 'east') {
      const fw = f.head[0] - 55
      return [
        path(
          shift('M74 35 L76.5 31 M70.5 33.5 L71 29 M67 34 L65.5 30', fw, h),
          'none',
          ` stroke="${this.lash}" stroke-width="1.8" stroke-linecap="round"`,
        ),
        hairBlossom(51 + fw, 18 + h, 13),
      ]
    }
    return [hairBlossom(36, 22 + h, 13)]
  },
}

// Five more outfits (owner, 2026-11-27): „Eine Ballarina (mit Tütü), einen Reisbauern (mit Hut, siehe
// Bild), einen Ritter, einen Fußballspieler und ein Mädchen mit einer langen Haaren“.
const BALLERINA = {
  suit: '#f7c9d8',
  tutu: '#fde3ec',
  frill: '#e9a6bf',
  gold: '#f4c542',
  goldLine: '#b88a1c',
  gem: '#e85d8a',
  body(view, f) {
    const s = f.sq
    const dx = view === 'east' ? -3 : 0
    // A wide, scalloped tutu around the waist; it reaches beyond the body, as a tutu does.
    const skirt =
      'M20 77 Q50 70 80 77 L84 83 Q79 88 74 85 Q69 90 62 86 Q56 91 50 87 Q44 91 38 86 Q31 90 26 85 Q21 88 16 83 Z'
    return [
      path(shift(skirt, dx, s), this.tutu, thin(1.8)),
      path(shift('M19 80 Q50 86 81 80', dx, s), 'none', thin(1.4, this.frill)),
    ]
  },
  head(view, f) {
    const h = f.h
    const dx = view === 'east' ? f.head[0] - 55 + 5 : 0
    const tiara = 'M41 17 L43 9.5 L46.5 14 L50 6.5 L53.5 14 L57 9.5 L59 17 Q50 14.5 41 17 Z'
    return [
      path(shift(tiara, dx, h), this.gold, thin(1.5, this.goldLine)),
      circle(50 + dx, 11.5 + h, 1.7, this.gem),
    ]
  },
}

const FARMER = {
  shirt: '#4a73b3',
  seam: '#2d4f86',
  button: '#e9eef6',
  straw: '#dcc07a',
  weave: '#a8853f',
  body(view, f) {
    const s = f.sq
    if (view === 'north')
      return [clipped(BODY_CLIP, [path(shift('M50 68 L50 92', 0, s), 'none', thin(1.5, this.seam))])]
    const x = view === 'east' ? 60 : 50
    return [
      clipped(BODY_CLIP, [path(shift(`M${x} 66 L${x} 92`, 0, s), 'none', thin(2, this.seam))]),
      circle(x, 76 + s, 1.7, this.button, thin(1, this.seam)),
      circle(x, 84 + s, 1.7, this.button, thin(1, this.seam)),
    ]
  },
  head(view, f) {
    const h = f.h
    const dx = view === 'east' ? f.head[0] - 55 + 4 : 0
    // A wide, flat cone of woven straw; the ears peek out below the brim.
    const hat = 'M50 6 L90 26 Q50 33 10 26 Z'
    const lines = 'M50 6 L30 28.5 M50 6 L50 30.5 M50 6 L70 28.5 M24 19 Q50 24 76 19 M37 12.5 Q50 15 63 12.5'
    return [
      path(shift(hat, dx, h), this.straw, thin(2)),
      path(shift(lines, dx, h), 'none', thin(1.2, this.weave)),
      circle(50 + dx, 6 + h, 1.8, this.weave),
    ]
  },
}

const KNIGHT = {
  armor: '#c9d1da',
  helmet: '#b7c0ca',
  plate: '#7f8b98',
  shield: '#c8323e',
  cross: '#f4c542',
  plume: '#d1394a',
  body(view, f) {
    const s = f.sq
    const plates = clipped(BODY_CLIP, [path(shift('M20 80 Q50 87 80 80', 0, s), 'none', thin(2, this.plate))])
    if (view !== 'south') return [plates]
    return [
      plates,
      path(shift('M44 72.5 L56 72.5 L56 79.5 Q50 86 44 79.5 Z', 0, s), this.shield, thin(1.5)),
      path(shift('M50 74 L50 83 M45.5 77 L54.5 77', 0, s), 'none', thin(1.8, this.cross)),
    ]
  },
  head(view, f) {
    const [cx, cy] = f.head
    const h = f.h
    const plume = {
      south: 'M50 15 C46 6 52 1 60 3 C56 6 54 10 53 15 Z',
      east: 'M52 16 C51 7 45 3 37 5 C42 8 46 11 48 17 Z',
      north: 'M50 15 C46 6 52 1 60 3 C56 6 54 10 53 15 Z',
    }[view]
    const dx = view === 'east' ? cx - 55 : 0
    if (view === 'north') return [path(shift(plume, 0, h), this.plume, thin(1.6))]
    const cap = `M${r(cx - 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 13)} Q${r(cx)} ${r(cy - 19)} ${r(cx - 40)} ${r(cy - 13)} Z`
    const guardX = view === 'east' ? cx + 14 : cx
    return [
      clipped(HEAD_CLIP, [
        path(cap, this.helmet),
        path(
          `M${r(cx - 40)} ${r(cy - 13)} Q${r(cx)} ${r(cy - 19)} ${r(cx + 40)} ${r(cy - 13)}`,
          'none',
          thin(1.8),
        ),
      ]),
      `<rect x="${r(guardX - 2.2)}" y="${r(cy - 17)}" width="4.4" height="15" rx="1.5" fill="${this.helmet}"${thin(1.4)}/>`,
      path(shift(plume, dx, h), this.plume, thin(1.6)),
    ]
  },
}

// Owner, 2026-11-28: „Kann der Fussballer ein bisschen mehr aussehen wie Cristiano Ronaldo?“ – a
// star's trademarks (red shirt, green shorts, the 7, a gelled quiff), not a portrait and no name.
const FOOTBALL = {
  jersey: '#d63a3a',
  shorts: '#1f8a4c',
  trim: '#1f8a4c',
  number: '#ffffff',
  hair: '#2a1c14',
  shine: '#5a4335',
  body(view, f) {
    const s = f.sq
    const shorts = clipped(BODY_CLIP, [
      `<rect x="0" y="${r(84 + s)}" width="100" height="20" fill="${this.shorts}"/>`,
      path(shift('M0 84 L100 84', 0, s), 'none', thin(1.5)),
    ])
    const text = (x, y, size) =>
      `<text x="${r(x)}" y="${r(y + s)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${size}" text-anchor="middle" fill="${this.number}" stroke="${C.line}" stroke-width="0.6">7</text>`
    // The number sits on the chest and, between head and tail, on the back.
    if (view === 'south') return [shorts, text(50, 81.5, 10)]
    if (view === 'north') return [shorts, text(50, 79.8, 10)]
    return [shorts, text(40, 81, 8)]
  },
  head(view, f) {
    const [cx, cy] = f.head
    const p = (x, y) => `${r(cx + x)} ${r(cy + y)}`
    // Short dark hair on top of the head, and a quiff swept up at the front.
    if (view === 'north') {
      // From behind the head is all hair (`hood`); the quiff peeks over the top.
      return [
        path(`M${p(-14, -26)} C${p(-14, -36)} ${p(10, -37)} ${p(16, -27)} Z`, this.hair, thin(2)),
        path(
          `M${p(-12, -12)} Q${p(0, -17)} ${p(12, -12)}`,
          'none',
          ` stroke="${this.shine}" stroke-width="1.6" stroke-linecap="round"`,
        ),
      ]
    }
    const cap =
      view === 'south'
        ? `M${p(-40, -40)} L${p(40, -40)} L${p(40, -8)} Q${p(30, -16)} ${p(12, -14)} Q${p(-8, -11)} ${p(-22, -17)} Q${p(-32, -14)} ${p(-40, -8)} Z`
        : `M${p(-40, -40)} L${p(40, -40)} L${p(40, -18)} Q${p(14, -20)} ${p(-4, -12)} Q${p(-20, -4)} ${p(-40, 6)} Z`
    const quiff =
      view === 'south'
        ? `M${p(-20, -18)} C${p(-24, -30)} ${p(-6, -36)} ${p(10, -34)} C${p(20, -33)} ${p(24, -29)} ${p(20, -24)} C${p(12, -27)} ${p(2, -24)} ${p(-4, -17)} Z`
        : `M${p(-6, -22)} C${p(-4, -31)} ${p(12, -34)} ${p(26, -29)} C${p(22, -26)} ${p(20, -22)} ${p(22, -17)} Z`
    const shine =
      view === 'south'
        ? `M${p(-12, -25)} Q${p(-2, -31)} ${p(10, -29)}`
        : `M${p(4, -26)} Q${p(12, -30)} ${p(20, -28)}`
    return [
      clipped(HEAD_CLIP, [path(cap, this.hair)]),
      ellipse(cx, cy, f.head[2], f.head[3], 'none', thin(3)),
      path(quiff, this.hair, thin(2)),
      path(shine, 'none', ` stroke="${this.shine}" stroke-width="1.6" stroke-linecap="round"`),
    ]
  },
}

const LONGHAIR = {
  hair: '#6e4326',
  strand: '#4f2f19',
  back(view) {
    if (view === 'north') return []
    // Long hair behind head and body; it shows beside the body down to the feet.
    const d =
      view === 'south'
        ? 'M19 34 C10 50 12 74 16 87 C24 92 31 90 35 85 L65 85 C69 90 76 92 84 87 C88 74 90 50 81 34 Z'
        : 'M30 28 C18 42 15 68 20 87 C28 92 37 90 41 84 L46 40 Z'
    const strands =
      view === 'south' ? 'M20 50 C17 64 18 76 21 85 M80 50 C83 64 82 76 79 85' : 'M27 45 C22 60 22 74 25 86'
    return [path(d, this.hair, thin(2)), path(strands, 'none', thin(1.3, this.strand))]
  },
  body() {
    return []
  },
  head(view, f) {
    const [cx, cy] = f.head
    const h = f.h
    const hang =
      'M27 50 C25 63 26 74 29 84 Q33 89 37 85 Q41 90 45 86 Q50 91 55 86 Q59 90 63 85 Q67 89 71 84 C74 74 75 63 73 50'
    if (view === 'north')
      return [
        // Filled from inside the head, outlined only at the sides and the wavy end: no line where
        // the hair leaves the head.
        path(shift(`${hang} Z`, 0, h / 2), this.hair),
        path(shift(hang, 0, h / 2), 'none', thin(2)),
        path(
          shift('M41 54 C39 66 40 76 41 85 M59 54 C61 66 60 76 59 85 M50 56 L50 86', 0, h / 2),
          'none',
          thin(1.3, this.strand),
        ),
      ]
    const fringe =
      view === 'south'
        ? `M${r(cx - 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 15)} Q${r(cx + 27)} ${r(cy - 10)} ${r(cx + 18)} ${r(cy - 17)} Q${r(cx + 9)} ${r(cy - 10)} ${r(cx)} ${r(cy - 18)} Q${r(cx - 9)} ${r(cy - 10)} ${r(cx - 18)} ${r(cy - 17)} Q${r(cx - 27)} ${r(cy - 10)} ${r(cx - 40)} ${r(cy - 15)} Z`
        : `M${r(cx - 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 40)} L${r(cx + 40)} ${r(cy - 15)} Q${r(cx + 24)} ${r(cy - 9)} ${r(cx + 15)} ${r(cy - 17)} Q${r(cx + 4)} ${r(cy - 8)} ${r(cx - 8)} ${r(cy - 6)} L${r(cx - 40)} ${r(cy + 30)} Z`
    return [
      clipped(HEAD_CLIP, [path(fringe, this.hair)]),
      ellipse(cx, cy, f.head[2], f.head[3], 'none', thin(3)),
    ]
  },
}

/** Outfit specs; `classic` draws the panda exactly as before the outfits existed. */
const OUTFITS = {
  classic: { title: 'Panda' },
  ninja: { title: 'Ninja-Panda', suit: NINJA.suit, ears: NINJA.suit, hood: NINJA.suit, spec: NINJA },
  karate: { title: 'Karate-Panda', suit: KARATE.gi, spec: KARATE },
  girl: { title: 'Panda-Mädchen', spec: GIRL },
  ballerina: { title: 'Ballerina-Panda', suit: BALLERINA.suit, spec: BALLERINA },
  farmer: { title: 'Reisbauer-Panda', suit: FARMER.shirt, spec: FARMER },
  knight: { title: 'Ritter-Panda', suit: KNIGHT.armor, hood: KNIGHT.helmet, spec: KNIGHT },
  football: { title: 'Fußball-Panda', suit: FOOTBALL.jersey, hood: FOOTBALL.hair, spec: FOOTBALL },
  longhair: { title: 'Panda mit langen Haaren', hood: LONGHAIR.hair, spec: LONGHAIR },
}

/** Clip paths for the outfit shapes and the outfit's layers for one view and pose. */
function dress(outfit, view, p) {
  const o = OUTFITS[outfit]
  if (o.spec === undefined) return { defs: '', back: [], body: [], head: [] }
  const f = frame(view, p)
  const defs = `<defs><clipPath id="${BODY_CLIP}">${ellipse(...f.body, '#000')}</clipPath><clipPath id="${HEAD_CLIP}">${ellipse(...f.head, '#000')}</clipPath></defs>`
  // `back` lies behind body and head (long hair); `body` and `head` lie on top.
  return { defs, back: o.spec.back?.(view, f) ?? [], body: o.spec.body(view, f), head: o.spec.head(view, f) }
}

/** Front view (south): the only view with a face and eyes. */
function south(p, o = OUTFITS.classic, extra = { back: [], body: [], head: [] }) {
  const h = p.head
  const back = []
  if (p.arms === 'up')
    back.push(
      ellipse(22, 50, 7.5, 12, C.black, rot(-28, 22, 50)),
      ellipse(78, 50, 7.5, 12, C.black, rot(28, 78, 50)),
    )
  const arms =
    p.arms === 'up'
      ? []
      : p.arms === 'reach'
        ? [ellipse(37, 83, 7, 9, C.black, rot(10, 37, 83)), ellipse(63, 83, 7, 9, C.black, rot(-10, 63, 83))]
        : p.arms === 'swingA'
          ? [
              ellipse(28, 68, 7.5, 11, C.black, rot(35, 28, 68)),
              ellipse(72, 72, 7.5, 11, C.black, rot(-15, 72, 72)),
            ]
          : p.arms === 'swingB'
            ? [
                ellipse(28, 72, 7.5, 11, C.black, rot(15, 28, 72)),
                ellipse(72, 68, 7.5, 11, C.black, rot(-35, 72, 68)),
              ]
            : [
                ellipse(28, 70, 7.5, 11, C.black, rot(25, 28, 70)),
                ellipse(72, 70, 7.5, 11, C.black, rot(-25, 72, 70)),
              ]
  const body = [
    ellipse(35, 88 + p.footL, 10, 7, C.black),
    ellipse(65, 88 + p.footR, 10, 7, C.black),
    ...back,
    ellipse(50, 72 + p.squash, 25, 19 - p.squash, o.suit ?? C.white),
  ]
  const ears = [circle(26, 19 + h, 11, o.ears ?? C.black), circle(74, 19 + h, 11, o.ears ?? C.black)]
  const head = ellipse(50, 42 + h, 33, 28, C.white)
  const eyes =
    p.eyes === 'happy'
      ? [
          `<path d="M33.5 ${r(45 + h)} Q38 ${r(39.5 + h)} 42.5 ${r(45 + h)}" fill="none" stroke="${C.white}" stroke-width="2.6" stroke-linecap="round"/>`,
          `<path d="M57.5 ${r(45 + h)} Q62 ${r(39.5 + h)} 66.5 ${r(45 + h)}" fill="none" stroke="${C.white}" stroke-width="2.6" stroke-linecap="round"/>`,
        ]
      : p.eyes === 'sad'
        ? [
            circle(38.5, 42.5 + h, 4.7, '#ffffff'),
            circle(61.5, 42.5 + h, 4.7, '#ffffff'),
            circle(39, 44.6 + h, 2.7, C.black),
            circle(61, 44.6 + h, 2.7, C.black),
            circle(38, 43.6 + h, 1.1, '#ffffff'),
            circle(60, 43.6 + h, 1.1, '#ffffff'),
            // Sad brows: the inner ends rise.
            `<path d="M30 ${r(31 + h)} L41 ${r(27.5 + h)}" fill="none" stroke="${C.black}" stroke-width="2.6" stroke-linecap="round"/>`,
            `<path d="M70 ${r(31 + h)} L59 ${r(27.5 + h)}" fill="none" stroke="${C.black}" stroke-width="2.6" stroke-linecap="round"/>`,
          ]
        : [
            circle(38.5, 42.5 + h, 4.7, '#ffffff'),
            circle(61.5, 42.5 + h, 4.7, '#ffffff'),
            circle(39.3, 43.3 + h, 2.7, C.black),
            circle(60.7, 43.3 + h, 2.7, C.black),
            circle(38.2, 42 + h, 1.1, '#ffffff'),
            circle(59.6, 42 + h, 1.1, '#ffffff'),
          ]
  const mouth =
    p.eyes === 'happy'
      ? `<path d="M45 ${r(56.5 + h)} Q50 ${r(64 + h)} 55 ${r(56.5 + h)} Z" fill="${C.tongue}" stroke="${C.black}" stroke-width="1.8" stroke-linejoin="round"/>`
      : p.eyes === 'sad'
        ? `<path d="M45 ${r(60 + h)} Q50 ${r(55.5 + h)} 55 ${r(60 + h)}" fill="none" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
        : `<path d="M44.5 ${r(56.5 + h)} Q47.3 ${r(60 + h)} 50 ${r(57 + h)} Q52.7 ${r(60 + h)} 55.5 ${r(56.5 + h)}" fill="none" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
  // Order: body, belly shade, arms, then ears and head on top (arms never cover the face).
  return [
    shadow(),
    ...extra.back,
    outlined(body),
    ...(o.suit === undefined ? [ellipse(50, 77 + p.squash, 14, 9, C.shade)] : []),
    ...extra.body,
    ...(arms.length > 0 ? [outlined(arms)] : []),
    outlined([...ears, head]),
    ...(o.ears === undefined ? [circle(26, 19 + h, 5, C.inner), circle(74, 19 + h, 5, C.inner)] : []),
    ellipse(37, 44 + h, 8.5, 11, C.black, rot(30, 37, 44 + h)),
    ellipse(63, 44 + h, 8.5, 11, C.black, rot(-30, 63, 44 + h)),
    ...eyes,
    ellipse(50, 53 + h, 4.3, 3.1, C.black),
    mouth,
    circle(29.5, 55 + h, 4.5, C.blush, ' opacity="0.7"'),
    circle(70.5, 55 + h, 4.5, C.blush, ' opacity="0.7"'),
    ...extra.head,
    ...(p.eyes === 'sad' ? [tear(28, 51 + h)] : []),
  ]
}

/** Side view (east; west is the mirrored image): one eye patch towards the walking direction. */
function east(p, o = OUTFITS.classic, extra = { back: [], body: [], head: [] }) {
  const h = p.head
  const forward = p.arms === 'reach' ? 4 : 0
  const backArm =
    p.arms === 'up'
      ? [ellipse(46, 50, 7, 11.5, C.black, rot(-20, 46, 50))]
      : [ellipse(40, 71, 6.5, 10, C.black, rot(20, 40, 71))]
  const frontArm =
    p.arms === 'up'
      ? []
      : p.arms === 'reach'
        ? [ellipse(66, 81, 7, 9.5, C.black, rot(-35, 66, 81))]
        : p.arms === 'swingA'
          ? [ellipse(61, 71, 7, 11, C.black, rot(-35, 61, 71))]
          : p.arms === 'swingB'
            ? [ellipse(55, 72, 7, 11, C.black, rot(10, 55, 72))]
            : [ellipse(58, 72, 7, 11, C.black, rot(-15, 58, 72))]
  const body = [
    ellipse(38 + (p.footL < 0 ? -4 : 0), 88 + p.footL, 10, 7, C.black),
    ...backArm,
    circle(24, 72, 5.5, o.suit ?? C.white),
    ellipse(47, 72 + p.squash, 24, 19 - p.squash, o.suit ?? C.white),
    ellipse(60 + (p.footR < 0 ? 4 : 0), 88 + p.footR, 10, 7, C.black),
  ]
  const ears = [circle(62, 16 + h, 9.5, o.ears ?? C.black), circle(42, 19 + h, 11, o.ears ?? C.black)]
  const head = ellipse(55 + forward, 42 + h, 31, 27, C.white)
  const eye =
    p.eyes === 'happy'
      ? [
          `<path d="M65 ${r(45 + h)} Q69.5 ${r(39.5 + h)} 74 ${r(45 + h)}" fill="none" stroke="${C.white}" stroke-width="2.6" stroke-linecap="round"/>`,
        ]
      : p.eyes === 'sad'
        ? [
            circle(70 + forward, 42 + h, 4.4, '#ffffff'),
            circle(71.2 + forward, 44 + h, 2.5, C.black),
            circle(70.1 + forward, 42.9 + h, 1, '#ffffff'),
            `<path d="M64 ${r(28 + h)} L74 ${r(31 + h)}" fill="none" stroke="${C.black}" stroke-width="2.6" stroke-linecap="round"/>`,
          ]
        : [
            circle(70 + forward, 42 + h, 4.4, '#ffffff'),
            circle(71.2 + forward, 42.8 + h, 2.5, C.black),
            circle(70.1 + forward, 41.5 + h, 1, '#ffffff'),
          ]
  const mouth =
    p.eyes === 'happy'
      ? `<path d="M76 ${r(55 + h)} Q80.5 ${r(61 + h)} 84.5 ${r(55.5 + h)} Z" fill="${C.tongue}" stroke="${C.black}" stroke-width="1.8" stroke-linejoin="round"/>`
      : p.eyes === 'sad'
        ? `<path d="M77 ${r(59 + h)} Q80.5 ${r(55.5 + h)} 84 ${r(58.5 + h)}" fill="none" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
        : `<path d="M77 ${r(56.5 + h)} Q80.5 ${r(59.5 + h)} 84 ${r(56 + h)}" fill="none" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
  return [
    shadow(),
    ...extra.back,
    outlined(body),
    ...(o.suit === undefined ? [ellipse(48, 77 + p.squash, 13, 8.5, C.shade)] : []),
    ...extra.body,
    ...(frontArm.length > 0 ? [outlined(frontArm)] : []),
    outlined([...ears, head]),
    ...(o.ears === undefined ? [circle(42, 19 + h, 5, C.inner)] : []),
    ellipse(69 + forward, 44 + h, 7.5, 10.5, C.black, rot(-28, 69 + forward, 44 + h)),
    ...eye,
    ellipse(84 + forward, 51 + h, 4, 3, C.black),
    mouth,
    circle(72 + forward, 55 + h, 4.2, C.blush, ' opacity="0.7"'),
    ...extra.head,
    ...(p.eyes === 'sad' ? [tear(67 + forward, 52 + h)] : []),
  ]
}

/** Back view (north): no face; a small white tail. */
function north(p, o = OUTFITS.classic, extra = { back: [], body: [], head: [] }) {
  const h = p.head
  const arms =
    p.arms === 'up'
      ? [
          ellipse(22, 50, 7.5, 12, C.black, rot(-28, 22, 50)),
          ellipse(78, 50, 7.5, 12, C.black, rot(28, 78, 50)),
        ]
      : p.arms === 'reach'
        ? [
            ellipse(30, 78, 7, 10, C.black, rot(15, 30, 78)),
            ellipse(70, 78, 7, 10, C.black, rot(-15, 70, 78)),
          ]
        : p.arms === 'swingA'
          ? [
              ellipse(28, 68, 7.5, 11, C.black, rot(35, 28, 68)),
              ellipse(72, 72, 7.5, 11, C.black, rot(-15, 72, 72)),
            ]
          : p.arms === 'swingB'
            ? [
                ellipse(28, 72, 7.5, 11, C.black, rot(15, 28, 72)),
                ellipse(72, 68, 7.5, 11, C.black, rot(-35, 72, 68)),
              ]
            : [
                ellipse(28, 70, 7.5, 11, C.black, rot(25, 28, 70)),
                ellipse(72, 70, 7.5, 11, C.black, rot(-25, 72, 70)),
              ]
  return [
    shadow(),
    ...extra.back,
    outlined([
      ellipse(35, 88 + p.footL, 10, 7, C.black),
      ellipse(65, 88 + p.footR, 10, 7, C.black),
      ...arms,
      ellipse(50, 72 + p.squash, 25, 19 - p.squash, o.suit ?? C.white),
      circle(26, 19 + h, 11, o.ears ?? C.black),
      circle(74, 19 + h, 11, o.ears ?? C.black),
    ]),
    ...extra.body,
    outlined([
      ellipse(50, 42 + h, 33, 28, o.hood ?? C.white),
      circle(50, 85 + p.squash / 2, 5, o.suit ?? C.white),
    ]),
    ...(o.hood === undefined ? [ellipse(50, 48 + h, 20, 12, C.shade, ' opacity="0.55"')] : []),
    ...extra.head,
  ]
}

const VIEWS = { south, east, north }
const VIEW_TITLES = { south: 'Süden', east: 'Osten', north: 'Norden' }
const POSE_TITLES = {
  idle: '',
  stepA: ', Schritt',
  stepB: ', Schritt',
  bend: ', bückt sich',
  happy: ', freut sich',
  sad: ', ist traurig',
}

let count = 0
for (const [outfit, o] of Object.entries(OUTFITS)) {
  const prefix = outfit === 'classic' ? 'panda' : `panda-${outfit}`
  for (const [view, draw] of Object.entries(VIEWS)) {
    for (const [pose, params] of Object.entries(POSES)) {
      const name = pose === 'idle' ? `${prefix}-${view}` : `${prefix}-${view}-${pose}`
      const extra = dress(outfit, view, params)
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="96" viewBox="${VIEWBOX}">
  <title>${o.title}, Blick nach ${VIEW_TITLES[view]}${POSE_TITLES[pose]}</title>
  ${extra.defs === '' ? '' : `${extra.defs}\n  `}${draw(params, o, extra).join('\n  ')}
</svg>
`
      writeFileSync(join(out, `${name}.svg`), svg)
      count++
    }
  }
}
console.log(`panda sprites: wrote ${String(count)} files to src/assets/sprites/`)
