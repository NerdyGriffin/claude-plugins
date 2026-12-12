import type { Register } from 'claude-code'

import { DAY, NIGHT } from './scene.js'

const DAY_SCENE = 'smoky-day'
const NIGHT_SCENE = 'smoky-night'

const SUNRISE_HOUR = 6
const SUNSET_HOUR = 18
const REFRESH_MS = 30 * 60 * 1000

export const register: Register = on => {
  let shown: string | undefined

  on('session.start', async ($, e, next) => {
    // Day from 6AM to 6PM by the computer's clock, night otherwise, whatever the
    // app's own light or dark mode.
    const refresh = async () => {
      const hour = new Date(await $.clock.now()).getHours()
      const scene = hour >= SUNRISE_HOUR && hour < SUNSET_HOUR ? DAY_SCENE : NIGHT_SCENE

      if (scene === shown) {
        return
      }

      // Backdrop only: no colors and no mode override, so the app keeps its own
      // theme. Panels stay solid in their own color with no blur: blurring the
      // scene behind every panel is what loads an integrated GPU.
      const set = await $.theme.set({ backdrop: { scene, glass: { blur: 0, opacity: 1 } } })

      shown = scene

      if (!set.isDrawn) {
        $.ui.log(`smoky-mountain-backdrop: not drawn here (${set.reason})`)
      }
    }

    // Check on the clock's own half hours (:00 and :30), so the switch lands at
    // 6:00 sharp; one second of slack keeps a timer that fires early on the right side.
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

    const { Svg } = $.ui.resolve(e)
    const isNight = e.props.scene === NIGHT_SCENE

    return (
      <Svg
        source={isNight ? NIGHT : DAY}
        alt={
          isNight
            ? 'A pixel-art Tennessee mountain forest at night: dark ridges, pines and a lit cabin under a crescent moon'
            : 'A pixel-art Tennessee mountain forest by day: misty blue ridges, pines and a small cabin under the sun'
        }
      />
    )
  })
}
