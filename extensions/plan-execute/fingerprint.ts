/**
 * Workspace fingerprint: `git status --porcelain` plus a hash of the working-tree diff
 * against HEAD (and of untracked file contents). Taken when a planning turn starts and when it
 * ends, so telemetry can show whether planning changed the workspace.
 */
import { createHash } from "node:crypto";

export interface ExecLike {
	(command: string, args: string[], options: { cwd: string; timeout?: number }): Promise<{
		stdout: string;
		stderr: string;
		code: number;
	}>;
}

export interface Fingerprint {
	/** sha256 over status + diff + untracked contents. */
	hash: string;
	/** Number of lines in `git status --porcelain`. */
	statusLines: number;
}

/** Returns undefined when `cwd` is not inside a git work tree or git is unavailable. */
export async function workspaceFingerprint(exec: ExecLike, cwd: string): Promise<Fingerprint | undefined> {
	try {
		const inside = await exec("git", ["rev-parse", "--is-inside-work-tree"], { cwd, timeout: 10_000 });
		if (inside.code !== 0 || inside.stdout.trim() !== "true") return undefined;
		const status = await exec("git", ["status", "--porcelain=v1", "--untracked-files=all"], { cwd, timeout: 30_000 });
		if (status.code !== 0) return undefined;
		const hasHead = (await exec("git", ["rev-parse", "--verify", "-q", "HEAD"], { cwd, timeout: 10_000 })).code === 0;
		const diff = hasHead
			? await exec("git", ["diff", "HEAD", "--binary", "--no-color", "--no-ext-diff"], { cwd, timeout: 60_000 })
			: await exec("git", ["diff", "--cached", "--binary", "--no-color", "--no-ext-diff"], { cwd, timeout: 60_000 });
		const untracked = await exec("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd, timeout: 30_000 });
		const files = untracked.stdout.split("\0").filter(Boolean).sort();
		let untrackedHash = "";
		if (files.length > 0) {
			const hashed = await exec("git", ["hash-object", "--", ...files], { cwd, timeout: 60_000 });
			untrackedHash = hashed.stdout;
		}
		const hash = createHash("sha256")
			.update(status.stdout)
			.update("\0")
			.update(diff.stdout)
			.update("\0")
			.update(files.join("\0"))
			.update("\0")
			.update(untrackedHash)
			.digest("hex");
		return { hash, statusLines: status.stdout.split("\n").filter(Boolean).length };
	} catch {
		return undefined;
	}
}
