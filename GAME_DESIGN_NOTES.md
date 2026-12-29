# SpaceForce — game design notes

Milestone 1 replaces the hybrid with a faithful MOO1 core. Formulas and race mapping: `docs/moo1-spec.md`. The previous hybrid is on `legacy-hybrid`.

Handoff snapshot of the archived hybrid at `d4c599d22cdd1a597979f7fea5066cfc94a25892`. Do not re-implement those MOO2 systems in Milestone 1.

## Vision

Standalone **Master of Orion 1 (1993) + Master of Orion 2 (1996)** hybrid 4X:

- MOO1-clean galaxy map, fuel rings, colony sliders, race identity.
- MOO2 pacing: growing-city colony surface, ship designer, tactical combat, leaders, spies, GNN theater, council, planet-killer.
- Built for real player bases, **1v1 PvP tournaments**, YouTube/caster content, and cross-platform distribution (web/PWA first; native packaging is backlog).

Live build: https://ka9krew.github.io/SPACEFORCE/

## Already built and live on `main`

### Galaxy, colonization, freighters, gravity

- Seeded galaxies: small 20 / medium 32 / large 45 stars (`src/sim/galaxy.ts`). Multi-body systems with worlds, gas giants, and belts.
- Biomes: terran, ocean, arid, tundra, barren, toxic, radiated, inferno, gas, asteroid (`src/data/biomes.ts`). Specials: rich / ultraRich / poor / ultraPoor / artifacts / gold / gems.
- Gravity: Low-G / Normal-G / Heavy-G. Gravity Generators negate penalties (`gravityControl` tech).
- Colony ships found habitable worlds. Outpost ships plant anchors on any unowned body, including gas giants and belts.
- Colony Base settles a second world in the same star. System Colonization modal lists biome, size, gravity, minerals, food.
- Empire freighters ship surplus food and move one colonist between friendly worlds. HUD shows free/total freighters.
- Five colony sliders (Ship / Def / Ind / Eco / Tech) always total 100%. Buildings and ship queues, rush-buy, terraform, orbital refit.

### Custom race, 7 playable species, 10 multi-species leaders

Playable factions (`src/data/factions.ts`): Terran Coalition, Aetheri Synod, Ferrum Combine, Kith Brood, Varkhul Dominion, Lumen Lattice, plus **Custom Compact** (10-point trait buy, `TRAIT_BUDGET = 10`, `src/data/traits.ts`).

Painted species portraits: `public/assets/portraits/species/{terran,aetheri,ferrum,kith,varkhul,lumen,custom}.webp`.

Ten leaders (`src/data/leaders.ts`), painted portraits in `public/assets/portraits/leaders/`:

- Admirals: Mira Voss, Kael Durn, Soren Vale, Rhea Solenne, Irix Kade
- Governors: Liora Chen, Tomas Rhee, Nia Okonkwo, Pavel Orin, Ysolde Marr

### Six-field tech tree

47 catalog techs in `src/data/techs.ts` across Computers, Construction, Force Fields, Planetology, Propulsion, Weapons. Starting techs: engineering, hydroponics, battleScanner, missiles. Ancient Vault relic: Aether Reliquary.

### MOO2 ship designer

- Hulls: Scout, Colony, Outpost, Destroyer, Cruiser, Battleship, Titan, Doom Star (`src/data/hulls.ts`).
- **4 chassis looks:** Vanguard (Look 1, Meshy `.glb`), Delta / Interceptor, Twin-Hull Catamaran, Monolith / Sovereign (Looks 2–4 procedural).
- Weapon banks, 5 mods (Heavy Mount, Point Defense, Armor Piercing, 360 Arc, Auto Fire), 5 armors, 5 computers, shields, drives, specials.
- Alien factions (Aetheri, Varkhul, Kith, Ferrum, Lumen) swap in unique cruiser + titan flagship meshes. Terran/Custom use the generic hull pack.

### 22×14 3D tactical combat

- Grid `COMBAT_WIDTH = 22`, `COMBAT_HEIGHT = 14` (`src/sim/combat.ts`).
- Ship-by-ship initiative, movement tiles, weapon mounts, cloak / repair / tractor / battle pods.
- PBR planets (`src/render/planetMesh.ts`) with atmosphere, clouds, night lights, rings, shields.
- Unified tech-scaled ship and planetary weapon FX (`src/render/weaponFx.ts`).
- After a won orbital fight: Bombard, Invade, or Leave. Auto-resolve available.

### Space monsters, Orion Guardian, endgame invaders

- Orion Guardian seals Aether Vault.
- Mid-game hunters: Space Crystal / Crystalline Shard, Space Dragon / Void Leviathan, Space Eel, Space Amoeba (`src/data/monsters.ts`).
- Optional Rift Crisis from turn 14 (`CRISIS_START_TURN`): raiders, cruisers, dreadnoughts (`src/data/invaders.ts`).

### MOO2 growing-city colony surface

