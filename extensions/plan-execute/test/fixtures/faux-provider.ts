/**
 * Test-only Pi extension: registers a scripted "faux" provider with two models,
 * `faux/planner-model` and `faux/executor-model`, so the real `pi` CLI can run the
 * plan-execute loop with no network and no credentials.
 *
 * The script is a JSON file named by PI_PLAN_EXECUTE_FAUX_SCRIPT: an array of steps, consumed
 * one per model request, each `{ "expectModel"?: string, "text"?: string,
 * "toolCalls"?: [{ "name": string, "arguments": object }] }`. A request that does not match
 * `expectModel`, or that arrives after the script is used up, gets an error response.
 *
 *   pi -e extensions/plan-execute/test/fixtures/faux-provider.ts --model faux/executor-model ...
 */
import { readFileSync } from "node:fs";
import { type AssistantMessage, fauxAssistantMessage, fauxProvider, type JsonObject } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

interface ScriptStep {
	expectModel?: string;
	text?: string;
	toolCalls?: Array<{ name: string; arguments: JsonObject }>;
}

export default function fauxProviderFixture(pi: ExtensionAPI): void {
	const path = process.env.PI_PLAN_EXECUTE_FAUX_SCRIPT;
	const steps: ScriptStep[] = path ? (JSON.parse(readFileSync(path, "utf8")) as ScriptStep[]) : [];
	let index = 0;
	const faux = fauxProvider({
		provider: "faux",
		models: [
			{ id: "planner-model", name: "Planner (faux)", reasoning: true },
			{ id: "executor-model", name: "Executor (faux)", reasoning: true },
		],
		tokensPerSecond: 0,
	});
	const respond = (modelId: string): AssistantMessage => {
		const step = steps[index++];
		if (!step) return fauxAssistantMessage("faux script exhausted", { stopReason: "error", errorMessage: "faux script exhausted" });
		if (step.expectModel && step.expectModel !== modelId) {
			const msg = `faux step ${index} expected ${step.expectModel} but got ${modelId}`;
			return fauxAssistantMessage(msg, { stopReason: "error", errorMessage: msg });
		}
		const blocks = [
			...(step.text ? [{ type: "text" as const, text: step.text }] : []),
			...(step.toolCalls ?? []).map((call, i) => ({
				type: "toolCall" as const,
				id: `faux_${index}_${i}`,
				name: call.name,
				arguments: call.arguments,
			})),
		];
		const message = fauxAssistantMessage(blocks.length > 0 ? blocks : "");
		return { ...message, stopReason: step.toolCalls?.length ? "toolUse" : "stop" };
	};
	faux.setResponses(Array.from({ length: Math.max(steps.length, 1) + 1 }, () => (_c, _o, _s, model) => respond(model.id)));
	pi.registerProvider(faux.provider);
}
