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
			msgs.map((r) => [r.phase, r.model, r.thinking, r.enabled]),
			[
				["plan", PLANNER.model, "high", true],
				["execute", EXECUTOR.model, "low", true],
				["execute", EXECUTOR.model, "low", true],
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

describe("execute → review → execute", () => {
	it("hands back with request_plan_review and resumes with a corrected plan", async () => {
		const t = await harness();
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Edit src/a.js.\n\nRe-plan if: src/a.js is missing." })),
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				return reply(
					toolCall("request_plan_review", {
						report: "Done: nothing. Observed: src/a.js does not exist. Left: all. Decision: which file?",
					}),
				);
			},
			(call) => {
				assert.equal(call.model, PLANNER.model);
				assertPlanTools(call.tools);
				assert.match(call.system, /you are the planner/);
				assert.equal(call.last?.role, "user");
				assert.match(textOf(call.last), /^\[plan review\]/);
				assert.match(textOf(call.last), /src\/a\.js does not exist/);
				return reply(toolCall("exit_plan_mode", { plan: "Create notes.txt instead.\n\nRe-plan if: notes.txt exists." }));
			},
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				assertExecTools(call.tools);
				assert.match(textOf(call.last), /Create notes\.txt instead/);
				return reply("Created nothing; reporting done for the test.");
			},
		]);
		await t.promptUntilDone("Change a.js");
		assert.equal(t.pendingSteps(), 0);
		assert.deepEqual(
			t.calls.map((c) => c.model),
			[PLANNER.model, EXECUTOR.model, PLANNER.model, EXECUTOR.model],
		);
		assert.equal(t.runs(), 4);
		assert.equal(t.doneEntries().length, 1, "workflow-done only once, at the very end");
		const transitions = t.telemetry().filter((r) => r.type === "transition");
		assert.deepEqual(
			transitions.map((r) => [r.to, r.trigger, r.transitionId]),
			[
				["execute", "plan", 1],
				["review", "executor", 2],
				["execute", "plan", 3],
			],
		);
		const msgs = t.telemetry().filter((r) => r.type === "assistant_message");
		assert.deepEqual(
			msgs.map((r) => [r.phase, r.planKind ?? null]),
			[
				["plan", "user"],
				["execute", null],
				["plan", "review"],
				["execute", null],
			],
		);
	});
});

describe("mixed tool batch", () => {
	it("rejects a hand-off that shares its message with other tool calls", async () => {
		const t = await harness();
		t.script([
			() => reply([toolCall("bash", { command: "ls" }), toolCall("exit_plan_mode", { plan: "Do X.\n\nRe-plan if: never." })]),
			(call) => {
				assert.equal(call.model, PLANNER.model, "still planning after the rejected batch");
				const results = call.messages.filter((m) => m.role === "toolResult");
				assert.equal(results.length, 2);
				for (const r of results) {
					assert.equal((r as { isError?: boolean }).isError, true);
					assert.match(textOf(r), /only tool call/);
				}
				return reply(toolCall("exit_plan_mode", { plan: "Do X.\n\nRe-plan if: never." }));
			},
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				return reply("Done.");
			},
		]);
		await t.promptUntilDone("Do X");
		assert.equal(t.pendingSteps(), 0);
		assert.equal(t.runs(), 2);
		assert.deepEqual(t.calls.map((c) => c.model), [PLANNER.model, PLANNER.model, EXECUTOR.model]);
	});

	it("rejects request_plan_review batched with an edit and runs neither", async () => {
		const t = await harness();
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Write x.txt.\n\nRe-plan if: never." })),
			() =>
				reply([
					toolCall("write", { path: "x.txt", content: "x" }),
					toolCall("request_plan_review", { report: "Done: x. Observed: ok. Left: none. Decision: none." }),
				]),
			(call) => {
				assert.equal(call.model, EXECUTOR.model, "still executing");
				return reply("Stopping here.");
			},
		]);
		await t.promptUntilDone("Write x");
		assert.equal(existsSync(join(t.work, "x.txt")), false, "write in the rejected batch did not run");
		assert.equal(t.runs(), 2);
	});
});

