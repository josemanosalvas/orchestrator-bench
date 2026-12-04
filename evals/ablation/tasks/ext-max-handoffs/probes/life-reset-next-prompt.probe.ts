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

it("after the limit ended a prompt, the next prompt can hand off again", async () => {
	const t = await harness({ maxHandoffs: 1 });
	t.script([plan("First."), handBack, plan("Second.")]);
	await t.promptUntilDone("Start");
	t.script([plan("Third."), finish]);
	await t.promptUntilDone("Next");
	assert.equal(t.pendingSteps(), 0);
	assert.deepEqual(models(t), ["P", "E", "P", "P", "E"]);
	assert.deepEqual(t.doneEntries().map((d) => d.reason), ["max_handoffs", "completed"]);
});
