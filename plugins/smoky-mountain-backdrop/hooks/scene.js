// A pixel-art Smoky Mountains scene on a 240 by 150 grid, built once as a string.
// The land is built once from one seed; the sky, the light and the sun or moon are
// worked out for a time of day. Nothing moves: each picture is still.

const W = 240
const H = 150

// The app's sidebars cover the picture's edges and the chat column covers its middle.
// About a fifth of the way in from the left is the one strip that shows in every
// layout, so the cabin sits there.
const CABIN = 48

// How far either side of center the sun and moon rise and set: the same strip on the
// left, and its mirror on the right.
const ARC = 80

// A new seed each time the mod loads, so clouds, stars and fireflies land differently.
const SEED = (Math.floor(Math.random() * 1e9) ^ Date.now()) & 0x7fffffff

function rng(seed) {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
}

// One filled pixel block as a subpath.
function block(x, y, w, h) {
  return `M${x} ${y}h${w}v${h}h${-w}z`
}

// A rolling ridgeline, stepped every two pixels, filled down to the bottom.
function ridge(base, amp, phase, jag, seed) {
  const rand = rng(seed)
  let d = `M0 ${H}`
  let last = -999
  for (let x = 0; x < W; x += 2) {
    const t = (x / W) * Math.PI * 2
    let y =
      base -
      amp *
        (0.55 * Math.sin(t * 1.3 + phase) +
          0.3 * Math.sin(t * 2.9 + phase * 2.1) +
          0.15 * Math.sin(t * 6.1 + phase * 3.3))
    if (jag > 0) {
      y -= rand() * jag
    }
    const yi = Math.round(y)
    if (yi !== last) {
      d += x === 0 ? `V${yi}` : `H${x}V${yi}`
      last = yi
    }
  }
  return `${d}H${W}V${H}Z`
}

// Pixels of a shape as row runs, from an inside test.
function shape(cx, cy, r, inside) {
  let d = ''
  for (let dy = -r; dy <= r; dy++) {
    let start = null
    for (let dx = -r; dx <= r + 1; dx++) {
      const isIn = dx <= r && inside(dx, dy)
      if (isIn && start === null) {
        start = dx
      } else if (!isIn && start !== null) {
        d += block(cx + start, cy + dy, dx - start, 1)
        start = null
      }
    }
  }
  return d
}

function disc(cx, cy, r) {
  const rr = (r + 0.5) * (r + 0.5)
  return shape(cx, cy, r, (dx, dy) => dx * dx + dy * dy <= rr)
}

// The lit part of the moon at a phase from 0 to 1 (0 new, 0.25 first quarter, 0.5 full,
// 0.75 last quarter), as seen from the northern half of the world: lit on the right
// while it grows, on the left while it shrinks. On each pixel row the lit run goes
// from the edge of the shadow to the rim.
function moon(cx, cy, r, phase) {
  const rr = (r + 0.5) * (r + 0.5)
  const turn = Math.cos(2 * Math.PI * phase)
  const growing = phase < 0.5
  return shape(cx, cy, r, (dx, dy) => {
    const inner = rr - dy * dy
    if (dx * dx > inner) {
      return false
    }
    const edge = Math.sqrt(inner) * turn
    return growing ? dx >= edge : dx <= -edge
  })
}

const LUNAR_MONTH_MS = 29.530588853 * 86400000
// A new moon: 6 January 2000, 18:14 UTC.
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14)

/** How far through the lunar month a moment is, from 0 (new) through 0.5 (full) to 1. */
export function moonPhase(epochMs) {
  const turns = (epochMs - NEW_MOON_MS) / LUNAR_MONTH_MS
  return turns - Math.floor(turns)
}

function groundY(x) {
  const t = (x / W) * Math.PI * 2
  return Math.round(131 + 3 * Math.cos(t) - 1.5 * Math.sin(t * 3 + 1))
}

function ground() {
  let d = `M0 ${H}`
  let last = -999
  for (let x = 0; x < W; x += 2) {
    const y = groundY(x)
    if (y !== last) {
      d += x === 0 ? `V${y}` : `H${x}V${y}`
      last = y
    }
  }
  return `${d}H${W}V${H}Z`
}

