# Install Aseprite Studio MCP

You need a scripting-enabled copy of Aseprite and Node 22.16 or newer. Use a stable directory. The installer records absolute paths to Node, the server and the artwork folder. Aseprite is not bundled. Install only clients you use.

## Choose a distribution

Install the current beta with `npm install -g --ignore-scripts aseprite-studio-mcp@beta`. The checkout may be ahead of npm. Run `npm view aseprite-studio-mcp@beta version` to find the published version before pinning it.

For a checkout run `npm ci --ignore-scripts` and `npm run build` from the repository root. Run `node server.mjs doctor` and substitute `node server.mjs` for `aseprite-studio-mcp` below. For example, use `node server.mjs install --client codex --dry-run`.

The CLI is aseprite-studio-mcp. The project keeps the MCP registration aseprite-studio, the extension ID aseprite-studio-live and the ASEPRITE_ environment variables. If an old registration points to another folder, check it before removing or replacing it.

## From the local archive

Run these commands in the directory containing the .tgz. npm needs access to its registry for dependencies. If using PowerShell with script restrictions, the npm and installed executable .cmd shims can be used.

```sh
npm install --global --ignore-scripts ./aseprite-studio-mcp-0.9.0-beta.6.tgz
aseprite-studio-mcp doctor
aseprite-studio-mcp install --client codex --dry-run
```

No installation hook edits your client configuration. Do not register a transient npx download. Use --dir with a stable writable local directory, preferably on a volume that supports hard links. Default artwork storage in the installed package is Documents/Aseprite Studio under the current home. The source checkout retains its sprites folder.

After registration, add the optional [project Agent Skill](skill.md) for reviewed pixel edits.

## Client setup

| Client | Action | Check |
|---|---|---|
| Codex | `aseprite-studio-mcp install --client codex` | `codex mcp get aseprite-studio` |
| Claude Code | `aseprite-studio-mcp install --client claude` | `claude mcp get aseprite-studio` |
| [Google Antigravity](antigravity.md) | `aseprite-studio-mcp install --client antigravity --project` | `aseprite-studio-mcp doctor --client antigravity --project` |
| Cursor | `aseprite-studio-mcp install --client cursor --project` | `cursor-agent mcp list-tools aseprite-studio` |

Antigravity supports ~/.gemini/config/mcp_config.json and project .agents/mcp_config.json. Reload /mcp after setup. Omit --project for user scope. The first two commands delegate to the installed CLI for user scope. Cursor uses ~/.cursor/mcp.json by default. Run --project from the intended project root for .cursor/mcp.json or Claude Code .mcp.json. Project JSON includes local absolute paths. Avoid committing it without review. Check client trust prompts before allowing the server. Cursor CLI can enable a reviewed server with `cursor-agent mcp enable aseprite-studio`. Refresh or start a new client session. For a basic check ask the agent to call status, create a small sprite under a fresh name, then analyze it.

Use `config --client codex` for a TOML snippet and `config --client claude` or `config --client cursor` for JSON. Use --compact for four tools under aseprite-studio-compact. The normal profile has 22 tools. Use --name to choose an alternative. Existing conflicting registrations are preserved. Claude Code may report an existing registration as an error. Verify it with mcp get. JSON with comments is left untouched. After moving Node or the server, remove only the obsolete entry and install again.

## Executable and configuration

ASEPRITE_PATH overrides executable discovery. macOS accepts the application bundle or the binary inside. ASEPRITE_STEAM_LIBRARY points to the directory containing steamapps. Windows discovery uses Program Files, LocalAppData and common Steam locations. Linux checks Steam locations and PATH. Discovery does not grant access across a Flatpak sandbox. ASEPRITE_CONFIG_DIR must match the editor's own configuration root if it differs from the default. Set overrides before running install or doctor.

```powershell
$env:ASEPRITE_PATH = 'D:\Games\Aseprite\Aseprite.exe'
aseprite-studio-mcp doctor --dir 'D:\Pixel Art'
```

```sh
ASEPRITE_PATH="/opt/aseprite/aseprite" aseprite-studio-mcp doctor --json
```

## Optional Live bridge

Close the editor after saving your work. Run `aseprite-studio-mcp extension --dry-run` to check the target, then `aseprite-studio-mcp extension`. The command backs up a changed Studio installation under studio-backups in the Aseprite settings folder. Identical installs are skipped. Alternatively use the .aseprite-extension archive in Preferences. Install just one copy. Restart Aseprite, check the two specific file prompts, and run `aseprite-studio-mcp doctor --live`. See [Live mode](live.md) for the local trust boundary and recovery.

## Diagnostics

- doctor reports executable discovery, optional client CLI availability, matching installed extension files, a workspace hard link and a real stdio handshake. Generic client checks discover binaries and common app locations. Use doctor --client antigravity for a configuration match in the selected scope. No diagnostic signs in or calls a cloud model.
- The smoke test creates a temporary Korean-named sprite, saves and reopens it, compares 100 and 1001 ms timing, checks frame 2 RGBA and requires a PNG response. It removes the temporary job directory. The selected parent may be created.
- --live asks the running GUI for its extension version. --compact tests the four-tool profile without Live. --json gives machine-readable checks, including local paths. Redact before sharing.
- Exit code 1 indicates a failed required check. INFO is optional. For missing executable set ASEPRITE_PATH, for workspace errors change --dir, and for differing Live versions install the matching extension and restart.

## Removal

Use `codex mcp remove aseprite-studio` or `claude mcp remove --scope user aseprite-studio`. In Cursor or a project JSON remove just the named entry. For Antigravity use `agy mcp remove aseprite-studio` for global entries or remove only that server from the workspace JSON. Disable or remove Studio Live from Preferences if desired. Uninstall the global CLI with `npm uninstall -g aseprite-studio-mcp`. Preserve your artwork directory.

[Codex MCP](https://developers.openai.com/codex/mcp/) · [Claude Code MCP](https://code.claude.com/docs/en/mcp) · [Cursor MCP configuration](https://cursor.com/guides/coding-agent-mcp) · [Aseprite CLI](https://www.aseprite.org/docs/cli/)
