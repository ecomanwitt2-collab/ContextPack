import type { Finding } from '../types'

const MASK = '[REDACTED]'
// shortcut: known token shapes and quoted assignments only (unquoted YAML/ini values slip through), add patterns as real misses show up.
// A named group `keep` survives masking.
const PATTERNS: [string, RegExp][] = [
  ['Private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
  ['AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/g],
  ['API key (sk-)', /\bsk-[A-Za-z0-9_-]{20,}/g],
  ['Stripe key', /\b[sr]k_live_[A-Za-z0-9]{16,}/g],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}/g],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ['JWT', /\beyJ[A-Za-z0-9_-]{8,500}\.eyJ[A-Za-z0-9_-]{8,8000}\.[A-Za-z0-9_-]{8,}/g],
  ['URL password', /(?<keep>\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s:/@'"]+:)(?!\$)[^\s:/@'"]{3,}(?=@)/gi],
  ['Assigned secret', /(?<keep>(?:api[_-]?key|secret|passwd|password|token|client[_-]?secret)["']?\s*[:=]\s*["'])(?!\[REDACTED\]|\$\{)[^"'\s]{8,}(?=["'])/gi],
]

export function redact(input: string): { text: string; findings: Finding[] } {
  const findings: Finding[] = []
  let text = input
  for (const [type, re] of PATTERNS) {
    text = text.replace(re, (...args) => {
      const match: string = args[0]
      const last = args.at(-1)
      const groups = typeof last === 'object' ? (last as { keep: string }) : undefined
      const offset: number = args.at(groups ? -3 : -2)
      const whole: string = args.at(groups ? -2 : -1)
      findings.push({ type, line: whole.slice(0, offset).split('\n').length })
      // keep the newline count so later findings report the right line
      return (groups?.keep ?? '') + MASK + '\n'.repeat(match.split('\n').length - 1)
    })
  }
  return { text, findings: findings.sort((a, b) => a.line - b.line) }
}
