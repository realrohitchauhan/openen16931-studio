import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DIR = path.resolve(import.meta.dirname, '..')
const SRC_DIR = path.join(ROOT_DIR, 'src')

const FORBIDDEN_NETWORK_PATTERNS: readonly { name: string; regex: RegExp }[] = [
  { name: 'fetch()', regex: /\bfetch\s*\(/ },
  { name: 'XMLHttpRequest', regex: /\bXMLHttpRequest\b/ },
  { name: 'WebSocket', regex: /\bWebSocket\b/ },
  { name: 'sendBeacon', regex: /\bsendBeacon\b/ },
  { name: 'EventSource', regex: /\bEventSource\b/ },
]

function collectFiles(dir: string, exts: readonly string[]): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const results: string[] = []
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, exts))
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath)
    }
  }
  return results
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

describe('Zero-backend and flat UI invariants', () => {
  it('contains no forbidden network APIs in src/', () => {
    const files = collectFiles(SRC_DIR, ['.ts', '.tsx', '.js', '.jsx'])
    expect(files.length).toBeGreaterThan(0)

    const violations: string[] = []
    for (const file of files) {
      const content = stripComments(fs.readFileSync(file, 'utf8'))
      const rel = path.relative(ROOT_DIR, file)
      for (const pattern of FORBIDDEN_NETWORK_PATTERNS) {
        if (pattern.regex.test(content)) {
          violations.push(`${rel}: forbidden ${pattern.name}`)
        }
      }
    }

    expect(violations).toEqual([])
  })

  it('loads no external CDN URLs from index.html', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8')
    expect(html).not.toMatch(/https?:\/\//i)
  })

  it('enforces flat CSS rules without gradients or backdrop-filter in src/', () => {
    const cssFiles = collectFiles(SRC_DIR, ['.css'])
    expect(cssFiles.length).toBeGreaterThan(0)

    for (const file of cssFiles) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content).not.toMatch(/linear-gradient|radial-gradient|conic-gradient/i)
      expect(content).not.toMatch(/backdrop-filter/i)
    }
  })
})
