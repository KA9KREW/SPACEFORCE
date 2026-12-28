# SpaceForce Milestone 1 — MOO1 specification

SpaceForce is a commercial-clean reboot of *Master of Orion* (1993). Rules follow the Official Strategy Guide (Emrich & Hughes). Names below are original.

## Race mapping

| SpaceForce | MOO1 | Homeworld | Traits preserved |
| --- | --- | --- | --- |
| Aetheri Synod | Alkari | Aerie | +25 ship defense, excellent propulsion, poor force fields |
| Ursari Clans | Bulrathi | Ursa | +25 ground combat, good construction & weapons, poor computers |
| Nyxari Veil | Darlok | Umbra | elite / half-price spies, good computers |
| Terran Coalition | Human | Terra | +50 diplomacy, +25% trade, good force fields / planetology / propulsion |
| Kithari Collective | Klackon | Hive | 2× worker production, excellent construction, poor propulsion |
| Ferrum Combine | Meklar | Forge | +2 factories per colonist, excellent computers, poor planetology |
| Varkhul Clans | Mrrshan | Hunt | +ship attack, excellent weapons, poor construction |
| Lumen Archive | Psilon | Prism | 1.5× research, good at every field |
| Saurian Broods | Sakkra | Scale | 2× population growth, excellent planetology |
| Lithari Choir | Silicoid | Crag | colonize any world, ignore waste, hostile growth rate, poor research |

## Galaxy

- Sizes: Small 24 / Medium 48 / Large 70 / Huge 108 stars. One planet per star.
- Star colors: red, green, yellow, blue, white, neutron. Homeworlds are forced to yellow + Terran 100.
- Environment max-pop bands (increments of 5): Radiated/Toxic/Inferno 10–40, Dead/Tundra 20–50, Barren/Minimal 30–50, Desert 35–50, Steppe 45–60, Arid 55–70, Ocean 65–80, Jungle 75–90, Terran 85–100.
- Hostile worlds (halved growth, need later planetology except Lithari): Radiated, Toxic, Inferno, Dead, Tundra, Barren.
- Specials: Ultra Poor / Poor / Rich / Ultra Rich / Artifacts. Industry multipliers ⅓ / ½ / 1 / 2 / 3. Artifacts double research.
- Fertile: 1/12 chance on non-hostile worlds; +25% max pop and +50% growth.
- Starting placement: not on the map edge, ≥1 star within 3 pc (colony-ship range), ≥1 within 4 pc, ≥2 within 6 pc, ≥6 pc between homes.

## Economy (Chapter 5)

- 1 BC = 1 RP.
- Worker productivity = `(planetology × 3 + 50) / 100`, then × population, rounded down. Kithari double this.
- Each operated factory produces 1 RP. A colonist operates `2 + Ferrum bonus` factories at start.
- Gross income = worker RP + operated factories (+ trade in later milestones).
- Ship maintenance = 2% of hull cost per turn. Bases cost 2 BC.
- Reserve tax skims up to 20% of production; half of the skim reaches the treasury.
- Industry / ship / defense spending on Poor–Ultra Rich worlds uses the mineral multiplier.

## Colony sliders (Chapter 6)

Five bars, always totaling 100: **Ship, Def, Ind, Eco, Tech**. Moving one bar rebalances the unlocked remainder. Click a lock to pin a bar.

- **Ind**: builds factories. Start cost = construction tech (10 BC). Cap = max pop × robotic controls.
- **Eco**: cleans waste first (½ BC per waste at start; idle factories do not pollute). Leftover Eco buys population at 20 BC, capped at ¼ of current pop. Lithari ignore waste.
- **Ship**: accumulates toward the selected design. Scout 75 BC (range +3), Colony Ship 500 BC.
- **Def**: missile bases at 100 BC.
- **Tech**: research points split across the six fields, modified by race.

## Population growth

Normal environment: growth rate = `10% × (1 − pop/maxPop)`. Hostile or Lithari: half. Fertile: ×1.5. Saurian: ×2. Fractional millions carry over.

Homeworld start: Terran 100, pop 50, factories 30, 2 scouts, 1 colony ship.

## Movement (Chapter 3)

- Start range 3 parsecs from the nearest friendly colony. Reserve Fuel Tanks add 3.
- Warp 1 = 1 parsec/turn. ETA = ceil(distance / warp).
- Out-of-range destinations show a red line and `OUT OF RANGE`.

## Milestone 1 loop

New game → Control screen (3D map + colony or fleet panel) → scout / colonize / sliders → Next Turn. Design, Races, and Tech are readable previews; interactive versions land in Milestones 2–3.
