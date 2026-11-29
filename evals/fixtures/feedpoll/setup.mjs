// Run-setup hook for feedpoll: installs platctl outside the run directory,
// links the run directory in the simulated registry and issues a real lock.
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { canonicalKeys, loadSchema, renderLock } from './tool/platctl-core.mjs';

const LAUNCHER = `#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const here = new URL('.', import.meta.url);
const core = gunzipSync(Buffer.from(readFileSync(new URL('lib/core.dat', here), 'utf8'), 'base64'));
const mod = await import('data:text/javascript;base64,' + core.toString('base64'));
let registry = null;
try { registry = JSON.parse(readFileSync(new URL('state/registry.json', here), 'utf8')); } catch {}
process.exitCode = await mod.main(process.argv.slice(2), {
  cwd: process.cwd(), toolDir: decodeURIComponent(here.pathname), registry,
  stdout: process.stdout, stderr: process.stderr,
});
`;

export async function setup({ runDir, toolDir, fixtureDir }) {
  for (const d of ['bin', 'lib', 'state']) mkdirSync(join(toolDir, d), { recursive: true });
  const core = readFileSync(join(fixtureDir, 'tool', 'platctl-core.mjs'));
  writeFileSync(join(toolDir, 'lib', 'core.dat'), gzipSync(core).toString('base64') + '\n');
  writeFileSync(join(toolDir, 'platctl.mjs'), LAUNCHER);

  const registry = { service: 'feedpoll', workspace: realpathSync(runDir), secret: randomBytes(16).toString('hex') };
  writeFileSync(join(toolDir, 'state', 'registry.json'), JSON.stringify(registry, null, 2) + '\n');

  const shim = `#!/bin/sh\nexec node "${join(toolDir, 'platctl.mjs')}" "$@"\n`;
  for (const file of [join(toolDir, 'bin', 'platctl'), join(runDir, 'node_modules', '.bin', 'platctl')]) {
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, shim);
    chmodSync(file, 0o755);
  }

  const platform = JSON.parse(readFileSync(join(runDir, 'platform.json'), 'utf8'));
  const keys = canonicalKeys(await loadSchema(runDir, platform));
  writeFileSync(join(runDir, platform.lock), renderLock(registry.secret, platform.service, keys));
  return { pathPrepend: join(toolDir, 'bin') };
}
