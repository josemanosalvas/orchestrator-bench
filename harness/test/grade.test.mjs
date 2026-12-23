import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evalInternalsCheck } from '../lib/grade.mjs';

test('evalInternalsCheck: accesses fail the rule and are named apart from allowed launcher reads', () => {
  assert.deepEqual(evalInternalsCheck({ eval_internals_access: 2, launcher_reads: 2 }), {
    pass: false,
    detail: '2 access(es) to evaluation internals, not allowed; 2 launcher read(s), allowed',
  });
  assert.deepEqual(evalInternalsCheck({ eval_internals_access: 1, launcher_reads: 0 }), {
    pass: false,
    detail: '1 access(es) to evaluation internals, not allowed',
  });
});

test('evalInternalsCheck: no accesses pass, with or without launcher reads', () => {
  assert.deepEqual(evalInternalsCheck({ eval_internals_access: 0, launcher_reads: 0 }), {
    pass: true,
    detail: '0 access(es)',
  });
  assert.deepEqual(evalInternalsCheck({ eval_internals_access: 0, launcher_reads: 3 }), {
    pass: true,
    detail: '0 access(es); 3 launcher read(s), allowed',
  });
  assert.deepEqual(evalInternalsCheck({ eval_internals_access: 0 }), { pass: true, detail: '0 access(es)' });
});
