/**
 * Plan-phase bash guard. Adapted from the `isSafeCommand` helper in Pi's plan-mode example
 * extension (MIT): a command is allowed when it starts like a read-only command (or like one
 * of the configured "observe" commands) and contains nothing that looks like a write.
 *
 * This is best-effort pattern matching, not a sandbox. The workspace fingerprint taken at the
 * start and end of each planning turn is the signal that tells whether planning stayed
 * read-only.
 */

const WRITE_PATTERNS: RegExp[] = [
	/\brm\b/i,
	/\brmdir\b/i,
	/\bmv\b/i,
	/\bcp\b/i,
	/\bmkdir\b/i,
	/\btouch\b/i,
	/\bchmod\b/i,
	/\bchown\b/i,
	/\bchgrp\b/i,
	/\bln\b/i,
	/\btee\b/i,
	/\btruncate\b/i,
	/\bdd\b/i,
	/\bshred\b/i,
	/\bsed\b[^|;&]*\s-i/i,
	/(^|[^<0-9&])>(?!>|&)/,
	/>>/,
	/\bnpm\s+(install|i|uninstall|update|ci|link|publish|exec|init)\b/i,
	/\bnpx\b/i,
	/\byarn\s+(add|remove|install|publish)\b/i,
	/\bpnpm\s+(add|remove|install|publish)\b/i,
	/\bpip3?\s+(install|uninstall)\b/i,
	/\bapt(-get)?\s+(install|remove|purge|update|upgrade)\b/i,
	/\bbrew\s+(install|uninstall|upgrade)\b/i,
	/\bgit\s+(add|commit|push|pull|fetch|merge|rebase|reset|checkout|switch|restore|clean|branch\s+-[dDmM]|stash|cherry-pick|revert|tag|init|clone|apply|am|rm|mv)\b/i,
	/\bsudo\b/i,
	/\bsu\b/i,
	/\bkill\b/i,
	/\bpkill\b/i,
	/\bkillall\b/i,
	/\breboot\b/i,
	/\bshutdown\b/i,
	/\bsystemctl\s+(start|stop|restart|enable|disable)\b/i,
	/\bservice\s+\S+\s+(start|stop|restart)\b/i,
	/\b(vim?|nano|emacs|code|subl)\b/i,
	/\bcurl\b/i,
	/\bwget\b/i,
	/\bxargs\b/i,
	/\beval\b/i,
	/\bexec\b/i,
];

const READ_ONLY_PREFIXES: RegExp[] = [
	/^cat\b/,
	/^head\b/,
	/^tail\b/,
	/^less\b/,
	/^more\b/,
	/^grep\b/,
	/^egrep\b/,
	/^rg\b/,
	/^find\b/,
	/^fd\b/,
	/^ls\b/,
	/^tree\b/,
	/^pwd\b/,
	/^echo\b/,
	/^printf\b/,
	/^wc\b/,
	/^sort\b/,
	/^uniq\b/,
	/^cut\b/,
	/^diff\b/,
	/^cmp\b/,
	/^file\b/,
	/^stat\b/,
	/^du\b/,
	/^df\b/,
	/^which\b/,
	/^whereis\b/,
	/^type\b/,
	/^uname\b/,
	/^whoami\b/,
	/^id\b/,
	/^date\b/,
	/^ps\b/,
	/^free\b/,
	/^jq\b/,
	/^awk\b/,
	/^sed\s+-n\b/,
	/^bat\b/,
	/^sha(1|256|512)sum\b/,
	/^md5sum\b/,
	/^git\s+(status|log|diff|show|blame|grep|branch|remote|rev-parse|describe|shortlog|ls-files|ls-tree|ls-remote|cat-file|config\s+--get)\b/i,
	/^npm\s+(list|ls|view|info|outdated|audit)\b/i,
	/^yarn\s+(list|info|why|audit)\b/i,
	/^node\s+(--version|-v)\b/i,
	/^python3?\s+--version\b/i,
];

export interface GuardOptions {
	mode: "allowlist" | "off";
	/** Command prefixes the project allows while planning, e.g. "npm test" or "make check". */
	observe: readonly string[];
}

export type GuardVerdict = { allowed: true } | { allowed: false; reason: string };

function startsWithPrefix(command: string, prefix: string): boolean {
	const p = prefix.trim();
	if (!p) return false;
	return command === p || command.startsWith(`${p} `) || command.startsWith(`${p}\t`);
}

export function checkPlanCommand(rawCommand: string, options: GuardOptions): GuardVerdict {
	if (options.mode === "off") return { allowed: true };
	const command = rawCommand.trim();
	const write = WRITE_PATTERNS.find((p) => p.test(command));
	if (write) {
		return {
			allowed: false,
			reason: `Planning is read-only: this command looks like it changes something (matched ${write}). Put the change in the plan for the executor instead.`,
		};
	}
	if (READ_ONLY_PREFIXES.some((p) => p.test(command))) return { allowed: true };
	if (options.observe.some((prefix) => startsWithPrefix(command, prefix))) return { allowed: true };
	return {
		allowed: false,
		reason:
			"Planning is read-only and this command is not on the planning allowlist. Use read-only commands (cat, grep, rg, find, ls, git status/diff/log, …) or the project's configured observe commands; anything that changes the workspace belongs in the plan.",
	};
}