- `src/ui/ColonySurfaceView.tsx` composites isometric building sprites on uninhabited biome plates.
- Civic lights scale with population. Planetary shield dome overlay. Orbital station tier upgrades Star Base → Battle Station → Star Fortress.
- 19 building types in `src/data/buildings.ts` (factory through holo simulator, including freighter fleet and gravity generator).

### Planetary bombardment & multi-species ground invasion cinema

- `src/ui/PlanetaryAssaultCinema.tsx` + `assaultCinemaDraw.ts`.
- Species marines + assault tank + battle bot sprites in `public/assets/armies/`.
- 2× / SKIP, then return to galaxy. Successful invasion can salvage colony techs.

### Cutscenes already shipped

| Scene | Trigger | Code / art |
| --- | --- | --- |
| Tech discovery | Research breakthrough | `TechCutsceneModal` kind `research` |
| Spy theft | Successful steal | kind `spy_theft` |
| Spy breach | Detected spy | kind `spy_breach` |
| Tech salvage | Invasion capture | kind `invasion_salvage` |
| GNN News | Events, first contact, wars, monsters, vault | `NewsModal` + `gnn-studio.webp` |
| Colony founding | New colony | `ColonyFoundingCutscene` |
| Galactic Council vote | Council called | GNN council chamber + `councilVote` |
| Victory / Defeat | Conquest, council, crisis, defeat | `EndingOverlay` + ending WebPs |
| Stellar Converter | Titan/Doom Star planet-killer | `StellarConverterCinema` + `src/render/stellarCinema.ts` |
| Bombard / Invade | Colony assault | `PlanetaryAssaultCinema` |

SPACE or ESC skips remaining tech cutscenes. Skip preference: `localStorage` key `spaceforce-skip-cutscenes`.

Random GNN events wait until turn > 10, then fire on a 12–18 turn cooldown (`src/sim/events.ts`). Seven event defs in `src/data/events.ts`.

### Diplomacy, espionage, endings

- First contact, trade / NAP / war / peace, relation scores (`src/sim/diplomacy.ts`).
- Council vote: majority of living non-NPC empires; 8-turn cooldown.
- Spies: Steal Tech, Sabotage, Frame Rival; counter-intel 0–8 (`src/data/espionage.ts`).
- End phases: `victory`, `defeat`, `council`, `crisis`.

### Save / load, audio, PWA, 1v1 PvP scaffolding

- Campaign save: `localStorage` key `spaceforce-save-v1`, JSON `GameState`, migrates older saves (`deserializeGame`).
- Procedural SFX (`src/audio/sfx.ts`) and sequenced music (`src/audio/music.ts`) with separate mute toggles.
- PWA manifest (fullscreen landscape) + install prompt. Production service worker precaches the campaign for offline play.
- Blitz 1v1 (`src/sim/blitz.ts`): mirrored galaxy, Draft/Ban, simultaneous turns, timers 45/60/90, empire score.
- Modes that run **without** a Worker: Daily Seed Solo Ladder (local), Hotseat / AI Blitz, local replays, YouTube Caster demo with Fog-of-War (P1 / P2 / Omniscient).
- Live ranked / private rooms / spectators need the Cloudflare Worker (`CLOUDFLARE_DEPLOY.md`). Transport is **WebSocket Durable Objects**, not WebRTC. Glicko-2 in `src/sim/glicko2.ts`.

## Demo / QA query parameters

Client query parsing lives only in `src/ui/assaultCinemaModel.ts`. Append to the app URL (`/` locally, `/SPACEFORCE/` on Pages):

| Query | Effect |
| --- | --- |
| `?cinema=bombard` | Planetary bombardment cinema demo (seed 42 Terran vs 1 AI) |
| `?cinema=assault` | Same as bombard |
| `?cinema=1` | Same as bombard |
| `?cinema=invade` | Ground invasion cinema demo |
| `?cinema=invasion` | Same as invade |
| `?demo=invasion` | Ground invasion cinema demo |
| `?demo=invasion&result=win` | Invasion demo forced to an attacker capture |
| `?demo=invasion&result=lose` | Invasion demo forced to a defender hold |
| `?cinema=stellar` | Stellar Converter cinema demo |

No other client `?` flags exist on `main`. Worker sockets use their own query keys (`day`, `role`, `playerId`, …) and are not game demo flags.

Dev-only window hooks in `src/App.tsx` (not URL params): `window.__sf`, `__sfDispatch`, `__sfOpenSystem`, `__sfDemoCinema('bombard'\|'invade')`, `__sfPreviewCutscene`.

## Design pillars to preserve

1. Readable galaxy first; chrome second.
2. Landscape phone HUD must survive 844×390.
3. Data-driven catalogs; serializable sim; BASE_URL asset paths.
4. Planets = PBR maps + shaders. Colony = 2.5D sprites. Ships/monsters = compressed GLB.
5. Melodic sequenced music, never a constant hum.
6. Tournament/caster readability: fog views, replays, spectator room role on the Worker.
