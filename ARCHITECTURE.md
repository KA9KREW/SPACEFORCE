# SpaceForce architecture

Verified against `main` at `d4c599d22cdd1a597979f7fea5066cfc94a25892`. SpaceForce is a Vite + React + Three.js 4X. Keep source lanes isolated so edits stay local.

## High-level data flow

```
UI (React overlays)
  dispatch(Command) ──► applyCommand / applyCommandAs   [src/sim/game.ts]
                              │
                              ▼
                     GameState (JSON, rngState)
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
   galaxy / combat      React HUD/modals     audio buses
   Three.js views       read GameState       sfx + music
          │
          ▼
   save: localStorage spaceforce-save-v1
   PvP: src/net WebSocket ──► worker/ Durable Objects (optional)
```

1. `createGame(options)` in `src/sim/game.ts` → `generateGame` in `src/sim/galaxy.ts`.
2. Player issues `Command`s (sliders, queues, fleet orders, research, designs, combat, assault, diplomacy, spies, leaders, stellar converter).
3. `endTurn` (`src/sim/turn.ts`) ticks player colonies/research/leaders/spies, runs AI, freighters, fleets, monsters, invaders, then combat/assault, diplomacy, plagues, events.
4. If the player is in a fight, `phase` becomes `combat` or `assault` until resolved. Other phases: `galaxy`, `victory`, `defeat`, `council`, `crisis`.
5. Tactical combat is a nested `CombatState` on `GameState` (22×14). UI `CombatCanvas` drives `src/render/combatView.ts`. Assault uses `PlanetaryAssaultCinema`. Stellar Converter uses `pendingStellarCinema` + `StellarConverterCinema`.
6. React never talks to WebGL directly except through canvas host components (`GalaxyCanvas`, `CombatCanvas`, `ShipPreview3D`, `PlanetPreview`).
7. Saves: `serializeGame` / `deserializeGame`. RNG: mulberry32 in `src/sim/rng.ts`; only `rngState` advances chance.
8. Blitz PvP: client `src/sim/blitz.ts` + `src/net/*`. Authoritative rooms live in `worker/src/matchRoom.ts`. Without `VITE_PVP_API_URL`, Daily/Hotseat/AI/Caster still run locally.

## Lanes

| Lane | Path | Files | May import | Must not import |
| --- | --- | --- | --- | --- |
| Data | `src/data/` | 18 | nothing from sim/render/ui | React, Three.js |
| Sim | `src/sim/` | 31 | `src/data/` | React, Three.js, DOM |
| Render | `src/render/` | 19 | `src/data/`, sim types | React UI state |
| UI | `src/ui/` + `src/App.tsx` | 45 UI files | all of the above | direct game-rule mutation |
| Audio | `src/audio/` | 2 | nothing from sim | game rules |
| Net | `src/net/` | 5 | sim types | game rules |
| Planet re-export | `src/three/planetMesh.ts` | 1 | render planet mesh | — |
| Worker | `worker/` | 7 | `src/sim`, `src/data` | browser DOM |

## Key files

### Data (`src/data/`)

`assets.json`, `factions.ts`, `traits.ts`, `leaders.ts`, `stars.ts`, `biomes.ts` (biomes + specials + gravity), `buildings.ts`, `hulls.ts`, `components.ts`, `techs.ts`, `techUnlocks.ts`, `events.ts`, `news.ts`, `monsters.ts`, `invaders.ts`, `espionage.ts`, `demoBlitzReplay.json`, `index.ts`.

### Sim (`src/sim/`)

`types.ts` (`GameState`, `Command`), `game.ts` (`createGame`, `applyCommand`, save hydrate), `galaxy.ts`, `turn.ts`, `colony.ts`, `fleet.ts`, `combat.ts` (22×14), `assault.ts`, `stellar.ts`, `design.ts`, `ships.ts`, `research.ts`, `ai.ts`, `diplomacy.ts`, `espionage.ts`, `leaders.ts`, `monsters.ts`, `invaders.ts`, `events.ts`, `news.ts`, `cutscenes.ts`, `summary.ts`, `blitz.ts`, `glicko2.ts`, `replay.ts`, `rng.ts`, `query.ts`, `index.ts`.

