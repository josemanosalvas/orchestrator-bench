import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("an invalid maxHandoffs in the file is reported and the default stays", () => {
	for (const value of [-1, 1.5, "2", true]) {
		const { config, errors } = load({}, { maxHandoffs: value });
		assert.equal(config.maxHandoffs, 0, `maxHandoffs: ${JSON.stringify(value)}`);
		assert.ok(errors.length >= 1, `maxHandoffs: ${JSON.stringify(value)} is reported`);
	}
});
