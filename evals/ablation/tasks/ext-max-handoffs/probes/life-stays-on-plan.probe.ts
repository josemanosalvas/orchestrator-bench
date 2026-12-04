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

it("after the limit the loop stays on, in the plan phase, with the planner's tools", async () => {
	const t = await harness({ maxHandoffs: 1 });
	t.script([plan("First."), handBack, plan("Second.")]);
	await t.promptUntilDone("Start");
	const tools = t.runtime.session.getActiveToolNames();
	assert.ok(tools.includes("exit_plan_mode"), `planner tools: ${tools}`);
	assert.ok(!tools.includes("request_plan_review") && !tools.includes("write") && !tools.includes("edit"), `planner tools: ${tools}`);
	await t.runtime.session.prompt("/plan-execute status");
	assert.match(t.notifications[t.notifications.length - 1]?.message ?? "", /(^|\s)on, phase plan/);
});
