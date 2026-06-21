import {
  SEVERITY_ORDER,
  HEURISTIC_PATTERN,
  tokensFor,
} from './tokens.js';

/**
 * @typedef {Object} Finding
 * @property {string} token   the matched literal
 * @property {string} family  model family (or 'unknown' for heuristic hits)
 * @property {string} severity 'low' | 'medium' | 'high'
 * @property {boolean} role    whether the token can open/switch a turn
 * @property {number} index    start offset in the input string
 * @property {number} length   length of the matched token
 * @property {boolean} [heuristic] true when matched by the heuristic pattern
 */

function findLiteral(text, literal) {
  const hits = [];
  let from = 0;
  for (;;) {
    const i = text.indexOf(literal, from);
    if (i === -1) break;
    hits.push(i);
    from = i + literal.length;
  }
  return hits;
}

/**
 * Scan text for LLM chat-template special tokens.
 *
 * @param {string} text
 * @param {Object} [opts]
 * @param {string[]} [opts.families]  restrict to these model families
 * @param {string} [opts.minSeverity] 'low' | 'medium' | 'high' (default 'low')
 * @param {boolean} [opts.heuristic]  also flag unknown <|...|> shaped tokens
 * @returns {{ findings: Finding[], count: number, families: Set<string>,
 *            maxSeverity: (string|null), clean: boolean }}
 */
export function scan(text, opts = {}) {
  if (typeof text !== 'string') {
    throw new TypeError('scan(text): text must be a string');
  }
  const minRank = SEVERITY_ORDER[opts.minSeverity] ?? SEVERITY_ORDER.low;
  const entries = tokensFor(opts.families);

  const candidates = [];
  for (const entry of entries) {
    for (const index of findLiteral(text, entry.token)) {
      candidates.push({
        token: entry.token,
        family: entry.family,
        severity: entry.severity,
        role: entry.role,
        index,
        length: entry.token.length,
      });
    }
  }

  // Resolve overlaps: prefer earliest start, then longest match.
  candidates.sort((a, b) => a.index - b.index || b.length - a.length);
  const findings = [];
  let coveredEnd = 0;
  for (const c of candidates) {
    if (c.index < coveredEnd) continue;
    findings.push(c);
    coveredEnd = c.index + c.length;
  }

  // Heuristic pass: flag unknown angle-pipe tokens not already covered.
  if (opts.heuristic) {
    const re = new RegExp(HEURISTIC_PATTERN.source, 'g');
    let m;
    while ((m = re.exec(text)) !== null) {
      const index = m.index;
      const length = m[0].length;
      const overlaps = findings.some(
        (f) => index < f.index + f.length && index + length > f.index
      );
      if (overlaps) continue;
      findings.push({
        token: m[0],
        family: 'unknown',
        severity: 'high',
        role: true,
        index,
        length,
        heuristic: true,
      });
    }
  }

  findings.sort((a, b) => a.index - b.index);

  const kept = findings.filter((f) => SEVERITY_ORDER[f.severity] >= minRank);
  const families = new Set(kept.map((f) => f.family));
  let maxSeverity = null;
  for (const f of kept) {
    if (maxSeverity === null || SEVERITY_ORDER[f.severity] > SEVERITY_ORDER[maxSeverity]) {
      maxSeverity = f.severity;
    }
  }

  return {
    findings: kept,
    count: kept.length,
    families,
    maxSeverity,
    clean: kept.length === 0,
  };
}