describe("model switch failure", () => {
	it("stays in the planning phase with a visible error when the executor has no credentials", async () => {
		const t = await harness({
			config: {
				planner: { ...PLANNER },
				executor: { provider: "nokey", model: "locked-model" },
			},
			env: { PI_PLAN_EXECUTE_TELEMETRY: "" },
		});
		t.script([() => reply(toolCall("exit_plan_mode", { plan: "Do Y.\n\nRe-plan if: never." }))]);
		await t.promptUntilDone("Do Y");
		assert.equal(t.calls.length, 1);
		assert.equal(t.runs(), 1, "no executor run");
		assert.equal(t.runtime.session.model?.id, PLANNER.model);
		assert.deepEqual(t.doneEntries().map((d) => [d.reason, d.phase]), [["switch_failed", "plan"]]);
		assert.ok(
			t.notifications.some((n) => n.type === "error" && /no credentials for nokey/.test(n.message)),
			JSON.stringify(t.notifications),
		);
		const tools = t.runtime.session.getActiveToolNames();
		assert.ok(tools.includes("exit_plan_mode") && !tools.includes("write"), `still plan tools: ${tools}`);
	});

	it("does not switch on a user message when the planner has no credentials", async () => {
		const t = await harness({
			config: {
				planner: { provider: "nokey", model: "locked-model" },
				executor: { ...EXECUTOR },
			},
		});
		t.script([
			(call) => {
				assert.equal(call.model, EXECUTOR.model, "run continues on the current model");
				return reply("Answer.");
			},
		]);
		await t.promptUntilDone("Question?");
		assert.ok(t.notifications.some((n) => n.type === "error" && /nokey/.test(n.message)));
	});
});

describe("user input during execution", () => {
	it("lets the running tool finish, stops, and starts a review turn with the user's message", async () => {
		const t = await harness();
		let steered: Promise<string> | undefined;
		const unsubscribe = t.runtime.session.subscribe((event) => {
			// tool_execution_update fires once the bash tool is running and has printed output.
			if (event.type === "tool_execution_update" && event.toolName === "bash" && !steered) {
				steered = t.runtime.session.steer("Stop, use port 8080 instead.");
			}
		});
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Run the slow step.\n\nRe-plan if: never." })),
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				return reply(toolCall("bash", { command: "echo started; sleep 0.5; echo finished > slow.txt" }));
			},
			(call) => {
				assert.equal(call.model, PLANNER.model, "the next call is the planner's review, not the executor");
				assertPlanTools(call.tools);
				const text = textOf(call.last);
				assert.match(text, /^\[plan review\]/);
				assert.match(text, /user wrote while the executor was working/);
				assert.match(text, /use port 8080/);
				return reply("Understood; switching to port 8080 needs a new plan. Which service?");
			},
		]);
		await t.promptUntilDone("Run the slow step");
		unsubscribe();
		assert.equal(await steered, "handled");
		assert.equal(readFileSync(join(t.work, "slow.txt"), "utf8").trim(), "finished", "running tool finished");
		assert.deepEqual(t.calls.map((c) => c.model), [PLANNER.model, EXECUTOR.model, PLANNER.model]);
		assert.equal(t.doneEntries().length, 1);
		const review = t.telemetry().find((r) => r.type === "transition" && r.to === "review");
		assert.equal(review?.trigger, "user");
	});

	it("blocks tool calls that had not started when the user wrote", async () => {
		const t = await harness();
		let steered: Promise<string> | undefined;
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Write two files.\n\nRe-plan if: never." })),
			() => {
				steered = t.runtime.session.steer("Wait, don't write those.");
				return reply(toolCall("write", { path: "late.txt", content: "x" }));
			},
			(call) => {
				assert.equal(call.model, PLANNER.model);
				assert.match(textOf(call.last), /don't write those/);
				return reply("OK, nothing written.");
			},
		]);
		await t.promptUntilDone("Write files");
		assert.equal(await steered, "handled");
		assert.equal(existsSync(join(t.work, "late.txt")), false);
	});
});

