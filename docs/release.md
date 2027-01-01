# Beta release runbook

## One-time decisions

Verify registry access and ownership before publishing. The MIT terms cover the code and original demo art. This checkout targets HYEXE/aseprite-studio-mcp and the unscoped package aseprite-studio-mcp. A registry 404 does not reserve a name. If ownership changes, update package metadata, the lockfile, README links and workflow repository guards together. Keep the compatibility ID aseprite-studio.

1. Create the public repository from reviewed sources. Enable private vulnerability reporting. Require CI for main and protect beta tags. Keep the default Actions token read-only.
2. Create a GitHub environment called npm-beta. Allow only tags matching `v*-beta.*` and the `main` branch for the OIDC check. Automatic publication requires no environment approval. Limit write access to trusted maintainers and protect workflow changes. Ensure the workflow is on the default branch.
3. Use [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with GitHub Actions, owner HYEXE, repository aseprite-studio-mcp, workflow beta.yml and environment npm-beta. Allow direct publish for this workflow. It runs on GitHub-hosted Ubuntu with id-token write. Do not put an npm token in this project. A new publisher expires unless its first successful publication occurs within two days. A read-only check is insufficient. If expired, remove the expired entry in package settings and recreate it shortly before the next approved release using npm 11.21.3:

   ```sh
   npm trust github aseprite-studio-mcp --repo HYEXE/aseprite-studio-mcp --file beta.yml --env npm-beta --allow-publish
   ```

4. If npm cannot bind a publisher before a package exists, use the first-publication path below. Check your publishing identity and 2FA before taking action.

## Local rehearsal

Use a clean checkout with Node 24. Run npm ci --ignore-scripts, npm run check, npm run test:unit, npm run test:portable, npm run release:pack and npm run release:smoke. Run npm test with a licensed Aseprite. Set ASEPRITE_STUDIO_EDITOR_TEST=1 for a real-editor smoke test on the installed tarball. Check the Live extension separately with doctor --live. Review release/SHA256SUMS.txt and the file list. On macOS, run `shasum -a 256 -c SHA256SUMS.txt` inside release.

```sh
npm publish ./release/aseprite-studio-mcp-0.9.0-beta.6.tgz --dry-run --ignore-scripts --access public --tag beta
```

This command is a simulation. It does not check ownership. Never publish the repository root. release:pack builds a staging directory with a tagged npm README, strips development scripts and dependencies and packages the verified allowlist. The source checkout carries a direct-publish guard. Use a fresh release directory when changing versions.

## Publish only with explicit approval

Update the versions in package.json, package-lock.json, extension/package.json, the bridge and tests/session.mjs. Update notes and tagged links. Keep the raw main gallery URL in both READMEs and docs/gallery.md so the packer can pin the matching release asset. Run npm run gallery and review the diff. On main, run `gh workflow run beta.yml --ref main -f publish=false`. Check both the assemble job and verify-oidc job. The latter uses a pinned npm CLI and requires positive confirmation of OIDC exchange because anonymous reads can succeed. Review the probe when upgrading npm. Neither job can run the release step.

**Pushing a new matching beta tag authorizes publication.** After approval, tag the reviewed commit with v followed by the exact new beta version. Push one tag at a time. CI, assembly, smoke testing and dry run precede publication. The publish job checks the archive, rejects older unpublished versions, publishes the tarball with provenance to beta and creates a GitHub prerelease. Verify the npm dist-tags and GitHub assets afterward. The original v0.9.0-beta.2 used manual bootstrap and retains its original workflow.

For recovery, select the existing new tag under Actions → Beta release → Run workflow and set publish to true. Leave it false for rehearsal.

If npm succeeds but release creation fails, compare the registry integrity with the artifact. An identical version skips npm on retry. Different bytes stop the workflow. Use the original verified assets to complete the GitHub prerelease manually if necessary. Never overwrite a version or tag. If the prerelease already exists, inspect its files before any repair. Use a new patch beta for code corrections.

The source ZIP is available through GitHub's tag archive. The Actions artifact includes the npm tarball, Live extension, offline gallery, MIT license, attribution and SHA256SUMS.txt. The editor and third-party MCP servers are excluded.

## Post-publish installation

The read-only `verify-install` job starts after publishing. It installs `aseprite-studio-mcp@beta` with scripts disabled and a new directory and cache each time. It compares the lockfile's registry URL, version and SHA-512 integrity with the assembled archive before running the CLI and portable tests. A stale tag, 404, throttling or a temporary network error can trigger up to 11 retries (470 seconds of scheduled delays in total). An integrity mismatch or failed MCP test stops the check.

If this job fails, npm and GitHub may already be public. Check both, then rerun only the failed job. Do not republish or move the tag. To reproduce locally on macOS or Linux, run `node scripts/verify-npm.mjs` with the matching workflow tarball in release/ and the tagged checkout's dependencies installed.

## Official MCP Registry

Keep the exact version in both version fields of `server.json` synchronized with the npm package. The npm `mcpName` must equal the Registry name, including case. Validate the manifest with `mcp-publisher validate server.json`. See [npm ownership verification](https://modelcontextprotocol.io/registry/package-types) and [GitHub Actions publishing](https://modelcontextprotocol.io/registry/github-actions).

After the clean npm install check, the registry job verifies the pinned publisher archive and Sigstore bundle, waits for the exact npm version, then authenticates with GitHub OIDC. Update the binary digest and signing identity together with the pinned version. No long-lived registry secret is needed.

If this job fails, check the [public listing](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.HYEXE%2Faseprite-studio-mcp/versions/latest) and exact version before retrying only the failed job. Never republish npm to recover from a delayed listing.
