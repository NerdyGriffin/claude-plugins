import type { Register } from 'claude-code'

import { scene } from './scene.js'

// The sky is redrawn for the clock every ten minutes, on :00, :10, :20 and so on.
const STEP_MINUTES = 10
const REFRESH_MS = STEP_MINUTES * 60 * 1000

// A scene's name carries its time of day, as smoky-HHMM.
const NAME = /^smoky-(\d\d)(\d\d)$/

function nameAt(minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(minutes % 60).padStart(2, '0')

  return `smoky-${hh}${mm}`
}

function describe(minutes: number): string {
  if (minutes >= 300 && minutes < 450) {
    return 'A pixel-art Tennessee mountain forest at sunrise: pink and orange sky over misty ridges, pines and a small cabin'
  }
  if (minutes >= 450 && minutes < 990) {
    return 'A pixel-art Tennessee mountain forest by day: misty blue ridges, pines and a small cabin under the sun'
  }
  if (minutes >= 990 && minutes < 1140) {
    return 'A pixel-art Tennessee mountain forest at sunset: pink and orange sky over misty ridges, pines and a small cabin'
  }

  return 'A pixel-art Tennessee mountain forest at night: dark ridges, pines and a lit cabin under a crescent moon'
}

export const register: Register = on => {
  let shown: string | undefined

  on('session.start', async ($, e, next) => {
    // The sun and moon follow the computer's clock, whatever the app's own light or
    // dark mode: sun overhead at 12:00, moon overhead at 00:00.
    const refresh = async () => {
      const now = new Date(await $.clock.now())
      const minutes = now.getHours() * 60 + now.getMinutes()
      const name = nameAt(minutes - (minutes % STEP_MINUTES))

      if (name === shown) {
        return
      }

      // Backdrop only: no colors and no mode override, so the app keeps its own
      // theme. Panels keep their own color, slightly see-through, with no blur:
      // blurring the scene behind every panel is what loads an integrated GPU.
      const set = await $.theme.set({ backdrop: { scene: name, glass: { blur: 0, opacity: 0.85 } } })

      shown = name

      if (!set.isDrawn) {
        $.ui.log(`smoky-mountain-backdrop: not drawn here (${set.reason})`)
      }
    }

    // Check on the clock's own ten-minute marks; one second of slack keeps a timer
    // that fires early on the right side of the mark.
    const schedule = async () => {
      const now = await $.clock.now()
      const wait = REFRESH_MS - (now % REFRESH_MS) + 1000

      $.clock.after(wait, async () => {
        await refresh()
        await schedule()
      })
    }

    await refresh()
    await schedule()

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }

    const match = NAME.exec(String(e.props.scene ?? ''))

    if (!match) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)
    const minutes = Number(match[1]) * 60 + Number(match[2])

    return <Svg source={scene(minutes)} alt={describe(minutes)} />
  })
}