describe("user abort", () => {
	it("cancels a hand-off accepted in the aborted run", async () => {
		const t = await harness();
		const unsubscribe = t.runtime.session.subscribe((event) => {
			if (event.type === "tool_execution_start" && event.toolName === "exit_plan_mode") void t.runtime.session.abort();
		});
		t.script([() => reply(toolCall("exit_plan_mode", { plan: "Do Z.\n\nRe-plan if: never." }))]);
		await t.promptUntilDone("Do Z");
		unsubscribe();
		assert.equal(t.runs(), 1, "no executor run after the user aborted");
		assert.deepEqual(t.doneEntries().map((d) => d.reason), ["aborted"]);
		assert.equal(t.runtime.session.model?.id, PLANNER.model);
	});
});

describe("scheduled review", () => {
	it("steers the executor to hand back after N tool calls", async () => {
		const t = await harness({ env: { PI_PLAN_EXECUTE_REVIEW_EVERY: "2" } });
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Echo three times.\n\nRe-plan if: never." })),
			() => reply(toolCall("bash", { command: "echo one" })),
			(call) => {
				assert.doesNotMatch(textOf(call.last), /\[checkpoint\]/);
				return reply(toolCall("bash", { command: "echo two" }));
			},
			(call) => {
				assert.equal(call.model, EXECUTOR.model);
				const texts = call.messages.map(textOf).join("\n");
				assert.match(texts, /\[checkpoint\]/, "checkpoint steer delivered before the next request");
				return reply(toolCall("request_plan_review", { report: "Done: two echoes. Observed: ok. Left: one. Decision: none." }));
			},
			(call) => {
				assert.equal(call.model, PLANNER.model);
				assert.match(textOf(call.last), /Scheduled review/);
				return reply("Two of three done; that is enough. Complete.");
			},
		]);
		await t.promptUntilDone("Echo");
		assert.equal(t.pendingSteps(), 0);
		const tel = t.telemetry();
		assert.ok(tel.some((r) => r.type === "checkpoint_steer" && r.executorToolCalls === 2));
		const review = tel.find((r) => r.type === "transition" && r.to === "review");
		assert.equal(review?.trigger, "scheduled");
	});
});

describe("planning without a hand-off", () => {
	it("answers a question directly and blocks writes through bash", async () => {
		const t = await harness();
		t.script([
			() => reply(toolCall("bash", { command: "touch planned.txt" })),
			(call) => {
				const result = call.messages.filter((m) => m.role === "toolResult").pop();
				assert.match(textOf(result), /read-only/);
				return reply(toolCall("bash", { command: "git status --short" }));
			},
			() => reply("The repository has one file, README.md."),
		]);
		await t.promptUntilDone("What is in this repo?");
		assert.equal(t.runs(), 1);
		assert.equal(existsSync(join(t.work, "planned.txt")), false);
		const tel = t.telemetry();
		assert.ok(tel.some((r) => r.type === "bash_blocked" && r.command === "touch planned.txt"));
		const end = tel.find((r) => r.type === "plan_fingerprint" && r.at === "end");
		assert.equal(end?.changed, false);
		assert.deepEqual(t.doneEntries().map((d) => [d.reason, d.phase]), [["completed", "plan"]]);
	});

	it("records a changed fingerprint when planning modifies the workspace (guard off)", async () => {
		const t = await harness({ env: { PI_PLAN_EXECUTE_BASH_GUARD: "off" } });
		t.script([() => reply(toolCall("bash", { command: "echo x > sneaky.txt" })), () => reply("Done.")]);
		await t.promptUntilDone("Look around");
		const end = t.telemetry().find((r) => r.type === "plan_fingerprint" && r.at === "end");
		assert.equal(end?.changed, true);
	});
});

