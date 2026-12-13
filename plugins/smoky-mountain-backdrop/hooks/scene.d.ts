/**
 * The view at a time of day, `minutes` since midnight by the local clock, with the moon
 * at `phase` (0 new, 0.5 full), in a `season` (0 winter, 1 spring, 2 summer, 3 autumn;
 * a fraction is part way to the next): one SVG string.
 */
export declare function scene(minutes: number, phase?: number, season?: number): string
/** How far through the lunar month a moment is, from 0 (new) through 0.5 (full) to 1. */
export declare function moonPhase(epochMs: number): number
/** The season at a moment by the local calendar, from 0 to 4, as `scene` takes it. */
export declare function seasonAt(epochMs: number): number
