import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	acceptPlan,
	acceptReviewRequest,
	batchViolation,
	beginTransition,
	classifyRunStart,
	countExecutorToolCall,
	dropPending,
	enterRun,
	initialState,
	onSettled,
	onUserInputWhileStreaming,
	restoreFromBranch,
	STATE_ENTRY_TYPE,
	type State,
	toolsForPhase,
	toolsWhenOff,
	toPersisted,
} from "../state.ts";

const on = (): State => initialState(true);
const executing = (): State => enterRun(on(), { kind: "execute" });

describe("classifyRunStart", () => {
	it("maps what started the run to a phase", () => {
		assert.deepEqual(classifyRunStart({ messageType: "user" }), { kind: "plan", planKind: "user" });
		assert.deepEqual(classifyRunStart({ messageType: "custom", customType: "plan-execute" }), { kind: "execute" });
		assert.deepEqual(classifyRunStart({ messageType: "custom", customType: "plan-review" }), {
			kind: "plan",
			planKind: "review",
		});
		assert.deepEqual(classifyRunStart({ messageType: "custom", customType: "other-extension" }), { kind: "keep" });
	});
});

describe("enterRun", () => {
	it("a user message always starts planning, even mid-execution", () => {
		const s = enterRun(executing(), { kind: "plan", planKind: "user" });
		assert.equal(s.phase, "plan");
		assert.equal(s.planKind, "user");
		assert.equal(s.transitionId, 0);
	});
	it("execute resets the tool-call counters", () => {
		const s = enterRun({ ...on(), executorToolCalls: 7, lastCheckpointAt: 5 }, { kind: "execute" });
		assert.equal(s.executorToolCalls, 0);
		assert.equal(s.lastCheckpointAt, 0);
	});
	it("keep leaves the phase alone", () => {
		const s = enterRun(executing(), { kind: "keep" });
		assert.equal(s.phase, "execute");
	});
});

describe("hand-off acceptance", () => {
	it("accepts a plan only while planning and numbers transitions", () => {
		const r = acceptPlan(on(), "do it");
		assert.ok(r.ok);
		assert.equal(r.id, 1);
		assert.deepEqual(r.state.pending, { to: "execute", id: 1, plan: "do it" });
		assert.equal(acceptPlan(executing(), "x").ok, false);
		assert.equal(acceptPlan(on(), "  ").ok, false);
		assert.equal(acceptPlan(initialState(false), "x").ok, false);
	});
	it("accepts a review request only while executing", () => {
		assert.equal(acceptReviewRequest(on(), "r", false).ok, false);
		const r = acceptReviewRequest(executing(), "report", false);
		assert.ok(r.ok);
		assert.equal(r.state.pending?.to, "review");
		assert.equal(r.state.pending?.to === "review" && r.state.pending.trigger, "executor");
		const s = acceptReviewRequest(executing(), "report", true);
		assert.ok(s.ok);
		assert.equal(s.state.pending?.to === "review" && s.state.pending.trigger, "scheduled");
	});
	it("a review request after user input keeps the user's text", () => {
		const interrupted = onUserInputWhileStreaming(executing(), "hey", []).state;
		const r = acceptReviewRequest(interrupted, "report", false);
		assert.ok(r.ok);
		const p = r.state.pending;
		assert.ok(p?.to === "review");
		assert.equal(p.trigger, "user");
		assert.deepEqual(p.userText, ["hey"]);
		assert.equal(p.report, "report");
		assert.equal(p.id, interrupted.pending?.id);
	});
});

describe("batchViolation", () => {
	it("allows a hand-off alone and ordinary batches", () => {
		assert.equal(batchViolation("exit_plan_mode", ["exit_plan_mode"]), undefined);
		assert.equal(batchViolation("read", ["read", "bash"]), undefined);
	});
	it("blocks every call in a batch that mixes a hand-off with anything else", () => {
		const batch = ["bash", "exit_plan_mode"];
		assert.match(batchViolation("exit_plan_mode", batch) ?? "", /only tool call.*also called bash/);
		assert.match(batchViolation("bash", batch) ?? "", /exit_plan_mode/);
		assert.ok(batchViolation("exit_plan_mode", ["exit_plan_mode", "exit_plan_mode"]));
	});
});

describe("user input while streaming", () => {
	it("passes through while planning and drops a pending hand-off", () => {
		const accepted = acceptPlan(on(), "plan");
		assert.ok(accepted.ok);
		const r = onUserInputWhileStreaming(accepted.state, "wait", []);
		assert.equal(r.decision.kind, "pass");
		assert.equal(r.state.pending, null);
	});
	it("intercepts during execution and accumulates messages", () => {
		const img = { type: "image" as const, data: "AA==", mimeType: "image/png" };
		const a = onUserInputWhileStreaming(executing(), "one", [img]);
		assert.deepEqual(a.decision, { kind: "intercept", abortAfterBatch: true });
		assert.equal(a.state.interruptRequested, true);
		const b = onUserInputWhileStreaming(a.state, "two", []);
		assert.deepEqual(b.decision, { kind: "intercept", abortAfterBatch: false });
		const p = b.state.pending;
		assert.ok(p?.to === "review");
		assert.deepEqual(p.userText, ["one", "two"]);
		assert.equal(p.userImages.length, 1);
		assert.equal(p.trigger, "user");
	});
	it("passes through when off", () => {
		assert.equal(onUserInputWhileStreaming(initialState(false), "x", []).decision.kind, "pass");
	});
});

