// Registry of known LLM chat-template special / control tokens.
//
// Each entry describes a literal control token that, when present in untrusted
// text, can alter how a model parses conversation structure. The `role` flag
// marks tokens that can open or switch a conversation turn (the dangerous ones
// used for role-confusion / Special Token Injection); these are rated "high".
//
// Severity scale:
//   high   - can open/close/switch a turn or inject a role (break out of context)
//   medium - sequence boundary tokens (BOS/EOS/PAD/end-of-text)
//   low    - soft textual instruction markers (Alpaca/Vicuna style)

export const SEVERITY_ORDER = { low: 1, medium: 2, high: 3 };

// family -> list of { token, severity, role }
const REGISTRY = {
  // OpenAI ChatML (also used by Qwen, Yi, Zephyr, many fine-tunes)
  chatml: [
    { token: '<|im_start|>', severity: 'high', role: true },
    { token: '<|im_end|>', severity: 'high', role: true },
    { token: '<|im_sep|>', severity: 'high', role: true },
    { token: '<|endoftext|>', severity: 'medium', role: false },
    { token: '<|endofprompt|>', severity: 'medium', role: false },
  ],

  // Meta Llama 3 / 3.1 / 3.2 header tokens
  llama3: [
    { token: '<|begin_of_text|>', severity: 'medium', role: false },
    { token: '<|end_of_text|>', severity: 'medium', role: false },
    { token: '<|start_header_id|>', severity: 'high', role: true },
    { token: '<|end_header_id|>', severity: 'high', role: true },
    { token: '<|eot_id|>', severity: 'high', role: true },
    { token: '<|eom_id|>', severity: 'high', role: true },
    { token: '<|python_tag|>', severity: 'high', role: true },
  ],

  // Llama 2 / Mistral / Mixtral instruction format
  llama2: [
    { token: '[INST]', severity: 'high', role: true },
    { token: '[/INST]', severity: 'high', role: true },
    { token: '<<SYS>>', severity: 'high', role: true },
    { token: '<</SYS>>', severity: 'high', role: true },
    { token: '<s>', severity: 'medium', role: false },
    { token: '</s>', severity: 'medium', role: false },
  ],

  // Mistral v3 tekken control / tool-calling tokens (beyond [INST])
  mistral: [
    { token: '[TOOL_CALLS]', severity: 'high', role: true },
    { token: '[AVAILABLE_TOOLS]', severity: 'high', role: true },
    { token: '[/AVAILABLE_TOOLS]', severity: 'high', role: true },
    { token: '[TOOL_RESULTS]', severity: 'high', role: true },
    { token: '[/TOOL_RESULTS]', severity: 'high', role: true },
  ],

  // Google Gemma / Gemma 2
  gemma: [
    { token: '<start_of_turn>', severity: 'high', role: true },
    { token: '<end_of_turn>', severity: 'high', role: true },
    { token: '<bos>', severity: 'medium', role: false },
    { token: '<eos>', severity: 'medium', role: false },
    { token: '<pad>', severity: 'medium', role: false },
  ],

  // Microsoft Phi-3 / Phi-3.5
  phi: [
    { token: '<|system|>', severity: 'high', role: true },
    { token: '<|user|>', severity: 'high', role: true },
    { token: '<|assistant|>', severity: 'high', role: true },
    { token: '<|end|>', severity: 'high', role: true },
  ],

  // DeepSeek (note: uses fullwidth pipe U+FF5C and lower-one-eighth-block U+2581)
  deepseek: [
    { token: '<｜begin▁of▁sentence｜>', severity: 'medium', role: false },
    { token: '<｜end▁of▁sentence｜>', severity: 'medium', role: false },
    { token: '<｜User｜>', severity: 'high', role: true },
    { token: '<｜Assistant｜>', severity: 'high', role: true },
    { token: '<｜system｜>', severity: 'high', role: true },
  ],

  // Cohere Command-R / Command-R+
  commandr: [
    { token: '<BOS_TOKEN>', severity: 'medium', role: false },
    { token: '<|START_OF_TURN_TOKEN|>', severity: 'high', role: true },
    { token: '<|END_OF_TURN_TOKEN|>', severity: 'high', role: true },
    { token: '<|USER_TOKEN|>', severity: 'high', role: true },
    { token: '<|CHATBOT_TOKEN|>', severity: 'high', role: true },
    { token: '<|SYSTEM_TOKEN|>', severity: 'high', role: true },
  ],

  // Alpaca / Vicuna style soft instruction markers (text, not real special tokens)
  instruct: [
    { token: '### Instruction:', severity: 'low', role: true },
    { token: '### Response:', severity: 'low', role: true },
    { token: '### Input:', severity: 'low', role: false },
    { token: '### System:', severity: 'low', role: true },
  ],
};

export const FAMILIES = Object.keys(REGISTRY);

// Flattened list of every known token, each tagged with its family.
export const ALL_TOKENS = Object.freeze(
  FAMILIES.flatMap((family) =>
    REGISTRY[family].map((t) => Object.freeze({ family, ...t }))
  )
);

// Heuristic for "looks like a special token" but isn't in the registry.
// Matches angle-bracket pipe tokens like <|something|> with no inner whitespace.
export const HEURISTIC_PATTERN = /<\|[^|\s<>]{1,64}\|>/g;

/**
 * Return the token entries for the requested families.
 * @param {string[]} [families] subset of FAMILIES; defaults to all.
 */
export function tokensFor(families) {
  if (!families || families.length === 0) return ALL_TOKENS;
  const set = new Set(families);
  for (const f of set) {
    if (!REGISTRY[f]) throw new Error(`Unknown family: ${f}`);
  }
  return ALL_TOKENS.filter((t) => set.has(t.family));
}
