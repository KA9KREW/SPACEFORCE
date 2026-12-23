# Meshy GLB drop-ins

Place optimized `.glb` files here and point `src/data/assets.json` at them as paths relative to the site root, for example `assets/models/ships/destroyer.glb`, `assets/models/monsters/guardian.glb`, or `assets/models/invaders/dreadnought.glb`. The loader prefixes `import.meta.env.BASE_URL`.

Recommended pipeline:

```bash
npx gltf-transform optimize input.glb public/assets/models/ships/destroyer.glb --compress meshopt --texture-compress ktx2
```

Missing files fall back to procedural composite meshes. Do not commit huge source exports.
