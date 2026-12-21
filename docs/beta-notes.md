# Aseprite Studio MCP · 0.9.0-beta.5

Update the server and Live extension together. Batch tools and client registration names are unchanged.

## Agent Skill and Registry

The server now ships with a project skill for drawing, reviewing and verifying pixel art. After registering the server, run `aseprite-studio-mcp skill --client codex` from the project root. Replace `codex` with `claude`, `cursor` or `antigravity` as needed. [Install the Skill and try a one-pixel repair](https://github.com/HYEXE/aseprite-studio-mcp/blob/v0.9.0-beta.5/docs/skill.md).

Look for `io.github.HYEXE/aseprite-studio-mcp` in the official MCP Registry after the automated npm verification and registration jobs finish.

## Install or upgrade

Use Node.js 22.16+ and a separately installed copy of Aseprite.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@0.9.0-beta.5
aseprite-studio-mcp doctor
```

Use `@beta` to follow the beta channel. Keep your existing registration if the server path is unchanged. For Live mode, update the extension to the matching version, restart Aseprite and run `aseprite-studio-mcp doctor --live`. Install only one copy of the extension.

[Client setup](https://github.com/HYEXE/aseprite-studio-mcp/blob/v0.9.0-beta.5/docs/install.md) covers Codex, Claude Code, Cursor and Google Antigravity. Download `aseprite-studio-gallery.html` for offline playback and editable examples.

Real editor testing covers macOS Apple Silicon. Windows and Linux editor sessions and Antigravity desktop chat remain unverified.
