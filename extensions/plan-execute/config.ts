/**
 * Configuration: a JSON file in Pi's agent directory, overridable by environment variables
 * and CLI flags. No model ids live in source; they come from the user's configuration.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export interface RoleConfig {
	provider: string;
	model: string;
	thinking?: ThinkingLevel;
}

export type BashGuardMode = "allowlist" | "off";

export interface PlanExecuteConfig {
	enabled: boolean;
	planner?: RoleConfig;
	executor?: RoleConfig;
	bashGuard: BashGuardMode;
	/** Extra command prefixes the planner may run (project build/test/query commands). */
	observeCommands: string[];
	/** Extra tools to disable while planning, on top of the built-in `write` and `edit`. */
	planDisabledTools: string[];
	/** Steer the executor to hand back after this many tool calls; 0 disables. */
	reviewEveryToolCalls: number;
	/** JSONL telemetry file; unset disables telemetry. */
	telemetryPath?: string;
}

export const CONFIG_FILE_NAME = "plan-execute.json";
export const ALWAYS_PLAN_DISABLED = ["write", "edit"] as const;

export const ENV = {
	config: "PI_PLAN_EXECUTE_CONFIG",
	enabled: "PI_PLAN_EXECUTE_ENABLED",
	planner: "PI_PLAN_EXECUTE_PLANNER",
	executor: "PI_PLAN_EXECUTE_EXECUTOR",
	bashGuard: "PI_PLAN_EXECUTE_BASH_GUARD",
	reviewEvery: "PI_PLAN_EXECUTE_REVIEW_EVERY",
	telemetry: "PI_PLAN_EXECUTE_TELEMETRY",
} as const;

export const FLAGS = {
	config: "plan-execute-config",
	telemetry: "plan-execute-telemetry",
} as const;

export function defaultConfig(): PlanExecuteConfig {
	return {
		enabled: true,
		bashGuard: "allowlist",
		observeCommands: [],
		planDisabledTools: [],
		reviewEveryToolCalls: 0,
	};
}

export interface LoadConfigInput {
	agentDir: string;
	env: Record<string, string | undefined>;
	flags?: { config?: string; telemetry?: string };
	readFile?: (path: string) => string | undefined;
}

export interface LoadedConfig {
	config: PlanExecuteConfig;
	/** File that was read, if any. */
	source?: string;
	errors: string[];
}

function defaultReadFile(path: string): string | undefined {
	return existsSync(path) ? readFileSync(path, "utf8") : undefined;
}

export function loadConfig(input: LoadConfigInput): LoadedConfig {
	const errors: string[] = [];
	const readFile = input.readFile ?? defaultReadFile;
	const explicit = input.flags?.config || input.env[ENV.config];
	const path = explicit || join(input.agentDir, CONFIG_FILE_NAME);
	let config = defaultConfig();
	let source: string | undefined;

	let raw: string | undefined;
	try {
		raw = readFile(path);
	} catch (error) {
		errors.push(`Cannot read ${path}: ${(error as Error).message}`);
	}
	if (raw === undefined && explicit) errors.push(`Config file not found: ${path}`);
	if (raw !== undefined) {
		source = path;
		try {
			config = mergeFileConfig(config, JSON.parse(raw), errors);
		} catch (error) {
			errors.push(`Invalid JSON in ${path}: ${(error as Error).message}`);
		}
	}

	config = applyEnv(config, input.env, errors);
	const telemetry = input.flags?.telemetry;
	if (telemetry) config.telemetryPath = telemetry;
	return { config, source, errors };
}

