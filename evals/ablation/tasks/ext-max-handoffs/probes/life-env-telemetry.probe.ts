import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, it } from "node:test";
import { cleanup, createHarness, EXECUTOR, type Harness, PLANNER, reply, toolCall } from "./harness.ts";

let h: Harness | undefined;
afterEach(async () => {
	try {
		h?.verify();
	} finally {
		await h?.dispose();
		if (h) cleanup(h.root);
		h = undefined;
	}
});

/** A harness whose config file has the given extra keys (planner, executor and telemetry are always set). */
async function harness(extra: Record<string, unknown> = {}, env: Record<string, string> = {}): Promise<Harness> {
	const root = mkdtempSync(join(tmpdir(), "pe-probe-"));
	h = await createHarness({
		root,
		env,
		config: {
			planner: { ...PLANNER, thinking: "high" },
			executor: { ...EXECUTOR, thinking: "low" },
			telemetryPath: join(root, "telemetry.jsonl"),
			...extra,
		},
	});
	return h;
}
const plan = (text: string) => () => reply(toolCall("exit_plan_mode", { plan: `${text}\n\nRe-plan if: never.` }));
const handBack = () => reply(toolCall("request_plan_review", { report: "Done: part. Observed: x. Left: y. Decision: z?" }));
const finish = () => reply("Done.");
const models = (t: Harness) => t.calls.map((c) => (c.model === PLANNER.model ? "P" : c.model === EXECUTOR.model ? "E" : c.model));

it("set by the variable: the workflow_done record has reason max_handoffs and phase plan, and no second execute transition", async () => {
	const t = await harness({}, { PI_PLAN_EXECUTE_MAX_HANDOFFS: "1" });
	t.script([plan("First."), handBack, plan("Second.")]);
	await t.promptUntilDone("Do it");
	assert.equal(t.pendingSteps(), 0);
	const tel = t.telemetry();
	const done = tel.filter((r) => r.type === "workflow_done");
	assert.deepEqual(done.map((r) => [r.reason, r.phase]), [["max_handoffs", "plan"]]);
	assert.deepEqual(tel.filter((r) => r.type === "transition").map((r) => r.to), ["execute", "review"]);
	assert.equal(tel[tel.length - 1]?.type, "workflow_done", "the workflow_done record is the last one");
});
