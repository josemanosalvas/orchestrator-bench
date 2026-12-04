`prune` drops a recorded call only when its timestamp is strictly older than
`now - windowMs`, so a call made exactly 1000 ms earlier still counts. The doc
comment says it should not.

Today: calls 1 and 2 use the full capacity (3). Call 3 is rejected and not
recorded. At t=1000 the two t=0 calls are still counted (0 < 0 is false), so
calls 4 and 5 are rejected. At t=1400 both t=0 calls are pruned and call 6
(cost 2) fits.

With `<=` in `prune`: at t=1000 both t=0 calls drop out, so calls 4 and 5 are
allowed (used = 2); at t=1400 those two still count and call 6 (cost 2) would
exceed the limit.

CURRENT: T,T,F,F,F,T
DOCUMENTED: T,T,F,T,T,F
CULPRIT: prune
