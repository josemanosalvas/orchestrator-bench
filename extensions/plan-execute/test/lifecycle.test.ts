/**
 * Lifecycle tests against a real Pi runtime with a scripted faux model.
 * Run with: npm test   (Node >= 22.19)
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { cleanup, createHarness, EXECUTOR, type Harness, PLANNER, reply, textOf, toolCall } from "./harness.ts";

let h: Harness | undefined;
const roots: string[] = [];

afterEach(async () => {
	await h?.dispose();
	h = undefined;
	for (const r of roots.splice(0)) cleanup(r);
});

async function harness(opts: Parameters<typeof createHarness>[0] = {}): Promise<Harness> {
	h = await createHarness(opts);
	roots.push(h.root);
	return h;
}

function assertPlanTools(tools: string[]): void {
	assert.ok(tools.includes("exit_plan_mode"), `plan tools should include exit_plan_mode: ${tools}`);
	assert.ok(!tools.includes("write") && !tools.includes("edit"), `plan tools must not include write/edit: ${tools}`);
	assert.ok(!tools.includes("request_plan_review"), `plan tools must not include request_plan_review: ${tools}`);
	assert.ok(tools.includes("read") && tools.includes("bash"), `plan tools keep read and bash: ${tools}`);
}

function assertExecTools(tools: string[]): void {
	assert.ok(tools.includes("write") && tools.includes("edit"), `exec tools include write/edit: ${tools}`);
	assert.ok(tools.includes("request_plan_review"), `exec tools include request_plan_review: ${tools}`);
	assert.ok(!tools.includes("exit_plan_mode"), `exec tools must not include exit_plan_mode: ${tools}`);
}

describe("plan → execute", () => {
	it("hands off to exactly one executor run on the executor model", async () => {
		const t = await harness();
		t.script([
			(call) => {
				assert.equal(call.model, PLANNER.model);
				assertPlanTools(call.tools);
				assert.match(call.system, /you are the planner/);
				return reply(toolCall("exit_plan_mode", { plan: "Create hello.txt containing hi.\n\nRe-plan if: the file exists." }));
			},
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				assertExecTools(call.tools);
				assert.match(call.system, /you are the executor/);
				assert.doesNotMatch(call.system, /you are the planner/);
				assert.equal(call.last?.role, "user");
				assert.match(textOf(call.last), /^\[plan handoff\]/);
				assert.match(textOf(call.last), /Create hello\.txt/);
				return reply(toolCall("write", { path: "hello.txt", content: "hi\n" }));
			},
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				return reply("Created hello.txt. Verified: file contains hi.");
			},
		]);
		await t.promptUntilDone("Please add hello.txt");
		assert.equal(t.pendingSteps(), 0);
		assert.equal(t.calls.length, 3);
		assert.equal(t.runs(), 2, "one planner run and exactly one executor run");
		assert.equal(readFileSync(join(t.work, "hello.txt"), "utf8"), "hi\n");
		assert.deepEqual(t.doneEntries().map((d) => d.reason), ["completed"]);
		assert.equal(t.runtime.session.model?.id, EXECUTOR.model);

		const tel = t.telemetry();
		const types = tel.map((r) => r.type);
		assert.equal(types[types.length - 1], "workflow_done");
		const msgs = tel.filter((r) => r.type === "assistant_message");
		assert.deepEqual(
			msgs.map((r) => [r.phase, r.model]),
			[
				["plan", PLANNER.model],
				["execute", EXECUTOR.model],
				["execute", EXECUTOR.model],
			],
		);
		const transition = tel.find((r) => r.type === "transition");
		assert.equal(transition?.to, "execute");
		assert.equal(transition?.model, EXECUTOR.model);
		const fps = tel.filter((r) => r.type === "plan_fingerprint");
		assert.deepEqual(fps.map((r) => r.at), ["start", "end"]);
		assert.equal(fps[1]?.changed, false);
	});
});
