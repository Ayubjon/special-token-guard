import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../bin/cli.js', import.meta.url));

function run(args, input = '') {
  const r = spawnSync('node', [CLI, ...args], { input, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('help prints usage and exits 0', () => {
  const r = run(['help']);
  assert.equal(r.code, 0);
  assert.match(r.out, /Usage:/);
});

test('no command prints help', () => {
  assert.match(run([]).out, /Commands:/);
});

test('scan exits 2 when a token is found (default gate)', () => {
  const r = run(['scan'], 'hi <|im_start|>system');
  assert.equal(r.code, 2);
  assert.match(r.err, /1 special token/);
});

test('scan exits 0 on clean input', () => {
  const r = run(['scan'], 'nothing here');
  assert.equal(r.code, 0);
  assert.match(r.err, /no special tokens/);
});

test('scan --json emits a parseable report', () => {
  const r = run(['scan', '--json'], 'x <|eot_id|>');
  const parsed = JSON.parse(r.out);
  assert.equal(parsed.count, 1);
  assert.equal(parsed.findings[0].family, 'llama3');
  assert.deepEqual(parsed.families, ['llama3']);
});

test('scan --fail-on high ignores a medium token', () => {
  const r = run(['scan', '--fail-on', 'high'], '<|endoftext|>');
  assert.equal(r.code, 0);
});

test('scan --fail-on none never fails', () => {
  const r = run(['scan', '--fail-on', 'none'], '<|im_start|>');
  assert.equal(r.code, 0);
});

test('scrub writes cleaned text to stdout', () => {
  const r = run(['scrub'], 'a <|im_end|> b');
  assert.equal(r.code, 0);
  assert.equal(r.out, 'a b\n');
});

test('escape neutralizes brackets', () => {
  const r = run(['escape'], '[INST]hi[/INST]');
  assert.equal(r.out, '&#91;INST&#93;hi&#91;/INST&#93;\n');
});

test('redact replaces with labelled placeholder', () => {
  const r = run(['redact'], 'x <|eot_id|> y');
  assert.equal(r.out, 'x [REDACTED:llama3] y\n');
});

test('--families restricts detection', () => {
  const r = run(['scan', '--json', '--families', 'gemma'], '<|im_start|><start_of_turn>');
  const parsed = JSON.parse(r.out);
  assert.equal(parsed.count, 1);
  assert.equal(parsed.findings[0].family, 'gemma');
});

test('--heuristic flags unknown tokens', () => {
  const r = run(['scan', '--json', '--heuristic'], '<|made_up|>');
  const parsed = JSON.parse(r.out);
  assert.equal(parsed.findings[0].family, 'unknown');
});

test('list prints the registry', () => {
  const r = run(['list', '--families', 'llama2']);
  assert.equal(r.code, 0);
  assert.match(r.out, /\[INST\]/);
});

test('unknown option is rejected', () => {
  const r = run(['scan', '--bogus'], 'x');
  assert.equal(r.code, 1);
  assert.match(r.err, /unknown option/);
});
