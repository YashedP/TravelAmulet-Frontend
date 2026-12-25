/** What a script moves, in the times and curves of design/system/tokens.css. */

/** --ta-d-quick */
export const quick = 160
/** --ta-d-move and --ta-e-move */
export const move = { duration: 420, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' }

/** The visitor asked for no motion, so whatever changes is there at once. */
export const noMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches

/** Moves something from where it stood, `by` pixels away, to where it is. */
export const slide = (by: number) => [
  { transform: `translateY(${by}px)` },
  { transform: 'translateY(0)' },
]
