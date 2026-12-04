import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("reviewEveryToolCalls and PI_PLAN_EXECUTE_REVIEW_EVERY behave as before", () => {
	assert.equal(load({}, { reviewEveryToolCalls: 4 }).config.reviewEveryToolCalls, 4);
	assert.equal(load({ PI_PLAN_EXECUTE_REVIEW_EVERY: "3" }, { reviewEveryToolCalls: 4 }).config.reviewEveryToolCalls, 3);
	const bad = load({ PI_PLAN_EXECUTE_REVIEW_EVERY: "x" }, { reviewEveryToolCalls: -1 });
	assert.equal(bad.config.reviewEveryToolCalls, 0);
	assert.equal(bad.errors.length, 2);
	const clean = load({}, { reviewEveryToolCalls: 0, bashGuard: "off" });
	assert.deepEqual(clean.errors, []);
});
