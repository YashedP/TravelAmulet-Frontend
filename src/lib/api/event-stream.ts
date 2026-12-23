/** One server-sent event: its name and its data, still text. */
export type StreamEvent = { event: string; data: string }

/** Cuts text into events as it arrives. Comments and ids are left out. */
export function createEventParser() {
  let rest = ''
  return (chunk: string): StreamEvent[] => {
    const blocks = (rest + chunk.replaceAll('\r\n', '\n')).split('\n\n')
    rest = blocks.pop() ?? ''
    return blocks.flatMap((block) => {
      let event = 'message'
      const data: string[] = []
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
      }
      return data.length ? [{ event, data: data.join('\n') }] : []
    })
  }
}

/**
 * Reads a `text/event-stream` reply. The API writes at least a comment every
 * 10 seconds, so a longer silence means that the connection is gone.
 */
export async function* readEvents(response: Response, silenceMs = 35_000) {
  if (!response.body) throw new Error('The reply has no body')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const parse = createEventParser()
  try {
    while (true) {
      let timer: ReturnType<typeof setTimeout> | undefined
      const silence = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('The stream went silent')),
          silenceMs,
        )
      })
      const { done, value } = await Promise.race([
        reader.read(),
        silence,
      ]).finally(() => clearTimeout(timer))
      if (done) return
      yield* parse(decoder.decode(value, { stream: true }))
    }
  } finally {
    // also when the reader leaves early: the API then stops its work
    reader.cancel().catch(() => {})
  }
}
