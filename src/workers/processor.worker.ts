import { Tiktoken } from 'js-tiktoken/lite'
import o200k from 'js-tiktoken/ranks/o200k_base'
import type { Processed, SourceFile } from '../types'
import { redact } from '../utils/redact'

const encoder = new Tiktoken(o200k)

async function processFile({ path, file }: SourceFile): Promise<Processed> {
  const skip = (error: string) => ({ path, text: '', tokens: 0, findings: [], error })
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (bytes.subarray(0, 8000).includes(0)) return skip('binary content')
    const { text, findings } = redact(new TextDecoder().decode(bytes), path)
    // empty allow and deny lists: treat strings like <|endoftext|> as ordinary text instead of throwing
    return { path, text, findings, tokens: encoder.encode(text, [], []).length }
  } catch {
    return skip('could not be read')
  }
}

let queue = Promise.resolve()
self.onmessage = (event: MessageEvent<SourceFile[]>) => {
  queue = queue.then(async () => {
    let batch: Processed[] = []
    let sent = performance.now()
    for (const source of event.data) {
      batch.push(await processFile(source))
      if (performance.now() - sent > 100) {
        self.postMessage(batch)
        batch = []
        sent = performance.now()
      }
    }
    if (batch.length) self.postMessage(batch)
  })
}
