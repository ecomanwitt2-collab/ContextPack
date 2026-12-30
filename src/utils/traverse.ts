import type { SourceFile } from '../types'
import { SKIP_DIRS } from './filter'

export interface Folder { name: string; files: SourceFile[] }

export function fromPicker(list: FileList): Folder {
  const files = Array.from(list, (file) => {
    const [, ...rest] = file.webkitRelativePath.split('/')
    return { path: rest.join('/'), file }
  })
  return { name: list[0]?.webkitRelativePath.split('/')[0] ?? 'project', files }
}

export async function fromDrop(root: FileSystemDirectoryEntry): Promise<Folder> {
  const files: SourceFile[] = []
  async function walk(dir: FileSystemDirectoryEntry, prefix: string) {
    const reader = dir.createReader()
    for (;;) {
      // readEntries hands back at most 100 entries per call
      const entries = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail))
      if (!entries.length) return
      for (const entry of entries) {
        const path = prefix + entry.name
        if (entry.isDirectory) {
          if (!SKIP_DIRS.has(entry.name)) await walk(entry as FileSystemDirectoryEntry, path + '/')
        } else {
          const file = await new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail))
          files.push({ path, file })
        }
      }
    }
  }
  await walk(root, '')
  return { name: root.name, files }
}
