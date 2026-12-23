/** Temperature step for a daytime high in °F: 4 is mild, 0 freezing, 8 hot. */
export function heat(high: number) {
  const steps = [32, 41, 50, 59, 68, 77, 86, 95]
  const step = steps.findIndex((limit) => high < limit)
  return step < 0 ? 8 : step
}
