A code repository is available in the `/app` directory.

Constraint matching is case-sensitive, and our clients don't agree on casing in the evaluation context they send, so segments silently fail to match. Make it case-insensitive.
