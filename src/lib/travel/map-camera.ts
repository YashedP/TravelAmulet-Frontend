/** World units: Web Mercator, both axes 0 to 1. */
export type Point = { x: number; y: number }
/** A camera looks at a centre and sees `span` of the world across its width. */
export type Camera = Point & { span: number }

export function project(lon: number, lat: number): Point {
  const sin = Math.sin((lat * Math.PI) / 180)
  return {
    x: lon / 360 + 0.5,
    y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI),
  }
}

export function unproject({ x, y }: Point) {
  return {
    lon: (x - 0.5) * 360,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
  }
}

/** The camera that shows every point inside the free part of the view. */
export function frame(
  points: readonly Point[],
  view: { width: number; height: number; margin: number },
  smallestSpan: number,
): Camera {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const [left, right] = [Math.min(...xs), Math.max(...xs)]
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
  const across = Math.max(1, view.width - view.margin * 2)
  const down = Math.max(1, view.height - view.margin * 2)
  const span = Math.max(
    ((right - left) * view.width) / across,
    ((bottom - top) * view.width) / down,
    smallestSpan,
  )
  return { x: (left + right) / 2, y: (top + bottom) / 2, span }
}

/**
 * The path between two cameras that feels like one even movement: out, across
 * and in again (van Wijk and Nuij, 2003). `t` runs from 0 to 1.
 */
export function flight(from: Camera, to: Camera) {
  const rho = Math.SQRT2
  const dx = to.x - from.x
  const dy = to.y - from.y
  const d2 = dx * dx + dy * dy
  const d1 = Math.sqrt(d2)
  if (d1 < 1e-9) {
    const total = Math.log(to.span / from.span) / rho
    return {
      length: Math.abs(total),
      at: (t: number): Camera => ({
        x: to.x,
        y: to.y,
        span: from.span * Math.exp(rho * t * total),
      }),
    }
  }
  const w0 = from.span
  const w1 = to.span
  const rho4 = rho ** 4
  const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho * rho * d1)
  const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho * rho * d1)
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0)
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1)
  const length = (r1 - r0) / rho
  return {
    length,
    at: (t: number): Camera => {
      if (t >= 1) return to
      const s = t * length
      const cosh0 = Math.cosh(r0)
      const u =
        (w0 / (rho * rho * d1)) *
        (cosh0 * Math.tanh(rho * s + r0) - Math.sinh(r0))
      return {
        x: from.x + u * dx,
        y: from.y + u * dy,
        span: (w0 * cosh0) / Math.cosh(rho * s + r0),
      }
    },
  }
}

/** A round distance that fits in `room` pixels, for the scale bar. */
export function scaleBar(camera: Camera, width: number, room: number) {
  const metersAcross =
    40_075_017 * camera.span * Math.cos((unproject(camera).lat * Math.PI) / 180)
  const metersPerPixel = metersAcross / width
  const most = metersPerPixel * room
  const power = 10 ** Math.floor(Math.log10(most))
  const meters = [5, 2, 1].map((n) => n * power).find((n) => n <= most) ?? power
  return {
    pixels: meters / metersPerPixel,
    label:
      meters >= 1000
        ? `${(meters / 1000).toLocaleString('en')} km`
        : `${meters} m`,
  }
}
