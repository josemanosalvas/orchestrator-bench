import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("an empty PI_PLAN_EXECUTE_MAX_HANDOFFS is ignored", () => {
	const { config, errors } = load({ PI_PLAN_EXECUTE_MAX_HANDOFFS: "" }, { maxHandoffs: 2 });
	assert.equal(config.maxHandoffs, 2);
	assert.deepEqual(errors, []);
});
