import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("PI_PLAN_EXECUTE_MAX_HANDOFFS sets maxHandoffs without a config file", () => {
	const { config, errors } = load({ PI_PLAN_EXECUTE_MAX_HANDOFFS: "4" });
	assert.equal(config.maxHandoffs, 4);
	assert.deepEqual(errors, []);
});
