A code repository is available in the `/app` directory. Your task is to make the following change.

# Thread a context through the vulnerability lookups

`vuls report` cannot be cancelled while it looks up CVEs: the lookup code in the packages `detector`, `gost` and `oval` takes no `context.Context`, and a few functions create `context.Background()` for themselves.

Give `detector.Detect` a first parameter `ctx context.Context` and pass it down, always as the first parameter, through every function and method on the way to a request to a vulnerability database or web API:

- the other exported `Detect*` and `Fill*` functions of `detector` that make such requests, and `gost.FillCVEsWithRedHat`;
- the methods `FillWithOval`, `CheckIfOvalFetched` and `CheckIfOvalFresh` of `oval.Client` and `DetectCVEs` of `gost.Client`, in the interface and in every implementation;
- every unexported function and method between those and the code that sends the request, including the helpers that send it.

Do not keep the context in a struct. A function that sends a request or waits for responses returns the context's error once the context is done. No code in these three packages calls `context.Background()` or `context.TODO()`: the callers in `subcmds` and `server` pass the context they already have. Do not change test files.
