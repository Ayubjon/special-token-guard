import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FAMILIES,
  ALL_TOKENS,
  SEVERITY_ORDER,
  HEURISTIC_PATTERN,
  tokensFor,
} from '../src/tokens.js';

test('registry exposes the documented families', () => {
  for (const f of ['chatml', 'llama3', 'llama2', 'mistral', 'gemma', 'phi', 'deepseek', 'commandr', 'instruct']) {
    assert.ok(FAMILIES.includes(f), `missing family ${f}`);
  }
});

test('every token entry is well-formed', () => {
  assert.ok(ALL_TOKENS.length > 30);
  for (const t of ALL_TOKENS) {
    assert.equal(typeof t.token, 'string');
    assert.ok(t.token.length > 0);
    assert.ok(SEVERITY_ORDER[t.severity], `bad severity for ${t.token}`);
    assert.equal(typeof t.role, 'boolean');
    assert.ok(FAMILIES.includes(t.family));
  }
});

test('token literals are unique', () => {
  const seen = new Set();
  for (const t of ALL_TOKENS) {
    assert.ok(!seen.has(t.token), `duplicate token ${t.token}`);
    seen.add(t.token);
  }
});

test('tokensFor filters by family', () => {
  const gemma = tokensFor(['gemma']);
  assert.ok(gemma.every((t) => t.family === 'gemma'));
  assert.ok(gemma.some((t) => t.token === '<start_of_turn>'));
});

test('tokensFor with no families returns everything', () => {
  assert.equal(tokensFor().length, ALL_TOKENS.length);
  assert.equal(tokensFor([]).length, ALL_TOKENS.length);
});

test('tokensFor throws on unknown family', () => {
  assert.throws(() => tokensFor(['nope']), /Unknown family/);
});

test('heuristic pattern matches unknown angle-pipe tokens', () => {
  const m = '<|surprise_token|>'.match(HEURISTIC_PATTERN);
  assert.deepEqual(m, ['<|surprise_token|>']);
});
