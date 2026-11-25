// Generates the panda sprites (3 views × 5 poses) from one set of shapes so that size, outline and
// colours never differ between poses. Style after the owner's reference images (round head, small
// body, slanted eye patches with highlights, blush); only the south view has eyes (AGENTS.md).
// Output: src/assets/sprites/panda-<view>[-<pose>].svg – committed source assets, documented in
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
}

function shadow() {
  return ellipse(50, 95.5, 28, 4.5, C.line, ' opacity="0.16"')
}

/** Front view (south): the only view with a face and eyes. */
function south(p) {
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
    ellipse(50, 72 + p.squash, 25, 19 - p.squash, C.white),
  ]
  const ears = [circle(26, 19 + h, 11, C.black), circle(74, 19 + h, 11, C.black)]
  const head = ellipse(50, 42 + h, 33, 28, C.white)
  const eyes =
    p.eyes === 'happy'
      ? [
          `<path d="M33.5 ${r(45 + h)} Q38 ${r(39.5 + h)} 42.5 ${r(45 + h)}" fill="none" stroke="${C.white}" stroke-width="2.6" stroke-linecap="round"/>`,
          `<path d="M57.5 ${r(45 + h)} Q62 ${r(39.5 + h)} 66.5 ${r(45 + h)}" fill="none" stroke="${C.white}" stroke-width="2.6" stroke-linecap="round"/>`,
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
      : `<path d="M44.5 ${r(56.5 + h)} Q47.3 ${r(60 + h)} 50 ${r(57 + h)} Q52.7 ${r(60 + h)} 55.5 ${r(56.5 + h)}" fill="none" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
  // Order: body, belly shade, arms, then ears and head on top (arms never cover the face).
  return [
    shadow(),
    outlined(body),
    ellipse(50, 77 + p.squash, 14, 9, C.shade),
    ...(arms.length > 0 ? [outlined(arms)] : []),
    outlined([...ears, head]),
    circle(26, 19 + h, 5, C.inner),
    circle(74, 19 + h, 5, C.inner),
    ellipse(37, 44 + h, 8.5, 11, C.black, rot(30, 37, 44 + h)),
    ellipse(63, 44 + h, 8.5, 11, C.black, rot(-30, 63, 44 + h)),
    ...eyes,
    ellipse(50, 53 + h, 4.3, 3.1, C.black),
    mouth,
    circle(29.5, 55 + h, 4.5, C.blush, ' opacity="0.7"'),
    circle(70.5, 55 + h, 4.5, C.blush, ' opacity="0.7"'),
  ]
}

/** Side view (east; west is the mirrored image): one eye patch towards the walking direction. */
function east(p) {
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
    circle(24, 72, 5.5, C.white),
    ellipse(47, 72 + p.squash, 24, 19 - p.squash, C.white),
    ellipse(60 + (p.footR < 0 ? 4 : 0), 88 + p.footR, 10, 7, C.black),
  ]
  const ears = [circle(62, 16 + h, 9.5, C.black), circle(42, 19 + h, 11, C.black)]
  const head = ellipse(55 + forward, 42 + h, 31, 27, C.white)
  const eye =
    p.eyes === 'happy'
      ? [
          `<path d="M65 ${r(45 + h)} Q69.5 ${r(39.5 + h)} 74 ${r(45 + h)}" fill="none" stroke="${C.white}" stroke-width="2.6" stroke-linecap="round"/>`,
        ]
      : [
          circle(70 + forward, 42 + h, 4.4, '#ffffff'),
          circle(71.2 + forward, 42.8 + h, 2.5, C.black),
          circle(70.1 + forward, 41.5 + h, 1, '#ffffff'),
        ]
  const mouth =
    p.eyes === 'happy'
      ? `<path d="M76 ${r(55 + h)} Q80.5 ${r(61 + h)} 84.5 ${r(55.5 + h)} Z" fill="${C.tongue}" stroke="${C.black}" stroke-width="1.8" stroke-linejoin="round"/>`
      : `<path d="M77 ${r(56.5 + h)} Q80.5 ${r(59.5 + h)} 84 ${r(56 + h)}" fill="none" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
  return [
    shadow(),
    outlined(body),
    ellipse(48, 77 + p.squash, 13, 8.5, C.shade),
    ...(frontArm.length > 0 ? [outlined(frontArm)] : []),
    outlined([...ears, head]),
    circle(42, 19 + h, 5, C.inner),
    ellipse(69 + forward, 44 + h, 7.5, 10.5, C.black, rot(-28, 69 + forward, 44 + h)),
    ...eye,
    ellipse(84 + forward, 51 + h, 4, 3, C.black),
    mouth,
    circle(72 + forward, 55 + h, 4.2, C.blush, ' opacity="0.7"'),
  ]
}

/** Back view (north): no face; a small white tail. */
function north(p) {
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
    outlined([
      ellipse(35, 88 + p.footL, 10, 7, C.black),
      ellipse(65, 88 + p.footR, 10, 7, C.black),
      ...arms,
      ellipse(50, 72 + p.squash, 25, 19 - p.squash, C.white),
      circle(26, 19 + h, 11, C.black),
      circle(74, 19 + h, 11, C.black),
    ]),
    outlined([ellipse(50, 42 + h, 33, 28, C.white), circle(50, 85 + p.squash / 2, 5, C.white)]),
    ellipse(50, 48 + h, 20, 12, C.shade, ' opacity="0.55"'),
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
}

let count = 0
for (const [view, draw] of Object.entries(VIEWS)) {
  for (const [pose, params] of Object.entries(POSES)) {
    const name = pose === 'idle' ? `panda-${view}` : `panda-${view}-${pose}`
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="96" viewBox="${VIEWBOX}">
  <title>Panda, Blick nach ${VIEW_TITLES[view]}${POSE_TITLES[pose]}</title>
  ${draw(params).join('\n  ')}
</svg>
`
    writeFileSync(join(out, `${name}.svg`), svg)
    count++
  }
}
console.log(`panda sprites: wrote ${String(count)} files to src/assets/sprites/`)
