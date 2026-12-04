/**
 * End-to-end through the real `pi` CLI (the pinned devDependency), in RPC mode via the
 * headless driver example and in print mode. Uses an isolated agent dir, `--no-extensions`
 * plus explicit `-e` paths, and the scripted faux provider fixture: no network, no credentials.
 */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const EXTENSION = here("../index.ts");
const FIXTURE = here("./fixtures/faux-provider.ts");
const DRIVER = here("../examples/headless-driver.mjs");
const CLI = here("../../../node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js");

let root: string;
let env: NodeJS.ProcessEnv;

const SCRIPT = [
	{ expectModel: "planner-model", toolCalls: [{ name: "bash", arguments: { command: "git status --short" } }] },
	{
		expectModel: "planner-model",
		toolCalls: [{ name: "exit_plan_mode", arguments: { plan: "Create hello.txt with hi.\n\nRe-plan if: it exists." } }],
	},
	{ expectModel: "executor-model", toolCalls: [{ name: "write", arguments: { path: "hello.txt", content: "hi\n" } }] },
	{ expectModel: "executor-model", text: "Created hello.txt." },
];

before(() => {
	root = mkdtempSync(join(tmpdir(), "pi-plan-execute-cli-"));
	const binDir = join(root, "bin");
	mkdirSync(binDir);
	const wrapper = join(binDir, "pi");
	writeFileSync(wrapper, `#!/bin/sh\nexec "${process.execPath}" "${CLI}" "$@"\n`);
	chmodSync(wrapper, 0o755);
	mkdirSync(join(root, "agent"));
	writeFileSync(join(root, "script.json"), JSON.stringify(SCRIPT));
	env = {
		...process.env,
		PATH: `${binDir}:${process.env.PATH}`,
		PI_CODING_AGENT_DIR: join(root, "agent"),
		PI_OFFLINE: "1",
		PI_PLAN_EXECUTE_FAUX_SCRIPT: join(root, "script.json"),
		PI_PLAN_EXECUTE_PLANNER: "faux/planner-model:high",
		PI_PLAN_EXECUTE_EXECUTOR: "faux/executor-model:low",
	};
	delete env.PI_PLAN_EXECUTE_CONFIG;
	delete env.PI_PLAN_EXECUTE_TELEMETRY;
});

after(() => rmSync(root, { recursive: true, force: true }));

function freshWork(name: string): string {
	const work = join(root, name);
	mkdirSync(work);
	execFileSync("git", ["init", "-q"], { cwd: work });
	writeFileSync(join(work, "README.md"), "x\n");
	execFileSync("git", ["add", "."], { cwd: work });
	execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "init"], { cwd: work });
	return work;
}

const piArgs = ["--no-extensions", "-e", EXTENSION, "-e", FIXTURE, "--model", "faux/executor-model"];

function parseJsonl(text: string): Array<Record<string, unknown>> {
	return text
		.trim()
		.split("\n")
		.filter(Boolean)
		.map((l) => JSON.parse(l));
}

describe("real pi CLI", () => {
	it("RPC mode: the headless driver runs to workflow_done and prints telemetry", () => {
		const cwd = freshWork("rpc");
		const telemetry = join(root, "rpc.jsonl");
		const result = spawnSync(
			process.execPath,
			[DRIVER, "--cwd", cwd, "--telemetry", telemetry, "--timeout", "60", "--quiet", "Add hello.txt", "--", ...piArgs],
			{ env, encoding: "utf8", timeout: 90_000 },
		);
		assert.equal(result.status, 0, `driver failed: ${result.stderr}`);
		const records = parseJsonl(result.stdout);
		assert.deepEqual(
			records.filter((r) => r.type === "assistant_message").map((r) => [r.phase, r.model]),
			[
				["plan", "planner-model"],
				["plan", "planner-model"],
				["execute", "executor-model"],
				["execute", "executor-model"],
			],
		);
		assert.equal(records[records.length - 1]?.type, "workflow_done");
		assert.equal(readFileSync(join(cwd, "hello.txt"), "utf8"), "hi\n");
	});

	it("print mode: the follow-up runs complete before pi exits", () => {
		const cwd = freshWork("print");
		const telemetry = join(root, "print.jsonl");
		const result = spawnSync("pi", [...piArgs, "--no-session", "-p", "Add hello.txt"], {
			cwd,
			env: { ...env, PI_PLAN_EXECUTE_TELEMETRY: telemetry },
			encoding: "utf8",
			input: "",
			timeout: 90_000,
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /Created hello\.txt\./);
		const records = parseJsonl(readFileSync(telemetry, "utf8"));
		assert.equal(records[records.length - 1]?.type, "workflow_done");
		assert.equal(readFileSync(join(cwd, "hello.txt"), "utf8"), "hi\n");
	});
});
