# 3D Sculpture Models — License & Attribution

This directory stores GLB model files for the Time Garden sculpture system.

## Licensing Policy

Only models with **CC0 (Public Domain)** or **CC-BY (Attribution)** licenses are accepted.
Models requiring payment, non-commercial licenses, or proprietary licenses are NOT permitted.

## Model Registry

| Model File | Sculpture Name | Source | License | Author |
|---|---|---|---|---|
| *(placeholder — no GLB files downloaded yet)* | | | | |

## Recommended Free Model Sources (CC0 priority)

1. **Poly Pizza** (poly.pizza) — All CC0, stylized/low-poly, direct GLB download
2. **Quaternius** (quaternius.com) — CC0 stylized asset packs (characters, creatures, props)
3. **Kenney** (kenney.nl) — CC0 game assets
4. **Sketchfab** — Filter by CC0 / CC-BY only
5. **OpenGameArt** — Verify CC0/CC-BY per asset
6. **Poly Haven** — CC0, mainly HDR/textures for rendering quality

## Adding New Models

1. Download the GLB file from a CC0/CC-BY source
2. Place it in this directory with a descriptive filename (e.g., `time-traveler.glb`)
3. Add an entry to the registry table above with: filename, sculpture name, source URL, license type, author name (if CC-BY)
4. Verify the `modelFile` path in `src/data/sculptures.ts` matches the filename

## Fallback Behavior

If a GLB file is missing or fails to load, the system automatically falls back to the procedural geometry model defined in `src/data/sculptureModels.ts`. This ensures no blank screens or broken UI.
