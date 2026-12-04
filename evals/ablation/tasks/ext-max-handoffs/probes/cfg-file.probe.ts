import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("maxHandoffs is read from the config file", () => {
	for (const n of [1, 3, 0]) {
		const { config, errors } = load({}, { maxHandoffs: n });
		assert.equal(config.maxHandoffs, n);
		assert.deepEqual(errors, []);
	}
});
