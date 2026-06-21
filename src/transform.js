import { scan } from './scan.js';

const MODES = new Set(['scrub', 'escape', 'redact']);

function escapeToken(token) {
  return token
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\[/g, '&#91;')
    .replace(/\]/g, '&#93;');
}

/**
 * Detect special tokens and rewrite them according to `mode`.
 *
 * Modes:
 *   scrub  - delete the token (and tidy the whitespace it leaves behind)
 *   escape - HTML-escape the token's bracket characters so it cannot act
 *   redact - replace the token with a `[REDACTED:family]` placeholder
 *
 * @param {string} text
 * @param {Object} [opts]
 * @param {'scrub'|'escape'|'redact'} [opts.mode='scrub']
 * @param {string[]} [opts.families]
 * @param {string} [opts.minSeverity]
 * @param {boolean} [opts.heuristic]
 * @returns {{ text: string, findings: object[], replaced: number }}
 */
export function transform(text, opts = {}) {
  const mode = opts.mode ?? 'scrub';
  if (!MODES.has(mode)) {
    throw new Error(`transform: unknown mode "${mode}"`);
  }
  const { findings } = scan(text, opts);

  // Apply right-to-left so earlier offsets stay valid as we splice.
  let out = text;
  for (let k = findings.length - 1; k >= 0; k--) {
    const f = findings[k];
    let start = f.index;
    let end = f.index + f.length;

    if (mode === 'scrub') {
      const before = start > 0 ? out[start - 1] : '';
      const after = out[end] ?? '';
      if (/\s/.test(before) && /\s/.test(after)) end++; // avoid a double space
      out = out.slice(0, start) + out.slice(end);
    } else {
      const replacement =
        mode === 'escape' ? escapeToken(f.token) : `[REDACTED:${f.family}]`;
      out = out.slice(0, start) + replacement + out.slice(end);
    }
  }

  return { text: out, findings, replaced: findings.length };
}

export function scrub(text, opts = {}) {
  return transform(text, { ...opts, mode: 'scrub' });
}

export function escape(text, opts = {}) {
  return transform(text, { ...opts, mode: 'escape' });
}

export function redact(text, opts = {}) {
  return transform(text, { ...opts, mode: 'redact' });
}
