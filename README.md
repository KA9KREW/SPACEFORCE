# SpaceForce

A commercial-clean, faithful reboot of *Master of Orion* (1993). Milestone 1 is the playable core loop: generate a galaxy, scout, colonize, manage five colony sliders, move fleets, and resolve turns.

The previous MOO1+MOO2 hybrid lives on the `legacy-hybrid` branch.

## Run

```bash
npm install
npm run dev
```

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Play

- New Game: pick galaxy size (24 / 48 / 70 / 108), difficulty, 1–5 opponents, one of ten races, banner color, leader, and homeworld.
- Control screen: 3D galaxy on the left, colony sliders or fleet deployment on the right, MOO1 button bar at the bottom (`Game | Design | Fleet | Map | Races | Planets | Tech | Next Turn`).
- Select a friendly colony to set Ship / Def / Ind / Eco / Tech. Select orbiting ships to send them; green lines are in range, red lines are out of range.
- Next Turn moves fleets, explores stars, and resolves growth, factories, waste, and shipbuilding. A colony ship arriving at a habitable world offers colonization.

See [`docs/moo1-spec.md`](docs/moo1-spec.md) for race mapping and formulas.

## GitHub Pages

Pushes to `main` deploy to https://ka9krew.github.io/SPACEFORCE/. Local `npm run dev` stays at `/`.
