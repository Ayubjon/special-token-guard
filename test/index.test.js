import { test } from 'node:test';
import assert from 'node:assert/strict';
import guard, {
  scan,
  scrub,
  assertClean,
  SpecialTokenError,
  FAMILIES,
} from '../src/index.js';

test('named exports are wired up', () => {
  assert.equal(typeof scan, 'function');
  assert.equal(typeof scrub, 'function');
  assert.equal(typeof assertClean, 'function');
  assert.ok(Array.isArray(FAMILIES));
});

test('default export carries the full surface', () => {
  for (const k of ['scan', 'transform', 'scrub', 'escape', 'redact', 'assertClean']) {
    assert.equal(typeof guard[k], 'function', `missing ${k}`);
  }
});

test('assertClean returns the text when clean', () => {
  assert.equal(assertClean('all good'), 'all good');
});

test('assertClean throws SpecialTokenError on a hit', () => {
  assert.throws(
    () => assertClean('boom <|im_start|>'),
    (err) => {
      assert.ok(err instanceof SpecialTokenError);
      assert.equal(err.findings.length, 1);
      assert.match(err.message, /<\|im_start\|>/);
      return true;
    }
  );
});

test('assertClean honors filters', () => {
  assert.equal(assertClean('### Input:', { minSeverity: 'high' }), '### Input:');
});
