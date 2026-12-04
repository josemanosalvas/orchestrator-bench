/**
 * The reference content of docs/pi-extension.md and README.md, pinned to the code. A doc may be
 * silent but not wrong: a missing file, section or table skips its test; one that is present
 * must be complete and correct.
 */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, type TestContext } from "node:test";
import {
	BASH_GUARD_MODES,
	CONFIG_FILE_NAME,
	DEFAULT_OBSERVE_COMMANDS,
	defaultConfig,
	ENV,
	FLAGS,
	loadConfig,
	type PlanExecuteConfig,
	THINKING_LEVELS,
} from "../config.ts";
import { BASIC_PROGRAMS, checkPlanCommand, GIT_DENIED_LONG, GIT_EXACT_OPTIONS, GIT_LIST_FORMS, GIT_READ_ONLY, OBSERVE_FLAGS } from "../guard.ts";
import planExecute from "../index.ts";
import { CHECKPOINT_HEADER, HANDOFF_HEADER, REVIEW_HEADER } from "../prompts.ts";
import type { PromptUse, TelemetryRecord, UsageRecord } from "../telemetry.ts";
import { between, codeSpans, fencedBlocks, readRepoFile, repo, section, tableWithHeader } from "./markdown.ts";

const DOC_PATH = "docs/pi-extension.md";
const README_PATH = "README.md";
const DOC = readRepoFile(DOC_PATH);
const README = readRepoFile(README_PATH);
const DOCS: [string, string | undefined][] = [
	[DOC_PATH, DOC],
	[README_PATH, README],
];

/** Every key of `PlanExecuteConfig`; `satisfies` makes the compiler reject a missing or extra key. */
const CONFIG_KEYS = Object.keys({
	enabled: true,
	planner: true,
	executor: true,
	bashGuard: true,
	observeCommands: true,
	planDisabledTools: true,
	planSearchTools: true,
	reviewEveryToolCalls: true,
	telemetryPath: true,
	plannerPromptPath: true,
	executorPromptPath: true,
} satisfies Record<keyof PlanExecuteConfig, true>) as (keyof PlanExecuteConfig)[];

/** A value per config key that differs from its default, as an environment variable would give it. */
const ENV_SAMPLE: Record<keyof PlanExecuteConfig, string | undefined> = {
	enabled: "0",
	planner: "p/m",
	executor: "p/m",
	bashGuard: "off",
	observeCommands: undefined,
	planDisabledTools: undefined,
	planSearchTools: "0",
	reviewEveryToolCalls: "3",
	telemetryPath: "/sample/telemetry.jsonl",
	plannerPromptPath: "/sample/planner.md",
	executorPromptPath: "/sample/executor.md",
};

type RecordType = TelemetryRecord["type"];
type FieldsOf<T extends RecordType> = Exclude<keyof Extract<TelemetryRecord, { type: T }>, "type">;
const fields = <T extends RecordType>(f: Record<FieldsOf<T>, true>) => Object.keys(f);
/** Every telemetry record type with its fields; `satisfies` makes the compiler reject a missing or extra one. */
const TELEMETRY_FIELDS = {
	assistant_message: fields<"assistant_message">({
		enabled: true,
		phase: true,
		planKind: true,
		transitionId: true,
		provider: true,
		model: true,
		thinking: true,
		stopReason: true,
		usage: true,
		cost: true,
		messageTimestamp: true,
	}),
	transition: fields<"transition">({ transitionId: true, from: true, to: true, trigger: true, provider: true, model: true }),
	transition_failed: fields<"transition_failed">({ transitionId: true, to: true, error: true }),
	checkpoint_steer: fields<"checkpoint_steer">({ transitionId: true, executorToolCalls: true }),
	plan_fingerprint: fields<"plan_fingerprint">({ transitionId: true, planKind: true, at: true, hash: true, statusLines: true, changed: true }),
	bash_blocked: fields<"bash_blocked">({ phase: true, command: true }),
	session_config: fields<"session_config">({ enabled: true, bashGuard: true, plannerPrompt: true, executorPrompt: true }),
	workflow_done: fields<"workflow_done">({ enabled: true, reason: true, phase: true, transitionId: true }),
} satisfies Record<RecordType, string[]>;
const NESTED_FIELDS = new Set([
	...Object.keys({ input: true, output: true, cacheRead: true, cacheWrite: true, totalTokens: true, reasoning: true } satisfies Record<keyof UsageRecord, true>),
	...Object.keys({ custom: true, hash: true } satisfies Record<keyof PromptUse, true>),
]);

