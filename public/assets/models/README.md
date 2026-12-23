# Meshy GLB drop-ins

Place optimized `.glb` files here and point `src/data/assets.json` at them.

Recommended pipeline:

```bash
npx gltf-transform optimize input.glb public/assets/models/ships/destroyer.glb --compress meshopt --texture-compress ktx2
```

Missing files fall back to procedural composite meshes. Do not commit huge source exports.
