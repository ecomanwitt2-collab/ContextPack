import { describe, expect, it } from 'vitest'
import { classify, filterPaths } from './filter'
import { redact } from './redact'
import { buildOutput } from './export'

describe('filterPaths', () => {
  const ignores = { '': 'logs/\n*.tmp\n!keep.tmp\n', 'pkg': 'gen.ts\n!a.tmp\n' }
  const keep = (p: string) => filterPaths([p], ignores).length === 1
  it('applies default and root rules', () => {
    for (const p of ['node_modules/x/i.js', '.git/config', 'logs/a.txt', 'a.tmp', 'pkg/logs/keep.tmp']) expect(keep(p), p).toBe(false)
    for (const p of ['src/a.ts', 'keep.tmp']) expect(keep(p), p).toBe(true)
  })
  it('applies nested rules relative to their folder, deeper wins', () => {
    expect(keep('pkg/gen.ts')).toBe(false)
    expect(keep('gen.ts')).toBe(true)
    expect(keep('pkg/a.tmp')).toBe(true)
  })
})

describe('classify', () => {
  it('flags secrets, binaries, noise and large files', () => {
    expect(classify('.env', 10)).toBe('secret')
    expect(classify('a/.env.local', 10)).toBe('secret')
    expect(classify('k/server.pem', 10)).toBe('secret')
    expect(classify('.env.example', 10)).toBeNull()
    expect(classify('img/a.PNG', 10)).toBe('binary')
    expect(classify('package-lock.json', 10)).toBe('lockfile')
    expect(classify('a.min.js', 10)).toBe('minified')
    expect(classify('a.ts', 2_000_000)).toBe('large')
    expect(classify('src/a.ts', 10)).toBeNull()
  })
})

describe('redact', () => {
  // built at runtime so this file holds no secret-shaped literals
  const fake = (prefix: string, n: number) => prefix + 'a1B2'.repeat(20).slice(0, n)
  it.each([
    fake('AKIA', 16).toUpperCase(), fake('ghp_', 36), fake('github_pat_', 40), fake('sk-ant-', 40),
    fake('AIza', 35), fake('xoxb-', 24), fake('sk_live_', 24),
    `${fake('eyJ', 12)}.${fake('eyJ', 12)}.${fake('', 20)}`,
  ])('masks %s', (s) => {
    const r = redact(`x = ${s}\n`)
    expect(r.text).not.toContain(s)
    expect(r.findings).toHaveLength(1)
  })
  it('masks only the value of assignments and URL passwords, with line numbers', () => {
    const r = redact('a\nconst password = "hunter2hunter2"\nurl=postgres://bob:s3cretpw@db/x')
    expect(r.text).toContain('const password = "[REDACTED]"')
    expect(r.text).toContain('postgres://bob:[REDACTED]@db/x')
    expect(r.findings.map((f) => f.line)).toEqual([2, 3])
  })
  it('masks private key blocks and keeps line numbers', () => {
    const head = '-----BEGIN RSA ' + 'PRIVATE KEY-----'
    const r = redact(`${head}\nabc\n-----END RSA PRIVATE KEY-----\npassword: "abcdefgh12"`)
    expect(r.text).not.toContain('abc\n')
    expect(r.findings.map((f) => f.line)).toEqual([1, 4])
  })
  it('masks unquoted values in config files only', () => {
    const yml = 'db:\r\n  password: hunter2  # prod\r\n  - POSTGRES_PASSWORD=p@ss word\r\nexport API_KEY=abc123def\r\n'
    const r = redact(yml, 'docker-compose.yml')
    expect(r.text).toBe('db:\r\n  password: [REDACTED]  # prod\r\n  - POSTGRES_PASSWORD=[REDACTED]\r\nexport API_KEY=[REDACTED]\r\n')
    expect(r.findings.map((f) => f.line)).toEqual([2, 3, 4])
    for (const p of ['.env.example', 'a/app.properties', 'Dockerfile']) expect(redact('token=abc123', p).findings, p).toHaveLength(1)
    const safe = 'password: ${DB_PASSWORD}\ntoken: ${{ secrets.T }}\nsecret:\n  name: x\ntoken_url: http://x\nrequire_password: true\npassword_file: /run/x'
    expect(redact(safe, 'a.yaml')).toEqual({ text: safe, findings: [] })
    expect(redact('password = get_password', 'a.py').findings).toEqual([])
  })
  it('leaves ordinary code alone', () => {
    const code = 'const token = getToken()\nimport x from "task-runner-with-a-long-name"\nconst secret = process.env.SECRET'
    expect(redact(code)).toEqual({ text: code, findings: [] })
  })
})

describe('buildOutput', () => {
  const files = [{ path: 'src/a.md', text: '```js\n1\n```' }]
  it('uses a longer fence than the content and ends with the task', () => {
    const out = buildOutput('p', files, 'Fix it', 'markdown')
    expect(out).toContain('````md\n```js')
    expect(out).toContain('src/\n  a.md')
    expect(out.trimEnd().endsWith('Fix it')).toBe(true)
  })
  it('writes XML', () => {
    expect(buildOutput('p', files, '', 'xml')).toContain('<file path="src/a.md">')
    expect(buildOutput('p', files, '', 'xml')).not.toContain('<task>')
  })
})

describe('security review', () => {
  it('leaves out other common credential files', () => {
    for (const p of ['prod.env', 'credentials.json', '.aws/credentials', '.pypirc', 'secrets.yaml']) expect(classify(p, 10), p).toBe('secret')
    expect(classify('src/credentials.ts', 10)).toBeNull()
  })
  it('stays fast on long hostile lines', () => {
    const start = performance.now()
    redact('a.'.repeat(200_000) + 'eyJ-'.repeat(100_000))
    expect(performance.now() - start).toBeLessThan(1000)
  })
})
