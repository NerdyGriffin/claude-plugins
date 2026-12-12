// A pixel-art Smoky Mountains scene on a 240 by 150 grid, built once as a string.
// It is built twice from one seed, as a day scene and a night scene of the same view.
// Nothing moves: the scene is still, so it costs nothing to keep on screen.

const W = 240
const H = 150

// Far to the right, clear of the chat column in the middle.
const CABIN = 214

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

function crescent(cx, cy, r) {
  const rr = (r + 0.5) * (r + 0.5)
  const qq = (r - 0.5) * (r - 0.5)
  return shape(
    cx,
    cy,
    r,
    (dx, dy) => dx * dx + dy * dy <= rr && (dx - 3) * (dx - 3) + (dy + 2) * (dy + 2) > qq,
  )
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

function build(isNight) {
  const rand = rng(SEED)

  // sky bands
  const bands = [0, 18, 32, 44, 54, 62, 70, H]
  let sky = ''
  for (let i = 0; i < 7; i++) {
    sky += `<rect class="k${i + 1}" x="0" y="${bands[i]}" width="${W}" height="${bands[i + 1] - bands[i]}"/>`
  }

  // stars, three twinkle groups
  const stars = ['', '', '']
  for (let i = 0; i < 48; i++) {
    const x = Math.floor(rand() * W)
    const y = Math.floor(rand() * 64)
    stars[i % 3] += block(x, y, 1, 1)
  }

  // clouds, scattered afresh on every load
  let far = ''
  let near = ''
  for (let i = 0; i < 3; i++) {
    far += cloud(Math.floor(i * 80 + rand() * 56), Math.floor(8 + rand() * 24), 1)
  }
  for (let i = 0; i < 2; i++) {
    near += cloud(Math.floor(i * 120 + rand() * 70), Math.floor(34 + rand() * 12), rand() < 0.5 ? 2 : 1)
  }

  // mist lying in the hollows
  const mistA = block(-20, 92, 120, 2) + block(40, 94, 150, 1) + block(150, 91, 110, 2) + block(110, 96, 70, 1)
  const mistB = block(-10, 106, 90, 2) + block(60, 108, 130, 2) + block(170, 105, 90, 2) + block(20, 110, 60, 1)

  // trees, kept to the sides so the middle stays calm
  const spots = [
    [8, 28], [20, 36], [33, 24], [44, 30], [57, 18], [68, 14],
    [236, 30], [196, 26], [186, 20], [150, 14], [140, 18],
  ]
  let lit = ''
  let shade = ''
  let trunks = ''
  for (const [x, h] of spots) {
    const p = pine(x, h)
    lit += p.lit
    shade += p.shade
    trunks += p.trunk
  }

  // cabin
  const cb = groundY(CABIN) + 1
  let roof = ''
  const widths = [4, 6, 10, 12, 14, 16]
  for (let i = 0; i < widths.length; i++) {
    roof += block(CABIN - widths[i] / 2, cb - 14 + i, widths[i], 1)
  }
  let smoke = ''
  for (let i = 1; i <= 4; i++) {
    smoke += `<rect class="sm" opacity="${(0.75 - i * 0.14).toFixed(2)}" x="${CABIN + 3 + i + Math.floor(rand() * 2)}" y="${cb - 14 - i * 4}" width="2" height="2"/>`
  }

  // fireflies down among the trees
  const flies = ['', '', '', '']
  for (let i = 0; i < 20; i++) {
    const left = rand() < 0.5
    const x = Math.floor(left ? 4 + rand() * 86 : 130 + rand() * 106)
    const y = Math.floor(98 + rand() * 40)
    flies[i % 4] += block(x, y, 1, 1)
  }

  const day = [
    ['k1', '#5fa8dc'], ['k2', '#77b8e4'], ['k3', '#93c8ea'], ['k4', '#b0d7ee'],
    ['k5', '#cde4ee'], ['k6', '#e6ead9'], ['k7', '#f3e6c4'],
    ['r1', '#a9c4d8'], ['r2', '#86a9c2'], ['r3', '#5f8aa3'], ['r4', '#4a7a64'], ['r5', '#35613f'],
    ['gr', '#274c2e'], ['g2', '#1f3f26'],
    ['tl', '#2f6238'], ['ts', '#1b3d25'], ['tk', '#4a3323'],
    ['cb', '#7a5433'], ['rf', '#4d3023'], ['ch', '#8a6a58'], ['dr', '#3a2616'], ['wn', '#cfe8f2'],
    ['cd', '#ffffff'], ['mi', '#ffffff'], ['sm', '#f4f1ea'],
  ]
  const night = [
    ['k1', '#070b24'], ['k2', '#0a1030'], ['k3', '#0e163c'], ['k4', '#131d48'],
    ['k5', '#1a2554'], ['k6', '#222e5e'], ['k7', '#2a3766'],
    ['r1', '#2a3462'], ['r2', '#222b54'], ['r3', '#192145'], ['r4', '#121935'], ['r5', '#0c1328'],
    ['gr', '#080e1c'], ['g2', '#060a15'],
    ['tl', '#0d1a2a'], ['ts', '#070f1b'], ['tk', '#0a0c12'],
    ['cb', '#1d1612'], ['rf', '#120d0c'], ['ch', '#251c1a'], ['dr', '#0c0806'], ['wn', '#ffc65c'],
    ['cd', '#4a5488'], ['mi', '#9aa6d8'], ['sm', '#8088a8'],
  ]
  const fills = list => list.map(([c, v]) => `.${c}{fill:${v}}`).join('')

  const css = fills(isNight ? night : day) + (isNight ? '.cd{opacity:.45}.mi{opacity:.13}' : '.cd{opacity:.9}.mi{opacity:.4}')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">` +
    `<style>${css}</style>` +
    sky +
    (isNight
      ? `<path class="st" fill="#ffffff" d="${stars[0]}"/>` +
        `<path class="st t2" fill="#dfe6ff" d="${stars[1]}"/>` +
        `<path class="st t3" fill="#fff2c8" d="${stars[2]}"/>` +
        `<path fill="#f0ecd0" opacity="0.12" d="${disc(192, 26, 11)}"/>` +
        `<path fill="#f0ecd0" d="${crescent(192, 26, 7)}"/>`
      : `<path fill="#fff3b0" opacity="0.3" d="${disc(46, 28, 12)}"/>` +
        `<path fill="#fff6c4" d="${disc(46, 28, 8)}"/>`) +
    `<g class="c1"><path class="cd" d="${far}"/></g>` +
    `<path class="r1" d="${ridge(62, 10, 0.4, 0, 1)}"/>` +
    `<g class="c2"><path class="cd" d="${near}"/></g>` +
    `<path class="r2" d="${ridge(74, 12, 2.0, 0, 2)}"/>` +
    `<path class="r3" d="${ridge(86, 11, 4.1, 0, 3)}"/>` +
    `<g class="m1"><path class="mi" d="${mistA}"/></g>` +
    `<path class="r4" d="${ridge(100, 10, 1.1, 2, 4)}"/>` +
    `<g class="m2"><path class="mi" d="${mistB}"/></g>` +
    `<path class="r5" d="${ridge(114, 8, 3.0, 3, 5)}"/>` +
    `<path class="tk" d="${trunks}"/>` +
    `<path class="tl" d="${lit}"/>` +
    `<path class="ts" d="${shade}"/>` +
    smoke +
    `<rect class="ch" x="${CABIN + 4}" y="${cb - 16}" width="2" height="5"/>` +
    `<rect class="cb" x="${CABIN - 7}" y="${cb - 8}" width="14" height="8"/>` +
    `<path class="rf" d="${roof}"/>` +
    `<rect class="dr" x="${CABIN - 5}" y="${cb - 5}" width="3" height="5"/>` +
    (isNight ? `<rect fill="#ffb347" opacity="0.3" x="${CABIN - 1}" y="${cb - 8}" width="7" height="7"/>` : '') +
    `<rect class="wn" x="${CABIN + 1}" y="${cb - 6}" width="3" height="3"/>` +
    `<path class="gr" d="${ground()}"/>` +
    `<rect class="g2" x="0" y="143" width="${W}" height="7"/>` +
    (isNight
      ? `<path class="ff" fill="#d8f26a" d="${flies[0]}"/>` +
        `<path class="ff f2" fill="#d8f26a" d="${flies[1]}"/>` +
        `<path class="ff f3" fill="#e6f58a" d="${flies[2]}"/>` +
        `<path class="ff f4" fill="#d8f26a" d="${flies[3]}"/>`
      : '') +
    `</svg>`
  )
}

export const DAY = build(false)
export const NIGHT = build(true)
