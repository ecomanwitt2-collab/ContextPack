import { ChevronDown, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Entry, Processed } from '../types'

interface Node { name: string; path: string; entry?: Entry; children: Node[]; files: Entry[] }

function buildTree(entries: Entry[]): Node {
  const root: Node = { name: '', path: '', children: [], files: [] }
  const byPath = new Map([['', root]])
  for (const entry of entries) {
    let parent = root
    const parts = entry.path.split('/')
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join('/')
      let node = byPath.get(path)
      if (!node) {
        node = { name, path, children: [], files: [] }
        byPath.set(path, node)
        parent.children.push(node)
      }
      parent.files.push(entry)
      parent = node
    })
    parent.entry = entry
    parent.files.push(entry)
  }
  for (const node of byPath.values()) {
    node.children.sort((a, b) => Number(!!a.entry) - Number(!!b.entry) || a.name.localeCompare(b.name))
  }
  return root
}

const locked = (e: Entry) => e.reason === 'secret' || e.reason === 'binary'

interface Props {
  entries: Entry[]
  selected: Set<string>
  results: Map<string, Processed>
  onChange: (next: Set<string>) => void
}

export default function FileTree({ entries, selected, results, onChange }: Props) {
  const root = useMemo(() => buildTree(entries), [entries])
  const [open, setOpen] = useState(new Set<string>())

  const toggle = (node: Node, on: boolean) => {
    const usable = node.files.filter((e) => !locked(e))
    // ticking a folder takes its source files; opted-out kinds only if there is nothing else
    const plain = usable.filter((e) => !e.reason)
    const targets = on && !node.entry && plain.length ? plain : usable
    const next = new Set(selected)
    for (const e of targets) on ? next.add(e.path) : next.delete(e.path)
    onChange(next)
  }

  const row = (node: Node, depth: number) => {
    const count = node.files.filter((e) => selected.has(e.path)).length
    const all = node.files.filter((e) => !e.reason).length || node.files.length
    const isOpen = open.has(node.path)
    const result = node.entry && results.get(node.path)
    return (
      <li key={node.path}>
        <div className="flex items-center gap-1.5 rounded py-0.5 pr-1 hover:bg-edge/40" style={{ paddingLeft: depth * 14 }}>
          {node.entry ? <span className="w-4 shrink-0" /> : (
            <button aria-label={`${isOpen ? 'Close' : 'Open'} ${node.name}`} aria-expanded={isOpen}
              onClick={() => { const next = new Set(open); isOpen ? next.delete(node.path) : next.add(node.path); setOpen(next) }}>
              {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
          )}
          <label className="flex min-w-0 flex-1 items-center gap-1.5">
            <input type="checkbox" checked={count > 0 && count >= all} disabled={node.files.every(locked)}
              ref={(el) => { if (el) el.indeterminate = count > 0 && count < all }}
              onChange={(e) => toggle(node, e.target.checked)} />
            <span className="truncate font-mono text-[13px]" title={node.path}>{node.name}</span>
          </label>
          <span className="shrink-0 text-xs tabular-nums text-muted">
            {result?.error ?? node.entry?.reason ?? (result && selected.has(node.path) ? result.tokens.toLocaleString() : '')}
          </span>
        </div>
        {!node.entry && isOpen && <ul>{node.children.map((c) => row(c, depth + 1))}</ul>}
      </li>
    )
  }

  return <ul aria-label="Files">{root.children.map((c) => row(c, 0))}</ul>
}
