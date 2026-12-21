# Seven planted mistakes in the long tasks' graders

Every one of the 126 counted runs of the [six long tasks](../../../tasks/long/) passed. To see whether the graders could fail anything, we took patches that pass and planted a mistake in each that breaks a stated requirement. All seven still passed.

| Task | Planted mistake | Before | Now |
|---|---|---|---|
| NodeBB | One database write is lost | pass | fail |
| Flipt | One error text is changed | pass | fail |
| Flipt | Every resource is reported as an unknown kind | pass | fail |
| Ansible | `api.py` raises the role error class | pass | fail |
| Vuls | Waiting for responses ignores a cancelled context | pass | fail |
| Open Library | `site` is optional instead of required | pass | fail |
| Element | An old name drops its second argument and both lose the deprecation note | pass | fail |

Each task now has a `requirements.py` for what its instructions state and its tests miss. We regraded the 126 saved patches with the new graders and no new model runs. All 126 still pass, so no published result changes. [regrades.csv](regrades.csv) lists every patch and planted mistake.

## What the checks do not show

- We wrote the checks after the runs and knew the seven mistakes. They do not measure how many other mistakes would pass.
- Only the NodeBB check runs code. The others read the source, so an unusual but valid solution could fail them. None of the 126 patches did.
- The seven mistakes were chosen by hand, one or two per task.

The planted patches derive from model patches and stay private. The [tests](../../../harness/swebench/test/long-requirements.test.mjs) repeat the same mistakes on small made-up source trees.