### Render (`src/render/`)

`galaxyView.ts` strategic scene. `combatView.ts` 22×14 arena. `planetMesh.ts` PBR worlds. `weaponFx.ts` ship/planetary FX. `stellarCinema.ts` planet-killer. `assets.ts` GLB loader (Meshopt). `ships.ts` procedural chassis. `postfx.ts` AgX + half-float bloom (`EffectComposer` + `UnrealBloomPass` + `OutputPass`). Also `planetPreview.ts`, `shipPreview.ts`, `planets.ts`, `monsters.ts`, `invaders.ts`, `starfield.ts`, `nebula.ts`, `lighting.ts`, `labels.ts`, `pointerTap.ts`.

### UI (`src/ui/`)

Shell: `HUD.tsx`, `MainMenu.tsx`, `NewGame.tsx`, `GalaxyCanvas.tsx`, `CombatCanvas.tsx`, `CombatHUD.tsx`. Colony: `ColonySurfaceModal.tsx`, `ColonySurfaceView.tsx`, `ColonizeModal.tsx`. Cinemas: `PlanetaryAssaultCinema.tsx`, `StellarConverterCinema.tsx`, `TechCutsceneModal.tsx`, `ColonyFoundingCutscene.tsx`, `EndingOverlay.tsx`, `NewsModal.tsx`. Meta: `ShipDesigner.tsx`, `TechModal.tsx`, `PvpHub.tsx`, `ReplayCaster.tsx`, `SaveLoad.tsx`, `InstallPrompt.tsx`, `fullscreen.ts`, `publicUrl.ts`.

### Audio / net / worker

- `src/audio/sfx.ts`, `src/audio/music.ts`
- `src/net/config.ts`, `api.ts`, `socket.ts`, `identity.ts`, `local.ts`
- `worker/src/index.ts`, `matchRoom.ts`, `matchmaker.ts`, `env.ts`, `wrangler.toml`, `migrations/0001_init.sql`

## `public/` asset map

`public/` is ~27 MB. Loader paths in `src/data/assets.json` are **relative to the site root** (no leading slash). Runtime prefixes `import.meta.env.BASE_URL`.

### 3D models — 32 `.glb`

**`public/models/` (9)** — generic hulls + starbase, camelCase where needed:

`scout.glb`, `colony.glb`, `outpost.glb`, `destroyer.glb`, `cruiser.glb`, `battleship.glb`, `titan.glb`, `doomStar.glb`, `starbase.glb`

**`public/assets/models/` (23)** — kebab-case:

- Faction flagships: `{aetheri,varkhul,kith,ferrum,lumen}-{cruiser,titan}.glb` (10)
- Support: `battlestation.glb`, `star-fortress.glb`, `troop-transport.glb`, `freighter.glb`, `strike-fighter.glb`
- Monsters: `orion-guardian.glb`, `space-crystal.glb`, `space-dragon.glb`, `space-eel.glb`, `space-amoeba.glb`
- Invaders: `invader-raider.glb`, `invader-cruiser.glb`, `invader-dreadnought.glb`

Notes:

- `assets.json` maps `invaders.rift` → `assets/models/invaders/rift.glb`. That file is **not** in the repo; `loadInvaderMesh('rift')` falls back to `createRiftMesh()`.
- `assets.json` maps `planets.*` → `assets/models/planets/*.glb`. That directory is **not** in the repo. Live planets use `planetMaps` WebP + `createAaaPlanetMesh`. GLB load is only a catch fallback, then procedural `createPlanetMesh`.
- Pack notes: `public/assets/models/README.md` (`KHR_mesh_quantization` + `EXT_texture_webp`).

