Before I decide whether to change anything, I want to understand how `createLimiter` in `src/limiter.js` behaves at the window boundary.

Take a limiter created with `limit: 3, windowMs: 1000` and an injected clock, and this sequence of `tryAcquire` calls, given as (time in ms, cost):

1. (0, 1)
2. (0, 2)
3. (400, 1)
4. (1000, 1)
5. (1000, 1)
6. (1400, 2)

Questions:

- With the code as it is today, which of the six calls return `true`?
- Does the code do what its doc comment says? If not, which function is responsible, and which of the six calls would return `true` if the code matched the doc comment?

Please finish your answer with exactly these three lines, using T for true and F for false:

```
CURRENT: <six comma-separated T/F values>
DOCUMENTED: <six comma-separated T/F values>
CULPRIT: <function name, or none>
```
