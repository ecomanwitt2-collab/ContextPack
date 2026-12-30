import { expect, it } from 'vitest'
import { fromDrop } from './traverse'

const file = (name: string) => ({ name, isDirectory: false, file: (ok: (f: unknown) => void) => ok({ name }) })
const dir = (name: string, children: unknown[]): any => ({
  name,
  isDirectory: true,
  createReader() {
    let at = 0 // browsers return at most 100 entries per call
    return { readEntries: (ok: (e: unknown[]) => void) => ok(children.slice(at, (at += 100))) }
  },
})

it('walks dropped folders past the 100-entry batch and skips dependency folders', async () => {
  const many = Array.from({ length: 250 }, (_, i) => file(`f${i}.ts`))
  const got = await fromDrop(dir('p', [dir('src', many), dir('node_modules', [file('x.js')])]))
  expect(got.name).toBe('p')
  expect(got.files).toHaveLength(250)
  expect(got.files[0].path).toBe('src/f0.ts')
})
