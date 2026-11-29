/**
 * Pure state machine for the plan/execute loop. No Pi imports: the adapter in index.ts
 * feeds it events and carries out the actions it returns.
 *
 * Phases:
 * - "plan"    — the planner model works read-only. `planKind` says whether the run was
 *               started by the user ("user") or by a hand-back from the executor ("review").
 * - "execute" — the executor model carries out the accepted plan.
 *
 * Which phase a run is in is decided by what started it (see `classifyRunStart`), never by an
 * in-memory flag. The only in-memory bridge is `pending`: a hand-off that was accepted during a
 * run and is dispatched once that run has settled.
 */

export type Phase = "plan" | "execute";
export type PlanKind = "user" | "review";

/** Custom message types this extension sends to start runs. */
export const HANDOFF_MESSAGE_TYPE = "plan-execute";
export const REVIEW_MESSAGE_TYPE = "plan-review";
/** Custom message type used to steer the executor towards a scheduled review. */
export const CHECKPOINT_MESSAGE_TYPE = "plan-execute-checkpoint";
/** Custom entry types (not sent to the model). */
export const STATE_ENTRY_TYPE = "plan-execute-state";
export const DONE_ENTRY_TYPE = "plan-execute-done";

export const PLAN_TOOL = "exit_plan_mode";
export const REVIEW_TOOL = "request_plan_review";
export const HANDOFF_TOOLS: ReadonlySet<string> = new Set([PLAN_TOOL, REVIEW_TOOL]);

/** Why a review turn was started. */
export type ReviewTrigger = "executor" | "scheduled" | "user";

export interface ImageAttachment {
	type: "image";
	data: string;
	mimeType: string;
}

export type PendingTransition =
	| { to: "execute"; id: number; plan: string }
	| {
			to: "review";
			id: number;
			trigger: ReviewTrigger;
			/** Executor's report, when the executor handed back itself. */
			report?: string;
			/** User text typed while the executor was working. */
			userText: string[];
			userImages: ImageAttachment[];
	  };

export interface State {
	enabled: boolean;
	phase: Phase;
	planKind: PlanKind;
	/** Id of the transition that started the current phase; 0 before the first hand-off. */
	transitionId: number;
	/** Monotonic counter used to number transitions. */
	transitionSeq: number;
	pending: PendingTransition | null;
	/** Executor tool calls finished since the current execute phase started. */
	executorToolCalls: number;
	/** Tool-call count at which the last scheduled-review steer was sent (0 = none yet). */
	lastCheckpointAt: number;
	/** User input arrived during execution; stop after the current tool batch. */
	interruptRequested: boolean;
}

export function initialState(enabled = false): State {
	return {
		enabled,
		phase: "plan",
		planKind: "user",
		transitionId: 0,
		transitionSeq: 0,
		pending: null,
		executorToolCalls: 0,
		lastCheckpointAt: 0,
		interruptRequested: false,
	};
}

// ---------------------------------------------------------------------------
// Run start
// ---------------------------------------------------------------------------

export type RunTrigger = { messageType: "user" } | { messageType: "custom"; customType: string };

export type RunStartDecision =
	| { kind: "plan"; planKind: PlanKind }
	| { kind: "execute" }
	/** A run started by something else (another extension's custom message): keep the phase. */
	| { kind: "keep" };

export function classifyRunStart(trigger: RunTrigger): RunStartDecision {
	if (trigger.messageType === "user") return { kind: "plan", planKind: "user" };
	if (trigger.customType === HANDOFF_MESSAGE_TYPE) return { kind: "execute" };
	if (trigger.customType === REVIEW_MESSAGE_TYPE) return { kind: "plan", planKind: "review" };
	return { kind: "keep" };
}

/** Apply a run-start decision once the adapter has switched model and tools successfully. */
export function enterRun(state: State, decision: RunStartDecision): State {
	const next: State = { ...state, pending: null, interruptRequested: false };
	if (decision.kind === "keep") return { ...state };
	if (decision.kind === "plan") {
		next.phase = "plan";
		next.planKind = decision.planKind;
		if (decision.planKind === "user") next.transitionId = 0;
		return next;
	}
	next.phase = "execute";
	next.executorToolCalls = 0;
	next.lastCheckpointAt = 0;
	return next;
}

// ---------------------------------------------------------------------------
// Hand-off tools
// ---------------------------------------------------------------------------

/**
 * A hand-off tool must be the only tool call in its assistant message. Returns the reason to
 * block `toolName` given the names of every tool call in the same message, or undefined.
 */
