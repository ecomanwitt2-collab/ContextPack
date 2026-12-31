import { expect, it } from 'vitest'
import { REPORT_URL } from './report'

it('opens a new ContextPack issue that warns against pasting secrets', () => {
  const url = new URL(REPORT_URL)
  expect(url.origin + url.pathname).toBe('https://github.com/ecomanwitt2-collab/ContextPack/issues/new')
  expect(url.searchParams.get('body')).toContain('Do not paste passwords, API keys or private code')
})