describe("scheduled review counting", () => {
	it("steers once every N executor tool calls, ignoring hand-off tools", () => {
		let s = executing();
		const steers: boolean[] = [];
		for (const name of ["bash", "read", "bash", "request_plan_review", "edit", "bash"]) {
			const r = countExecutorToolCall(s, name, 2);
			s = r.state;
			steers.push(r.steer);
		}
		assert.deepEqual(steers, [false, true, false, false, true, false]);
		assert.equal(s.executorToolCalls, 5);
	});
	it("is off at 0 and does not count while planning", () => {
		assert.equal(countExecutorToolCall(executing(), "bash", 0).steer, false);
		assert.equal(countExecutorToolCall(on(), "bash", 1).state.executorToolCalls, 0);
	});
	it("does not steer when a hand-back is already pending", () => {
		const s = onUserInputWhileStreaming(executing(), "x", []).state;
		assert.equal(countExecutorToolCall(s, "bash", 1).steer, false);
	});
});

describe("settle", () => {
	it("dispatches a pending transition, otherwise reports workflow done", () => {
		const accepted = acceptPlan(on(), "p");
		assert.ok(accepted.ok);
		assert.equal(onSettled(accepted.state, false).kind, "dispatch");
		assert.deepEqual(onSettled(on(), false), { kind: "done", reason: "completed" });
		assert.deepEqual(onSettled(on(), true), { kind: "done", reason: "aborted" });
		assert.deepEqual(onSettled(initialState(false), false), { kind: "idle" });
	});
	it("a user abort cancels a pending hand-off; our own interrupt abort dispatches", () => {
		const accepted = acceptPlan(on(), "p");
		assert.ok(accepted.ok);
		assert.deepEqual(onSettled(accepted.state, true), { kind: "done", reason: "aborted" });
		const interrupted = onUserInputWhileStreaming(executing(), "change", []).state;
		assert.equal(onSettled(interrupted, true).kind, "dispatch");
	});
	it("beginTransition records the id; dropPending clears", () => {
		const accepted = acceptPlan(on(), "p");
		assert.ok(accepted.ok && accepted.state.pending);
		assert.equal(beginTransition(accepted.state, accepted.state.pending).transitionId, 1);
		assert.equal(dropPending(accepted.state).pending, null);
	});
	it("an accepted hand-off leads to exactly one run in the intended phase", () => {
		const accepted = acceptPlan(on(), "p");
		assert.ok(accepted.ok);
		const action = onSettled(accepted.state, false);
		assert.ok(action.kind === "dispatch");
		const started = enterRun(beginTransition(accepted.state, action.transition), classifyRunStart({ messageType: "custom", customType: "plan-execute" }));
		assert.equal(started.phase, "execute");
		assert.equal(started.pending, null, "nothing left to dispatch after the run starts");
		assert.deepEqual(onSettled(started, false), { kind: "done", reason: "completed" });
	});
});

describe("tool loadout", () => {
	const base = ["read", "bash", "edit", "write", "grep", "mcp__gh__create_issue", "mcp__gh__search"];
	it("plan removes writers and configured extras, keeps others, adds exit_plan_mode", () => {
		const r = toolsForPhase("plan", base, [], ["write", "edit", "mcp__gh__create_issue"]);
		assert.deepEqual(r.active, ["read", "bash", "grep", "mcp__gh__search", "exit_plan_mode"]);
		assert.deepEqual(r.removed.sort(), ["edit", "mcp__gh__create_issue", "write"]);
	});
	it("execute restores removed tools and adds request_plan_review", () => {
		const plan = toolsForPhase("plan", base, [], ["write", "edit"]);
		const exec = toolsForPhase("execute", [...plan.active, "late_mcp_tool"], plan.removed, ["write", "edit"]);
		assert.ok(exec.active.includes("write") && exec.active.includes("edit") && exec.active.includes("late_mcp_tool"));
		assert.ok(exec.active.includes("request_plan_review") && !exec.active.includes("exit_plan_mode"));
		assert.deepEqual(exec.removed, []);
	});
	it("plan twice is idempotent", () => {
		const a = toolsForPhase("plan", base, [], ["write", "edit"]);
		const b = toolsForPhase("plan", a.active, a.removed, ["write", "edit"]);
		assert.deepEqual(b.active, a.active);
		assert.deepEqual(b.removed.sort(), a.removed.sort());
	});
	it("off restores everything and drops hand-off tools", () => {
		assert.deepEqual(toolsWhenOff(["read", "exit_plan_mode"], ["write"]), ["read", "write"]);
	});
});

describe("persistence", () => {
	it("restores the last state entry on the branch and never a pending transition", () => {
		const accepted = acceptPlan(on(), "p");
		assert.ok(accepted.ok);
		const s1 = toPersisted(on(), ["write"]);
		const s2 = toPersisted(enterRun(accepted.state, { kind: "execute" }), []);
		const r = restoreFromBranch(
			[
				{ type: "custom", customType: STATE_ENTRY_TYPE, data: s1 },
				{ type: "message" },
				{ type: "custom", customType: STATE_ENTRY_TYPE, data: s2 },
				{ type: "custom", customType: STATE_ENTRY_TYPE, data: { garbage: true } },
			],
			false,
		);
		assert.ok(r.found);
		assert.equal(r.state.phase, "execute");
		assert.equal(r.state.transitionSeq, 1);
		assert.equal(r.state.pending, null);
		assert.deepEqual(r.removedTools, []);
	});
	it("falls back to defaults without entries", () => {
		const r = restoreFromBranch([], true);
		assert.equal(r.found, false);
		assert.equal(r.state.enabled, true);
		assert.equal(r.state.phase, "plan");
	});
});
