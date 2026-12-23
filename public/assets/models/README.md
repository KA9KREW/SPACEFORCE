# Meshy GLB drop-ins

Validated ship and starbase hulls live in `public/models/` and are mapped in `src/data/assets.json` as paths relative to the site root, for example `models/destroyer.glb` and `models/doomStar.glb`. Faction flagships, monsters, invaders, orbital stations, transports, freighters, and strike fighters live in `public/assets/models/`. Orbital colony-sky sprites live in `public/assets/colony/sprites/`. Painted planetscapes live in `public/assets/biomes/`. The loader prefixes `import.meta.env.BASE_URL`.

Look 1 uses the Meshy hull. Looks 2–4 keep the procedural chassis silhouettes. Missing files fall back to procedural composite meshes.

The current pack uses `KHR_mesh_quantization` + `EXT_texture_webp`, so a Draco or KTX2 decoder is not required.