/** Skip the test (visibly) when the doc part it checks is absent. */
function present<T>(t: TestContext, value: T | undefined, what: string): value is T {
	if (value === undefined) t.skip(`${what} is absent; nothing to check`);
	return value !== undefined;
}

const sorted = (xs: Iterable<string>) => [...xs].sort();
const firstSpan = (cell: string | undefined) => codeSpans(cell ?? "")[0];
/** Remove parenthesised asides (values, explanations), innermost first. */
function withoutParens(text: string): string {
	let out = text;
	for (let prev = ""; prev !== out; ) {
		prev = out;
		out = out.replace(/\([^()]*\)/g, "");
	}
	return out;
}
const configSection = () => section(DOC, "Configure");
const guardSection = () => section(DOC, "The plan-phase bash guard");
/** A readFile for loadConfig: the given files, and any prompt file (`.md`) reads as "x". */
const quietRead = (files: Record<string, string>) => (path: string) => files[path] ?? (path.endsWith(".md") ? "x" : undefined);

/** Register the extension against a stub Pi and record what it registers. */
function registrations() {
	const tools: { name: string; parameters: { properties: Record<string, unknown> } }[] = [];
	const commands: { name: string; completions: string[] }[] = [];
	const flags: string[] = [];
	const stub = new Proxy(
		{
			registerTool: (tool: (typeof tools)[number]) => tools.push(tool),
			registerFlag: (name: string) => flags.push(name),
			registerCommand: (name: string, options: { getArgumentCompletions: (p: string) => { value: string }[] }) =>
				commands.push({ name, completions: options.getArgumentCompletions("").map((c) => c.value) }),
		},
		{ get: (target, key) => (target as Record<string | symbol, unknown>)[key] ?? (() => undefined) },
	);
	const agentDir = mkdtempSync(join(tmpdir(), "plan-execute-docs-"));
	const saved = process.env.PI_CODING_AGENT_DIR;
	process.env.PI_CODING_AGENT_DIR = agentDir;
	try {
		planExecute(stub as unknown as Parameters<typeof planExecute>[0]);
	} finally {
		if (saved === undefined) delete process.env.PI_CODING_AGENT_DIR;
		else process.env.PI_CODING_AGENT_DIR = saved;
		rmSync(agentDir, { recursive: true, force: true });
	}
	return { tools, commands, flags };
}

