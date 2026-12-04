import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const repo = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

describe("third-party notices", () => {
	it("carries Pi's MIT notice, is referenced from guard.ts and ships in the package", () => {
		const notices = readFileSync(repo("THIRD_PARTY_NOTICES.md"), "utf8");
		assert.match(notices, /Copyright \(c\) 2026 Earendil Inc\./);
		assert.match(notices, /Permission is hereby granted, free of charge, to any person obtaining a copy/);
		assert.match(notices, /THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND/);
		const guard = readFileSync(repo("extensions/plan-execute/guard.ts"), "utf8");
		assert.match(guard.slice(0, 1200), /THIRD_PARTY_NOTICES\.md/);
		const pkg = JSON.parse(readFileSync(repo("package.json"), "utf8")) as { files: string[] };
		assert.ok(pkg.files.includes("THIRD_PARTY_NOTICES.md"), JSON.stringify(pkg.files));
	});
});
