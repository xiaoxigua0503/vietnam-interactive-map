# Đông Sơn cosmic face artwork

The finale is a cultural interpretation of the Ngọc Lũ drum face, not a museum facsimile.
Only its decorated circular face is shown; no instrument body or support is modeled.

## Artwork attribution

The existing [Ngọc Lũ vector drawing](trongdong/assets/ngoclu-face.svg) is
[Trong Dong Ngoc Lu.svg by Ebaychatter0](https://commons.wikimedia.org/wiki/File:Trong_Dong_Ngoc_Lu.svg),
licensed under [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/).

The finale's derived visual artwork remains under CC BY-SA 3.0. Changes: the source's
central twelve-ray sun is replaced with fourteen rays; tangent-circle, dot, sawtooth,
and chevron bands are added; source strokes become a bronze relief with casting grain,
patina and varying roughness. The drawing's distinctive feathered ceremonial figures,
animals and long-beaked birds are preserved. Attribution is also visible in the finale.
This notice concerns the derived artwork, not unrelated project code.

## Cultural references

- [Vietnam National Museum of History: Trống Ngọc Lũ](https://baotanglichsu.vn/vi/Articles/1001/73637/bao-vat-quoc-gia-trong-ngoc-lu.html): fourteen-ray raised sun, sixteen ornamental bands, geometric and tangent-circle patterns, ceremonial scenes, deer and birds.
- [Cultural Heritage Department: Trống đồng Ngọc Lũ](https://dsvh.gov.vn/trong-dong-ngoc-lu-3014): raised fourteen-pointed central sun, geometric bands and scenes of daily life.

The new composition follows these motif families without claiming to reproduce the
exact arrangement or count of every figure on the original artifact.

## Rendering and formation

The vector is baked at 4096 pixels (resized to 3072 on smaller/constrained devices),
never enlarged from the 500-pixel rubbing. One mask supplies the bronze color,
raised relief, roughness, particle destination samples and the material's reveal.
The same GLSL timing function drives particle settlement and bronze emergence:
central sun, inner geometric bands, ceremonial figures, animals, Lạc birds, outer bands.
Relief and the ornament share one lossless texture; the shader derives roughness to reduce GPU memory.
Points spiral in and land on actual strokes before those strokes become bronze;
the dark substrate resolves locally behind each band. No whole-image opacity reveal
is used. All ornament points finish fading out by the settled composition.

Particle counts start at 7,500 / 19,000, plus 480 / 1,100 distant stars. Sustained slow
frames reduce ornament density and rendering resolution. The soft nebula is baked once
instead of evaluating full-screen fractal noise every animation frame. Motion and the shader clock
freeze for reduced motion, with the fully resolved face shown immediately after load.

A single 2.6-second warm light wave follows actual surface/particle completion.
[finale-assembly.js](finale-assembly.js) generates the shared shader schedule and
derives completion from the outermost rendered target. The wave adds motif-weighted
light to the existing material; it changes neither geometry nor opacity. A sparse
64 / 128-point rim trace dissolves as the wave fades. Only playback/Replay resets
the one-shot state; resize and motion preference changes cannot rearm it. Reduced
motion substitutes a 1.4-second gentle surface highlight, then stops the render loop.
Run the lifecycle/schedule regression check with `node tests/finale-awakening.mjs`.

## Preparation lifecycle

[tools/finale-artwork.js](tools/finale-artwork.js) retains the source drawing and
added motif construction; [tools/bake-finale.mjs](tools/bake-finale.mjs) writes the
lossless 4096px ornament, soft nebula and matching destination indices into
[public/finale/](public/finale/). The bake verifies lossless decoded pixel identity.
Bronze color, grain, patina and roughness are evaluated in the surface shader;
none of the per-pixel authoring computation runs on the visitor's main thread.
The ornament itself remains full resolution, with no lossy texture compression.

Decoded artwork and one GPU scene are cached for re-entry. Inactive visits have
no finale render loop. GPU resources are disposed on page unload or context
failure. The initial lightweight loading shell paints before GPU work begins.
Exploration rendering is suspended while the finale is open; cancelling pending
preparation cannot reopen the closed host. First-use GPU upload/compilation may
still take time, especially under software WebGL, and is distinct from the
unchanged 21-second formation sequence.
