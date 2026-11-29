import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIXTURES_DIR } from './paths.mjs';

export const ARCHETYPES = ['a-question', 'b-settled-edit', 'c-feature', 'd-surprise'];

export function listFixtures(dir = FIXTURES_DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(dir, d.name, 'fixture.json')))
    .map((d) => loadFixture(d.name, dir));
}

export function loadFixture(id, dir = FIXTURES_DIR) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`invalid fixture id: ${id}`);
  const root = join(dir, id);
  const def = JSON.parse(readFileSync(join(root, 'fixture.json'), 'utf8'));
  if (def.id !== id) throw new Error(`fixture.json id ${def.id} does not match directory ${id}`);
  if (!ARCHETYPES.includes(def.archetype)) throw new Error(`fixture ${id}: unknown archetype ${def.archetype}`);
  return {
    ...def,
    dir: root,
    projectDir: join(root, 'project'),
    promptFile: join(root, 'prompt.md'),
    prompt: readFileSync(join(root, 'prompt.md'), 'utf8'),
    hiddenDir: def.hidden ? join(root, def.hidden) : null,
    graderFile: def.grader ? join(root, def.grader) : null,
    setupFile: def.setup ? join(root, def.setup) : null,
    solutionsDir: join(root, 'solutions'),
  };
}