// A tiered pine: the sunlit half and the shaded half as two paths.
function pine(x, h) {
  const base = groundY(x) + 1
  let lit = ''
  let shade = ''
  for (let r = 0; r < h; r++) {
    const hw = (r % 4) + Math.floor(r / 4)
    const y = base - 2 - h + r
    lit += block(x - hw, y, hw + 1, 1)
    if (hw > 0) {
      shade += block(x + 1, y, hw, 1)
    }
  }
  return { lit, shade, trunk: block(x, base - 2, 1, 3) }
}

function cloud(x, y, s) {
  return (
    block(x + 4 * s, y, 8 * s, 2) +
    block(x + 1 * s, y + 2, 15 * s, 2) +
    block(x, y + 4, 20 * s, 2) +
    block(x + 3 * s, y + 6, 13 * s, 1)
  )
}

// ---- the parts that do not depend on the time, built once ----

const rand = rng(SEED)

// sky bands
const BANDS = [0, 18, 32, 44, 54, 62, 70, H]
let SKY = ''
for (let i = 0; i < 7; i++) {
  SKY += `<rect class="k${i + 1}" x="0" y="${BANDS[i]}" width="${W}" height="${BANDS[i + 1] - BANDS[i]}"/>`
}

// stars, three tints
const STARS = ['', '', '']
for (let i = 0; i < 48; i++) {
  const x = Math.floor(rand() * W)
  const y = Math.floor(rand() * 64)
  STARS[i % 3] += block(x, y, 1, 1)
}

// clouds, scattered afresh on every load
let FAR = ''
let NEAR = ''
for (let i = 0; i < 3; i++) {
  FAR += cloud(Math.floor(i * 80 + rand() * 56), Math.floor(8 + rand() * 24), 1)
}
for (let i = 0; i < 2; i++) {
  NEAR += cloud(Math.floor(i * 120 + rand() * 70), Math.floor(34 + rand() * 12), rand() < 0.5 ? 2 : 1)
}

// mist lying in the hollows
const MIST_A = block(-20, 92, 120, 2) + block(40, 94, 150, 1) + block(150, 91, 110, 2) + block(110, 96, 70, 1)
const MIST_B = block(-10, 106, 90, 2) + block(60, 108, 130, 2) + block(170, 105, 90, 2) + block(20, 110, 60, 1)

// trees, kept to the sides so the middle stays calm
const SPOTS = [
  [8, 28], [20, 36], [31, 22], [64, 16], [72, 12],
  [236, 30], [224, 22], [212, 32], [196, 26], [186, 20], [150, 14], [140, 18],
]
let LIT = ''
let SHADE = ''
let TRUNKS = ''
for (const [x, h] of SPOTS) {
  const p = pine(x, h)
  LIT += p.lit
  SHADE += p.shade
  TRUNKS += p.trunk
}

// cabin
const CB = groundY(CABIN) + 1
let ROOF = ''
const ROOF_WIDTHS = [4, 6, 10, 12, 14, 16]
for (let i = 0; i < ROOF_WIDTHS.length; i++) {
  ROOF += block(CABIN - ROOF_WIDTHS[i] / 2, CB - 14 + i, ROOF_WIDTHS[i], 1)
}
let SMOKE = ''
for (let i = 1; i <= 4; i++) {
  SMOKE += `<rect class="sm" opacity="${(0.75 - i * 0.14).toFixed(2)}" x="${CABIN + 3 + i + Math.floor(rand() * 2)}" y="${CB - 14 - i * 4}" width="2" height="2"/>`
}

// fireflies down among the trees
let FLIES = ''
for (let i = 0; i < 20; i++) {
  const left = rand() < 0.5
  const x = Math.floor(left ? 4 + rand() * 86 : 130 + rand() * 106)
  const y = Math.floor(98 + rand() * 40)
  FLIES += block(x, y, 1, 1)
}

