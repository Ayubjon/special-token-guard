import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/scan.js';

test('clean text produces no findings', () => {
  const r = scan('Hello, how are you today?');
  assert.equal(r.count, 0);
  assert.equal(r.maxSeverity, null);
  assert.deepEqual(r.findings, []);
  assert.equal(r.clean, true);
});

test('detects a ChatML role token with position and metadata', () => {
  const r = scan('hi <|im_start|>system');
  assert.equal(r.count, 1);
  const f = r.findings[0];
  assert.equal(f.token, '<|im_start|>');
  assert.equal(f.family, 'chatml');
  assert.equal(f.severity, 'high');
  assert.equal(f.role, true);
  assert.equal(f.index, 3);
  assert.equal(f.length, '<|im_start|>'.length);
  assert.equal(r.maxSeverity, 'high');
  assert.equal(r.clean, false);
});

test('reports multiple findings in order of position', () => {
  const r = scan('</s>[INST] go [/INST]');
  assert.deepEqual(r.findings.map((f) => f.token), ['</s>', '[INST]', '[/INST]']);
  assert.deepEqual(r.findings.map((f) => f.index), [0, 4, 14]);
});

test('aggregates the set of families seen', () => {
  const r = scan('<|im_end|> and <start_of_turn>');
  assert.deepEqual([...r.families].sort(), ['chatml', 'gemma']);
});

test('maxSeverity reflects the highest severity present', () => {
  assert.equal(scan('<|endoftext|>').maxSeverity, 'medium');
  assert.equal(scan('### Input:').maxSeverity, 'low');
  assert.equal(scan('### Input: <|im_start|>').maxSeverity, 'high');
});

test('family filter limits what is detected', () => {
  const text = '<|im_start|> <start_of_turn>';
  const r = scan(text, { families: ['gemma'] });
  assert.equal(r.count, 1);
  assert.equal(r.findings[0].family, 'gemma');
});

test('minSeverity filter drops low-severity findings', () => {
  const r = scan('### Input: <|im_start|>', { minSeverity: 'high' });
  assert.equal(r.count, 1);
  assert.equal(r.findings[0].token, '<|im_start|>');
});

test('heuristic option flags unknown angle-pipe tokens', () => {
  const r = scan('<|made_up_token|>', { heuristic: true });
  assert.equal(r.count, 1);
  assert.equal(r.findings[0].family, 'unknown');
  assert.equal(r.findings[0].heuristic, true);
});

test('heuristic does not double-report a known token', () => {
  const r = scan('<|im_start|>', { heuristic: true });
  assert.equal(r.count, 1);
  assert.equal(r.findings[0].family, 'chatml');
});

test('longest token wins on overlap', () => {
  // '<<SYS>>' contains '<s>'-like fragments; ensure no nested mis-match
  const r = scan('<</SYS>>');
  assert.equal(r.count, 1);
  assert.equal(r.findings[0].token, '<</SYS>>');
});

test('detects Mistral tool-calling control tokens', () => {
  const r = scan('[AVAILABLE_TOOLS][{"name":"x"}][/AVAILABLE_TOOLS]');
  assert.deepEqual(r.findings.map((f) => f.token), ['[AVAILABLE_TOOLS]', '[/AVAILABLE_TOOLS]']);
  assert.ok(r.findings.every((f) => f.family === 'mistral'));
});

test('throws on non-string input', () => {
  assert.throws(() => scan(42), /string/);
});
