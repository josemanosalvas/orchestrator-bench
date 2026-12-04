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

it("text typed while the executor works does not start the count again", async () => {
	const t = await harness({ maxHandoffs: 1 });
	let steered: Promise<string> | undefined;
	const unsubscribe = t.runtime.session.subscribe((event) => {
		if (event.type === "tool_execution_update" && event.toolName === "bash" && !steered) {
			steered = t.runtime.session.steer("Also update the changelog.");
		}
	});
	t.script([
		plan("Run the slow step."),
		() => reply(toolCall("bash", { command: "echo started; sleep 0.5; echo finished" })),
		plan("Second plan including the changelog."),
	]);
	await t.promptUntilDone("Run the slow step");
	unsubscribe();
	assert.equal(await steered, "handled");
	assert.equal(t.pendingSteps(), 0);
	assert.deepEqual(models(t), ["P", "E", "P"]);
	assert.deepEqual(t.doneEntries().map((d) => d.reason), ["max_handoffs"]);
});
