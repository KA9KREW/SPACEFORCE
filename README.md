# SpaceForce

A playable original 4X space strategy game: explore a generated galaxy, manage colonies with five production sliders, research a 6-field tech tree, design ships, follow Galactic News Network broadcasts, and fight tactical battles against rival fleets, space monsters, and the Ancient Guardian.

## Run

```bash
npm install
npm run dev
```

```bash
npx tsc --noEmit -p tsconfig.app.json
npm run build
```

## Play

- New Game: pick a faction, galaxy size, opponents, and difficulty.
- Click stars, drag colony sliders, queue buildings and ships, then End Turn.
- Open Tech for the six research fields: Computers, Construction, Force Fields, Planetology, Propulsion, and Weapons.
- Select a fleet and click a destination inside its fuel ring.
- Hostile fleets, space monsters, or the Ancient Guardian at the same star open tactical combat.
- GNN broadcasts interrupt with events and milestones. Review them later in News Log.
- Save / Load uses browser localStorage and preserves research, news, vault, and monster state.

See `ARCHITECTURE.md` for lane boundaries and the Meshy `.glb` pipeline.

## GitHub Pages

Pushes to `main` deploy the production build to https://ka9krew.github.io/SPACEFORCE/. Local `npm run dev` stays at `/`.
