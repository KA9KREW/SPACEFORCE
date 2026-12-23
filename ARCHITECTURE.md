# SpaceForce architecture

SpaceForce is a Vite + React + Three.js 4X slice. Keep the four source lanes isolated so Cursor edits stay local.

## Lanes

| Lane | Path | May import | Must not import |
| --- | --- | --- | --- |
| Data | `src/data/` | nothing from sim/render/ui | React, Three.js |

Pass 6 adds MOO2 turn summaries, planet surface home screens, ship-by-ship tactical initiative, and a Web Audio music sequencer in `src/audio/music.ts`. Random events wait through a 10-turn grace period, then fire on a 12–18 turn cooldown.

The ship designer now stores MOO2-style weapon banks, armor, battle computers, and a `chassisStyle` look on each `ShipDesign`. Legacy saves that only have `weapons: ComponentId[]` hydrate into banks on load.

Techs, random events, GNN milestone copy, and monster stats live in `src/data/`. The sim owns research unlocks, the seeded event engine, news queues, vault placement, and monster movement.
| Sim | `src/sim/` | `src/data/` | React, Three.js, DOM |
| Render | `src/render/` | `src/data/`, `src/sim/` types | React UI state |
| UI | `src/ui/`, `src/App.tsx` | all of the above | direct WebGL calls |
| Audio | `src/audio/` | nothing from sim | game rules |

`src/sim` is a pure, serializable reducer: `createGame` + `applyCommand`. RNG is mulberry32 with `rngState` stored on `GameState`. Saves are JSON in `localStorage`.

Pass 5 adds `src/sim/blitz.ts` (mirrored 1v1 galaxy, draft, simultaneous turns, empire score), `src/sim/glicko2.ts`, and `src/sim/replay.ts`. `src/net/` talks to the optional Cloudflare Worker in `worker/`. UI still only renders `GameState` and dispatches commands.

## Turn loop

1. Player issues commands (sliders, queues, fleet orders, research, designs).
2. `endTurn` ticks player colonies/research, runs AI, moves fleets, then checks combat and assault.
3. If the player is in a fight, `phase` becomes `combat` or `assault` until resolved.

## Rendering

`src/render/galaxyView.ts` owns the strategic WebGL scene. `combatView.ts` owns the 22×14 tactical grid, asteroid obstacles, and combat camera pan/zoom. Both use `WebGLRenderer` + AgX tone mapping and a half-float `EffectComposer` with `UnrealBloomPass` and `OutputPass`.

Ships and planets are procedural by default. `src/data/assets.json` maps the eight MOO2 hulls plus `starbase` to Meshy `.glb` files under `public/models/`, faction-unique cruisers and titans plus monsters, invaders, orbital stations, transports, freighters, and strike fighters under `public/assets/models/`, orbital colony-sky sprites under `public/assets/colony/sprites/`, biome planetscapes to painted `.webp` files under `public/assets/biomes/`, and equirectangular PBR planet maps under `public/assets/planets/`. `src/render/planetMesh.ts` builds the 3D worlds used in tactical combat and planet preview. The loader resolves those paths against `import.meta.env.BASE_URL` so GitHub Pages hosting under `/SPACEFORCE/` still finds them. Look 1 loads the Meshy hull; Looks 2–4 keep the procedural chassis silhouettes. Alien factions use their cruiser mesh for Cruisers and their titan mesh for Battleships, Titans, and Doom Stars. Missing files fall back to procedural meshes.

## Meshy / gltf-transform workflow

1. Export a `.glb` from Meshy.
2. Place hull files in `public/models/` (`scout.glb`, `doomStar.glb`, `starbase.glb`, …) and extra Meshy packs in `public/assets/models/`, optimized with `gltf-transform` (`meshopt` + WebP when KTX2 tools are unavailable).
3. Confirm the path in `src/data/assets.json`.
4. Reload. Missing files keep the composite fallback mesh.

Do not commit raw multi-hundred-megabyte source meshes.

## Cursor tips

- Change balance in `src/data/*`, not in UI components.
- Add rules in `src/sim/*` and cover them with commands.
- Keep shaders and VFX in `src/render/*`.
- UI should dispatch `Command` objects and read `GameState`.
