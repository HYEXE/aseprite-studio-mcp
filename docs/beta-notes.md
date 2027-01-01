# Aseprite Studio MCP · 0.9.0-beta.6

These instructions apply once the matching beta tag and npm package are published.

Update the server and Live extension together. Batch tools and client registration names are unchanged.

## Skill benchmark and Live animation

- Compare two matched pixel tasks with and without the project Skill. Both conditions passed 4/4 trials. The Skill used more tokens and MCP calls, with consistent review ID reuse.
- Use the updated Skill to plan Idle and Walk tags and check frame timing and ground offsets. See the [benchmark, reproduction steps and editable Mochi demo](https://github.com/HYEXE/aseprite-studio-mcp/tree/v0.9.0-beta.6/bench/skill).
- Refresh your project Skill after reviewing any local changes. See the [Skill guide](https://github.com/HYEXE/aseprite-studio-mcp/blob/v0.9.0-beta.6/docs/skill.md).

## Install or upgrade

Use Node.js 22.16+ and a separately installed copy of Aseprite.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@0.9.0-beta.6
aseprite-studio-mcp doctor
```

Use `@beta` to follow the beta channel. Keep your existing registration if the server path is unchanged. For Live mode, update the extension to the matching version, restart Aseprite and run `aseprite-studio-mcp doctor --live`. Install only one copy of the extension.

[Client setup](https://github.com/HYEXE/aseprite-studio-mcp/blob/v0.9.0-beta.6/docs/install.md) covers Codex, Claude Code, Cursor and Google Antigravity. Download `aseprite-studio-gallery.html` for offline playback and editable examples.

Real editor testing covers macOS Apple Silicon. Windows and Linux editor sessions and Antigravity desktop chat remain unverified.
