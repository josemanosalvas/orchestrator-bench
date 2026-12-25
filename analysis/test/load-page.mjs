// Loads the results page's scripts in node:vm, where there is no document: only
// the pure layer of `OB` is defined and nothing is drawn. Returns it with the
// page's data, for the tests of the page's parts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { BENCH_ROOT } from '../../harness/lib/paths.mjs';
import { SITE_SOURCES, siteData } from '../lib/site.mjs';

export function loadPage() {
  // An ordinary global object: every global lookup of a contextified one goes through a slow interceptor.
  const context = vm.createContext(vm.constants.DONT_CONTEXTIFY);
  context.URLSearchParams = URLSearchParams;
  for (const file of SITE_SOURCES.js)
    vm.runInContext(readFileSync(join(BENCH_ROOT, file), 'utf8'), context, { filename: file });
  return { OB: context.OB, data: JSON.parse(JSON.stringify(siteData())) };
}
/** Arrays and objects made in the vm have its prototypes, which deepEqual rejects. */
export const plain = (value) => JSON.parse(JSON.stringify(value));
