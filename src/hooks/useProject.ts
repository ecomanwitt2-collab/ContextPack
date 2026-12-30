import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Entry, Processed } from '../types'
import { classify, filterPaths } from '../utils/filter'
import type { Folder } from '../utils/traverse'

const HUGE_FILES = 5000
const HUGE_BYTES = 50_000_000

export function useProject() {
  const [name, setName] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [results, setResults] = useState<Map<string, Processed>>(new Map())
  const [approved, setApproved] = useState(false)
  const worker = useRef<Worker | null>(null)
  const requested = useRef(new Set<string>())
  const loadId = useRef(0)

  const stop = useCallback(() => {
    worker.current?.terminate()
    worker.current = null
    requested.current.clear()
  }, [])
  useEffect(() => stop, [stop])

  const load = useCallback(async (folder: Folder) => {
    const id = ++loadId.current
    const ignores: Record<string, string> = {}
    for (const { path, file } of folder.files) {
      if (path === '.gitignore' || path.endsWith('/.gitignore')) {
        ignores[path.slice(0, -'/.gitignore'.length)] = await file.text().catch(() => '')
      }
    }
    if (id !== loadId.current) return
    const keep = new Set(filterPaths(folder.files.map((f) => f.path), ignores))
    const next = folder.files
      .filter((f) => keep.has(f.path))
      .map((f) => ({ ...f, reason: classify(f.path, f.file.size) }))
    stop()
    setName(folder.name)
    setEntries(next)
    setResults(new Map())
    setApproved(false)
    setSelected(new Set(next.filter((e) => !e.reason).map((e) => e.path)))
  }, [stop])

  const waiting = useMemo(
    () => entries.filter((e) => selected.has(e.path) && !results.has(e.path)),
    [entries, selected, results],
  )
  const waitingBytes = useMemo(() => waiting.reduce((sum, e) => sum + e.file.size, 0), [waiting])
  const needsApproval = !approved && (waiting.length > HUGE_FILES || waitingBytes > HUGE_BYTES)

  useEffect(() => {
    if (needsApproval) return
    const batch = waiting.filter((e) => !requested.current.has(e.path))
    if (!batch.length) return
    if (!worker.current) {
      worker.current = new Worker(new URL('../workers/processor.worker.ts', import.meta.url), { type: 'module' })
      worker.current.onmessage = (event: MessageEvent<Processed[]>) =>
        setResults((prev) => {
          const map = new Map(prev)
          for (const r of event.data) map.set(r.path, r)
          return map
        })
    }
    for (const e of batch) requested.current.add(e.path)
    worker.current.postMessage(batch.map(({ path, file }) => ({ path, file })))
  }, [waiting, needsApproval])

  /** Stops work and unticks whatever has not been read yet. */
  const cancel = () => {
    stop()
    setSelected((prev) => new Set([...prev].filter((p) => results.has(p))))
  }

  return {
    name, entries, selected, setSelected, results, load, cancel,
    waiting: waiting.length, waitingBytes, needsApproval, approve: () => setApproved(true),
  }
}
