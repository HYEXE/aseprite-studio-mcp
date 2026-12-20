# Aseprite Studio MCP demo gallery

[Download the self-contained player](https://github.com/HYEXE/aseprite-studio-mcp/releases/download/v0.9.0-beta.2/aseprite-studio-gallery.html) or open **docs/gallery.html** from this checkout in a browser. Everything needed for playback is embedded. Each download button returns an editable Aseprite file.

## 01　Orchard Village

![Pip in Orchard Village](../examples/Orchard.png)

Pause the 10.16-second delivery route, scrub to frame 29, then enable **Path grid**. The pink dot is the courier's anchor. The player reconstructs all 124 frames from the two tile sheets and the pose atlas. The ground check is a single-point test.

[Layered village](../examples/Pip-Orchard-Village.aseprite) · [Map](../examples/village/map.tmj) · [Terrain](../examples/village/tiles-1.png) · [Scenery](../examples/village/tiles-2.png) · [Pip](../examples/village/actor.png) · [Route](../examples/village/route.json)

Keep the files from examples/village together. [Reproduction guide](maps.md)

## 02　Pip the courier

| Idle · 1.14 s | Walk · 0.80 s |
|:---:|:---:|
| ![Pip waiting](../examples/Idle.gif) | ![Pip walking](../examples/Walk.gif) |

Open the [sprite](../examples/Pip-Courier.aseprite). Ask your client to analyze Walk on layer 3 with ground 42 and expectedMs 100. The [onion preview](../examples/Walk-onion.png) separates neighboring silhouettes from the current pose. [Frame metrics](animation.md)

## 03　A four-pixel repair

![Before, after and difference mask](../examples/repair/compare.png)

The third panel marks every changed pixel. Copy [potion.aseprite](../examples/repair/potion.aseprite) and [elixir.aseprite](../examples/repair/elixir.aseprite) into the artwork directory. Ask for compare_images with source potion and other elixir. Expect four changed pixels. Symmetry is a design choice specific to this example.

## 04　Last light

![Dusk over the water](../examples/lighthouse.png)

Three layers separate the sky, sea and lighthouse. Run `node examples/lighthouse.mjs` from the checkout to print a reproducible create request. [Source artwork](../examples/lighthouse.aseprite) · [Drawing operations](operations.md)

Rebuild the offline player with `npm run gallery` after changing assets. The [MIT license](../LICENSE) covers the original examples.