describe("docs: configuration reference", () => {
	it("the key table lists every config key once, with the default defaultConfig() has", (t) => {
		const table = tableWithHeader(configSection(), "Key", "Default");
		if (!present(t, table, `${DOC_PATH} "Configure" key table`)) return;
		const defaults = defaultConfig() as unknown as Record<string, unknown>;
		const listed: string[] = [];
		for (const [keys = "", def = ""] of table.rows) {
			const spans = codeSpans(def);
			for (const key of codeSpans(keys)) {
				listed.push(key);
				if (!(key in defaults)) {
					assert.equal(spans.length, 0, `${key} has no default in defaultConfig(), but the table gives ${def}`);
					continue;
				}
				const value = defaults[key];
				if (spans.length === 1 && def === `\`${spans[0]}\``) {
					let documented: unknown = spans[0];
					try {
						documented = JSON.parse(spans[0] as string);
					} catch {}
					assert.deepEqual(documented, value, `default of ${key}: the table says ${def}`);
				} else {
					assert.ok(Array.isArray(value), `default of ${key} is ${JSON.stringify(value)}; the table describes it as "${def}"`);
				}
			}
		}
		assert.deepEqual(sorted(listed), sorted(CONFIG_KEYS), "keys in the table vs PlanExecuteConfig");
	});

	it("the thinking levels listed for planner/executor are THINKING_LEVELS, in order", (t) => {
		const table = tableWithHeader(configSection(), "Key", "Default");
		const row = table?.rows.find((r) => codeSpans(r[0] ?? "").includes("planner"));
		const levels = row && between(row.join(" "), "`thinking`", /\.(\s|$)/);
		if (!present(t, levels, `${DOC_PATH} planner row's thinking levels`)) return;
		assert.deepEqual(codeSpans(levels), [...THINKING_LEVELS]);
	});

	it("the bashGuard row explains every mode in BASH_GUARD_MODES and no other", (t) => {
		const table = tableWithHeader(configSection(), "Key", "Default");
		const row = table?.rows.find((r) => firstSpan(r[0]) === "bashGuard");
		if (!present(t, row, `${DOC_PATH} bashGuard row`)) return;
		const explained = [...(row[2] ?? "").matchAll(/`([^`]+)`:/g)].map((m) => m[1] as string);
		assert.deepEqual(sorted(explained), sorted(BASH_GUARD_MODES));
	});

	it("the default observeCommands sentence expands to DEFAULT_OBSERVE_COMMANDS", (t) => {
		const sentence = between(configSection(), "The default `observeCommands` are", /\(the full list|\n\n/);
		if (!present(t, sentence, `${DOC_PATH} default observeCommands sentence`)) return;
		const expanded = codeSpans(sentence).flatMap((span) => {
			const words = span.split(" ");
			const last = words.pop() as string;
			return last.split("|").map((alt) => [...words, alt].join(" "));
		});
		assert.deepEqual(sorted(expanded), sorted(DEFAULT_OBSERVE_COMMANDS));
	});

	it("each environment variable row names the config key that variable really sets", (t) => {
		const table = tableWithHeader(configSection(), "Environment variable", "Overrides");
		if (!present(t, table, `${DOC_PATH} environment variable table`)) return;
		assert.deepEqual(sorted(table.rows.map((r) => firstSpan(r[0]) ?? "")), sorted(Object.values(ENV)), "variables in the table vs ENV");
		for (const [name = "", overrides = ""] of table.rows) {
			const variable = firstSpan(name) as string;
			const set = CONFIG_KEYS.filter((key) => {
				const sample = ENV_SAMPLE[key];
				if (sample === undefined) return false;
				const loaded = loadConfig({ agentDir: "/none", env: { [variable]: sample }, readFile: quietRead({}) });
				return JSON.stringify(loaded.config[key]) !== JSON.stringify(defaultConfig()[key]);
			});
			assert.deepEqual(set, codeSpans(withoutParens(overrides)).slice(0, 1), `${variable}: the table says it overrides "${overrides}"`);
			// Values listed in parentheses, such as `1`/`0`, must be accepted.
			for (const aside of overrides.match(/\([^()]*\)/g) ?? []) {
				for (const value of codeSpans(aside)) {
					const { errors } = loadConfig({ agentDir: "/none", env: { [variable]: value }, readFile: quietRead({}) });
					assert.deepEqual(errors, [], `${variable}=${value} is documented as accepted`);
				}
			}
		}
	});

	it("each CLI flag row names a flag in FLAGS and the config key it really sets", (t) => {
		const table = tableWithHeader(configSection(), "Flag", "Overrides");
		if (!present(t, table, `${DOC_PATH} CLI flag table`)) return;
		const documented = new Map(table.rows.map(([flag = "", overrides = ""]) => [(firstSpan(flag) ?? "").split(" ")[0] as string, overrides]));
		assert.deepEqual(sorted(documented.keys()), sorted(Object.values(FLAGS).map((f) => `--${f}`)), "flags in the table vs FLAGS");
		for (const [option, flag] of Object.entries(FLAGS)) {
			const loaded = loadConfig({ agentDir: "/none", env: {}, flags: { [option]: "/sample/x" }, readFile: quietRead({}) });
			const set = CONFIG_KEYS.filter((key) => JSON.stringify(loaded.config[key]) !== JSON.stringify(defaultConfig()[key]));
			assert.deepEqual(set, codeSpans(documented.get(`--${flag}`) ?? "").slice(0, 1), `--${flag}`);
		}
	});

	for (const [path, text] of DOCS) {
		it(`${path}: every JSON config example uses real keys and loads without errors`, (t) => {
			const blocks = fencedBlocks(text, "json");
			if (!present(t, blocks.length ? blocks : undefined, `${path} JSON examples`)) return;
			for (const block of blocks) {
				const parsed = JSON.parse(block) as Record<string, unknown>;
				for (const key of Object.keys(parsed)) assert.ok((CONFIG_KEYS as string[]).includes(key), `${path}: unknown config key ${key}`);
				const { errors } = loadConfig({ agentDir: "/agent", env: {}, readFile: quietRead({ [`/agent/${CONFIG_FILE_NAME}`]: block }) });
				assert.deepEqual(errors, [], `${path}: example config\n${block}`);
			}
		});

		it(`${path}: the config file it names is <agent dir>/${CONFIG_FILE_NAME}`, (t) => {
			const where = path === DOC_PATH ? configSection() : section(text, "Pi extension");
			const named = codeSpans(where ?? "").filter((s) => /agent(-dir>)?\/[\w.-]+\.json$/.test(s));
			if (!present(t, named.length ? named : undefined, `${path} config file name`)) return;
			for (const span of named) assert.equal(span.split("/").pop(), CONFIG_FILE_NAME, span);
		});
	}
});

describe("docs: telemetry reference", () => {
	it("the record table lists every TelemetryRecord type, and only real fields", (t) => {
		const table = tableWithHeader(section(DOC, "Telemetry and the workflow-done marker"), "`type`");
		if (!present(t, table, `${DOC_PATH} telemetry table`)) return;
		assert.deepEqual(sorted(table.rows.map((r) => firstSpan(r[0]) ?? "")), sorted(Object.keys(TELEMETRY_FIELDS)), "record types");
		for (const row of table.rows) {
			const type = firstSpan(row[0]) as RecordType;
			const text = withoutParens(row[row.length - 1] ?? "");
			const nested = [...text.matchAll(/\{([^}]*)\}/g)].flatMap((m) => codeSpans(m[1] as string));
			const top = codeSpans(text.replace(/\{[^}]*\}/g, ""));
			for (const field of top) assert.ok(TELEMETRY_FIELDS[type].includes(field), `${type}: \`${field}\` is not a field of that record`);
			for (const field of nested) assert.ok(NESTED_FIELDS.has(field), `${type}: \`${field}\` is not a usage or prompt field`);
		}
	});
});

