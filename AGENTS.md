# WortDuell Development Instructions

## Language and naming

- Communicate with the project owner in Turkish. Write source identifiers, comments, developer-facing messages, tests, scripts, and technical documentation in English.
- Follow [the language policy](web/res/docs/language-policy.md). Use descriptive camelCase for variables, functions, methods, parameters, properties, and HTML IDs; PascalCase for classes; UPPER_SNAKE_CASE for immutable constants; and kebab-case for source filenames, directories, CSS classes, and custom properties.
- Preserve the existing `*.test.js` test discovery convention. Boolean names should express a predicate or capability, such as `isEnabled`, `hasPermission`, `canSubmit`, or `shouldReconnect`.
- Preserve Turkish/German user-facing text, accessibility labels, vocabulary, translations, speech commands, phonetic dictionaries, and linguistic test fixtures. Do not translate product content as part of technical naming work.
- Preserve legacy network/storage/data contracts. Perform conversions at explicit boundaries; document compatibility exceptions instead of silently renaming published fields.

## Architecture and scope

- The repository root contains the `web/` application. Do not create a nested Git repository.
- Preserve the Vanilla JavaScript ES module MVC architecture. Keep domain rules in `web/src/model/` independent of Controller and View imports.
- Do not add a framework, backend, dependency, or abstraction without an actual requirement.
- Preserve game rules and visuals unless the current task explicitly changes them. Report unrelated defects separately.
- Do not modify or stage `archives/` or `legacy/`; they are local reference material.
- Preserve existing user changes. Do not commit, push, change branches, merge, delete branches, rewrite history, or deploy without explicit authorization.

## Verification

- From the repository root, run `npm --prefix web test` and `npm --prefix web start`. On PowerShell installations that block `npm.ps1`, use `npm.cmd` without changing the execution policy.
- No build or dependency installation is needed for the application or Node tests.
- Use an available port if 8080 is occupied; do not terminate an unrelated process.
- Verify changed imports, selectors, data integrity, and compatibility boundaries. Run relevant regression tests.
- Keep simulated DOM/network/audio results distinct from real browser, microphone, broker, and device results. Never report simulated multiplayer as real multiplayer acceptance.
- Use English Conventional Commit messages when a commit is explicitly requested. The central Git remote is `upstream`; verify its destination before any authorized publication.