export function batchViolation(toolName: string, batch: readonly string[]): string | undefined {
	const handoffs = batch.filter((name) => HANDOFF_TOOLS.has(name));
	if (handoffs.length === 0 || batch.length <= 1) return undefined;
	const which = [...new Set(handoffs)].join(" / ");
	if (HANDOFF_TOOLS.has(toolName)) {
		const others = [...batch];
		others.splice(others.indexOf(toolName), 1);
		return `${toolName} was rejected: it must be the only tool call in its message, but this message also called ${others.join(", ")}. Nothing in this message was executed. Finish any other tool calls first, then call ${toolName} alone.`;
	}
	return `${toolName} was not executed: this message also called ${which}, which must be the only tool call in its message. Nothing in this message was executed. Make the other calls first, then call ${which} alone in a later message.`;
}

export type HandoffResult = { ok: true; state: State; id: number } | { ok: false; error: string };

export function acceptPlan(state: State, plan: string): HandoffResult {
	if (!state.enabled) return { ok: false, error: "plan-execute is off." };
	if (state.phase !== "plan") return { ok: false, error: `${PLAN_TOOL} is only available while planning.` };
	if (!plan.trim()) return { ok: false, error: `${PLAN_TOOL} needs a non-empty plan.` };
	const id = state.transitionSeq + 1;
	return { ok: true, id, state: { ...state, transitionSeq: id, pending: { to: "execute", id, plan } } };
}

export function acceptReviewRequest(state: State, report: string, scheduled: boolean): HandoffResult {
	if (!state.enabled) return { ok: false, error: "plan-execute is off." };
	if (state.phase !== "execute") return { ok: false, error: `${REVIEW_TOOL} is only available while executing.` };
	if (!report.trim()) return { ok: false, error: `${REVIEW_TOOL} needs a report.` };
	const existing = state.pending?.to === "review" ? state.pending : undefined;
	const id = existing?.id ?? state.transitionSeq + 1;
	return {
		ok: true,
		id,
		state: {
			...state,
			transitionSeq: Math.max(state.transitionSeq, id),
			pending: {
				to: "review",
				id,
				trigger: existing?.trigger === "user" ? "user" : scheduled ? "scheduled" : "executor",
				report,
				userText: existing?.userText ?? [],
				userImages: existing?.userImages ?? [],
			},
		},
	};
}

// ---------------------------------------------------------------------------
// User input while a run is streaming
// ---------------------------------------------------------------------------

export type InputDecision =
	/** Let Pi deliver the input normally (steer/follow-up into the current run). */
	| { kind: "pass" }
	/** Swallow the input; it will start a review turn after the current tool batch. */
	| { kind: "intercept"; abortAfterBatch: boolean };

export function onUserInputWhileStreaming(
	state: State,
	text: string,
	images: readonly ImageAttachment[],
): { state: State; decision: InputDecision } {
	if (!state.enabled) return { state, decision: { kind: "pass" } };
	if (state.phase === "plan") {
		// P1: the user's message belongs to the planner. If the planner already handed off in
		// this run, drop that hand-off: the planner answers the new message first.
		return { state: { ...state, pending: null }, decision: { kind: "pass" } };
	}
	const existing = state.pending?.to === "review" ? state.pending : undefined;
	const id = existing?.id ?? state.transitionSeq + 1;
	const pending: PendingTransition = {
		to: "review",
		id,
		trigger: "user",
		report: existing?.report,
		userText: [...(existing?.userText ?? []), text],
		userImages: [...(existing?.userImages ?? []), ...images],
	};
	return {
		state: {
			...state,
			transitionSeq: Math.max(state.transitionSeq, id),
			pending,
			interruptRequested: true,
		},
		decision: { kind: "intercept", abortAfterBatch: existing === undefined },
	};
}

// ---------------------------------------------------------------------------
// Scheduled review
// ---------------------------------------------------------------------------

/** Count one finished executor tool call; returns whether to steer towards a review now. */
export function countExecutorToolCall(
	state: State,
	toolName: string,
	reviewEvery: number,
): { state: State; steer: boolean } {
	if (!state.enabled || state.phase !== "execute" || HANDOFF_TOOLS.has(toolName)) return { state, steer: false };
	const executorToolCalls = state.executorToolCalls + 1;
	let steer = false;
	let lastCheckpointAt = state.lastCheckpointAt;
	if (
		reviewEvery > 0 &&
		state.pending === null &&
		!state.interruptRequested &&
		executorToolCalls - lastCheckpointAt >= reviewEvery
	) {
		steer = true;
		lastCheckpointAt = executorToolCalls;
	}
	return { state: { ...state, executorToolCalls, lastCheckpointAt }, steer };
}

// ---------------------------------------------------------------------------
// Settle
// ---------------------------------------------------------------------------

export type SettleAction =
	| { kind: "dispatch"; transition: PendingTransition }
	| { kind: "done"; reason: "completed" | "aborted" }
	| { kind: "idle" };

