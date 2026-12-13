/**
 * The view at a time of day, `minutes` since midnight by the local clock, with the moon
 * at `phase` (0 new, 0.5 full): one SVG string.
 */
export declare function scene(minutes: number, phase?: number): string
/** How far through the lunar month a moment is, from 0 (new) through 0.5 (full) to 1. */
export declare function moonPhase(epochMs: number): number
