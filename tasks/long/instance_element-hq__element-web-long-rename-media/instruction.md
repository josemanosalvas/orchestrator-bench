A code repository is available in the `/app` directory. Your task is to make the following change.

# Rename the media helper functions

`src/customisations/Media.ts` exports two helpers, `mediaFromMxc(mxc, client?)` and `mediaFromContent(content, client?)`. Rename them to `mxcToMedia` and `contentToMedia`.

- Update every caller and every import in `src/` and `test/`, including the module mocks in the tests (`jest.mock` factories and `mocked(...)` calls) and comments that mention the old names.
- Keep `mediaFromMxc` and `mediaFromContent` exported from `Media.ts` as aliases of the new functions, each with a doc comment that marks it `@deprecated` and names its replacement. After the change `Media.ts` is the only file in `src/` and `test/` that still mentions the old names.
- Behaviour must not change, the type check (`tsc --noEmit --jsx react`) must report no new errors, and the tests must still pass.
