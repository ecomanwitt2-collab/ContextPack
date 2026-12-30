import ignore from 'ignore'
import type { SkipReason } from '../types'

export const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', '.turbo', '.cache', '__pycache__', '.venv', 'venv'])
export const LARGE_BYTES = 1_000_000

/** `ignores` maps a folder path ('' = root) to the text of its .gitignore. */
export function filterPaths(paths: string[], ignores: Record<string, string>): string[] {
  const rules = Object.entries(ignores)
    .sort((a, b) => a[0].length - b[0].length)
    .map(([dir, text]) => ({ prefix: dir ? dir + '/' : '', ig: ignore().add(text) }))
  const cache = new Map<string, boolean>()
  const ignored = (path: string) => {
    let hit = cache.get(path)
    if (hit !== undefined) return hit
    hit = false
    for (const { prefix, ig } of rules) {
      if (!path.startsWith(prefix) || path === prefix) continue
      const r = ig.test(path.slice(prefix.length))
      if (r.ignored) hit = true
      else if (r.unignored) hit = false
    }
    cache.set(path, hit)
    return hit
  }
  return paths.filter((path) => {
    const parts = path.split('/')
    if (parts.slice(0, -1).some((p) => SKIP_DIRS.has(p)) || parts.at(-1) === '.DS_Store') return false
    // git never re-includes a file under an ignored folder, so check each ancestor
    return !parts.some((_, i) => ignored(parts.slice(0, i + 1).join('/') + (i < parts.length - 1 ? '/' : '')))
  })
}

const SECRET = /^(\.env(\..+)?|.+\.env|\.npmrc|\.netrc|\.pypirc|\.git-credentials|credentials(\.json)?|secrets?\.(json|ya?ml|toml)|id_(rsa|dsa|ecdsa|ed25519)|.+\.(pem|key|p12|pfx|keystore|jks))$/i
const EXAMPLE = /\.(example|sample|template)$/i
const BINARY = /\.(png|jpe?g|gif|webp|avif|bmp|ico|tiff?|psd|pdf|zip|gz|tgz|bz2|xz|7z|rar|jar|war|class|exe|dll|so|dylib|bin|o|a|wasm|pyc|woff2?|ttf|otf|eot|mp3|mp4|mov|avi|webm|wav|flac|ogg|sqlite|db|docx?|xlsx?|pptx?)$/i
const LOCKFILE = /^(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Gemfile\.lock|composer\.lock|go\.sum)$/
const MINIFIED = /(\.min\.(js|css)|\.map)$/i

export function classify(path: string, size: number): SkipReason | null {
  const name = path.slice(path.lastIndexOf('/') + 1)
  if (SECRET.test(name) && !EXAMPLE.test(name)) return 'secret'
  if (BINARY.test(name)) return 'binary'
  if (LOCKFILE.test(name)) return 'lockfile'
  if (MINIFIED.test(name)) return 'minified'
  return size > LARGE_BYTES ? 'large' : null
}
