# Aseprite Studio Agent Skill

The **server** supplies the tools. The **Skill** tells the agent how to choose them, preserve the original, preview a repair and verify the saved pixels. Use the default full tool profile for this workflow.

## Install in a project

Install [Aseprite](https://www.aseprite.org/) and Node.js 22.16+, then follow the [client setup guide](install.md) to register the server. If your client already installed the server from the [official MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.HYEXE%2Faseprite-studio-mcp/versions/latest), keep just one registration. Its ID in the Registry is `io.github.HYEXE/aseprite-studio-mcp`. The local registration normally uses `aseprite-studio`.

Use the installed CLI from the intended workspace root. Run **one** matching command below. Add `--dry-run` to preview the path. Installing a skill never changes tool permissions, registers an MCP server or sends a model request.

| Client | Command | File | Request |
|---|---|---|---|
| [Codex](https://developers.openai.com/codex/skills/) | `aseprite-studio-mcp skill --client codex` | `.agents/skills/aseprite-studio/SKILL.md` | `$aseprite-studio` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `aseprite-studio-mcp skill --client claude` | `.claude/skills/aseprite-studio/SKILL.md` | `/aseprite-studio` |
| [Cursor](https://cursor.com/docs/context/skills) | `aseprite-studio-mcp skill --client cursor` | `.cursor/skills/aseprite-studio/SKILL.md` | `/aseprite-studio` |
| [Google Antigravity](https://antigravity.google/docs/skills/) | `aseprite-studio-mcp skill --client antigravity` | `.agents/skills/aseprite-studio/SKILL.md` | Ask to load the aseprite-studio skill |

Codex and Antigravity share the same project copy. If your Cursor version already discovers that copy, avoid adding another. Restart the client after installation. Check the enabled tools and review each permission request. Use trusted artwork only. Tool outputs can include file paths and images.

The installer preserves differing copies and refuses linked targets. To upgrade, review the differences, move your previous folder outside the discovery path and install again. To remove a skill, move its folder outside that path. For manual setup, copy the entire [skill directory](../skills/aseprite-studio/SKILL.md) including `agents/openai.yaml` to the corresponding location above.

## Test the repair loop

Start a new session in a test project. Prefix the request with the invocation above and choose unused filenames.

> Make a transparent 12×12 pixel heart called Ruby with a #352447 outline, #E64B65 fill and one #FFF1C1 highlight. For this exercise include one bright green #00FF00 pixel inside. Locate the violation against the intended three colors. Fix only that pixel to the fill color in RubyFixed and verify the repair.

Check for a separate original and repair. Expect one palette violation before, zero after and a one-pixel difference. The Skill asks for a Pixel receipt with measured results. Check the actual tool trace and file contents too. A successful client exit alone does not prove a repair.

Use [Live mode](live.md) only for an open editor tab. Install a matching extension, inspect the latest state and never repeat an edit automatically after a timeout.
