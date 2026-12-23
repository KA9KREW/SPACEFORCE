# SpaceForce

A playable original 4X space strategy game: explore a generated galaxy, manage colonies with five production sliders, research a 6-field tech tree, design ships, follow Galactic News Network broadcasts, and fight tactical battles against rival fleets, space monsters, and the Ancient Guardian.

## Run

```bash
npm install
npm run dev
```

```bash
npx tsc --noEmit -p tsconfig.app.json
npm run verify:pass5
npx tsc --noEmit -p worker/tsconfig.json
npm run build
```

## Play

- New Game: pick a faction or build a Custom Faction, then choose galaxy size, opponents, difficulty, and the optional Rift Crisis.
- Click stars, use the Orbital Switcher, open Surface for the MOO2 colony home screen, drag colony sliders, queue buildings and ships, then End Turn.
- Turn Summary lists routine completions. Tap an item to jump the camera or open that colony, tech, or fleet.
- Planets is a sortable colony table. Fleets lists every friendly task force with ETA and Locate.
- Open Tech for the six research fields: Computers, Construction, Force Fields, Planetology, Propulsion, and Weapons.
- Select a fleet and click a destination inside its fuel ring. Refit hulls at a friendly shipyard or star base.
- Hostile fleets, space monsters, the Ancient Guardian, or Rift Invaders at the same star open tactical combat with initiative order, movement tiles, and weapon mounts.
- After a won orbital battle, Bombard, Invade, or Leave resolves the colony assault.
- Special systems: Cloaking Device, Battle Pods, Automated Repair Unit, and Tractor Beam.
- Espionage and Leaders are on the top bar. GNN broadcasts events, spy results, and crisis news.
- Save / Load uses browser localStorage and migrates older campaigns onto multi-body systems.
- PvP / Ranked: Daily Seed Solo Ladder, Hotseat / AI Blitz, faction Draft/Ban, and YouTube Caster replays. Live Glicko-2 matchmaking needs the Cloudflare Worker in `CLOUDFLARE_DEPLOY.md`.

See `ARCHITECTURE.md` for lane boundaries and the Meshy `.glb` pipeline.

## GitHub Pages

Pushes to `main` deploy the production build to https://ka9krew.github.io/SPACEFORCE/. Local `npm run dev` stays at `/`.