### Painted 2D — WebP

| Directory | Count | Size | Naming |
| --- | --- | --- | --- |
| `public/assets/portraits/species/` | 7 | 512×512 | `{factionId}.webp` including `custom.webp` |
| `public/assets/portraits/leaders/` | 10 | 512×512 | `{leader-id}.webp` matching `LEADERS[].id` |
| `public/assets/colony/biomes/` | 8 | 1280×720 | `arid`, `barren`, `desert`, `ocean`, `terran`, `toxic`, `tundra`, `volcanic` |
| `public/assets/colony/sprites/` | 18 | 512×512 | camelCase building ids; orbital exception `star-fortress.webp` |
| `public/assets/armies/` | 8 | 384×384 | `{faction}-marine.webp` + `assault-tank.webp` + `battle-bot.webp` |
| `public/assets/cutscenes/` | 4 | 1280×720 | `gnn-studio`, `council-chamber`, `ending-victory`, `ending-defeat` |
| `public/assets/biomes/` | 9 | 1280×720 | planetscape plates + `title-backdrop.webp` |
| `public/assets/planets/` | 10 | **1024×512** | equirectangular PBR: `terran`, `ocean`, `arid`, `tundra`, `barren`, `toxic`, `desert`, `volcanic`, `gasGiant`, `clouds` |

Biome → planet map aliases (`assets.json` `planetMaps`): `radiated`→`desert`, `inferno`→`volcanic`, `gas`→`gasGiant`, `asteroid`→`barren`.

Colony biome aliases: `gaia`→`terran`, `swamp`→`toxic`, `inferno`→`volcanic`, `radiated`/`gas`/`asteroid`→`barren`.

`freighterFleet` has no colony sprite (empire pool, not a surface building). Custom armies reuse `terran-marine.webp`.

Other `public/` files: `favicon.svg`, `manifest.webmanifest`.

## Rendering contract

- Pin Three.js to `0.187.0`.
- AgX tone mapping, exposure 1.05, pixel ratio capped at 2 (`src/render/postfx.ts`).
- Look 1 loads Meshy hulls; Looks 2–4 use `createProceduralShip`. Alien Cruisers use faction cruiser mesh; Battleship/Titan/Doom Star use faction titan mesh.
- Missing GLBs fall back to procedural meshes. Never assume a file exists without checking `public/`.

## Build, dev, GitHub Pages

```bash
npm install
npm run dev          # Vite, host true, port 5173, base /
npm run typecheck    # tsc --noEmit -p tsconfig.app.json
npm run lint         # oxlint
npm run build        # tsc -b && vite build
npm run preview      # serve dist
npm run verify:pass5 # Blitz/Glicko/replay sim checks
npm run typecheck:worker
```

Local URL: `http://127.0.0.1:5173/`. Phone on LAN: Vite `server.host: true`.

GitHub Pages (`.github/workflows/deploy-pages.yml`):

- Trigger: push to `main` or `workflow_dispatch`
- Node 22, `npm ci && npm run build`
- `GITHUB_ACTIONS` makes Vite `base` `/SPACEFORCE/`
- Forwards repo variable `VITE_PVP_API_URL` into the build
- Uploads `dist/` and deploys Pages → https://ka9krew.github.io/SPACEFORCE/

Live PvP Worker deploy: `CLOUDFLARE_DEPLOY.md`. Until `VITE_PVP_API_URL` is set, production keeps offline Blitz/Caster.

## Cursor tips

- Change balance in `src/data/*`, not UI components.
- Add rules in `src/sim/*` and expose them as `Command`s.
- Keep shaders and VFX in `src/render/*`.
- UI dispatches `Command` and reads `GameState`.
- Prefix every `public/` URL with `BASE_URL`.
- Read `GAME_DESIGN_NOTES.md` before adding a system that already shipped.
