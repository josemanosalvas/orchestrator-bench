`commandMutates` in `evals/lib/events.mjs` misses some common ways a shell command writes files. Please make it catch:

- the other redirect spellings: `1>`, `1>>`, `&>`, `&>>` and `>|`;
- `rsync`;
- `sed --in-place`;
- `find` deleting (`-delete`) or running an editing command through `-exec`/`-execdir`, and `xargs` running one (skip `xargs` options written as one token, like `-0` or `-n1`);
- commands behind `env` (with its options and `NAME=value` assignments) or `time` (with `-p`) prefixes. A prefixed command is judged exactly as the bare command would be, temp-path rules included, so `time rm -rf /tmp/x` is still not an edit.

Everything the heuristic does today must stay as it is, and no published record's or fixture solution's grade may change.