/**
 * Decide what happens when a run has settled. The pending transition is not cleared here.
 *
 * An aborted run dispatches only when the abort was ours (user input during execution, which
 * sets `interruptRequested`). Any other abort (Esc, a host's stop button) means the user wants
 * to stop, so a hand-off accepted earlier in that run is dropped.
 */
export function onSettled(state: State, aborted: boolean): SettleAction {
	if (!state.enabled) return { kind: "idle" };
	if (state.pending && (!aborted || state.interruptRequested)) return { kind: "dispatch", transition: state.pending };
	return { kind: "done", reason: aborted ? "aborted" : "completed" };
}

/** The dispatch could not happen (model switch failed): drop the transition, stay in phase. */
export function dropPending(state: State): State {
	return { ...state, pending: null, interruptRequested: false };
}

/** Called right before the hand-off message is sent; records the id the next run carries. */
export function beginTransition(state: State, transition: PendingTransition): State {
	return { ...state, transitionId: transition.id, interruptRequested: false };
}

export function targetPhase(transition: PendingTransition): Phase {
	return transition.to === "execute" ? "execute" : "plan";
}

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

/** The part of the state that is persisted in session entries. */
export interface PersistedState {
	version: 1;
	enabled: boolean;
	phase: Phase;
	planKind: PlanKind;
	transitionId: number;
	transitionSeq: number;
	/** Tools this extension removed while planning, restored when executing or turned off. */
	removedTools: string[];
}

export function toPersisted(state: State, removedTools: readonly string[]): PersistedState {
	return {
		version: 1,
		enabled: state.enabled,
		phase: state.phase,
		planKind: state.planKind,
		transitionId: state.transitionId,
		transitionSeq: state.transitionSeq,
		removedTools: [...removedTools],
	};
}

/**
 * Rebuild state from the entries of the active branch (oldest first). The last state entry
 * wins. A pending transition is never restored: it only lives between a hand-off and the
 * settle of the same run.
 */
export function restoreFromBranch(
	entries: readonly { type: string; customType?: string; data?: unknown }[],
	defaultEnabled: boolean,
): { state: State; removedTools: string[]; found: boolean } {
	let last: PersistedState | undefined;
	for (const entry of entries) {
		if (entry.type === "custom" && entry.customType === STATE_ENTRY_TYPE && isPersisted(entry.data)) {
			last = entry.data;
		}
	}
	if (!last) return { state: initialState(defaultEnabled), removedTools: [], found: false };
	return {
		state: {
			...initialState(last.enabled),
			phase: last.phase,
			planKind: last.planKind,
			transitionId: last.transitionId,
			transitionSeq: last.transitionSeq,
		},
		removedTools: [...last.removedTools],
		found: true,
	};
}

function isPersisted(value: unknown): value is PersistedState {
	if (!value || typeof value !== "object") return false;
	const v = value as Partial<PersistedState>;
	return (
		v.version === 1 &&
		typeof v.enabled === "boolean" &&
		(v.phase === "plan" || v.phase === "execute") &&
		(v.planKind === "user" || v.planKind === "review") &&
		typeof v.transitionId === "number" &&
		typeof v.transitionSeq === "number" &&
		Array.isArray(v.removedTools)
	);
}

// ---------------------------------------------------------------------------
// Tool loadout
// ---------------------------------------------------------------------------

/**
 * Compute the active tool list for a phase from the current one. Only tools this extension
 * manages are touched, so MCP and other extension tools stay as they are unless listed in
 * `planDisabled`.
 */
export function toolsForPhase(
	phase: Phase,
	active: readonly string[],
	removed: readonly string[],
	planDisabled: readonly string[],
): { active: string[]; removed: string[] } {
	const disabled = new Set(planDisabled);
	if (phase === "plan") {
		const nowRemoved = new Set(removed);
		const out: string[] = [];
		for (const name of active) {
			if (name === REVIEW_TOOL || name === PLAN_TOOL) continue;
			if (disabled.has(name)) {
				nowRemoved.add(name);
				continue;
			}
			out.push(name);
		}
		out.push(PLAN_TOOL);
		return { active: unique(out), removed: [...nowRemoved] };
	}
	const out = active.filter((name) => name !== PLAN_TOOL && name !== REVIEW_TOOL);
	out.push(...removed, REVIEW_TOOL);
	return { active: unique(out), removed: [] };
}

/** Tool list when the extension is turned off: restore removed tools, drop ours. */
export function toolsWhenOff(active: readonly string[], removed: readonly string[]): string[] {
	return unique([...active.filter((name) => !HANDOFF_TOOLS.has(name)), ...removed]);
}

function unique(names: string[]): string[] {
	return [...new Set(names)];
}
