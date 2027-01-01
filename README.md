# ![Aseprite Studio MCP — Pip the fox courier walks through Orchard Village](.github/assets/orchard.gif)

<div align="center">

**Draw sprites, animate characters and build tilemaps with your AI agent.**

[![npm beta](https://img.shields.io/npm/v/aseprite-studio-mcp/beta?label=npm%20beta&color=cf5836)](https://www.npmjs.com/package/aseprite-studio-mcp)
[![CI](https://github.com/HYEXE/aseprite-studio-mcp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/HYEXE/aseprite-studio-mcp/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-5767a3)](https://github.com/HYEXE/aseprite-studio-mcp/blob/main/LICENSE)

[한국어](README.ko.md) · [Demo](https://hyexe.github.io/aseprite-studio-mcp/) · [Install](#quick-start) · [Examples](#examples) · [Live](#live-editing) · [Docs](docs/operations.md)

</div>

Aseprite Studio MCP connects **Codex, Claude Code, Cursor and Google Antigravity** to your local [Aseprite](https://www.aseprite.org/). Preview exactly which pixels will change before saving a new copy, or watch your agent draw in an open tab.

## Quick start

You need **Node.js 22.16+** and **Aseprite with Lua scripting** (sold separately). The first example runs with the editor closed.

```sh
npm install -g --ignore-scripts aseprite-studio-mcp@beta
aseprite-studio-mcp doctor
```

**Choose one client.** Expand its instructions, run the registration command, then start a new session. Add `--dry-run` to an install command to preview the configuration.

<details>
<summary><strong>Codex</strong> · User account</summary>

```sh
aseprite-studio-mcp install --client codex
codex mcp get aseprite-studio
```

</details>

<details>
<summary><strong>Claude Code</strong> · User account</summary>

```sh
aseprite-studio-mcp install --client claude
claude mcp get aseprite-studio
```

</details>

<details>
<summary><strong>Cursor</strong> · Current project</summary>

Run the first command from your project root. Review the new entry in `.cursor/mcp.json` and enable it in Cursor. With the Cursor CLI, check the tool list after enabling the server.

```sh
aseprite-studio-mcp install --client cursor --project
cursor-agent mcp list-tools aseprite-studio
```

</details>

<details>
<summary><strong>Google Antigravity</strong> · Current project</summary>

Run from your project root. Review `.agents/mcp_config.json`, then reload the server in `/mcp`. [Antigravity setup and permissions](docs/antigravity.md)

```sh
aseprite-studio-mcp install --client antigravity --project
aseprite-studio-mcp doctor --client antigravity --project
```

</details>

The npm package saves artwork in `~/Documents/Aseprite Studio` by default. Pass `--dir` when registering to choose another folder. [Other install options and troubleshooting](docs/install.md)

### Add the Agent Skill

Run `aseprite-studio-mcp skill --client codex` in your project. Substitute `claude`, `cursor` or `antigravity` for your client. Start a fresh session and ask the agent to use the Skill to check a sprite, review an edit and verify the saved difference. [Skill guide](docs/skill.md) · [Agent Skill benchmark and Mochi demo](bench/skill/README.md) · [MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.HYEXE%2Faseprite-studio-mcp/versions/latest)

### Try a one-pixel edit

Paste this into your agent with the default tool profile. Choose fresh names if the files already exist.

> Use aseprite-studio to draw a gold plus sign on a transparent 9×9 canvas. Use exactly five pixels, centered at (4, 4). Save it as star and show me a 16× preview. Review a change that turns only the center white. If exactly one pixel changes, save the reviewed edit as star-v2 and compare the two files.

![Gold plus, white center and a single pink dot showing the change](docs/media/star-review.png)

**Left to right** · `star.aseprite` · `star-v2.aseprite` · the one changed pixel in pink.

Batch edits leave the original intact. To enforce the one-pixel limit, set `guard.maxPixels` to `1` in both `review` and `edit`. Pass the returned `reviewId` to `edit` to check that the source and plan still match.

## Examples

### Repair four pixels

![Potion before repair, after repair and a pink mask marking the four changed pixels](examples/repair/compare.png)

The repair removes one stray pixel, restores an opaque highlight and replaces two bright green pixels. Copy the [original](examples/repair/potion.aseprite) and [repair](examples/repair/elixir.aseprite) into your art folder, then ask your agent to compare `potion` and `elixir` with `compare_images`.

### Animate Pip

[Scrub Pip’s animation frames](https://hyexe.github.io/aseprite-studio-mcp/?lang=en#pip) or [explore the village layers](https://hyexe.github.io/aseprite-studio-mcp/?lang=en#village) in your browser.

| Idle · 6 frames | Walk · 8 frames |
| :---: | :---: |
| ![Pip waiting](examples/Idle.gif) | ![Pip walking](examples/Walk.gif) |

Try the [layered character](examples/Pip-Courier.aseprite). Ask your agent to check the Walk tag for frames that differ from 100 ms, then generate an [onion-skin preview](examples/Walk-onion.png). [Animation guide](docs/animation.md)

### Build the village in the banner

Pip follows a **124-frame route** across two tile layers. Open the [editable village](examples/Pip-Orchard-Village.aseprite) in Aseprite or download the [offline player](https://raw.githubusercontent.com/HYEXE/aseprite-studio-mcp/main/docs/gallery.html) and turn on **Path grid** to inspect each step.

[Tilemap guide](docs/maps.md) · [Tiled map](examples/village/map.tmj) · [Route data](examples/village/route.json) · [Full demo gallery](docs/gallery.md)

## Live editing

Save your work and close Aseprite. Install the optional extension with the same CLI you registered.

```sh
aseprite-studio-mcp extension
```

Reopen Aseprite and run `aseprite-studio-mcp doctor --live`. Allow the extension to read `request.json` and write `response.json` in `studio-live`. Then ask your agent to call `live_status` and create a **new tab** for its first drawing.

<details>
<summary><strong>Connection interrupted or versions out of sync?</strong></summary>

- If the installed version is old, update the extension. If only the running version is old, restart Aseprite.
- If a stopped client left a lock, run `aseprite-studio-mcp doctor --live --recover`. Inspect the canvas before retrying an edit. It may already have applied.
- If Aseprite cannot be found, set `ASEPRITE_PATH` to its executable. [Platform paths](docs/install.md) · [Live recovery](docs/live.md)

</details>

Use a trusted art folder. Live mode can access unsaved work. Other processes under your OS account can access the local mailbox, and your AI client may send tool results to its provider. [Security notes](SECURITY.md)

## Tool profiles

| Profile | Tools | Best for |
| --- | --- | --- |
| Default | 12 batch + 10 Live | Editing, analysis, animation and tilemaps |
| `--compact` | `pixel_art`, `inspect`, `read_pixels`, `render` | Drawing new sprites with a smaller tool list |

Add `--compact` when registering to use `aseprite-studio-compact`. The default server is `aseprite-studio`.

## Tested with

Real models in the Codex, Cursor and Antigravity CLIs each created and analyzed an 8×8 sprite. A separate Aseprite process verified all 64 pixels. Claude Code ran the same three tools with local model responses. These were batch tests. Live editing was tested separately on macOS Apple Silicon with Aseprite 1.3.18.7.

CI checks the package on macOS, Windows and Linux. Windows and Linux editor sessions and desktop chat still need testing. [Test notes in Korean](docs/validation.ko.md) · [Benchmarks](bench/README.md)

## Contribute

Tried it with another editor build? [Report a bug](https://github.com/HYEXE/aseprite-studio-mcp/issues/new/choose) with your OS, client version and a small example you can share. Remove private paths and artwork first.

[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Release process](docs/release.md) · [MIT license](LICENSE) · [Attribution](NOTICE.md)

Aseprite Studio MCP is an independent [Model Context Protocol](https://modelcontextprotocol.io/) server by HYEXE, unaffiliated with the Aseprite developers.
