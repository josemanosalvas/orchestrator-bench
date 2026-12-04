import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("the variable takes precedence over the file, including 0 over a file value", () => {
	const five = load({ PI_PLAN_EXECUTE_MAX_HANDOFFS: "5" }, { maxHandoffs: 2 });
	assert.equal(five.config.maxHandoffs, 5);
	assert.deepEqual(five.errors, []);
	const zero = load({ PI_PLAN_EXECUTE_MAX_HANDOFFS: "0" }, { maxHandoffs: 2 });
	assert.equal(zero.config.maxHandoffs, 0, "0 from the variable means unlimited and overrides the file");
	assert.deepEqual(zero.errors, []);
});
