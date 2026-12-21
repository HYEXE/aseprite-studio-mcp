# Aseprite Studio MCP

**Beta 4** checks Live versions before editing. Use `aseprite-studio-mcp doctor --live --recover` to reconnect after an interrupted request. [See what changed](CHANGELOG.md) or [set up Google Antigravity](docs/antigravity.md).

**Draw a sprite, review the changed pixels, then save a new copy.** Aseprite Studio MCP connects MCP clients to your local Aseprite installation. Work on files in batch mode or on an open tab with the optional Live extension.

[한국어](README.ko.md) · [Install](docs/install.md) · [Demo gallery](docs/gallery.md) · [Tool guide](docs/operations.md) · [Release notes](CHANGELOG.md) · [MIT](LICENSE)

![Pip, a fox courier, standing on the stone road in Orchard Village](examples/Orchard.png)

[Open the layered village](examples/Pip-Orchard-Village.aseprite) · [Download the offline player](https://github.com/HYEXE/aseprite-studio-mcp/releases/download/v0.9.0-beta.4/aseprite-studio-gallery.html) · [Build it from tiles](docs/maps.md)

## Try the beta

Bring Node.js 22.16+ and a scripting-enabled copy of [Aseprite](https://www.aseprite.org/). The editor is licensed separately. This is an independent project by HYEXE, unaffiliated with the Aseprite developers.

**From [npm](https://www.npmjs.com/package/aseprite-studio-mcp)**

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@beta
aseprite-studio-mcp doctor
```

**From a source checkout** run these commands in the project directory.

```sh
npm ci --ignore-scripts
npm run build
node server.mjs doctor
node server.mjs install --client codex --dry-run
```

**From the beta archive** use `npm install -g --ignore-scripts ./aseprite-studio-mcp-0.9.0-beta.4.tgz`. The CLI below assumes a global install. For source builds substitute `node server.mjs` for `aseprite-studio-mcp`.

| Client | Choose one registration | Check |
|---|---|---|
| Codex | `aseprite-studio-mcp install --client codex` | `codex mcp get aseprite-studio` |
| Claude Code | `aseprite-studio-mcp install --client claude` | `claude mcp get aseprite-studio` |
| Google Antigravity | `aseprite-studio-mcp install --client antigravity --project` | `aseprite-studio-mcp doctor --client antigravity --project` |
| Cursor | `aseprite-studio-mcp install --client cursor --project` | `cursor-agent mcp list-tools aseprite-studio` |

Use `--dir` to choose a writable art folder. The installed default is Documents/Aseprite Studio under your home directory. A source checkout uses sprites. The MCP registration remains **aseprite-studio** for compatibility. Review client prompts and start a new session after registration. [Platform paths, manual configuration and removal](docs/install.md)

## First session

Ask your agent to try this on an unused output name.

> Use aseprite-studio to create a transparent 16×16 sprite named star with a five-pixel gold plus at the center. Render it at 16×. Review a change to make the center white. Save as star-v2 only if exactly one pixel changes.

The agent can call create, render, review and edit. Passing the optional reviewId checks the source snapshot and normalized plan again. The optional guard limits the net number of changed pixels. Existing outputs are refused. [Exact request examples and limits](docs/operations.md)

## What can I make?

| Idle · 6 frames | Walk · 8 frames |
|:---:|:---:|
| ![Idle animation](examples/Idle.gif) | ![Walk animation](examples/Walk.gif) |

- **Sprites** — Draw lines, shapes and patterns, edit nested image layers and inspect raw or composited pixels.
- **Repairs** — Measure palette violations, alpha, symmetry and isolated pixels. [Inspect the four-pixel repair](examples/repair/compare.png).
- **Animation** — Edit tags, timing and cels. Compare frame transitions and export sheets, onion previews and GIFs. [Animation guide](docs/animation.md)
- **Maps** — Build native tilemaps and export Tiled JSON, tile sheets and timed actor positions. [Map guide](docs/maps.md)

## Choose the smallest setup that fits

The default profile has 12 batch tools and 10 Live tools. For new artwork and inspection only, add `--compact` when registering. The second profile registers as aseprite-studio-compact and offers pixel_art, inspect, read_pixels and render.

To edit unsaved work, save current changes and close Aseprite. Run `aseprite-studio-mcp extension`, reopen the editor, then run `aseprite-studio-mcp doctor --live`. Only the two specific local file prompts are needed. [Live instructions](docs/live.md) · [Local trust boundary](SECURITY.md)

## Beta coverage

Antigravity CLI 1.6.1 called status, create and analyze in an authenticated agent session. A separate process verified [the saved sprite](examples/AgyStar.aseprite). Desktop and IDE chat remain untested. Real editor tests used macOS Apple Silicon with Steam Aseprite 1.3.18.7, API 42. Linux ARM64 ran Node and stdio tests. Windows paths have unit coverage. Windows and Linux editor behavior still needs real-device testing. Codex and Claude Code ran tool calls locally. Claude used a deterministic model fixture. Cursor CLI listed tools and its configuration passed a separate SDK test. [Detailed evidence in Korean](docs/validation.ko.md)

[Contributing](CONTRIBUTING.md) · [Release process](docs/release.md) · [Earlier benchmark methodology](bench/README.md) · [Attribution](NOTICE.md)