describe("resume and fork", () => {
	it("restores the phase, tools and model on resume, and plans again on the next user message", async () => {
		const first = await harness({ persist: true });
		first.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Write r.txt.\n\nRe-plan if: never." })),
			() => reply(toolCall("write", { path: "r.txt", content: "r" })),
			() => reply("Done."),
		]);
		await first.promptUntilDone("Write r");
		const sessionFile = first.runtime.session.sessionFile;
		assert.ok(sessionFile);
		const root = first.root;
		roots.splice(roots.indexOf(root), 1);
		await first.dispose();
		h = undefined;

		const second = await harness({ root, openSession: sessionFile, persist: true });
		assert.equal(second.runtime.session.model?.id, EXECUTOR.model, "model restored from the session");
		const tools = second.runtime.session.getActiveToolNames();
		assert.ok(tools.includes("request_plan_review") && !tools.includes("exit_plan_mode"), `execute tools restored: ${tools}`);
		second.script([
			(call) => {
				assert.equal(call.model, PLANNER.model);
				assertPlanTools(call.tools);
				return reply("r.txt exists and contains r.");
			},
		]);
		await second.promptUntilDone("Check r.txt");
		assert.equal(second.doneEntries().length, 2);
	});

	it("restores the planning phase when forking from a point before the hand-off", async () => {
		const t = await harness({ persist: true });
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Write f.txt.\n\nRe-plan if: never." })),
			() => reply("Done."),
		]);
		await t.promptUntilDone("Write f");
		assert.equal(t.runtime.session.model?.id, EXECUTOR.model);
		const userEntry = t.runtime.session.sessionManager
			.getBranch()
			.find((e) => e.type === "message" && (e as { message: { role: string } }).message.role === "user");
		assert.ok(userEntry);
		const result = await t.runtime.fork(userEntry.id, { position: "at" });
		assert.equal(result.cancelled, false);
		await t.rebind();
		const tools = t.runtime.session.getActiveToolNames();
		assert.ok(tools.includes("exit_plan_mode") && !tools.includes("write"), `plan tools after fork: ${tools}`);
		assert.equal(t.runtime.session.model?.id, PLANNER.model, "model reconciled with the restored plan phase");
	});
});

describe("tree navigation", () => {
	it("rebuilds state from the branch on session_tree", async () => {
		const t = await harness();
		t.script([
			() => reply(toolCall("exit_plan_mode", { plan: "Write t.txt.\n\nRe-plan if: never." })),
			() => reply("Done."),
		]);
		await t.promptUntilDone("Write t");
		let tools = t.runtime.session.getActiveToolNames();
		assert.ok(tools.includes("request_plan_review"), `execute tools before navigating: ${tools}`);
		const planner = t.runtime.session.sessionManager
			.getBranch()
			.find((e) => e.type === "message" && (e as { message: { role: string } }).message.role === "assistant");
		assert.ok(planner);
		const result = await t.runtime.session.navigateTree(planner.id, { summarize: false });
		assert.equal(result.cancelled, false);
		tools = t.runtime.session.getActiveToolNames();
		assert.ok(tools.includes("exit_plan_mode") && !tools.includes("request_plan_review"), `plan tools after navigating: ${tools}`);
	});
});

describe("/plan-execute command", () => {
	it("turns the loop off and on", async () => {
		const t = await harness();
		await t.runtime.session.prompt("/plan-execute off");
		let tools = t.runtime.session.getActiveToolNames();
		assert.ok(!tools.includes("exit_plan_mode") && tools.includes("write"), `off restores tools: ${tools}`);
		t.script([
			(call) => {
				assert.equal(call.model, EXECUTOR.model, "no model switch while off");
				assert.doesNotMatch(call.system, /Plan–execute protocol/);
				return reply("Plain answer.");
			},
		]);
		await t.runtime.session.prompt("Hello");
		await t.runtime.session.prompt("/plan-execute on");
		tools = t.runtime.session.getActiveToolNames();
		assert.ok(tools.includes("exit_plan_mode") && !tools.includes("write"), `on applies plan tools: ${tools}`);
		assert.equal(t.runtime.session.model?.id, PLANNER.model);
		await t.runtime.session.prompt("/plan-execute status");
		assert.ok(t.notifications.some((n) => /on, phase plan/.test(n.message)));
	});
});
