import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(CURRENT_DIR, '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|css|html)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('Zero-backend, safety, and flat UI static invariants', () => {
  it('forbids network APIs and innerHTML across src/', () => {
    const files = walkFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      /\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,
      /\bWebSocket\b/,
      /\bsendBeacon\b/,
      /\.innerHTML\b/,
      /\.outerHTML\b/,
      /\bdangerouslySetInnerHTML\b/,
      /\bdocument\.write\b/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of forbiddenPatterns) {
        expect(content, `${file} matched forbidden pattern ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('enforces flat design rules (no gradients, glassmorphism, or emojis) across src/', () => {
    const files = walkFiles(SRC_DIR);
    const uiForbiddenPatterns = [
      /\blinear-gradient\b/i,
      /\bradial-gradient\b/i,
      /\bconic-gradient\b/i,
      /\bbg-gradient-/i,
      /\bbackdrop-blur\b/i,
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of uiForbiddenPatterns) {
        expect(content, `${file} violated flat UI craft rule ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('forbids external http/https stylesheet or script fetches in index.html', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    expect(indexHtml).not.toMatch(/https?:\/\//i);
  });
});
