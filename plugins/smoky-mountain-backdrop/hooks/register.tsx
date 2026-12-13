import type { Register } from 'claude-code'

import { moonPhase, scene, seasonAt } from './scene.js'

// The sky is redrawn for the clock every minute, on the minute.
const STEP_MINUTES = 1
const REFRESH_MS = STEP_MINUTES * 60 * 1000

// The moon's phase in thirty steps, about one a day.
const PHASE_STEPS = 30

// The season in fourteen steps each, so a two-week change moves about once a day.
const SEASON_STEPS = 14
const SEASONS = ['winter', 'spring', 'summer', 'autumn']

// A scene's name carries its time of day, the moon's phase step and the season step,
// as smoky-HHMM-PP-SS.
const NAME = /^smoky-(\d\d)(\d\d)-(\d\d)-(\d\d)$/

function two(n: number): string {
  return String(n).padStart(2, '0')
}

function nameAt(minutes: number, phaseStep: number, seasonStep: number): string {
  return `smoky-${two(Math.floor(minutes / 60))}${two(minutes % 60)}-${two(phaseStep)}-${two(seasonStep)}`
}

function moonName(phase: number): string {
  if (phase < 0.034 || phase >= 0.966) {
    return 'new moon'
  }
  if (phase < 0.216) {
    return 'waxing crescent moon'
  }
  if (phase < 0.284) {
    return 'first quarter moon'
  }
  if (phase < 0.466) {
    return 'waxing gibbous moon'
  }
  if (phase < 0.534) {
    return 'full moon'
  }
  if (phase < 0.716) {
    return 'waning gibbous moon'
  }
  if (phase < 0.784) {
    return 'last quarter moon'
  }

  return 'waning crescent moon'
}

function describe(minutes: number, phase: number, season: number): string {
  return `${timeOfDay(minutes, phase)}, in ${SEASONS[Math.round(season) % 4]}`
}

function timeOfDay(minutes: number, phase: number): string {
  if (minutes >= 300 && minutes < 450) {
    return 'A pixel-art Tennessee mountain forest at sunrise: pink and orange sky over misty ridges, pines and a small cabin'
  }
  if (minutes >= 450 && minutes < 990) {
    return 'A pixel-art Tennessee mountain forest by day: misty blue ridges, pines and a small cabin under the sun'
  }
  if (minutes >= 990 && minutes < 1140) {
    return 'A pixel-art Tennessee mountain forest at sunset: pink and orange sky over misty ridges, pines and a small cabin'
  }

  return `A pixel-art Tennessee mountain forest at night: dark ridges, pines and a lit cabin under a ${moonName(phase)}`
}

export const register: Register = on => {
  let shown: string | undefined

  on('session.start', async ($, e, next) => {
    // The sun and moon follow the computer's clock, whatever the app's own light or
    // dark mode: sun overhead at 12:00, moon overhead at 00:00, in tonight's phase,
    // and the land in this season's colors.
    const refresh = async () => {
      const ms = await $.clock.now()
      const now = new Date(ms)
      const minutes = now.getHours() * 60 + now.getMinutes()
      const phaseStep = Math.round(moonPhase(ms) * PHASE_STEPS) % PHASE_STEPS
      const seasonStep = Math.round(seasonAt(ms) * SEASON_STEPS) % (SEASON_STEPS * 4)
      const name = nameAt(minutes - (minutes % STEP_MINUTES), phaseStep, seasonStep)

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

    const match = NAME.exec(String(e.props.scene ?? ''))

    if (!match) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)
    const minutes = Number(match[1]) * 60 + Number(match[2])
    const phase = Number(match[3]) / PHASE_STEPS
    const season = Number(match[4]) / SEASON_STEPS

    return <Svg source={scene(minutes, phase, season)} alt={describe(minutes, phase, season)} />
  })
}
