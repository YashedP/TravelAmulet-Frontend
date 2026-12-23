'use client'

import { useEffect, useMemo, useRef } from 'react'

import {
  flight,
  frame,
  project,
  scaleBar,
  type Camera,
  type Point,
} from '@/lib/travel/map-camera'

export type Pin = {
  id: string
  lon: number
  lat: number
  /** Shown before the name; omitted for places that are not ranked. */
  rank?: number
  name: string
  note?: string
  /** File in /map with the ground around it. */
  map?: string
}

type WorldFile = {
  land: number[][]
  borders: number[][]
  names: [string, number, number, number][]
}
type LocalFile = {
  box: [number, number, number, number]
  land: number[][]
  lakes: number[][]
  rivers: number[][]
  borders: number[][]
  towns: [string, number, number, number][]
}
type World = { land: Path2D; borders: Path2D; names: Label[] }
type Local = {
  corner: Point
  far: Point
  land: Path2D
  lakes: Path2D
  rivers: Path2D
  borders: Path2D
  towns: Label[]
}
type Label = Point & { text: string; rank: number }

const placeSpan = 3.4 / 360
/** Where only the coarse coast is known, stay further out. */
const coarseSpan = 18 / 360
/** Below this width of map, pins show their number and leave out the name. */
const narrow = 600

