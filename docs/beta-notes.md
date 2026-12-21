# Aseprite Studio MCP · 0.9.0-beta.4

Update the server and Live extension together. Batch tools and client registration names are unchanged.

## Live recovery

- Run `aseprite-studio-mcp doctor --live` to compare the server, installed extension and running editor. An old running version after an update requires a restart.
- If a stopped client left a lock, run `aseprite-studio-mcp doctor --live --recover` or call `live_status` with `{"recover":true}`. Recovery requires a known local owner that has exited, a lock at least 30 seconds old and no unexpired request. Inspect your document before continuing. A timed-out edit might already have applied.
- The release workflow installs the public beta in a clean directory and verifies the archive digest, CLI and both MCP profiles. Temporary registry delays trigger bounded retries.

## Install or upgrade

Use Node.js 22.16+ and a separately installed copy of Aseprite.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@0.9.0-beta.4
aseprite-studio-mcp doctor
```

Use `@beta` to follow the beta channel. Keep your existing registration if the server path is unchanged. For Live mode, update the extension to the matching version, restart Aseprite and run `aseprite-studio-mcp doctor --live`. Install only one copy of the extension.

[Client setup](https://github.com/HYEXE/aseprite-studio-mcp/blob/v0.9.0-beta.4/docs/install.md) covers Codex, Claude Code, Cursor and Google Antigravity. Download `aseprite-studio-gallery.html` for offline playback and editable examples.

Real editor testing covers macOS Apple Silicon. Windows and Linux editor sessions and Antigravity desktop chat remain unverified.
