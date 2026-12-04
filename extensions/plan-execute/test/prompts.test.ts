import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { BASH_GUARD_PLACEHOLDER, builtinPlannerPrompt, rolePrompts } from "../prompts.ts";

const ALLOWLIST = /Your `bash` is narrowed to read-only git/;
const OFF = /Your `bash` runs whatever you give it; nothing checks the command\./;

describe("planner prompt and the bash guard", () => {
	it("allowlist: the read-only section says bash is narrowed", () => {
		const text = builtinPlannerPrompt("allowlist");
		assert.match(text, ALLOWLIST);
		assert.doesNotMatch(text, OFF);
		assert.ok(!text.includes(BASH_GUARD_PLACEHOLDER));
	});
	it("off: the read-only section says bash is unchecked", () => {
		const text = builtinPlannerPrompt("off");
		assert.match(text, OFF);
		assert.doesNotMatch(text, ALLOWLIST);
		assert.doesNotMatch(text, /narrowed|turns away/);
		assert.ok(!text.includes(BASH_GUARD_PLACEHOLDER));
	});
	it("the guard paragraph sits inside the read-only list, continuation lines indented", () => {
		for (const mode of ["allowlist", "off"] as const) {
			const section = builtinPlannerPrompt(mode).split("## Read-only")[1]?.split("##")[0] ?? "";
			const lines = section.trim().split("\n");
			assert.ok(lines.every((line) => line.startsWith("- ") || line.startsWith("  ")), `${mode}: ${section}`);
			assert.ok(lines.some((line) => line.startsWith("- Your `bash`")), mode);
		}
	});
	it("the executor prompt does not depend on the guard", () => {
		assert.equal(rolePrompts({ bashGuard: "off" }).executor.text, rolePrompts({ bashGuard: "allowlist" }).executor.text);
	});
});

describe("role prompts", () => {
	it("built-in by default, with a hash of the text", () => {
		const p = rolePrompts({ bashGuard: "allowlist" });
		assert.equal(p.planner.custom, false);
		assert.equal(p.executor.custom, false);
		assert.equal(p.planner.hash, createHash("sha256").update(p.planner.text).digest("hex"));
		assert.notEqual(p.planner.hash, rolePrompts({ bashGuard: "off" }).planner.hash);
	});
	it("an override replaces the section verbatim, guard mode or not", () => {
		const text = `Custom ${BASH_GUARD_PLACEHOLDER} stays as written.`;
		const p = rolePrompts({ bashGuard: "off", overrides: { planner: { text } } });
		assert.deepEqual(p.planner, { text, custom: true, hash: createHash("sha256").update(text).digest("hex") });
		assert.equal(p.executor.custom, false);
	});
});
