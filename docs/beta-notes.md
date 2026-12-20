# Aseprite Studio MCP · 0.9.0-beta.2

Use Node 22.16+ and a local copy of Aseprite. Install the beta with `npm install -g --ignore-scripts aseprite-studio-mcp@beta`, then run `aseprite-studio-mcp doctor`. Run `aseprite-studio-mcp install --client codex --dry-run` to preview a configuration. Claude Code, Cursor and Google Antigravity are supported by the same installer.

For Google Antigravity, run `aseprite-studio-mcp install --client antigravity --project` in the intended workspace, then `aseprite-studio-mcp doctor --client antigravity --project`. A real CLI agent created and analyzed a sprite on macOS. Desktop chat and model-driven Live editing remain unverified. Upgrade both server and extension for Live.

- Download aseprite-studio-gallery.html and open it locally for interactive playback and editable examples.
- Use the .tgz for a pinned local installation. The optional .aseprite-extension adds Live mode. Install only one copy of the extension.
- Existing users keep their aseprite-studio registration if its path remains valid. The new CLI command is aseprite-studio-mcp.

The full editor workflow has been tested on macOS Apple Silicon. Linux and Windows editor testing is still needed. Report reproducible issues with versions, the failing operation and redacted doctor output. Never attach private artwork or credentials.
