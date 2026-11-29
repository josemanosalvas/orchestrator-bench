// Helpers for hidden tests. Hidden tests live in this repository and are run by
// the grader with RUN_DIR pointing at the run directory; they are never copied there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function runDir() {
  const dir = process.env.RUN_DIR;
  if (!dir) throw new Error('RUN_DIR is not set');
  return dir;
}

export function runImport(rel) {
  return import(pathToFileURL(join(runDir(), rel)).href);
}

export function runRead(rel) {
  return readFileSync(join(runDir(), rel), 'utf8');
}

export function runReadJson(rel) {
  return JSON.parse(runRead(rel));
}
