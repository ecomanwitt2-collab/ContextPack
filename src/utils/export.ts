import type { Format } from '../types'

export function fileTree(paths: string[]): string {
  const seen = new Set<string>()
  const lines: string[] = []
  for (const path of [...paths].sort()) {
    const parts = path.split('/')
    parts.forEach((part, i) => {
      const key = parts.slice(0, i + 1).join('/')
      if (seen.has(key)) return
      seen.add(key)
      lines.push('  '.repeat(i) + part + (i < parts.length - 1 ? '/' : ''))
    })
  }
  return lines.join('\n')
}

function fenced(text: string, lang: string): string {
  const longest = Math.max(2, ...(text.match(/`{3,}/g) ?? []).map((m) => m.length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}${lang}\n${text.replace(/\n$/, '')}\n${fence}`
}

export function buildOutput(name: string, files: { path: string; text: string }[], task: string, format: Format): string {
  const tree = fileTree(files.map((f) => f.path))
  const ask = task.trim()
  if (format === 'xml') {
    const body = files.map((f) => `<file path="${f.path.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">\n${f.text}\n</file>`)
    return [`<file_tree>\n${tree}\n</file_tree>`, `<files>\n${body.join('\n')}\n</files>`, ask && `<task>\n${ask}\n</task>`]
      .filter(Boolean).join('\n\n') + '\n'
  }
  const body = files.map((f) => `### ${f.path}\n\n${fenced(f.text, /\.([A-Za-z0-9]+)$/.exec(f.path)?.[1] ?? '')}`)
  return [`# Project: ${name}`, `## File tree\n\n${fenced(tree, '')}`, `## Files`, ...body, ask && `## Task\n\n${ask}`]
    .filter(Boolean).join('\n\n') + '\n'
}
