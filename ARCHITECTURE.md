# SpaceForce architecture

Milestone 1 is a decoupled MOO1 core. Keep lanes isolated.

## Data flow

```
UI (React) ── Command ──► applyCommand / createGame   [src/sim]
                              │
                              ▼
                     GameState (JSON, rngState)
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        Three.js galaxy    React HUD      Web Audio
        src/render         src/ui         src/audio
                              │
                     localStorage spaceforce-moo1-save-v2
```

## Lanes

| Lane | Path | May import | Must not import |
| --- | --- | --- | --- |
| Data | `src/data/` | nothing from sim/render/ui | React, Three.js |
| Sim | `src/sim/` | `src/data/` | React, Three.js, DOM |
| Render | `src/render/` | data, sim types | React UI state |
| UI | `src/ui/` + `src/App.tsx` | all of the above | game-rule mutation |
| Audio | `src/audio/` | nothing from sim | game rules |

RNG is mulberry32 in `src/sim/rng.ts`. Saves are `serializeGame` / `deserializeGame`.

## Assets

`public/models/` and `public/assets/models/` keep the Meshy GLB pack. Planets use PBR maps in `public/assets/planets/`. Every public URL goes through `import.meta.env.BASE_URL`.

Vite `base` is `/SPACEFORCE/` when `GITHUB_ACTIONS` is set.
