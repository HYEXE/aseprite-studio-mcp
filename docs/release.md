# Beta release runbook

## One-time decisions

Verify registry access and ownership before publishing. The MIT terms cover the code and original demo art. This checkout targets HYEXE/aseprite-studio-mcp and the unscoped package aseprite-studio-mcp. A registry 404 does not reserve a name. If ownership changes, update package metadata, the lockfile, README links and workflow repository guards together. Keep the compatibility ID aseprite-studio.

1. Create the public repository from reviewed sources. Enable private vulnerability reporting. Require CI for main and protect beta tags. Keep the default Actions token read-only.
2. Create a GitHub environment called npm-beta. Restrict it to protected beta tags and require a reviewer. Ensure the workflow is on the default branch.
3. Use [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with GitHub Actions, owner HYEXE, repository aseprite-studio-mcp, workflow beta.yml and environment npm-beta. Allow direct publish for this workflow. It runs on GitHub-hosted Ubuntu with id-token write. Do not put an npm token in this project. Verify npm's current first-publish and validation window requirements.
4. If npm cannot bind a publisher before a package exists, use the first-publication path below. Check your publishing identity and 2FA before taking action.

## Local rehearsal

Use a clean checkout with Node 24. Run npm ci --ignore-scripts, npm run check, npm run test:unit, npm run test:portable, npm run release:pack and npm run release:smoke. Run npm test with a licensed Aseprite. Set ASEPRITE_STUDIO_EDITOR_TEST=1 for a real-editor smoke test on the installed tarball. Check the Live extension separately with doctor --live. Review release/SHA256SUMS.txt and the file list. On macOS, run `shasum -a 256 -c SHA256SUMS.txt` inside release.

```sh
npm publish ./release/aseprite-studio-mcp-0.9.0-beta.2.tgz --dry-run --ignore-scripts --access public --tag beta
```

This command is a simulation. It does not check ownership. Never publish the repository root. release:pack builds a staging directory with a tagged npm README, strips development scripts and dependencies and packages the verified allowlist. The source checkout carries a direct-publish guard. Use a fresh release directory when changing versions.

## Publish only with explicit approval

Update the versions in package.json, package-lock.json, extension/package.json, the bridge and tests/session.mjs. Update notes and tagged links, run npm run gallery, then review the diff. With authorization, push the reviewed commit and create the corresponding protected tag, for example v0.9.0-beta.2. A tag push runs CI, produces the aseprite-studio-beta artifact and simulates publishing. It cannot publish on its own.

For the first release when a manual bootstrap is necessary, download the verified GitHub artifact and check its SHA256SUMS.txt. Publish **that tarball** from an authenticated maintainer terminal using the command above with the dry-run flag removed. Then configure npm trusted publishing. A manual bootstrap has no Actions provenance. Do not publish a separately rebuilt package under that same version.

For the normal workflow, choose Actions → Beta release → Run workflow, select the reviewed existing tag and set publish to true. With publish false you get another rehearsal. Only the matching repository, beta tag and protected environment can enter the publish job. The job validates the checksum and manifest, publishes with beta and provenance, then creates a GitHub prerelease without marking it latest. Test the exact archive in the artifact before approving the environment. Verify the npm beta dist-tag and GitHub release assets afterward.

If npm succeeds but release creation fails, compare the registry integrity with the artifact. An identical version skips npm on retry. Different bytes stop the workflow. Use the original verified assets to complete the GitHub prerelease manually if necessary. Never overwrite a version or tag. If the prerelease already exists, inspect its files before any repair. Use a new patch beta for code corrections.

The source ZIP is available through GitHub's tag archive. The Actions artifact includes the npm tarball, Live extension, offline gallery, MIT license, attribution and SHA256SUMS.txt. The editor and third-party MCP servers are excluded.