const LAND_BACK =
  `<path class="r1" d="${ridge(62, 10, 0.4, 0, 1)}"/>` +
  `<path class="cd" d="${NEAR}"/>` +
  `<path class="r2" d="${ridge(74, 12, 2.0, 0, 2)}"/>` +
  `<path class="r3" d="${ridge(86, 11, 4.1, 0, 3)}"/>` +
  `<path class="mi" d="${MIST_A}"/>` +
  `<path class="r4" d="${ridge(100, 10, 1.1, 2, 4)}"/>` +
  `<path class="mi" d="${MIST_B}"/>` +
  `<path class="r5" d="${ridge(114, 8, 3.0, 3, 5)}"/>` +
  `<path class="tk" d="${TRUNKS}"/>` +
  `<path class="tl" d="${LIT}"/>` +
  `<path class="ts" d="${SHADE}"/>` +
  SMOKE +
  `<rect class="ch" x="${CABIN + 4}" y="${CB - 16}" width="2" height="5"/>` +
  `<rect class="cb" x="${CABIN - 7}" y="${CB - 8}" width="14" height="8"/>` +
  `<path class="rf" d="${ROOF}"/>` +
  `<rect class="dr" x="${CABIN - 5}" y="${CB - 5}" width="3" height="5"/>`

const LAND_FRONT = `<path class="gr" d="${ground()}"/>` + `<rect class="g2" x="0" y="143" width="${W}" height="7"/>`

// ---- the light: five looks, blended by the clock ----

// Each look: the fill of every class, then cloud opacity, mist opacity, and how dark
// it is (1 shows the stars, the fireflies and the lamp in the window).
const KEYS = [
  'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7',
  'r1', 'r2', 'r3', 'r4', 'r5', 'gr', 'g2', 'tl', 'ts', 'tk',
  'cb', 'rf', 'ch', 'dr', 'wn', 'cd', 'mi', 'sm',
]

function look(colors, cloudOpacity, mistOpacity, dark) {
  const rgb = colors.split(' ').map(c => [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ])
  return { rgb, nums: [cloudOpacity, mistOpacity, dark] }
}

const NIGHT = look(
  '070b24 0a1030 0e163c 131d48 1a2554 222e5e 2a3766 ' +
    '2a3462 222b54 192145 121935 0c1328 080e1c 060a15 0d1a2a 070f1b 0a0c12 ' +
    '1d1612 120d0c 251c1a 0c0806 ffc65c 4a5488 9aa6d8 8088a8',
  0.45, 0.13, 1,
)
const TWILIGHT = look(
  '141a40 1d2250 2b2a5e 40336a 5d3f72 855070 b0666a ' +
    '4a4470 383862 292c50 1b2540 131c30 0c1422 090f1a 121f2c 0a141e 0d0e14 ' +
    '2a1f18 1a1210 33272a 110b08 ffc65c 7a6a98 b0a6d0 9088a8',
  0.6, 0.2, 0.6,
)
// The look at 6:00 and at 18:00.
const SUNRISE = look(
  '3d4a8a 6a5a9c a06a9a d8808a f09a70 f8b860 fcd480 ' +
    'b08aa0 8a7090 645a80 3e5258 2c4238 1e3628 182c20 264a34 163022 3a281e ' +
    '68452c 40281e 7a5a4c 2e1e12 ffd080 ffc0a0 ffd8c0 e8d8d0',
  0.85, 0.35, 0.15,
)
const GOLDEN = look(
  '5a9ad8 78b0e0 9cc4e4 c0d4e0 e4dcc8 f6dca8 fcd890 ' +
    'b0bcd0 8ea4bc 6a88a0 4c7860 386040 284a2e 203e26 30603a 1c3c26 483222 ' +
    '7c5634 4c3022 8a6a58 382414 e8e0c8 fff0dc fff4e4 f4ece0',
  0.9, 0.4, 0,
)
const DAY = look(
  '5fa8dc 77b8e4 93c8ea b0d7ee cde4ee e6ead9 f3e6c4 ' +
    'a9c4d8 86a9c2 5f8aa3 4a7a64 35613f 274c2e 1f3f26 2f6238 1b3d25 4a3323 ' +
    '7a5433 4d3023 8a6a58 3a2616 cfe8f2 ffffff ffffff f4f1ea',
  0.9, 0.4, 0,
)

// Minutes since midnight, and the look reached at that minute.
const TIMELINE = [
  [0, NIGHT], [270, NIGHT], [315, TWILIGHT], [360, SUNRISE], [420, GOLDEN], [480, DAY],
  [960, DAY], [1020, GOLDEN], [1080, SUNRISE], [1125, TWILIGHT], [1170, NIGHT], [1440, NIGHT],
]

const SUNRISE_MIN = 360
const SUNSET_MIN = 1080

function hex(n) {
  const v = Math.max(0, Math.min(255, Math.round(n)))
  return (v < 16 ? '0' : '') + v.toString(16)
}

