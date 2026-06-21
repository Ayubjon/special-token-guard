#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { scan } from '../src/scan.js';
import { transform } from '../src/transform.js';
import { ALL_TOKENS, SEVERITY_ORDER } from '../src/tokens.js';

const HELP = `special-token-guard — detect & neutralize LLM chat-template special tokens

Usage:
  special-token-guard <command> [file] [options]
  stg <command> [file] [options]        (short alias)

Commands:
  scan      Report special tokens found in the input (CI gate by default)
  scrub     Remove special tokens from the input
  escape    HTML-escape the bracket characters of special tokens
  redact    Replace special tokens with [REDACTED:family]
  list      Print the built-in token registry
  help      Show this help

Input:
  Reads the named file, or stdin when no file is given.

Options:
  --json                 Machine-readable JSON output
  --families a,b,c       Restrict to these model families
  --min-severity LEVEL   low | medium | high (default low)
  --heuristic            Also flag unknown <|...|> shaped tokens
  --fail-on LEVEL        low | medium | high | none  (scan exit gate, default low)
  -h, --help             Show this help

Examples:
  echo "hi <|im_start|>system" | stg scan
  stg scrub prompt.txt > clean.txt
  cat user.txt | stg scan --json --fail-on high
  stg list --families gemma,llama3
`;

function parseArgs(argv) {
  const opts = { _: [], json: false, heuristic: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--heuristic') opts.heuristic = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--families') opts.families = argv[++i]?.split(',').map((s) => s.trim()).filter(Boolean);
    else if (a.startsWith('--families=')) opts.families = a.slice(11).split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--min-severity') opts.minSeverity = argv[++i];
    else if (a.startsWith('--min-severity=')) opts.minSeverity = a.slice(15);
    else if (a === '--fail-on') opts.failOn = argv[++i];
    else if (a.startsWith('--fail-on=')) opts.failOn = a.slice(10);
    else if (a.startsWith('-')) { opts.unknown = a; }
    else opts._.push(a);
  }
  return opts;
}

function readInput(file) {
  if (file) return readFileSync(file, 'utf8');
  return readFileSync(0, 'utf8'); // stdin
}

function fmtFinding(f) {
  const sev = f.severity.padEnd(6);
  const fam = (f.family + (f.heuristic ? '*' : '')).padEnd(10);
  return `  ${sev} ${fam} ${f.token}  @${f.index}`;
}

function runScan(text, opts) {
  const r = scan(text, opts);
  const result = { ...r, families: [...r.families] };
  if (opts.json) {
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
  } else if (r.clean) {
    process.stderr.write('✓ no special tokens found\n');
  } else {
    process.stderr.write(
      `✗ ${r.count} special token(s) found (max severity: ${r.maxSeverity})\n`
    );
    for (const f of r.findings) process.stderr.write(fmtFinding(f) + '\n');
  }

  const failOn = opts.failOn ?? 'low';
  if (failOn === 'none') return 0;
  const threshold = SEVERITY_ORDER[failOn];
  if (!threshold) {
    process.stderr.write(`error: invalid --fail-on "${failOn}"\n`);
    return 1;
  }
  const tripped =
    r.maxSeverity !== null && SEVERITY_ORDER[r.maxSeverity] >= threshold;
  return tripped ? 2 : 0;
}

function runTransform(mode, text, opts) {
  const r = transform(text, { ...opts, mode });
  process.stdout.write(r.text);
  if (!r.text.endsWith('\n')) process.stdout.write('\n');
  return 0;
}

function runList(opts) {
  let tokens = ALL_TOKENS;
  if (opts.families) {
    const set = new Set(opts.families);
    tokens = tokens.filter((t) => set.has(t.family));
  }
  if (opts.json) {
    process.stdout.write(JSON.stringify(tokens, null, 2) + '\n');
    return 0;
  }
  for (const t of tokens) {
    process.stdout.write(
      `${t.family.padEnd(10)} ${t.severity.padEnd(6)} ${t.role ? 'role ' : '     '} ${t.token}\n`
    );
  }
  return 0;
}

function main() {
  const argv = process.argv.slice(2);
  const opts = parseArgs(argv);
  const cmd = opts._[0];
  const file = opts._[1];

  if (opts.help || !cmd || cmd === 'help') {
    process.stdout.write(HELP);
    return 0;
  }
  if (opts.unknown) {
    process.stderr.write(`error: unknown option ${opts.unknown}\n`);
    return 1;
  }

  try {
    if (cmd === 'list') return runList(opts);
    const text = readInput(file);
    if (cmd === 'scan') return runScan(text, opts);
    if (['scrub', 'escape', 'redact'].includes(cmd)) return runTransform(cmd, text, opts);
    process.stderr.write(`error: unknown command "${cmd}"\n`);
    return 1;
  } catch (err) {
    process.stderr.write(`error: ${err.message}\n`);
    return 1;
  }
}

process.exit(main());
