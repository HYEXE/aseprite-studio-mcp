# Contributing

Use Node 24, run `npm ci --ignore-scripts`, then `npm run test:unit` and `npm run check`. These steps require no editor. Use `npm test` for the full suite with a locally installed copy of Aseprite. Set ASEPRITE_PATH when discovery cannot find your installation. Use disposable fixtures only. Do not submit private artwork or the editor executable.

## Where changes belong

- Define inputs in src/schema.ts. Keep old fields working and reject unknown operations.
- Keep transport and serial scheduling in src/server.ts. File publication belongs in src/batch.ts.
- Implement editor behavior under lua/. All pixel writes go to working images before the guard checks net differences.
- Add success and failure tests. For editing, read the result back after saving and verify that the source stays unchanged.
- Run `npx prettier --write src tests examples/*.mjs server.mjs` and update both READMEs for public changes.

## Review

Use a focused change and describe the acceptance check in your pull request. Record any client, operating system or real-editor scenario you did not exercise. Run npm run gallery after changing gallery assets and npm run release:pack before proposing a distribution change. Submit only contributions you are entitled to share under MIT.

## Before publishing

Follow [the beta runbook](docs/release.md). CI covers Node only. Do not claim Aseprite compatibility from a Node-only run.
