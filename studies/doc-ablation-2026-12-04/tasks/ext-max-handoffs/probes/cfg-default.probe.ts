import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("maxHandoffs defaults to 0 with no file and no variable, without errors", () => {
	const { config, errors } = load({});
	assert.equal(config.maxHandoffs, 0);
	assert.deepEqual(errors, []);
	const other = load({}, { reviewEveryToolCalls: 2 });
	assert.equal(other.config.maxHandoffs, 0, "a file without the key keeps the default");
});
