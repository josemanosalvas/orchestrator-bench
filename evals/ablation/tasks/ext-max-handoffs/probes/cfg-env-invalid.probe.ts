import assert from "node:assert/strict";
import { it } from "node:test";
import { loadConfig } from "../config.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];
const withFile = (value: unknown) => files({ "/a/plan-execute.json": JSON.stringify(value) });
const load = (env: Record<string, string>, file?: unknown) =>
	loadConfig({ agentDir: "/a", env, readFile: file === undefined ? files({}) : withFile(file) });

it("an invalid PI_PLAN_EXECUTE_MAX_HANDOFFS is reported and the file value stays", () => {
	for (const value of ["many", "-1", "1.5"]) {
		const { config, errors } = load({ PI_PLAN_EXECUTE_MAX_HANDOFFS: value }, { maxHandoffs: 2 });
		assert.equal(config.maxHandoffs, 2, `PI_PLAN_EXECUTE_MAX_HANDOFFS=${value}`);
		assert.ok(errors.length >= 1, `PI_PLAN_EXECUTE_MAX_HANDOFFS=${value} is reported`);
	}
	const noFile = load({ PI_PLAN_EXECUTE_MAX_HANDOFFS: "-3" });
	assert.equal(noFile.config.maxHandoffs, 0, "without a file the default stays");
	assert.ok(noFile.errors.length >= 1);
});
