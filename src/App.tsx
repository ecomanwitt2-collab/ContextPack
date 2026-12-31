import { Check, Copy, Download } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import FileTree from './components/FileTree'
import FolderDropzone from './components/FolderDropzone'
import { useProject } from './hooks/useProject'
import type { Format } from './types'
import { buildOutput } from './utils/export'
import { REPORT_URL } from './utils/report'

const PREVIEW_CHARS = 20_000
const SETTINGS = 'contextpack.settings'

function loadSettings(): { format: Format; limit: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS) ?? '{}')
    return { format: saved.format === 'xml' ? 'xml' : 'markdown', limit: Number(saved.limit) > 0 ? Number(saved.limit) : 100_000 }
  } catch {
    return { format: 'markdown', limit: 100_000 }
  }
}

export default function App() {
  const project = useProject()
  const { entries, selected, setSelected, results, waiting } = project
  const [settings, setSettings] = useState(loadSettings)
  const [task, setTask] = useState('')
  const [copied, setCopied] = useState('')

  useEffect(() => {
    try { localStorage.setItem(SETTINGS, JSON.stringify(settings)) } catch { /* storage blocked: keep in memory */ }
  }, [settings])

  const files = useMemo(
    () => entries.flatMap((e) => {
      const r = selected.has(e.path) ? results.get(e.path) : undefined
      return r && !r.error ? [r] : []
    }),
    [entries, selected, results],
  )
  // built once reading has finished, so a big folder is not re-joined on every batch
  const output = useMemo(
    () => (waiting || !files.length ? '' : buildOutput(project.name, files, task, settings.format)),
    [waiting, files, task, settings.format, project.name],
  )
  useEffect(() => setCopied(''), [output])

  const fileTokens = files.reduce((sum, f) => sum + f.tokens, 0)
  const overhead = Math.max(0, output.length - files.reduce((sum, f) => sum + f.text.length, 0))
  const tokens = fileTokens + Math.ceil(overhead / 4)
  const over = tokens > settings.limit
  const biggest = over ? [...files].sort((a, b) => b.tokens - a.tokens).slice(0, 5) : []
  const masked = files.flatMap((f) => f.findings.map((x) => ({ ...x, path: f.path })))
  const secretFiles = entries.filter((e) => e.reason === 'secret')
  const failed = [...results.values()].filter((r) => r.error && selected.has(r.path))

  const drop = (path: string) => setSelected((prev) => new Set([...prev].filter((p) => p !== path)))
  const copy = () => navigator.clipboard.writeText(output).then(
    () => setCopied('Copied'),
    () => setCopied('Copy was blocked. Use Download.'),
  )
  const download = () => {
    const url = URL.createObjectURL(new Blob([output], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${project.name}-context.${settings.format === 'xml' ? 'xml' : 'md'}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="mx-auto max-w-[1500px] p-4 pb-0">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <h1 className="text-xl font-bold tracking-tight">ContextPack</h1>
        <div className="flex items-center gap-4">
          <a href={REPORT_URL} target="_blank" rel="noopener noreferrer" className="text-sm text-muted underline">Report a bug (no secrets)</a>
          {project.name && <FolderDropzone compact onFolder={project.load} />}
        </div>
      </header>

      {!project.name ? <FolderDropzone compact={false} onFolder={project.load} /> : (
        <main className="grid gap-4 lg:h-[calc(100vh-6rem)] lg:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)_minmax(260px,1fr)]">
          <section className="max-h-[50vh] overflow-auto rounded-lg bg-panel p-3 lg:max-h-none">
            <h2 className="pb-2 font-semibold">{project.name}</h2>
            {entries.length
              ? <FileTree entries={entries} selected={selected} results={results} onChange={setSelected} />
              : <p className="text-muted">No files left after ignore rules. Choose another folder.</p>}
          </section>

          <section className="flex min-h-[50vh] min-w-0 flex-col rounded-lg border border-edge lg:min-h-0">
            <pre tabIndex={0} aria-label="Output preview" className="flex-1 overflow-auto p-3 font-mono text-[13px] leading-relaxed">
              {waiting ? `Reading ${waiting.toLocaleString()} files…` : output.slice(0, PREVIEW_CHARS) || 'Tick files to build the output.'}
            </pre>
            {output.length > PREVIEW_CHARS && <p className="border-t border-edge p-2 text-xs text-muted">Preview shows the start only. Copy and Download include everything.</p>}
          </section>

          <aside className="flex flex-col gap-4 overflow-auto">
            <div>
              <p className={`text-3xl font-semibold tabular-nums ${over ? 'text-alarm' : ''}`}>~{tokens.toLocaleString()} tokens</p>
              <div role="meter" aria-label="Token limit used" aria-valuemin={0} aria-valuemax={settings.limit} aria-valuenow={Math.min(tokens, settings.limit)}
                className="mt-2 h-3 overflow-hidden rounded-sm bg-edge">
                <div className={`h-full ${over ? 'bg-alarm' : 'bg-tape'}`} style={{ width: `${Math.min(100, (tokens / settings.limit) * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted">{files.length.toLocaleString()} files. Estimate: your AI may count differently.</p>
              <label className="mt-2 flex items-center justify-between gap-2 text-sm">
                Token limit
                <input type="number" min={1000} step={1000} value={settings.limit}
                  onChange={(e) => Number(e.target.value) > 0 && setSettings({ ...settings, limit: Number(e.target.value) })}
                  className="w-32 rounded border border-edge bg-panel px-2 py-1" />
              </label>
            </div>

            {project.needsApproval && (
              <div role="alert" className="rounded border border-tape p-3 text-sm">
                <p>This is a big folder: {waiting.toLocaleString()} files, {Math.round(project.waitingBytes / 1e6)} MB. Reading it may take a while.</p>
                <button onClick={project.approve} className="mt-2 rounded bg-tape px-3 py-1 font-medium text-ground">Read them all</button>
              </div>
            )}
            {waiting > 0 && <button onClick={project.cancel} className="rounded border border-edge px-3 py-1 text-sm">Stop reading</button>}

            {over && (
              <div role="alert" className="text-sm">
                <p className="text-alarm">Over your limit. Biggest files:</p>
                <ul>{biggest.map((f) => (
                  <li key={f.path} className="flex items-center gap-2 py-0.5">
                    <span className="min-w-0 flex-1 truncate font-mono text-xs" title={f.path}>{f.path}</span>
                    <span className="text-xs tabular-nums text-muted">{f.tokens.toLocaleString()}</span>
                    <button onClick={() => drop(f.path)} className="underline">Remove</button>
                  </li>
                ))}</ul>
              </div>
            )}

            <fieldset className="flex gap-4 text-sm">
              <legend className="pb-1 font-semibold">Format</legend>
              {(['markdown', 'xml'] as const).map((f) => (
                <label key={f} className="flex items-center gap-1.5">
                  <input type="radio" name="format" checked={settings.format === f} onChange={() => setSettings({ ...settings, format: f })} />
                  {f === 'xml' ? 'XML' : 'Markdown'}
                </label>
              ))}
            </fieldset>

            <label className="text-sm font-semibold">
              Your task
              <textarea value={task} onChange={(e) => setTask(e.target.value)} rows={4} placeholder="What should the AI do with this code?"
                className="mt-1 w-full rounded border border-edge bg-panel p-2 font-normal" />
            </label>

            <div className="flex gap-2">
              <button onClick={copy} disabled={!output} className="flex flex-1 items-center justify-center gap-2 rounded bg-tape px-3 py-2 font-medium text-ground disabled:opacity-40">
                {copied === 'Copied' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} {copied === 'Copied' ? 'Copied' : 'Copy'}
              </button>
              <button onClick={download} disabled={!output} className="flex items-center gap-2 rounded border border-edge px-3 py-2 disabled:opacity-40">
                <Download size={18} aria-hidden /> Download
              </button>
            </div>
            {copied && copied !== 'Copied' && <p role="status" className="text-sm text-alarm">{copied}</p>}

            {(masked.length > 0 || secretFiles.length > 0) && (
              <div className="text-sm">
                <h3 className="font-semibold">Secrets kept out</h3>
                <p className="text-xs text-muted">Best effort. Check the output before you share it.</p>
                <ul className="max-h-48 overflow-auto font-mono text-xs">
                  {secretFiles.map((e) => <li key={e.path}>{e.path}: file left out</li>)}
                  {masked.map((m, i) => <li key={i}>{m.path}:{m.line}: {m.type} masked</li>)}
                </ul>
              </div>
            )}
            {failed.length > 0 && (
              <div className="text-sm">
                <h3 className="font-semibold">Not included</h3>
                <ul className="max-h-32 overflow-auto font-mono text-xs">{failed.map((f) => <li key={f.path}>{f.path}: {f.error}</li>)}</ul>
              </div>
            )}
          </aside>
        </main>
      )}
    </div>
  )
}