function mergeFileConfig(base: PlanExecuteConfig, value: unknown, errors: string[]): PlanExecuteConfig {
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		errors.push("Config must be a JSON object.");
		return base;
	}
	const v = value as Record<string, unknown>;
	const out: PlanExecuteConfig = { ...base };
	if (v.enabled !== undefined) {
		if (typeof v.enabled === "boolean") out.enabled = v.enabled;
		else errors.push("`enabled` must be a boolean.");
	}
	for (const role of ["planner", "executor"] as const) {
		if (v[role] === undefined) continue;
		const parsed = parseRole(v[role], role, errors);
		if (parsed) out[role] = parsed;
	}
	if (v.bashGuard !== undefined) {
		if (v.bashGuard === "allowlist" || v.bashGuard === "off") out.bashGuard = v.bashGuard;
		else errors.push('`bashGuard` must be "allowlist" or "off".');
	}
	for (const key of ["observeCommands", "planDisabledTools"] as const) {
		if (v[key] === undefined) continue;
		if (Array.isArray(v[key]) && (v[key] as unknown[]).every((s) => typeof s === "string")) {
			out[key] = [...(v[key] as string[])];
		} else errors.push(`\`${key}\` must be an array of strings.`);
	}
	if (v.reviewEveryToolCalls !== undefined) {
		const n = v.reviewEveryToolCalls;
		if (typeof n === "number" && Number.isInteger(n) && n >= 0) out.reviewEveryToolCalls = n;
		else errors.push("`reviewEveryToolCalls` must be a non-negative integer.");
	}
	if (v.telemetryPath !== undefined) {
		if (typeof v.telemetryPath === "string") out.telemetryPath = v.telemetryPath || undefined;
		else errors.push("`telemetryPath` must be a string.");
	}
	return out;
}

function parseRole(value: unknown, role: string, errors: string[]): RoleConfig | undefined {
	if (!value || typeof value !== "object") {
		errors.push(`\`${role}\` must be an object with provider and model.`);
		return undefined;
	}
	const v = value as Record<string, unknown>;
	if (typeof v.provider !== "string" || !v.provider || typeof v.model !== "string" || !v.model) {
		errors.push(`\`${role}\` needs non-empty string \`provider\` and \`model\`.`);
		return undefined;
	}
	const out: RoleConfig = { provider: v.provider, model: v.model };
	if (v.thinking !== undefined) {
		if (isThinkingLevel(v.thinking)) out.thinking = v.thinking;
		else errors.push(`\`${role}.thinking\` must be one of ${THINKING_LEVELS.join(", ")}.`);
	}
	return out;
}

export function isThinkingLevel(value: unknown): value is ThinkingLevel {
	return typeof value === "string" && (THINKING_LEVELS as readonly string[]).includes(value);
}

/** Parse `provider/model[:thinking]`. The model id may itself contain `/` or `:`. */
export function parseModelRef(ref: string): RoleConfig | undefined {
	const trimmed = ref.trim();
	const slash = trimmed.indexOf("/");
	if (slash <= 0 || slash === trimmed.length - 1) return undefined;
	const provider = trimmed.slice(0, slash);
	let model = trimmed.slice(slash + 1);
	let thinking: ThinkingLevel | undefined;
	const colon = model.lastIndexOf(":");
	if (colon > 0 && isThinkingLevel(model.slice(colon + 1))) {
		thinking = model.slice(colon + 1) as ThinkingLevel;
		model = model.slice(0, colon);
	}
	return thinking ? { provider, model, thinking } : { provider, model };
}

function applyEnv(base: PlanExecuteConfig, env: Record<string, string | undefined>, errors: string[]): PlanExecuteConfig {
	const out: PlanExecuteConfig = { ...base };
	const enabled = env[ENV.enabled];
	if (enabled !== undefined && enabled !== "") {
		if (/^(1|true|on|yes)$/i.test(enabled)) out.enabled = true;
		else if (/^(0|false|off|no)$/i.test(enabled)) out.enabled = false;
		else errors.push(`${ENV.enabled} must be 1/0, true/false, on/off.`);
	}
	for (const [role, key] of [
		["planner", ENV.planner],
		["executor", ENV.executor],
	] as const) {
		const ref = env[key];
		if (!ref) continue;
		const parsed = parseModelRef(ref);
		if (parsed) out[role] = parsed;
		else errors.push(`${key} must look like provider/model or provider/model:thinking.`);
	}
	const guard = env[ENV.bashGuard];
	if (guard) {
		if (guard === "allowlist" || guard === "off") out.bashGuard = guard;
		else errors.push(`${ENV.bashGuard} must be "allowlist" or "off".`);
	}
	const every = env[ENV.reviewEvery];
	if (every) {
		const n = Number(every);
		if (Number.isInteger(n) && n >= 0) out.reviewEveryToolCalls = n;
		else errors.push(`${ENV.reviewEvery} must be a non-negative integer.`);
	}
	const telemetry = env[ENV.telemetry];
	if (telemetry) out.telemetryPath = telemetry;
	return out;
}

/** Tools to remove while planning: the built-in writers plus the configured extras. */
export function planDisabledTools(config: PlanExecuteConfig): string[] {
	return [...new Set([...ALWAYS_PLAN_DISABLED, ...config.planDisabledTools])];
}
