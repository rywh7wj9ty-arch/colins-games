# Puffland art assets

Painted background and texture art for Puffland, in a bright, glossy cartoon platformer style. All art is original: no characters, logos or text.

Each asset comes as a `.webp` (quality 85, the one to load in the game) and a `.png` fallback. The PNG fallbacks are 256-colour palette PNGs with dithering, to keep the folder small. Total size of this folder: 3.8 MB.

The source images were generated at 1280x720 (backdrops) and 1024x1024 (tiles), then upscaled with Lanczos and lightly sharpened to the sizes below.

| File | Use | Size (px) | Transparent | File size |
|---|---|---|---|---|
| `sky.webp` | Furthest backdrop: blue sky gradient with fluffy clouds. Opaque. | 2048x1152 | No | 45 KB |
| `sky.png` | Furthest backdrop: blue sky gradient with fluffy clouds. Opaque. | 2048x1152 | No | 309 KB |
| `mountains.webp` | Distant parallax layer: rounded blue-lavender mountains. Magenta keyed out, trimmed to content. | 2048x560 | Yes | 49 KB |
| `mountains.png` | Distant parallax layer: rounded blue-lavender mountains. Magenta keyed out, trimmed to content. | 2048x560 | Yes | 72 KB |
| `hills.webp` | Mid-ground parallax layer: rolling striped/dotted green hills with round trees. Magenta keyed out, trimmed to content. | 2048x357 | Yes | 78 KB |
| `hills.png` | Mid-ground parallax layer: rolling striped/dotted green hills with round trees. Magenta keyed out, trimmed to content. | 2048x357 | Yes | 115 KB |
| `cave_bg.webp` | Underground cave backdrop: bright teal rock, cyan and purple crystals, warm lanterns. | 2048x1152 | No | 277 KB |
| `cave_bg.png` | Underground cave backdrop: bright teal rock, cyan and purple crystals, warm lanterns. | 2048x1152 | No | 916 KB |
| `cave_fg_mid.webp` | Cave mid/foreground parallax layer: stalactites along the top, rock pillars and stalagmites along the bottom, transparent middle. Magenta keyed out. | 2048x1152 | Yes | 249 KB |
| `cave_fg_mid.png` | Cave mid/foreground parallax layer: stalactites along the top, rock pillars and stalagmites along the bottom, transparent middle. Magenta keyed out. | 2048x1152 | Yes | 382 KB |
| `ground_tile.webp` | Grassland ground texture: green grass lip over orange-brown pebbly dirt. Seamless left-to-right (tile horizontally). Not seamless top-to-bottom, since the grass is only on top. | 512x512 | No | 79 KB |
| `ground_tile.png` | Grassland ground texture: green grass lip over orange-brown pebbly dirt. Seamless left-to-right (tile horizontally). Not seamless top-to-bottom, since the grass is only on top. | 512x512 | No | 177 KB |
| `cave_tile.webp` | Cave rock texture: glossy teal crystal rock. Seamless both horizontally and vertically. | 512x512 | No | 65 KB |
| `cave_tile.png` | Cave rock texture: glossy teal crystal rock. Seamless both horizontally and vertically. | 512x512 | No | 204 KB |
| `title_bg.webp` | Title-screen vista of the grassland world, no characters or text. | 2048x1152 | No | 233 KB |
| `title_bg.png` | Title-screen vista of the grassland world, no characters or text. | 2048x1152 | No | 636 KB |

## Notes

- `mountains`, `hills` and `cave_fg_mid` were generated on a magenta background, which was keyed out to transparency with a soft edge and the magenta fringe removed. They are trimmed vertically but keep their full width.
- These three parallax layers are **not** seamless left-to-right. Making them tile introduced visible cut or ghosting artefacts, so the clean keyed versions are shipped. When repeating them, either mirror every other copy or place them so the join is hidden.
- `ground_tile` is seamless horizontally only. Stack copies side by side, not vertically.
- Suggested layer order for the grassland: `sky`, then `mountains`, then `hills`, then the ground built from `ground_tile`. For the cave: `cave_bg`, then `cave_fg_mid`.
