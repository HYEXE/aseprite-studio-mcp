# Aseprite Studio MCP · 0.9.0-beta.3

This beta changes how we ship Aseprite Studio MCP. The 22 full-profile tools, four compact tools and existing client registration names are unchanged.

## Release and verification

- GitHub Actions tests the package on Linux, macOS and Windows, then publishes the tested tarball to [npm](https://www.npmjs.com/package/aseprite-studio-mcp/v/0.9.0-beta.3) using trusted publishing with provenance.
- The workflow checks the version, tag and archive digest and blocks older unpublished betas from moving the beta channel backwards.
- To verify a download, compare its SHA-256 digest against the matching entry in `SHA256SUMS.txt`. For a local npm project, run `npm audit signatures` after installation to check signatures and provenance.

## Install or upgrade

Use Node.js 22.16+ and a separately installed copy of Aseprite.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@0.9.0-beta.3
aseprite-studio-mcp doctor
```

Use `@beta` to follow the beta channel. Keep your existing registration if the server path is unchanged. For Live mode, update the extension to the matching version, restart Aseprite and run `aseprite-studio-mcp doctor --live`. Install only one copy of the extension.

[Client setup](https://github.com/HYEXE/aseprite-studio-mcp/blob/v0.9.0-beta.3/docs/install.md) covers Codex, Claude Code, Cursor and Google Antigravity. Download `aseprite-studio-gallery.html` for offline playback and editable examples.

Real editor testing covers macOS Apple Silicon. Windows and Linux editor sessions and Antigravity desktop chat remain unverified.
