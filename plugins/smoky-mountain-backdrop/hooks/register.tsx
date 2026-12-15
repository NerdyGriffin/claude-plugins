import type { Register } from 'claude-code'

import { create } from './scene/scene.mjs'

// A scene's name is this prefix and the scene's own key for the moment: the time of
// day, the moon's phase step and the season step, as smoky-HHMM-PP-SS, with the seconds
// after the minute when it is redrawn more often than minutes come.
const PREFIX = 'smoky-'

// How often the picture is redrawn unless the person sets it: every minute, on the
// minute, which costs next to nothing. Each redraw makes the app read the whole picture
// again, so a few seconds is the least worth setting.
const DEFAULT_SECONDS = 60

export const register: Register = (on, options) => {
  // The person's two settings: seconds between redraws, and whether what drifts and
  // falls keeps its own pace however often that is, or moves one unit each redraw.
  const asked = Math.round(Number(options?.redraw_seconds))
  const seconds = asked >= 1 && asked <= 3600 ? asked : DEFAULT_SECONDS
  const view = create({
    stepSeconds: seconds,
    motionSpeed: options?.motion === 'one step per redraw' ? 'step' : 1,
  })

  let shown: string | undefined

  on('session.start', async ($, e, next) => {
    // The sun and moon follow the computer's clock, whatever the app's own light or
    // dark mode: sun overhead at 12:00, moon overhead at 00:00, in tonight's phase,
    // and the land in this season's colors.
    const refresh = async () => {
      const name = PREFIX + view.keyAt(await $.clock.now())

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

    // Check on the scene's own marks; a little slack keeps a timer that fires early
    // on the right side of the mark.
    const schedule = async () => {
      const now = await $.clock.now()
      const wait = view.nextAt(now) - now + Math.min(1000, seconds * 50)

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
    const drawn = name.startsWith(PREFIX) ? view.draw(name.slice(PREFIX.length)) : null

    if (!drawn) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    return <Svg source={drawn.svg} alt={drawn.description} />
  })
}