describe("docs: bash guard reference", () => {
	it("the basic programs list is BASIC_PROGRAMS, and the ones left out on purpose are not in it", (t) => {
		const bullet = between(guardSection(), "**Basic programs**", "\n- **");
		const list = between(bullet, ":", /`\.\s/);
		if (!present(t, list, `${DOC_PATH} basic programs list`)) return;
		assert.deepEqual(sorted(codeSpans(`${list}\``)), sorted(BASIC_PROGRAMS));
		const leftOut = codeSpans(between(bullet, "Left out on purpose:", /\.\s*$/) ?? "").filter((s) => /^[a-z[]+$/.test(s));
		for (const program of leftOut) assert.ok(!BASIC_PROGRAMS.includes(program), `${program} is documented as left out`);
	});

	it("the harmless one-liners it says are refused are refused", (t) => {
		const examples = between(guardSection(), "**some harmless shell one-liners are refused**", ")");
		if (!present(t, examples, `${DOC_PATH} refused one-liners`)) return;
		for (const command of codeSpans(examples)) {
			const verdict = checkPlanCommand(command, { mode: "allowlist", observe: DEFAULT_OBSERVE_COMMANDS });
			assert.equal(verdict.allowed, false, command);
		}
	});

	it("the git lists are GIT_READ_ONLY, GIT_LIST_FORMS, GIT_DENIED_LONG and GIT_EXACT_OPTIONS", (t) => {
		const git = between(guardSection(), "- **git**", "\n- **");
		if (!present(t, git, `${DOC_PATH} git rules`)) return;
		const readOnly = between(git, "with any options except the denied ones below:", ";\n");
		if (readOnly !== undefined) assert.deepEqual(sorted(codeSpans(readOnly)), sorted(GIT_READ_ONLY), "read-only subcommands");
		const listing = between(git, "in listing forms only:", "\n  - ");
		if (listing !== undefined) {
			const subs = new Set(codeSpans(listing).filter((s) => !s.startsWith("-") && !s.startsWith("git ")).map((s) => s.split(" ")[0] as string));
			assert.deepEqual(sorted(subs), sorted(GIT_LIST_FORMS), "listing-form subcommands");
		}
		const denied = between(git, "denied in every subcommand:", "and every prefix of them");
		if (denied !== undefined) {
			assert.deepEqual(sorted(codeSpans(withoutParens(denied)).map((s) => s.replace(/^--/, ""))), sorted(GIT_DENIED_LONG), "denied long options");
		}
		const exact = between(git, "except the real options", /\.\s/);
		if (exact !== undefined) assert.deepEqual(sorted(codeSpans(exact).map((s) => s.replace(/^--/, ""))), sorted(GIT_EXACT_OPTIONS), "exact options");
		const refused = between(git, "not allowed at all, among others:", /\.\s*(\n|$)/);
		for (const sub of codeSpans(withoutParens(refused ?? ""))) {
			assert.equal(checkPlanCommand(`git ${sub}`, { mode: "allowlist", observe: [] }).allowed, false, `git ${sub}`);
		}
		const globals = between(git, "any of the global options", "in any order");
		for (const option of codeSpans(globals ?? "")) {
			const command = `git ${option.replace("<dir>", ".")} status`;
			assert.equal(checkPlanCommand(command, { mode: "allowlist", observe: [] }).allowed, true, command);
		}
		const otherGlobals = between(git, "Any\n  other global option (", ")") ?? between(git, "other global option (", ")");
		for (const option of codeSpans(otherGlobals ?? "").filter((s) => s.startsWith("-"))) {
			assert.equal(checkPlanCommand(`git ${option} status`, { mode: "allowlist", observe: [] }).allowed, false, `git ${option}`);
		}
	});

	it("the observe flag table is OBSERVE_FLAGS", (t) => {
		const table = tableWithHeader(section(DOC, "Observe commands"), "Flag", "Programs");
		if (!present(t, table, `${DOC_PATH} observe flag table`)) return;
		const documented = new Map<string, Set<string> | "any">();
		for (const [flagCell = "", programs = ""] of table.rows) {
			for (const flag of codeSpans(flagCell)) {
				if (programs.startsWith("every program")) {
					documented.set(flag, "any");
					for (const excluded of codeSpans(between(programs, "except", /\(|$/) ?? "")) {
						const verdict = checkPlanCommand(`${excluded} test ${flag}`, { mode: "allowlist", observe: [`${excluded} test`] });
						assert.equal(verdict.allowed, false, `${flag} is documented as refused after ${excluded}`);
					}
					continue;
				}
				const known = documented.get(flag);
				const set = known instanceof Set ? known : new Set<string>();
				for (const program of codeSpans(programs)) set.add(program);
				documented.set(flag, set);
			}
		}
		const actual = new Map(Object.entries(OBSERVE_FLAGS).map(([flag, programs]) => [flag, programs === "any" ? "any" : sorted(programs)]));
		const shown = new Map([...documented].map(([flag, programs]) => [flag, programs === "any" ? "any" : sorted(programs)]));
		assert.deepEqual(Object.fromEntries(shown), Object.fromEntries(actual));
	});
});

