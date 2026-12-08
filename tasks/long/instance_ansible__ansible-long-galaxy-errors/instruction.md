A code repository is available in the `/app` directory. Your task is to make the following change.

# Typed errors for the Galaxy code

The code under `lib/ansible/galaxy/` and the `ansible-galaxy` command (`lib/ansible/cli/galaxy.py`) report failures by raising a bare `AnsibleError`, so a caller cannot tell a Galaxy failure from any other error, or a role problem from a collection problem.

Add a module `lib/ansible/galaxy/errors.py` with:

- `AnsibleGalaxyError`, a subclass of `AnsibleError` and the base of the others;
- `GalaxyRoleError`, `GalaxyCollectionError` and `GalaxyServerError`.

Replace every `raise AnsibleError(...)` in the Python files under `lib/ansible/galaxy/` (not the templates under `data/`) and in `lib/ansible/cli/galaxy.py` with the class that fits: `GalaxyServerError` in `api.py`, `GalaxyRoleError` in `role.py`, `GalaxyCollectionError` in the `collection` and `dependency_resolution` packages, and in `cli/galaxy.py` the role or the collection class by what the code is handling, or the base class where it serves both.

The existing `GalaxyError` becomes a subclass of `GalaxyServerError`. Messages and constructor arguments stay as they are. Remove imports that are no longer used. Do not change test files.
