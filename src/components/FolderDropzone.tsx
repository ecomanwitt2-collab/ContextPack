import { FolderOpen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fromDrop, fromPicker, type Folder } from '../utils/traverse'

export default function FolderDropzone({ onFolder, compact }: { onFolder: (f: Folder) => void; compact: boolean }) {
  const [over, setOver] = useState(false)
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.setAttribute('webkitdirectory', ''), [])

  // the whole window accepts drops, so a near miss never navigates away
  useEffect(() => {
    const drag = (e: DragEvent) => { e.preventDefault(); setOver(e.type === 'dragover') }
    const drop = (e: DragEvent) => {
      e.preventDefault()
      setOver(false)
      const entry = e.dataTransfer?.items[0]?.webkitGetAsEntry()
      if (!entry?.isDirectory) return setMessage('Drop a folder, not a file.')
      setMessage('Reading folder…')
      fromDrop(entry as FileSystemDirectoryEntry)
        .then((f) => { setMessage(''); onFolder(f) })
        .catch(() => setMessage('That folder could not be read. Try Choose folder instead.'))
    }
    window.addEventListener('dragover', drag)
    window.addEventListener('dragleave', drag)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', drag)
      window.removeEventListener('dragleave', drag)
      window.removeEventListener('drop', drop)
    }
  }, [onFolder])

  return (
    <div className={compact
      ? 'flex items-center gap-3'
      : `mx-auto mt-16 flex max-w-xl flex-col items-center gap-4 rounded-lg border-2 border-dashed p-12 text-center ${over ? 'border-tape bg-panel' : 'border-edge'}`}>
      {!compact && <>
        <h2 className="text-2xl font-semibold">Drop a project folder here</h2>
        <p className="text-muted">Get one prompt with its file tree and code. Nothing leaves your browser.</p>
      </>}
      <button onClick={() => input.current?.click()}
        className={`flex items-center gap-2 rounded px-4 py-2 font-medium ${compact ? 'border border-edge' : 'bg-tape text-ground'}`}>
        <FolderOpen size={18} aria-hidden /> Choose folder
      </button>
      <input ref={input} type="file" multiple hidden onChange={(e) => {
        if (e.target.files?.length) onFolder(fromPicker(e.target.files))
        e.target.value = ''
      }} />
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
    </div>
  )
}
