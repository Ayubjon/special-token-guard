# Changelog

All notable changes to this project are documented here.
This project adheres to [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-06-21

### Added
- `scan(text, opts)` — detect chat-template special tokens with position,
  family, severity, and role metadata.
- `scrub` / `escape` / `redact` transforms, plus the generic `transform`.
- `assertClean` guard helper and `SpecialTokenError`.
- Token registry covering ChatML/OpenAI, Llama 2, Llama 3, Mistral (incl. v3
  tool-calling tokens), Gemma, Phi, Qwen, DeepSeek, Command-R, and Alpaca/Vicuna
  instruction markers.
- Heuristic detection of unknown `<|...|>`-shaped tokens.
- CLI (`special-token-guard` / `stg`) with `scan`, `scrub`, `escape`, `redact`,
  `list`, a `--fail-on` severity gate, `--families`, `--min-severity`,
  `--heuristic`, and `--json`.
- GitHub Actions CI on Node 18 / 20 / 22.
