# Google Antigravity · beta 2

Use [Google's MCP configuration](https://antigravity.google/docs/mcp/) with the local stdio server. Node 22.16+ and Aseprite with scripting are required. The [installation guide](install.md) covers the source checkout and the packaged CLI. The application, IDE and CLI use the same configuration format. We tested a real model session in **Antigravity CLI 1.6.1 on macOS**. Desktop and IDE chat have not been separately exercised.

## Register one scope

From a trusted test workspace, choose a stable artwork folder. Use the same scope, profile, name and directory for the check.

```sh
aseprite-studio-mcp install --client antigravity --project --dir ./art --dry-run
aseprite-studio-mcp install --client antigravity --project --dir ./art
aseprite-studio-mcp doctor --client antigravity --project --dir ./art
```

For user-wide access, omit --project in both commands. The installer merges the chosen entry into these JSON files. Keep project-specific paths out of source control.

| Scope | File |
|---|---|
| User | `~/.gemini/config/mcp_config.json` |
| Project | `<workspace>/.agents/mcp_config.json` |

The installer leaves older IDE profiles alone. A legacy symlink to the current global file stays in place. It refuses broken links and project links outside .agents. Existing entries with different settings or disabled servers are preserved. JSON with comments needs manual merging. Use `aseprite-studio-mcp config --client antigravity` for the snippet. Use --name to choose another ID. Avoid duplicate IDs across scopes.

Restart or reload the client. Open /mcp in the CLI or the MCP Servers panel in the app. Restricted workspaces may block local definitions. Only trust workspaces you have reviewed. The CLI command `agy mcp list` shows user registrations. Check project registrations from inside that workspace. For a user entry, remove it with `agy mcp remove aseprite-studio`. For a project entry remove only the matching JSON key.

## Verify the connection

The default doctor lists detected desktop and CLI locations separately. Targeted doctor checks that at least one client is detected, the selected configuration is enabled and its Node path, arguments and environment match this installation. It then runs a private stdio smoke test with Aseprite. It never invokes a model, logs in, prints other server definitions or executes a command read from the config. If the configured directory is different, pass the same --dir used at install. With --live, the extension must match and Aseprite must be running.

For four tools, install and check with --compact. The default compact ID is aseprite-studio-compact. Use pixel_art instead of create and inspect or read_pixels instead of analyze in that profile. Live requires the full profile.

## Reproduce the real CLI check

Use an empty, trusted workspace and fresh output name. A signed-in agent may send the request, tool metadata and results to Google and use your quota. Use the interactive approval flow where possible. The installer never changes [tool permissions](https://antigravity.google/docs/settings/). Headless requests can be denied even if the CLI exits with status zero. For our isolated run we explicitly allowed only mcp(aseprite-studio/status), mcp(aseprite-studio/create) and mcp(aseprite-studio/analyze) in that session. Check actual tool results and output files.

> Use only aseprite-studio. Call status, then create an 8×8 transparent sprite named AgyStar. Use colors {"x":"#28AE91"} and patches [{"layer":1,"frame":1,"x":2,"y":2,"rows":[".x.","xxx",".x."]}]. Call analyze on AgyStar and return the editor version, verified flag and visible count.

![Five teal pixels from the Antigravity check](../examples/AgyStar.png)

[Editable output](../examples/AgyStar.aseprite) · Expected result on our test host was Aseprite 1.3.18.7-arm64, verified true, five visible pixels and 59 clear pixels. A separate Aseprite process reopened the sprite and checked all 64 RGBA values. This was a batch tool test. It did not use the Live GUI tools.

For developers with a private `agy --output-format stream-json` log of that exact task, run `npm run test:antigravity -- /absolute/path/to/run.jsonl /absolute/path/to/art` in a built checkout. It checks the three completed calls and reopens the saved file without sending a model request. Keep those logs private.
