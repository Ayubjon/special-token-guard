import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transform, scrub, escape, redact } from '../src/transform.js';

test('scrub removes special tokens entirely', () => {
  const r = scrub('hi <|im_start|>system there');
  assert.equal(r.text, 'hi system there');
  assert.equal(r.replaced, 1);
});

test('scrub collapses surrounding whitespace cleanly', () => {
  assert.equal(scrub('a <|im_end|> b').text, 'a b');
  assert.equal(scrub('<|im_end|>').text, '');
});

test('escape neutralizes bracket characters so the token cannot act', () => {
  const r = escape('<|im_start|>');
  assert.equal(r.text, '&lt;|im_start|&gt;');
  assert.equal(r.replaced, 1);
  // re-scanning the escaped output finds nothing
});

test('escape handles square-bracket instruction tokens', () => {
  assert.equal(escape('[INST]go[/INST]').text, '&#91;INST&#93;go&#91;/INST&#93;');
});

test('redact replaces tokens with a labelled placeholder', () => {
  const r = redact('x <|eot_id|> y');
  assert.equal(r.text, 'x [REDACTED:llama3] y');
  assert.equal(r.replaced, 1);
});

test('transform returns findings alongside transformed text', () => {
  const r = transform('<|im_start|><start_of_turn>', { mode: 'redact' });
  assert.equal(r.replaced, 2);
  assert.equal(r.findings.length, 2);
  assert.equal(r.text, '[REDACTED:chatml][REDACTED:gemma]');
});

test('transform leaves clean text untouched', () => {
  const r = transform('nothing to see here', { mode: 'scrub' });
  assert.equal(r.text, 'nothing to see here');
  assert.equal(r.replaced, 0);
});

test('transform respects family and severity filters', () => {
  const r = transform('<|im_start|><start_of_turn>', {
    mode: 'scrub',
    families: ['gemma'],
  });
  assert.equal(r.text, '<|im_start|>');
  assert.equal(r.replaced, 1);
});

test('transform applies replacements right-to-left without corrupting offsets', () => {
  const r = transform('<s>[INST]hello[/INST]</s>', { mode: 'redact' });
  assert.equal(r.text, '[REDACTED:llama2][REDACTED:llama2]hello[REDACTED:llama2][REDACTED:llama2]');
});

test('transform throws on unknown mode', () => {
  assert.throws(() => transform('x', { mode: 'bogus' }), /mode/);
});

test('escaped and scrubbed output is itself clean', async () => {
  const { scan } = await import('../src/scan.js');
  const dirty = 'try <|im_start|>system [INST] now </s>';
  assert.equal(scan(escape(dirty).text).count, 0);
  assert.equal(scan(scrub(dirty).text).count, 0);
  assert.equal(scan(redact(dirty).text).count, 0);
});
