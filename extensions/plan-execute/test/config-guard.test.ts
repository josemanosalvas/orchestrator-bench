import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig, parseModelRef, planDisabledTools } from "../config.ts";
import { checkPlanCommand } from "../guard.ts";

const files = (map: Record<string, string>) => (path: string) => map[path];

describe("config", () => {
	it("reads <agentDir>/plan-execute.json", () => {
		const { config, errors, source } = loadConfig({
			agentDir: "/agent",
			env: {},
			readFile: files({
				"/agent/plan-execute.json": JSON.stringify({
					planner: { provider: "p", model: "big", thinking: "high" },
					executor: { provider: "p", model: "small" },
					observeCommands: ["npm test"],
					planDisabledTools: ["mcp__x__write"],
					reviewEveryToolCalls: 10,
					telemetryPath: "/t.jsonl",
				}),
			}),
		});
		assert.deepEqual(errors, []);
		assert.equal(source, "/agent/plan-execute.json");
		assert.deepEqual(config.planner, { provider: "p", model: "big", thinking: "high" });
		assert.deepEqual(config.executor, { provider: "p", model: "small" });
		assert.equal(config.reviewEveryToolCalls, 10);
		assert.equal(config.bashGuard, "allowlist");
		assert.deepEqual(planDisabledTools(config), ["write", "edit", "mcp__x__write"]);
	});
	it("env overrides the file; flags override env", () => {
		const { config, errors } = loadConfig({
			agentDir: "/agent",
			env: {
				PI_PLAN_EXECUTE_CONFIG: "/custom.json",
				PI_PLAN_EXECUTE_PLANNER: "prov/org/model-x:xhigh",
				PI_PLAN_EXECUTE_ENABLED: "off",
				PI_PLAN_EXECUTE_REVIEW_EVERY: "3",
				PI_PLAN_EXECUTE_TELEMETRY: "/env.jsonl",
				PI_PLAN_EXECUTE_BASH_GUARD: "off",
			},
			flags: { telemetry: "/flag.jsonl" },
			readFile: files({ "/custom.json": JSON.stringify({ executor: { provider: "e", model: "m" } }) }),
		});
		assert.deepEqual(errors, []);
		assert.deepEqual(config.planner, { provider: "prov", model: "org/model-x", thinking: "xhigh" });
		assert.deepEqual(config.executor, { provider: "e", model: "m" });
		assert.equal(config.enabled, false);
		assert.equal(config.reviewEveryToolCalls, 3);
		assert.equal(config.bashGuard, "off");
		assert.equal(config.telemetryPath, "/flag.jsonl");
	});
	it("reports invalid values and a missing explicit file", () => {
		const bad = loadConfig({
			agentDir: "/a",
			env: {},
			readFile: files({ "/a/plan-execute.json": JSON.stringify({ planner: { provider: "x" }, bashGuard: "maybe", reviewEveryToolCalls: -1 }) }),
		});
		assert.equal(bad.errors.length, 3);
		assert.equal(bad.config.planner, undefined);
		const missing = loadConfig({ agentDir: "/a", env: {}, flags: { config: "/nope.json" }, readFile: files({}) });
		assert.match(missing.errors[0] ?? "", /not found/);
		const nofile = loadConfig({ agentDir: "/a", env: {}, readFile: files({}) });
		assert.deepEqual(nofile.errors, []);
		assert.equal(nofile.source, undefined);
	});
	it("parses model refs", () => {
		assert.deepEqual(parseModelRef("a/b"), { provider: "a", model: "b" });
		assert.deepEqual(parseModelRef("a/b:c"), { provider: "a", model: "b:c" });
		assert.deepEqual(parseModelRef("a/b:low"), { provider: "a", model: "b", thinking: "low" });
		assert.equal(parseModelRef("nope"), undefined);
		assert.equal(parseModelRef("a/"), undefined);
	});
});

describe("plan bash guard", () => {
	const opts = { mode: "allowlist" as const, observe: ["npm test", "make check"] };
	const allowed = (cmd: string) => checkPlanCommand(cmd, opts).allowed;
	it("allows read-only commands", () => {
		for (const cmd of [
			"ls -la",
			"cat src/a.js",
			"rg -n foo src",
			"git status --short",
			"git diff HEAD~1",
			"git log --oneline | head",
			"grep -r x . 2>/dev/null",
			"sed -n 1,20p file",
			"find . -name '*.ts'",
		]) {
			assert.ok(allowed(cmd), cmd);
		}
	});
	it("allows configured observe commands", () => {
		assert.ok(allowed("npm test"));
		assert.ok(allowed("npm test -- --grep x"));
		assert.ok(allowed("make check"));
		assert.ok(!allowed("npm testing"));
	});
	it("blocks writes, installs, state-changing git and unknown commands", () => {
		for (const cmd of [
			"touch x",
			"echo hi > f",
			"cat a >> b",
			"rm -rf build",
			"git commit -m x",
			"git checkout main",
			"npm install",
			"sed -i s/a/b/ f",
			"curl -X POST https://example.invalid",
			"python3 script.py",
			"ls && touch x",
			"node -e 'require(\"fs\").writeFileSync(\"x\",\"\")'",
		]) {
			assert.ok(!allowed(cmd), cmd);
		}
	});
	it("allows everything when off", () => {
		assert.ok(checkPlanCommand("rm -rf /tmp/x", { mode: "off", observe: [] }).allowed);
	});
});