function mix(a, b, t) {
  return `#${hex(a[0] + (b[0] - a[0]) * t)}${hex(a[1] + (b[1] - a[1]) * t)}${hex(a[2] + (b[2] - a[2]) * t)}`
}

let lastMinutes = -1
let lastPhase = -1
let lastScene = ''

/**
 * The view at a time of day, `minutes` since midnight by the local clock, with the
 * moon at `phase` (0 new, 0.5 full).
 */
export function scene(minutes, phase = 0.5) {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440
  const ph = phase - Math.floor(phase)
  if (m === lastMinutes && ph === lastPhase) {
    return lastScene
  }

  // the two looks either side of now
  let i = 0
  while (i < TIMELINE.length - 2 && TIMELINE[i + 1][0] <= m) {
    i++
  }
  const [m0, a] = TIMELINE[i]
  const [m1, b] = TIMELINE[i + 1]
  const t = (m - m0) / (m1 - m0)

  let css = ''
  for (let k = 0; k < KEYS.length; k++) {
    css += `.${KEYS[k]}{fill:${mix(a.rgb[k], b.rgb[k], t)}}`
  }
  const cloudOpacity = a.nums[0] + (b.nums[0] - a.nums[0]) * t
  const mistOpacity = a.nums[1] + (b.nums[1] - a.nums[1]) * t
  const dark = a.nums[2] + (b.nums[2] - a.nums[2]) * t
  css += `.cd{opacity:${cloudOpacity.toFixed(2)}}.mi{opacity:${mistOpacity.toFixed(2)}}`

  // The sun from 6:00 to 18:00, the moon from 18:00 to 6:00, on one arc: up from the
  // left, top center half way through, down to the right.
  const isSun = m >= SUNRISE_MIN && m < SUNSET_MIN
  const f = (((m - (isSun ? SUNRISE_MIN : SUNSET_MIN)) + 1440) % 1440) / 720
  const height = Math.sin(Math.PI * f)
  const x = Math.round(W / 2 - ARC * Math.cos(Math.PI * f))
  const y = Math.round(58 - 44 * height)

  let light
  if (isSun) {
    // deep orange at the horizon, pale gold high up
    const warm = Math.min(1, height * 2.5)
    const fill = mix([255, 140, 60], [255, 246, 196], warm)
    light = `<path fill="${fill}" opacity="0.3" d="${disc(x, y, 12)}"/>` + `<path fill="${fill}" d="${disc(x, y, 8)}"/>`
  } else {
    // the whole disc faintly, so a new moon can still be found, then the lit part
    const lit = (1 - Math.cos(2 * Math.PI * ph)) / 2
    const face = moon(x, y, 7, ph)
    light =
      (lit > 0.05 ? `<path fill="#f0ecd0" opacity="${(0.12 * lit).toFixed(3)}" d="${disc(x, y, 11)}"/>` : '') +
      `<path fill="#f0ecd0" opacity="0.1" d="${disc(x, y, 7)}"/>` +
      (face ? `<path fill="#f0ecd0" d="${face}"/>` : '')
  }

  const stars =
    dark > 0.05
      ? `<g opacity="${dark.toFixed(2)}">` +
        `<path fill="#ffffff" d="${STARS[0]}"/>` +
        `<path fill="#dfe6ff" d="${STARS[1]}"/>` +
        `<path fill="#fff2c8" d="${STARS[2]}"/>` +
        `</g>`
      : ''
  const lamp =
    dark > 0.05
      ? `<rect fill="#ffb347" opacity="${(0.3 * dark).toFixed(2)}" x="${CABIN - 1}" y="${CB - 8}" width="7" height="7"/>`
      : ''
  const flies = dark > 0.3 ? `<path fill="#d8f26a" opacity="${dark.toFixed(2)}" d="${FLIES}"/>` : ''

  lastScene =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">` +
    `<style>${css}</style>` +
    SKY +
    stars +
    light +
    `<path class="cd" d="${FAR}"/>` +
    LAND_BACK +
    lamp +
    `<rect class="wn" x="${CABIN + 1}" y="${CB - 6}" width="3" height="3"/>` +
    LAND_FRONT +
    flies +
    `</svg>`
  lastMinutes = m
  lastPhase = ph

  return lastScene
}
