import { expect, test } from 'bun:test'

import { flight, frame, project, scaleBar, unproject } from './map-camera'

test('projection goes there and back', () => {
  const back = unproject(project(98.833, 8.019))
  expect(back.lon).toBeCloseTo(98.833, 6)
  expect(back.lat).toBeCloseTo(8.019, 6)
})

test('a frame holds every point and never comes closer than allowed', () => {
  const view = { width: 800, height: 400, margin: 50 }
  const points = [project(-16, 28), project(98, 8), project(30, -25)]
  const camera = frame(points, view, 0.01)
  for (const point of points) {
    const x = ((point.x - camera.x) / camera.span + 0.5) * view.width
    const y =
      ((point.y - camera.y) / camera.span) * view.width + view.height / 2
    expect(x).toBeGreaterThanOrEqual(view.margin - 0.001)
    expect(x).toBeLessThanOrEqual(view.width - view.margin + 0.001)
    expect(y).toBeGreaterThanOrEqual(view.margin - 0.001)
    expect(y).toBeLessThanOrEqual(view.height - view.margin + 0.001)
  }
  expect(frame([points[0]!], view, 0.01).span).toBe(0.01)
})

test('a flight starts and ends where asked, and pulls out on the way', () => {
  const from = { x: 0.2, y: 0.4, span: 0.02 }
  const to = { x: 0.8, y: 0.5, span: 0.03 }
  const path = flight(from, to)
  expect(path.at(0).x).toBeCloseTo(from.x, 9)
  expect(path.at(0).span).toBeCloseTo(from.span, 9)
  expect(path.at(1)).toEqual(to)
  expect(path.at(0.5).span).toBeGreaterThan(0.1)
  const zoom = flight(from, { ...from, span: 0.2 })
  expect(zoom.at(1).span).toBeCloseTo(0.2, 9)
})

test('the scale bar is a round distance that fits', () => {
  const bar = scaleBar({ x: 0.5, y: 0.5, span: 0.01 }, 1000, 120)
  expect(bar.label).toBe('20 km')
  expect(bar.pixels).toBeLessThanOrEqual(120)
})
