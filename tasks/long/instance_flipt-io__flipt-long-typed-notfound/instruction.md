A code repository is available in the `/app` directory. Your task is to make the following change.

# Not-found errors that name the kind of resource

Not-found errors are built from a bare format string, for example `errs.ErrNotFoundf("flag %q", key)`, so a caller cannot tell which kind of resource was missing.

In package `errors` (`errors/errors.go`) add:

- a string type `ResourceType`, with one constant for each kind of resource that is reported as missing (namespace, flag, variant, segment, constraint, rule, distribution, rollout, authentication, and one for an unknown kind);
- a struct error type `ErrResourceNotFound` with the exported fields `Resource ResourceType` and `Message string`;
- a constructor `NotFound(resource ResourceType, format string, args ...any) error`.

Then replace every call of `ErrNotFoundf(...)` and every conversion `ErrNotFound(...)` in non-test code outside package `errors` with a call of `NotFound(...)` that names the resource the error is about.

Nothing else may change for callers: every error text stays exactly as it is now, `errors.As` into `ErrNotFound` still matches the new errors, and they still map to the gRPC code `NotFound`. Keep `ErrNotFound` and `ErrNotFoundf`, marked as deprecated. Do not change test files.
