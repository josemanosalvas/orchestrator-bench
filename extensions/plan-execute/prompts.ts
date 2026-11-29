/**
 * Prompt text. The two role sections live as Markdown files next to this module so they can
 * be read and reviewed on their own; the short hand-off messages are built here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { ImageAttachment, ReviewTrigger } from "./state.ts";

/** Tag of the system-prompt section this extension owns. */
export const PROMPT_SECTION = "plan_execute_protocol";

function load(name: string): string {
	return readFileSync(fileURLToPath(new URL(`./prompts/${name}`, import.meta.url)), "utf8").trim();
}

let cache: { planner: string; executor: string } | undefined;

export function rolePrompts(): { planner: string; executor: string } {
	cache ??= { planner: load("planner.md"), executor: load("executor.md") };
	return cache;
}

export function handoffMessage(plan: string): string {
	return [
		"[plan handoff]",
		"The planner accepted this plan and handed control to you, the executor. Carry it out as described in your instructions.",
		"",
		"<plan>",
		plan.trim(),
		"</plan>",
	].join("\n");
}

export interface ReviewMessageInput {
	trigger: ReviewTrigger;
	report?: string;
	userText: readonly string[];
	userImages: readonly ImageAttachment[];
}

export function reviewMessage(input: ReviewMessageInput): string {
	const lines = ["[plan review]"];
	if (input.trigger === "user") {
		lines.push(
			"The user wrote while the executor was working. Execution was stopped after the tool calls in progress finished, so the work may be only partly done. Review the conversation and the workspace, then respond to the user's message.",
		);
	} else if (input.trigger === "scheduled") {
		lines.push("Scheduled review: the executor reached its tool-call budget and handed back with a progress report.");
	} else {
		lines.push("The executor handed back with this report.");
	}
	if (input.report?.trim()) {
		lines.push("", "<executor_report>", input.report.trim(), "</executor_report>");
	}
	if (input.userText.length > 0) {
		lines.push("", "<user_message>", input.userText.join("\n\n").trim(), "</user_message>");
	}
	if (input.userImages.length > 0) {
		lines.push(`(${input.userImages.length} image(s) from the user are attached.)`);
	}
	return lines.join("\n");
}

export const CHECKPOINT_TEXT =
	"[checkpoint] Scheduled review: finish the step you are on, then call request_plan_review with a progress report (done, observed, left, decision needed). Do not start a new step first.";
