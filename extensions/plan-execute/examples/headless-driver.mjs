#!/usr/bin/env node
/**
 * Headless driver: runs one prompt through Pi in RPC mode until the plan-execute extension
 * writes its workflow-done marker, then prints the telemetry records of that run (JSONL) to
 * stdout. Progress goes to stderr.
 *
 *   node headless-driver.mjs [options] "prompt" [-- extra pi args]
 *
 * Options:
 *   --cwd DIR          working directory for Pi (default: current directory)
 *   --telemetry FILE   telemetry JSONL file (default: a new file in the OS temp dir)
 *   --timeout SEC      give up after SEC seconds (default 1800)
 *   --pi CMD           Pi executable (default: "pi" on PATH)
 *   --quiet            do not echo assistant text to stderr
 *
 * Exit codes: 0 done, 1 Pi failed, 2 timeout, 64 usage.
 *
 * Why telemetry and not `agent_settled`: one prompt can produce several runs (planner,
 * executor, review, ...). Each run ends with `agent_settled`; only the extension knows when no
 * further hand-off is pending, and it records that as a `workflow_done` line.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

function usage(message) {
	if (message) process.stderr.write(`${message}\n`);
	process.stderr.write('usage: node headless-driver.mjs [--cwd DIR] [--telemetry FILE] [--timeout SEC] [--pi CMD] [--quiet] "prompt" [-- pi args]\n');
	process.exit(64);
}

const argv = process.argv.slice(2);
const opts = { cwd: process.cwd(), telemetry: undefined, timeout: 1800, pi: "pi", quiet: false };
let prompt;
const piArgs = [];
for (let i = 0; i < argv.length; i++) {
	const a = argv[i];
	if (a === "--") {
		piArgs.push(...argv.slice(i + 1));
		break;
	}
	if (a === "--cwd") opts.cwd = resolve(argv[++i] ?? usage("--cwd needs a value"));
	else if (a === "--telemetry") opts.telemetry = resolve(argv[++i] ?? usage("--telemetry needs a value"));
	else if (a === "--timeout") opts.timeout = Number(argv[++i] ?? usage("--timeout needs a value"));
	else if (a === "--pi") opts.pi = argv[++i] ?? usage("--pi needs a value");
	else if (a === "--quiet") opts.quiet = true;
	else if (a.startsWith("--")) usage(`unknown option ${a}`);
	else if (prompt === undefined) prompt = a;
	else usage("only one prompt");
}
if (!prompt) usage("missing prompt");
const telemetryPath = opts.telemetry ?? join(mkdtempSync(join(tmpdir(), "plan-execute-run-")), "telemetry.jsonl");
const startOffset = existsSync(telemetryPath) ? statSync(telemetryPath).size : 0;

function newRecords() {
	if (!existsSync(telemetryPath)) return [];
	const text = readFileSync(telemetryPath).subarray(startOffset).toString("utf8");
	return text
		.split("\n")
		.filter(Boolean)
		.map((line) => JSON.parse(line));
}

const child = spawn(opts.pi, ["--mode", "rpc", "--no-session", ...piArgs], {
	cwd: opts.cwd,
	env: { ...process.env, PI_PLAN_EXECUTE_TELEMETRY: telemetryPath },
	stdio: ["pipe", "pipe", "inherit"],
});

let finished = false;
function finish(code, message) {
	if (finished) return;
	finished = true;
	clearTimeout(timer);
	if (message) process.stderr.write(`${message}\n`);
	const records = newRecords();
	for (const r of records) process.stdout.write(`${JSON.stringify(r)}\n`);
	process.stderr.write(`\ntelemetry: ${telemetryPath}\n`);
	if (child.exitCode !== null || child.signalCode !== null) process.exit(code);
	child.stdin.end();
	const kill = setTimeout(() => child.kill("SIGTERM"), 5000);
	child.on("exit", () => {
		clearTimeout(kill);
		process.exit(code);
	});
}

const timer = setTimeout(() => finish(2, `timeout after ${opts.timeout}s`), opts.timeout * 1000);

function send(record) {
	child.stdin.write(`${JSON.stringify(record)}\n`);
}

function onRecord(record) {
	switch (record.type) {
		case "response":
			if (record.command === "prompt" && !record.success) finish(1, `prompt rejected: ${record.error}`);
			if (record.command === "prompt" && record.data?.disposition === "handled") finish(0, "prompt was handled without a run");
			break;
		case "message_update":
			if (!opts.quiet && record.assistantMessageEvent?.type === "text_delta") process.stderr.write(record.assistantMessageEvent.delta);
			break;
		case "tool_execution_start":
			if (!opts.quiet) process.stderr.write(`\n[tool] ${record.toolName}\n`);
			break;
		case "extension_ui_request":
			if (record.method === "notify" && !opts.quiet) process.stderr.write(`\n[notify:${record.notifyType ?? "info"}] ${record.message}\n`);
			// Dialogs cannot be answered headlessly: cancel them.
			if (["select", "confirm", "input", "editor"].includes(record.method)) {
				send({ type: "extension_ui_response", id: record.id, cancelled: true });
			}
			break;
		case "agent_settled":
			if (newRecords().some((r) => r.type === "workflow_done")) finish(0);
			break;
	}
}

// Split stdout on LF only (JSON strings may contain U+2028/U+2029).
let buffer = "";
child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
	buffer += chunk;
	let nl;
	while ((nl = buffer.indexOf("\n")) !== -1) {
		let line = buffer.slice(0, nl);
		buffer = buffer.slice(nl + 1);
		if (line.endsWith("\r")) line = line.slice(0, -1);
		if (!line) continue;
		try {
			onRecord(JSON.parse(line));
		} catch (error) {
			process.stderr.write(`unparsable record: ${line.slice(0, 200)} (${error.message})\n`);
		}
	}
});
child.on("error", (error) => finish(1, `cannot start ${opts.pi}: ${error.message}`));
child.on("exit", (code) => {
	if (!finished) finish(1, `pi exited early with code ${code}`);
});

send({ id: "prompt-1", type: "prompt", message: prompt });
