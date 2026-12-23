export type TypedWhen = {
  y?: number
  m?: number
  d?: number
  h?: number
  i?: number
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
export const WHEN_EMPTY = {
  date: 'Select date',
  time: 'Select time',
  'datetime-local': 'Select date and time',
}
export const p2 = (n: number) => String(n).padStart(2, '0')
export const ymd = (y: number, m: number, d: number) =>
  `${y}-${p2(m + 1)}-${p2(d)}`
export const parts = (dt: Date) => ({
  y: dt.getFullYear(),
  m: dt.getMonth(),
  d: dt.getDate(),
})
export const parseWhen = (s: string) => {
  const m = /^(?:(\d{4})-(\d{2})-(\d{2}))?T?(?:(\d{2}):(\d{2}))?/.exec(s || '')!
  return {
    y: m[1] ? +m[1] : null,
    m: m[1] ? +m[2] - 1 : null,
    d: m[1] ? +m[3] : null,
    h: m[4] ? +m[4] : null,
    i: m[4] ? +m[5] : null,
  }
}
export const clock12 = (h: number, i: number) =>
  `${h % 12 || 12}:${p2(i)} ${h < 12 ? 'AM' : 'PM'}`
export const labelWhen = (inp: { value: string; type: string }) => {
  const v = parseWhen(inp.value),
    date = v.y != null ? `${MONTHS[v.m!].slice(0, 3)} ${v.d}, ${v.y}` : '',
    time = v.h != null ? clock12(v.h, v.i!) : ''
  return inp.type === 'date'
    ? date
    : inp.type === 'time'
      ? time
      : date && time
        ? `${date}, ${time}`
        : ''
}
// What someone typed, read loosely. Any part may be missing: { y, m, d, h, i } holds only what was found.
export const parseTyped = (
  text: string,
  timeOnly = false,
  today = new Date(),
): TypedWhen => {
  let s = ` ${text.toLowerCase().replace(/,/g, ' ')} `
  const o: TypedWhen = {}
  let m
  if (/\btoday\b/.test(s)) Object.assign(o, parts(today))
  if (/\btomorrow\b/.test(s)) {
    const t = new Date(today)
    t.setDate(t.getDate() + 1)
    Object.assign(o, parts(t))
  }
  if (
    (m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m?\.?(?![a-z])/.exec(s)) &&
    +m[1] >= 1 &&
    +m[1] <= 12 &&
    +(m[2] || 0) < 60
  ) {
    o.h = (+m[1] % 12) + (m[3] === 'p' ? 12 : 0)
    o.i = +(m[2] || 0)
    s = s.replace(m[0], ' ')
  } else if ((m = /(\d{1,2}):(\d{2})/.exec(s)) && +m[1] < 24 && +m[2] < 60) {
    o.h = +m[1]
    o.i = +m[2]
    s = s.replace(m[0], ' ')
  }
  if (timeOnly) {
    if (o.h == null && (m = /\b(\d{1,2})\b/.exec(s)) && +m[1] < 24) {
      o.h = +m[1]
      o.i = 0
    }
    return o
  }
  if ((m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) {
    o.y = +m[1]
    o.m = +m[2] - 1
    o.d = +m[3]
    s = s.replace(m[0], ' ')
  } else if ((m = /(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?/.exec(s))) {
    o.m = +m[1] - 1
    o.d = +m[2]
    if (m[3]) o.y = +m[3] < 100 ? 2000 + +m[3] : +m[3]
    s = s.replace(m[0], ' ')
  }
  for (const w of s.match(/[a-z]{3,}/g) || []) {
    const k = MONTHS.findIndex((n) => n.toLowerCase().startsWith(w))
    if (k >= 0) {
      o.m = k
      break
    }
  }
  for (const n of s.match(/\b\d+\b/g) || []) {
    if (n.length === 4 && o.y == null) o.y = +n
    else if (n.length <= 2 && o.d == null && +n >= 1 && +n <= 31) o.d = +n
  }
  if (o.m != null && (o.m < 0 || o.m > 11)) delete o.m
  return o
}

// Partial text changes the view but only a found day/time changes the value, as in openWhen.
export function applyTypedWhen(
  text: string,
  type: string,
  previous: string,
  view: { y: number; m: number },
  today = new Date(),
  selection = parseWhen(previous),
) {
  const found = parseTyped(text, type === 'time', today)
  const sel = { ...selection }
  const nextView = { y: found.y ?? view.y, m: found.m ?? view.m }
  if (type !== 'time' && found.d != null)
    Object.assign(sel, nextView, {
      d: Math.min(found.d, new Date(nextView.y, nextView.m + 1, 0).getDate()),
    })
  if (type !== 'date' && found.h != null) {
    sel.h = found.h
    sel.i = found.i ?? 0
  }
  let value = previous
  if (
    (type === 'time' || sel.d != null) &&
    (type !== 'time' || sel.h != null)
  ) {
    if (type !== 'date' && sel.h == null) {
      sel.h = 9
      sel.i = 0
    }
    value =
      (type !== 'time' ? ymd(sel.y!, sel.m!, sel.d!) : '') +
      (type === 'datetime-local' ? 'T' : '') +
      (type !== 'date' ? `${p2(sel.h!)}:${p2(sel.i!)}` : '')
  }
  return { value, view: nextView, selection: sel }
}
