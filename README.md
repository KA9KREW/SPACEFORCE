# SpaceForce

A playable 4X space strategy game: explore a generated galaxy, manage colonies with five production sliders, research a six-field tech tree, design ships, follow GNN broadcasts, hunt space monsters, and fight tactical battles.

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
- Open Tech for the six research fields. News Log reviews GNN broadcasts.
- Select a fleet and click a destination inside its fuel ring.
- Hostile fleets at the same star open tactical combat.
- Save / Load uses browser localStorage.

See `ARCHITECTURE.md` for lane boundaries and the Meshy `.glb` pipeline.

## GitHub Pages

Pushes to `main` deploy the production build to https://ka9krew.github.io/SPACEFORCE/. Local `npm run dev` stays at `/`.
