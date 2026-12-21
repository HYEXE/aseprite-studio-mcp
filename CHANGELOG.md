# Changelog

## 0.9.0-beta.6 · Skill benchmark and Live animation

- Add opt-in paired Codex trials with independent pixel scoring and cache-aware usage reports.
- Extend the Agent Skill with Live animation checks and document a two-session Mochi creation and repair test.

## 0.9.0-beta.5 · Registry and Agent Skill

- Bundle the Aseprite Studio skill and add a project-only installer for Codex, Claude Code, Cursor and Antigravity. Existing edited skills are preserved.
- Add the official MCP Registry manifest and publish through GitHub OIDC after public npm installation checks.
- Verify the one-pixel repair workflow and independently read back both saved sprites.


## 0.9.0-beta.4 · Live recovery and registry verification

- Compare server, installed extension and running Live versions. Check the session before sending operations. Update both components for Live.
- Allow explicit recovery of expired local locks after the owning process exits. Recovery never repeats an edit.
- Verify the public npm beta after publication using an isolated install, matching SHA-512 integrity and both MCP profiles. Retry temporary registry failures within a fixed limit.

## 0.9.0-beta.3 · Trusted publishing

- Publish the same tested archive to npm and GitHub Prereleases from new beta tags. GitHub Actions uses npm trusted publishing and requests provenance.
- Check the tag, package version and archive integrity before publishing. Reject older unpublished betas and skip an identical package on retry.
- Add a read-only OIDC check and release policy tests. MCP tools, client registration names and artwork formats are unchanged.

## 0.9.0-beta.2 · Google Antigravity

- Added global and workspace installation, configuration preview, compact support and registration checks for Antigravity. Existing client IDs and all 22 full-profile tools are unchanged.
- Added desktop and agy discovery, guarded JSON merging and an offline verifier for real Antigravity CLI test output. See [Antigravity setup](docs/antigravity.md).

## 0.9.0-beta.1 · Aseprite Studio MCP public beta candidate

- Standardized the project name and CLI as Aseprite Studio MCP and `aseprite-studio-mcp`. Preserved the client registration name and Live extension ID.
- Added doctor, config, install and extension commands, portable path discovery, extension backups and cross-platform ZIP creation.
- Added isolated Codex, Claude Code and Cursor configuration tests. See docs/validation.ko.md for actual client coverage.
- Installed packages default to Documents/Aseprite Studio instead of writing into node_modules. Source checkout behavior is unchanged.

## 0.8.0 · local benchmark release

- Verify assigned millisecond durations and correct editor float truncation in batch, Live and frame moves.
- Added an opt-in compact profile, a short pixel_art receipt and cached per-patch color decoding.
- Accelerated active GUI polling and prevented non-target sessions from responding to directed requests.
- Added real-editor benchmarks with pinned comparison sources, raw samples, independent batch scoring and a local dashboard.

## 0.7.0 · local preview

- Added live_tiles, live_actor, live_map and game_map for native tile editing, timed placement, contact checks, Tiled maps and PNG atlas export.
- Added Orchard Village, negative path checks and full-frame reconstruction tests.

## 0.6.0 · local preview

- Added timeline transactions, frame and tag edits, linking and unlinking, live layer operations and per-tag analysis.
- Added GIF output with gifenc (MIT), sheets, silhouette previews and a reproducible fox courier demo.
- Update both the extension and the server. Existing single-cel tools remain available.

## 0.5.0 · local preview

- Added a native Lua extension, five explicit live tools, revision checks and selection-aware edits.
- Read unsaved RGB frames as PNG and structured analysis. Test the full edit and history cycle with npm run test:live.

## 0.4.0 · local preview

- Added analyze, inspect_region, compare_images and a reproducible drawing and repair example.
- Added explicit and derived RGB palettes, simultaneous color remapping and palette verification on reopen.
- Fixed combined patches and draw commands by collecting operations into a new Lua table.

## 0.3.0 · local preview

- Split the server into TypeScript and Lua modules. Existing server.mjs and v0.2 tools remain available.
- Added status, read_pixels, eight drawing operations, five structural operations and platform-specific executable discovery.
- Pass JSON by temporary file. Reject publication on mismatches after reopening the saved candidate.
- Fixed nested path serialization and added a reproducible lighthouse example.
- Review IDs include the package version. Review again after upgrading.

## 0.2.0

- Added per-cel and per-frame differences, nested paths, linked cel protection and optional pixel guards.

## 0.1.0

- Initial local stdio prototype with create, inspect, review, edit and render.
