// special-token-guard — detect and neutralize LLM chat-template special tokens.
//
// Public API:
//   scan(text, opts)         -> { findings, count, families, maxSeverity, clean }
//   transform(text, opts)    -> { text, findings, replaced }
//   scrub / escape / redact  -> transform shortcuts
//   assertClean(text, opts)  -> throws SpecialTokenError if any token is found
//   FAMILIES, ALL_TOKENS     -> the registry

import { scan } from './scan.js';
import { transform, scrub, escape, redact } from './transform.js';
import { FAMILIES, ALL_TOKENS, SEVERITY_ORDER, tokensFor } from './tokens.js';

export class SpecialTokenError extends Error {
  constructor(findings) {
    const which = findings.map((f) => f.token).join(', ');
    super(`special tokens detected: ${which}`);
    this.name = 'SpecialTokenError';
    this.findings = findings;
  }
}

/**
 * Throw if `text` contains any special token (after the given filters).
 * Handy as a one-line guard at a trust boundary.
 * @returns {string} the original text, when clean
 */
export function assertClean(text, opts = {}) {
  const result = scan(text, opts);
  if (!result.clean) throw new SpecialTokenError(result.findings);
  return text;
}

export {
  scan,
  transform,
  scrub,
  escape,
  redact,
  FAMILIES,
  ALL_TOKENS,
  SEVERITY_ORDER,
  tokensFor,
};

export default {
  scan,
  transform,
  scrub,
  escape,
  redact,
  assertClean,
  SpecialTokenError,
  FAMILIES,
  ALL_TOKENS,
};