function trace(lines: readonly number[][], close: boolean) {
  const path = new Path2D()
  for (const line of lines) {
    for (let i = 0; i + 1 < line.length; i += 2) {
      const { x, y } = project(line[i]!, line[i + 1]!)
      if (i === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
    }
    if (close) path.closePath()
  }
  return path
}

const label = ([text, lon, lat, rank]: [
  string,
  number,
  number,
  number,
]): Label => ({ ...project(lon, lat), text, rank })

const files = new Map<string, Promise<unknown>>()
function load<T>(name: string, build: (file: never) => T): Promise<T> {
  let file = files.get(name)
  if (!file) {
    file = fetch(`/map/${name}.json`).then(async (response) => {
      if (!response.ok) throw new Error(`Map file ${name}: ${response.status}`)
      return build((await response.json()) as never)
    })
    // a failed read may be tried again by the next map
    file.catch(() => files.delete(name))
    files.set(name, file)
  }
  return file as Promise<T>
}
const loadWorld = () =>
  load('world', (file: WorldFile): World => ({
    land: trace(file.land, true),
    borders: trace(file.borders, false),
    names: file.names.map(label),
  }))
const loadLocal = (name: string) =>
  load(name, (file: LocalFile): Local => ({
    corner: project(file.box[0], file.box[3]),
    far: project(file.box[2], file.box[1]),
    land: trace(file.land, true),
    lakes: trace(file.lakes, true),
    rivers: trace(file.rivers, false),
    borders: trace(file.borders, false),
    towns: file.towns.map(label),
  }))

// even at both ends, so the ground neither jumps off nor brakes hard
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/**
 * The map. Ground and names are drawn on one canvas; the pins are ordinary
 * buttons moved over it. Choosing a place flies there once: the camera pulls
 * out, crosses the world and comes down on the coast. Nothing here follows the
 * scroll position.
 */
export function V2Map({
  pins,
  selected,
  onSelect,
  whole = false,
  region,
}: {
  pins: readonly Pin[]
  selected: string | null
  onSelect?: (id: string) => void
  /** Show the whole world while nothing is chosen, not just the pins. */
  whole?: boolean
  /** File with the ground around all the pins together, when they lie close. */
  region?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const go = useRef<(id: string | null) => void>(() => {})
  const spots = useMemo(
    () => pins.map((pin) => ({ pin, at: project(pin.lon, pin.lat) })),
    [pins],
  )
  const wanted = useRef(selected)

  useEffect(() => {
    const holder = box.current
    const surface = canvas.current
    const ctx = surface?.getContext('2d')
    if (!holder || !surface || !ctx) return
    const style = getComputedStyle(holder)
    const color = (name: string) => style.getPropertyValue(name).trim()
    const colors = {
      sea: color('--sea'),
      land: color('--land'),
      border: color('--border'),
      river: color('--river'),
      name: color('--map-name'),
      ink: color('--ink'),
      pin: color('--pin'),
    }
    const family = style.fontFamily
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let world: World | undefined
    const locals = new Map<string, Local>()
    let width = 0
    let height = 0
    let camera: Camera | undefined
    let raf = 0
    let gone = false

    const target = (id: string | null): Camera => {
      const spot = spots.find((item) => item.pin.id === id)
      if (spot)
        return {
          ...spot.at,
          span:
            (spot.pin.map ? placeSpan : coarseSpan) * Math.max(1, width / 900),
        }
      const view = {
        width,
        height,
        margin: whole ? 14 : Math.min(90, width * 0.16),
      }
      return whole
        ? frame([project(-150, 80), project(165, -54)], view, 0.02)
        : frame(
            spots.map((item) => item.at),
            view,
            placeSpan,
          )
    }

    const draw = () => {
      if (!camera || !width) return
      const cam = camera
      const ratio = devicePixelRatio || 1
      const scale = width / cam.span
      const px = (point: Point) => ({
        x: (point.x - cam.x) * scale + width / 2,
        y: (point.y - cam.y) * scale + height / 2,
      })
      const ground = () =>
        ctx.setTransform(
          scale * ratio,
          0,
          0,
          scale * ratio,
          (width / 2 - cam.x * scale) * ratio,
          (height / 2 - cam.y * scale) * ratio,
        )
      const screen = () => ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      const stroke = (path: Path2D, ink: string, thick: number) => {
        ctx.strokeStyle = ink
        ctx.lineWidth = thick / scale
        ctx.stroke(path)
      }
      screen()
      ctx.fillStyle = colors.sea
      ctx.fillRect(0, 0, width, height)
      ctx.lineJoin = 'round'
      ground()
      if (world) {
        ctx.fillStyle = colors.land
        ctx.fill(world.land, 'evenodd')
        stroke(world.borders, colors.border, 1)
      }
      // the closest ground that still covers the view
      const local = [...locals.values()]
        .filter(
          ({ corner, far }) =>
            cam.span < (far.x - corner.x) * 0.95 &&
            cam.x > corner.x &&
            cam.x < far.x &&
            cam.y > corner.y &&
            cam.y < far.y,
        )
        .sort((a, b) => a.far.x - a.corner.x - (b.far.x - b.corner.x))[0]
      if (local) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(
          local.corner.x,
          local.corner.y,
          local.far.x - local.corner.x,
          local.far.y - local.corner.y,
        )
        ctx.clip()
        ctx.fillStyle = colors.sea
        ctx.fillRect(
          local.corner.x,
          local.corner.y,
          local.far.x - local.corner.x,
          local.far.y - local.corner.y,
        )
        ctx.fillStyle = colors.land
        ctx.fill(local.land, 'evenodd')
        stroke(local.rivers, colors.river, 1.2)
        ctx.fillStyle = colors.sea
        ctx.fill(local.lakes, 'evenodd')
        stroke(local.lakes, colors.river, 1)
        stroke(local.borders, colors.border, 1.4)
        ctx.restore()
      }

      // pins first, so names can keep clear of them
      screen()
      const taken: [number, number, number, number][] = [
        [width - 150, height - 48, width, height],
      ]
      const free = (l: number, t: number, r: number, b: number) =>
        taken.every((q) => r < q[0] || l > q[2] || b < q[1] || t > q[3])
      for (const { pin, at } of spots) {
        const button = holder.querySelector<HTMLElement>(
          `[data-pin="${CSS.escape(pin.id)}"]`,
        )
        if (!button) continue
        const p = px(at)
        const inside =
          p.x > -20 && p.x < width + 20 && p.y > -20 && p.y < height + 20
        if (!inside) {
          button.style.visibility = 'hidden'
          continue
        }
        const w = button.offsetWidth
        const h = button.offsetHeight
        const half = h / 2
        // beside the point if there is room, then above or below it
        const places = [0, 1, -1, 2, -2].flatMap((step) =>
          [p.x + 14, p.x - 14 - w].map((x) => ({
            x,
            y: p.y - half + step * (half + 5),
          })),
        )
        const spot = places.find(
          ({ x, y }) =>
            x > 6 &&
            x + w < width - 6 &&
            y > 6 &&
            y + h < height - 6 &&
            free(x, y, x + w, y + h),
        )
        taken.push([p.x - 9, p.y - 9, p.x + 9, p.y + 9])
        button.style.visibility = spot ? 'visible' : 'hidden'
        // a pin without room, or without a label on this width, keeps its dot
        if (spot && w) {
          const { x, y } = spot
          taken.push([x - 3, y - 3, x + w + 3, y + h + 3])
          button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
          ctx.strokeStyle = colors.ink
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(x > p.x ? x + 2 : x + w - 2, y + half)
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2)
        ctx.fillStyle = colors.pin
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = colors.land
        ctx.stroke()
      }
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 3
      const words = (item: Label, size: number, dot: boolean) => {
        const p = px(item)
        if (p.x < 0 || p.x > width || p.y < 0 || p.y > height) return
        ctx.font = `500 ${size}px ${family}`
        const half = ctx.measureText(item.text).width / 2 + 3
        const y = dot ? p.y - size * 0.9 : p.y
        if (p.x - half < 6 || p.x + half > width - 6 || y < size) return
        if (!free(p.x - half, y - size * 0.7, p.x + half, p.y + size * 0.7))
          return
        taken.push([p.x - half, y - size * 0.7, p.x + half, p.y + size * 0.7])
        ctx.strokeStyle = colors.land
        ctx.strokeText(item.text, p.x, y)
        ctx.fillStyle = colors.name
        ctx.fillText(item.text, p.x, y)
        if (dot) ctx.fillRect(p.x - 2, p.y - 2, 4, 4)
      }
      const pinNames = new Set(pins.map((pin) => pin.name))
      if (local)
        for (const town of local.towns)
          if (!pinNames.has(town.text)) words(town, 14, true)
      if (!local && world) {
        const most =
          cam.span > 0.6 ? (width < 700 ? 2 : 3) : cam.span > 0.12 ? 4 : 5
        for (const name of world.names)
          if (name.rank <= most) words(name, 13, false)
      }
      if (bar.current) {
        // Mercator has no one scale across the whole world
        bar.current.hidden = cam.span > 0.5
        const { pixels, label: text } = scaleBar(cam, width, 110)
        bar.current.style.width = `${pixels.toFixed(0)}px`
        bar.current.textContent = text
      }
    }

    const land = (id: string | null) => {
      const name = spots.find((item) => item.pin.id === id)?.pin.map ?? region
      if (name && !locals.has(name))
        loadLocal(name).then(
          (local) => {
            locals.set(name, local)
            if (!gone) draw()
          },
          // the coarse coast stays when the detailed one cannot be read
          () => {},
        )
    }
    go.current = (id) => {
      wanted.current = id
      land(id)
      if (!width) return
      const to = target(id)
      cancelAnimationFrame(raf)
      if (!camera || still.matches) {
        camera = to
        draw()
        return
      }
      const path = flight(camera, to)
      const time = Math.min(2400, Math.max(700, path.length * 420))
      let begun = 0
      const step = (now: number) => {
        begun ||= now
        const t = Math.min(1, (now - begun) / time)
        camera = path.at(ease(t))
        draw()
        if (t < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }

    const size = new ResizeObserver(() => {
      width = holder.clientWidth
      holder.toggleAttribute('data-narrow', width < narrow)
      height = holder.clientHeight
      const ratio = devicePixelRatio || 1
      surface.width = Math.round(width * ratio)
      surface.height = Math.round(height * ratio)
      cancelAnimationFrame(raf)
      camera = width ? target(wanted.current) : undefined
      draw()
    })
    size.observe(holder)
    land(wanted.current)
    loadWorld().then(
      (file) => {
        world = file
        if (!gone) draw()
      },
      () => {},
    )
    document.fonts.ready.then(() => {
      if (!gone) draw()
    })
    return () => {
      gone = true
      cancelAnimationFrame(raf)
      size.disconnect()
    }
  }, [pins, spots, whole, region])

  useEffect(() => {
    if (wanted.current !== selected) go.current(selected)
  }, [selected])

  return (
    <div className="v2-map" ref={box}>
      <canvas ref={canvas} aria-hidden="true" />
      {pins.map((pin) => (
        <button
          key={pin.id}
          type="button"
          className="v2-pin"
          data-pin={pin.id}
          data-ranked={pin.rank ? true : undefined}
          aria-pressed={selected === pin.id}
          onClick={() => onSelect?.(pin.id)}
        >
          {pin.rank && <b>{pin.rank}</b>}
          <span className="v2-pin-name">{pin.name}</span>
          {pin.note && <span className="v2-pin-note">{pin.note}</span>}
        </button>
      ))}
      <div className="v2-scale" ref={bar} aria-hidden="true" />
      {onSelect && selected && (
        <button
          type="button"
          className="v2-button v2-all"
          onClick={() => onSelect('')}
        >
          {whole ? 'Whole world' : 'All places'}
        </button>
      )}
    </div>
  )
}
