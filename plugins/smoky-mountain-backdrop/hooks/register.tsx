import type { Register } from 'claude-code'

import { draw, keyAt } from './scene.js'

// The sky is redrawn for the clock every minute, on the minute, which is also how
// often anything in the picture moves.
const STEP_MINUTES = 1
const REFRESH_MS = STEP_MINUTES * 60 * 1000

// A scene's name is this prefix and the scene's own key for the moment: the time of
// day, the moon's phase step and the season step, as smoky-HHMM-PP-SS.
const PREFIX = 'smoky-'

export const register: Register = on => {
  let shown: string | undefined

  on('session.start', async ($, e, next) => {
    // The sun and moon follow the computer's clock, whatever the app's own light or
    // dark mode: sun overhead at 12:00, moon overhead at 00:00, in tonight's phase,
    // and the land in this season's colors.
    const refresh = async () => {
      const ms = await $.clock.now()
      const name = PREFIX + keyAt(ms - (ms % REFRESH_MS))

      if (name === shown) {
        return
      }

      // Backdrop only: no colors and no mode override, so the app keeps its own
      // theme. Panels keep their own color, slightly see-through, with no blur:
      // blurring the scene behind every panel is what loads an integrated GPU.
      // Nothing is said when no window is drawing this session, such as while
      // another chat is open: the scene stands and draws when one comes back.
      await $.theme.set({ backdrop: { scene: name, glass: { blur: 0, opacity: 0.85 } } })

      shown = name
    }

    // Check on the clock's own marks; one second of slack keeps a timer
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

    const name = String(e.props.scene ?? '')
    const drawn = name.startsWith(PREFIX) ? draw(name.slice(PREFIX.length)) : null

    if (!drawn) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    return <Svg source={drawn.svg} alt={drawn.description} />
  })
}