describe("docs: names shared with the code", () => {
	const registered = registrations();

	for (const [path, text] of DOCS) {
		it(`${path}: hand-off tool calls are written with their real parameter names`, (t) => {
			const calls = codeSpans(text ?? "").filter((s) => /^\w+\(\w+\)$/.test(s));
			if (!present(t, calls.length ? calls : undefined, `${path} tool call examples`)) return;
			for (const call of calls) {
				const [, name, param] = call.match(/^(\w+)\((\w+)\)$/) as string[];
				const tool = registered.tools.find((x) => x.name === name);
				assert.ok(tool, `${call}: no tool named ${name} is registered`);
				assert.deepEqual(Object.keys(tool.parameters.properties), [param], call);
			}
		});

		it(`${path}: /plan-execute is written with its real subcommands`, (t) => {
			const uses = codeSpans(text ?? "").filter((s) => s.startsWith("/plan-execute"));
			if (!present(t, uses.length ? uses : undefined, `${path} /plan-execute mentions`)) return;
			const [command] = registered.commands;
			assert.equal(command?.name, "plan-execute");
			for (const use of uses) {
				const subs = use.split(" ").slice(1).join(" ").split(/[| ]/).filter(Boolean);
				for (const sub of subs) assert.ok(command.completions.includes(sub), `${use}: ${sub} is not a subcommand`);
			}
		});

		it(`${path}: bracketed message headers are the ones the code sends`, (t) => {
			const headers = codeSpans(text ?? "").filter((s) => /^\[[a-z][a-z ]*\]$/.test(s));
			if (!present(t, headers.length ? headers : undefined, `${path} message headers`)) return;
			for (const header of headers) assert.ok([HANDOFF_HEADER, REVIEW_HEADER, CHECKPOINT_HEADER].includes(header), header);
		});

		it(`${path}: Pi and Node versions match package.json`, (t) => {
			if (!present(t, text, path)) return;
			const pkg = JSON.parse(readFileSync(repo("package.json"), "utf8"));
			const evalsPkg = existsSync(repo("evals/package.json")) ? JSON.parse(readFileSync(repo("evals/package.json"), "utf8")) : undefined;
			const pi = pkg.devDependencies["@earendil-works/pi-coding-agent"] as string;
			const nodeMin = (engines?: { node?: string }) => engines?.node?.match(/(\d+\.\d+)/)?.[1];
			const nodes = new Set([nodeMin(pkg.engines), nodeMin(evalsPkg?.engines)].filter(Boolean));
			for (const m of text.matchAll(/\bPi\W{0,3}(\d+\.\d+\.\d+)/g)) assert.equal(m[1], pi, `${path}: "${m[0]}"`);
			for (const m of text.matchAll(/\bNode\W{0,6}(\d+\.\d+)/g)) assert.ok(nodes.has(m[1]), `${path}: "${m[0]}" (engines: ${[...nodes].join(", ")})`);
		});

		it(`${path}: relative links to source files resolve`, (t) => {
			if (!present(t, text, path)) return;
			const base = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
			for (const m of text.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
				const target = m[1] as string;
				if (/^[a-z]+:/.test(target) || target.endsWith(".md") || target.endsWith("/")) continue;
				assert.ok(existsSync(join(repo(base), target)), `${path}: link to ${target}`);
			}
		});

		it(`${path}: a constant named "in [file]" is exported by that file`, async (t) => {
			const named = [...(text ?? "").matchAll(/`([A-Za-z_]\w*)` in \[`([\w-]+\.ts)`\]\(([^)]+)\)/g)];
			if (!present(t, named.length ? named : undefined, `${path} constants named in source files`)) return;
			for (const [, name, , link] of named) {
				const base = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
				const module = (await import(join(repo(base), link as string))) as Record<string, unknown>;
				assert.ok(name as string in module, `${name} is not exported by ${link}`);
			}
		});
	}

	it(`${DOC_PATH}: test files it names exist`, (t) => {
		const named = codeSpans(DOC ?? "").filter((s) => /^test\/[\w/.-]+\.ts$/.test(s));
		if (!present(t, named.length ? named : undefined, `${DOC_PATH} test file names`)) return;
		for (const file of named) assert.ok(existsSync(repo(`extensions/plan-execute/${file}`)), file);
	});
});
