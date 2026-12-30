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
- Opponents: Small 1–5, Medium 1–7, Large 1–8, Huge 1–9 (all 10 races). Smaller sizes clamp the opponent count.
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
- Ship maintenance = 2% of hull cost per turn, including transports at 50 BC. Bases pay 2% of the current base package (minimum 2 BC).
- Difficulty scales computer-player production by 1.0 / 0.8 / 1.25 / 1.5 / 2.0 (Simple through Impossible) before maintenance.
- Reserve tax skims up to 20% of production; half of the skim reaches the treasury.
- Industry / ship / defense spending on Poor–Ultra Rich worlds uses the mineral multiplier.

## Colony sliders (Chapter 6)

Five bars, always totaling 100: **Ship, Def, Ind, Eco, Tech**. Moving one bar rebalances the unlocked remainder. Click a lock to pin a bar.

- **Ind**: builds factories. Start cost = construction tech (10 BC), +50% per robotic level above 2. Cap = max pop × fitted robotic controls. `MAX` when factories exceed what current pop can operate; `RESERV` at the planet cap; `REFIT` until existing factories are refitted after a controls upgrade.
- **Eco**: cleans waste first (½ BC per waste at start; idle factories do not pollute). Then terraforming, atmosphere (200 BC), and soil/gaia. Leftover Eco buys population at 20 BC, capped at ¼ of current pop. Lithari ignore waste. Uncleaned waste lowers habitable max pop and can kill colonists. Unless Eco is locked or the player forces Eco lower, moving another bar auto-reserves the cleanup minimum. The Eco readout is `WASTE`, `T-FORM`, `ATMOS`, `SOIL`, `CLEAN`, or `+X pop`.
- **Ship**: accumulates toward the selected design. Changing the build keeps stored BC. Scout 75 BC (range +3), Colony Ship 500 BC. Readout is turns remaining (`3.2 t`), ships per turn (`2/t`), or `none` at 0.
- **Def**: upgrades existing bases, then planetary shields, then missile bases at 100 BC. Leftover Def accumulates across turns. Readout is `UPGRD`, `SHIELD`, bases per turn, or `none`.
- **Tech**: research points split across the six fields, modified by race, artifacts, and Aethelgard. Readout is `X RP`.

## Population growth

Normal environment: growth rate = `10% × (1 − pop/maxPop)`. Hostile or Lithari: half. Fertile: ×1.5. Saurian: ×2. Fractional millions carry over.

Homeworld start: Terran 100, pop 50, factories 30, 2 scouts, 1 colony ship.

## Movement (Chapter 3)

- Start range 3 parsecs from the nearest friendly colony. Reserve Fuel Tanks add 3.
- Warp 1 = 1 parsec/turn. ETA = ceil(distance / warp).
- Out-of-range destinations show a red line and `OUT OF RANGE`.

## Milestone 1 loop

New game → Control screen (3D map + colony or fleet panel) → scout / colonize / sliders → Next Turn. Milestone 2 adds the Tech screen, the six-slot ship designer, tactical combat, bombardment, and ground invasion. Milestone 3 adds diplomacy, spies, the Galactic Council, Aethelgard, and GNN events.

## Milestone 2 — research, design, and combat

Rules follow Chapters 7–10 of the Official Strategy Guide. SpaceForce names map 1-to-1 onto the guide.

| SpaceForce | MOO1 | Field | Level |
| --- | --- | --- | --- |
| Contact Array | Battle Scanner | computers | 1 |
| Fire Control I | Battle Computer Mark I | computers | 1 |
| Decoy Net I | ECM Jammer Mark I | computers | 2 |
| Deep Array | Deep Space Scanner | computers | 4 |
| Fire Control II | Battle Computer Mark II | computers | 5 |
| Decoy Net II | ECM Jammer Mark II | computers | 7 |
| Robotic Lines III | Improved Robotic Controls III | computers | 8 |
| Fire Control III | Battle Computer Mark III | computers | 10 |
| Decoy Net III | ECM Jammer Mark III | computers | 12 |
| Wide Array | Improved Space Scanner | computers | 13 |
| Fire Control IV | Battle Computer Mark IV | computers | 15 |
| Decoy Net IV | ECM Jammer Mark IV | computers | 17 |
| Robotic Lines IV | Improved Robotic Controls IV | computers | 18 |
| Fire Control V | Battle Computer Mark V | computers | 20 |
| Decoy Net V | ECM Jammer Mark V | computers | 22 |
| Far Array | Advanced Space Scanner | computers | 23 |
| Fire Control VI | Battle Computer Mark VI | computers | 25 |
| Decoy Net VI | ECM Jammer Mark VI | computers | 27 |
| Robotic Lines V | Improved Robotic Controls V | computers | 28 |
| Fire Control VII | Battle Computer Mark VII | computers | 30 |
| Decoy Net VII | ECM Jammer Mark VII | computers | 32 |
| Relay Link | Hyperspace Communications | computers | 34 |
| Fire Control VIII | Battle Computer Mark VIII | computers | 35 |
| Decoy Net VIII | ECM Jammer Mark VIII | computers | 37 |
| Robotic Lines VI | Improved Robotic Controls VI | computers | 38 |
| Fire Control IX | Battle Computer Mark IX | computers | 40 |
| Decoy Net IX | ECM Jammer Mark IX | computers | 42 |
| Fire Control X | Battle Computer Mark X | computers | 45 |
| Oracle Lattice | Oracle Interface | computers | 46 |
| Decoy Net X | ECM Jammer Mark X | computers | 47 |
| Robotic Lines VII | Improved Robotic Controls VII | computers | 48 |
| Logic Scrambler | Technology Nullifier | computers | 49 |
| Fire Control XI | Battle Computer Mark XI | computers | 50 |
| Reserve Tanks | Reserve Fuel Tanks | construction | 1 |
| Foundry 9 | Improved Industrial Tech 9 | construction | 3 |
| Waste Cut 80 | Reduced Industrial Waste 80% | construction | 5 |
| Foundry 8 | Improved Industrial Tech 8 | construction | 8 |
| Plate II | Duralloy Armor | construction | 10 |
| Combat Suits | Battle Suits | construction | 11 |
| Foundry 7 | Improved Industrial Tech 7 | construction | 13 |
| Field Repair | Automated Repair System | construction | 14 |
| Waste Cut 60 | Reduced Industrial Waste 60% | construction | 15 |
| Plate III | Zortrium Armor | construction | 17 |
| Foundry 6 | Improved Industrial Tech 6 | construction | 18 |
| Foundry 5 | Improved Industrial Tech 5 | construction | 23 |
| Exosuits | Armored Exoskeleton | construction | 24 |
| Waste Cut 40 | Reduced Industrial Waste 40% | construction | 25 |
| Plate IV | Andrium Armor | construction | 26 |
| Foundry 4 | Improved Industrial Tech 4 | construction | 28 |
| Foundry 3 | Improved Industrial Tech 3 | construction | 33 |
| Plate V | Tritanium Armor | construction | 34 |
| Waste Cut 20 | Reduced Industrial Waste 20% | construction | 35 |
| Damage Control | Advanced Damage Control | construction | 36 |
| Foundry 2 | Improved Industrial Tech 2 | construction | 38 |
| Power Armor | Powered Armor | construction | 40 |
| Plate VI | Adamantium Armor | construction | 42 |
| Clean Industry | Industrial Waste Elimination | construction | 45 |
| Plate VII | Neutronium Armor | construction | 50 |
| Barrier I | Class I Deflector Shields | forceFields | 1 |
| Barrier II | Class II Deflector Shields | forceFields | 4 |
| Personal Barrier | Personal Deflector Shield | forceFields | 8 |
| Barrier III | Class III Deflector Shields | forceFields | 10 |
| Colony Barrier V | Class V Planetary Shield | forceFields | 12 |
| Barrier IV | Class IV Deflector Shields | forceFields | 14 |
| Repulsor | Repulsor Beam | forceFields | 16 |
| Barrier V | Class V Deflector Shields | forceFields | 20 |
| Absorption Screen | Personal Absorption Shield | forceFields | 21 |
| Colony Barrier X | Class X Planetary Shield | forceFields | 22 |
| Barrier VI | Class VI Deflector Shields | forceFields | 24 |
| Cloak Field | Cloaking Device | forceFields | 27 |
| Barrier VII | Class VII Deflector Shields | forceFields | 30 |
| Zyro Screen | Zyro Shield | forceFields | 31 |
| Colony Barrier XV | Class XV Planetary Shield | forceFields | 32 |
| Barrier IX | Class IX Deflector Shields | forceFields | 34 |
| Stasis Field | Stasis Field | forceFields | 37 |
| Barrier Screen | Personal Barrier Shield | forceFields | 38 |
| Barrier XI | Class XI Deflector Shields | forceFields | 40 |
| Colony Barrier XX | Class XX Planetary Shield | forceFields | 42 |
| Collapse Generator | Black Hole Generator | forceFields | 43 |
| Barrier XIII | Class XIII Deflector Shields | forceFields | 44 |
| Lightning Screen | Lightning Shield | forceFields | 46 |
| Barrier XV | Class XV Deflector Shields | forceFields | 50 |
| Eco Cycle | Ecological Restoration | planetology | 1 |
| Terraforming +10 | Improved Terraforming +10 | planetology | 2 |
| Barren Settlement | Controlled Barren Environment | planetology | 3 |
| Eco Cycle II | Improved Eco Restoration | planetology | 5 |
| Tundra Settlement | Controlled Tundra Environment | planetology | 6 |
| Terraforming +20 | Improved Terraforming +20 | planetology | 8 |
| Dead Settlement | Controlled Dead Environment | planetology | 9 |
| Spore Cloud | Death Spores | planetology | 10 |
| Inferno Settlement | Controlled Inferno Environment | planetology | 12 |
| Eco Cycle III | Enhanced Eco Restoration | planetology | 13 |
| Terraforming +30 | Improved Terraforming +30 | planetology | 14 |
| Toxic Settlement | Controlled Toxic Environment | planetology | 15 |
| Soil Enrichment | Soil Enrichment | planetology | 16 |
| Toxin Screen | Bio Toxin Antidote | planetology | 17 |
| Radiated Settlement | Controlled Radiated Environment | planetology | 18 |
| Terraforming +40 | Improved Terraforming +40 | planetology | 20 |
| Cloning Vats | Cloning | planetology | 21 |
| Atmosphere Shift | Atmospheric Terraforming | planetology | 22 |
| Eco Cycle IV | Advanced Eco Restoration | planetology | 24 |
| Terraforming +50 | Improved Terraforming +50 | planetology | 26 |
| Blight Agent | Doom Virus | planetology | 27 |
| Gaia Soil | Advanced Soil Enrichment | planetology | 30 |
| Terraforming +60 | Improved Terraforming +60 | planetology | 32 |
| Eco Cycle V | Complete Eco Restoration | planetology | 34 |
| Universal Screen | Universal Antidote | planetology | 36 |
| Terraforming +80 | Improved Terraforming +80 | planetology | 38 |
| Terminus Agent | Bio Terminator | planetology | 40 |
| Rapid Cloning | Advanced Cloning | planetology | 42 |
| Terraforming +100 | Improved Terraforming +100 | planetology | 44 |
| Terraforming +120 | Complete Terraforming | planetology | 50 |
| Retro Drive | Retro Engines (Warp 1) | propulsion | 1 |
| Range Cell 4 | Hydrogen Fuel Cells (Range 4) | propulsion | 3 |
| Range Cell 5 | Deuterium Fuel Cells (Range 5) | propulsion | 5 |
| Nuclear Drive | Nuclear Engines (Warp 2) | propulsion | 6 |
| Range Cell 6 | Irridium Fuel Cells (Range 6) | propulsion | 9 |
| Stabilizer | Inertial Stabilizer | propulsion | 10 |
| Sub-Light Drive | Sub-Light Drives (Warp 3) | propulsion | 12 |
| Range Cell 7 | Dotomite Crystals (Range 7) | propulsion | 14 |
| Pulse Burst | Energy Pulsar | propulsion | 16 |
| Fusion Drive | Fusion Drives (Warp 4) | propulsion | 18 |
| Range Cell 8 | Uridium Fuel Cells (Range 8) | propulsion | 19 |
| Warp Breaker | Warp Dissipator | propulsion | 20 |
| Range Cell 9 | Reajax II Fuel Cells (Range 9) | propulsion | 23 |
| Impulse Drive | Impulse Drives (Warp 5) | propulsion | 24 |
| Star Gate | Intergalactic Star Gates | propulsion | 27 |
| Range Cell 10 | Trilithium Crystals (Range 10) | propulsion | 29 |
| Ion Drive | Ion Drives (Warp 6) | propulsion | 30 |
| Beam Focus | High Energy Focus | propulsion | 34 |
| Antimatter Drive | Anti-Matter Drives (Warp 7) | propulsion | 36 |
| Fold Jump | Sub-Space Teleporter | propulsion | 38 |
| Ion Burst | Ionic Pulsar | propulsion | 40 |
| Unlimited Range | Thorium Cells | propulsion | 41 |
| Phased Drive | Inter-Phased Drives (Warp 8) | propulsion | 42 |
| Fold Anchor | Sub-Space Interdictor | propulsion | 43 |
| Drop Beams | Combat Transporters | propulsion | 45 |
| Nullifier | Inertial Nullifier | propulsion | 46 |
| Hyper Drive | Hyper Drives (Warp 9) | propulsion | 48 |
| Phase Shift | Displacement Device | propulsion | 50 |
| Sidearm Laser | Hand Lasers | weapons | 2 |
| Ion Rifle | Ion Rifle | weapons | 12 |
| Fusion Rifle | Fusion Rifle | weapons | 24 |
| Hand Phasor | Hand Phasor | weapons | 31 |
| Plasma Rifle | Plasma Rifle | weapons | 42 |
| Interceptor Rocket | Anti-Missile Rockets | weapons | 6 |
| Ion Stream | Ion Stream Projector | weapons | 21 |
| Neutron Stream | Neutron Stream Projector | weapons | 47 |
| Laser | Lasers | weapons | 1 |
| Gatling Laser | Gatling Laser | weapons | 5 |
| Pellet Gun | Neutron Pellet Gun | weapons | 7 |
| Ion Cannon | Ion Cannon | weapons | 10 |
| Mass Driver | Mass Driver | weapons | 13 |
| Neutron Blaster | Neutron Blaster | weapons | 15 |
| Graviton Beam | Graviton Beam | weapons | 17 |
| Hard Beam | Hard Beam | weapons | 19 |
| Fusion Beam | Fusion Beam | weapons | 20 |
| Megabolt | Megabolt Cannon | weapons | 25 |
| Phasor | Phasor | weapons | 26 |
| Auto Blaster | Auto Blaster | weapons | 28 |
| Tachyon Beam | Tachyon Beam | weapons | 30 |
| Gauss Cannon | Gauss Autocannon | weapons | 32 |
| Particle Beam | Particle Beam | weapons | 33 |
| Plasma Cannon | Plasma Cannon | weapons | 35 |
| Disruptor | Disruptor | weapons | 37 |
| Pulse Phasor | Pulse Phasor | weapons | 38 |
| Tri-Focus | Tri-Focus Plasma Cannon | weapons | 45 |
| Star Converter | Stellar Converter | weapons | 46 |
| Mauler | Mauler Device | weapons | 48 |
| Nuclear Missile | Nuclear Missile | weapons | 1 |
| Swift Rocket | Hyper-V Rockets | weapons | 4 |
| Heavy Rocket | Hyper-X Rockets | weapons | 8 |
| Cluster V | Scatter Pack V | weapons | 11 |
| Lance Missile | Merculite Missiles | weapons | 14 |
| Needle Missile | Stinger Missiles | weapons | 18 |
| Antimatter Torpedo | Anti-Matter Torpedoes | weapons | 23 |
| Cluster VII | Scatter Pack VII | weapons | 27 |
| Pulson Missile | Pulson Missiles | weapons | 29 |
| Hercular Missile | Hercular Missiles | weapons | 34 |
| Hellfire Torpedo | Hellfire Torpedoes | weapons | 40 |
| Zeon Missile | Zeon Missiles | weapons | 41 |
| Proton Torpedo | Proton Torpedoes | weapons | 43 |
| Cluster X | Scatter Pack X | weapons | 44 |
| Plasma Torpedo | Plasma Torpedoes | weapons | 50 |
| Fusion Bomb | Fusion Bomb | weapons | 9 |
| Antimatter Bomb | Anti-Matter Bomb | weapons | 16 |
| Omega Bomb | Omega-V Bomb | weapons | 22 |
| Neutronium Bomb | Neutronium Bomb | weapons | 39 |
| Nuclear Bomb | Nuclear Bomb | weapons | 1 |

### Research

- Base cost = difficulty (20/25/30/35/40) × level² × racial cost multiplier (Excellent 0.6, Good 0.8, Average 1, Poor 1.25). Computer players always use the factor 20, still with racial grades.
- Six empire sliders total 100, with locks. Equal sets 16/16/16/16/18/18.
- Continuous investment earns interest of min(15% of invested, 2 × this turn spend). A zero allotment shelves the project and cuts invested research by 10%.
- After the base cost is paid, breakthrough chance rises 1% per extra 2% of base cost.
- Tech level = floor(80% of the highest discovery) + 1 + discoveries beyond the starting techs, capped at 99.
- Every empire starts knowing tech #1 of each field: Battle Scanner, Reserve Fuel Tanks, Class I Deflector Shields, Ecological Restoration, Retro Engines, and Lasers. Battle Computer Mark I, Nuclear Missiles, and Nuclear Bombs are also starting kit even though they are not field tech #1.
- Each empire rolls a limited list with racial affinity (Excellent 80%, Good 65%, Average 50%, Poor 30%). Every quintile keeps at least one tech. The list always includes a planetary shield, robotic controls, a missile, and Hydrogen or Deuterium fuel.

### Design and combat

- Six design slots. Hull space grows 2% per construction level. Miniaturization follows Table 10-2.
- Tactical grid is 10×8. Initiative is maneuver + battle computer + 3 for a scanner. Beam hit chance uses the equal-level 50% table. Missile hit chance is clamp(5, 100, 50 + (attack − defense + tier) × 10).
- Shields subtract from each hit. Stack spillover applies only to streaming beams. Retreat returns ships to the nearest friendly colony.
- Bombardment fires 10 beam volleys and full missile and bomb racks. Orbital bombing converts damage with 1oom pop HP 200 and factory HP 50 (±20% roll) and never damages missile bases. The orbital bombard prompt is offered only after tactical battle has cleared missile bases and defending ships. In tactical combat, any planet-targeted weapon can destroy bases; leftover bases halve colony damage. Transports land the turn they arrive; bases and defending ships shoot them down first.
- Ground combat force is race bonus + armor tier×5 + best battle suit + personal shield tier×10 + hand weapon. Battle suits do not stack; Powered Armor replaces earlier suits. The defender has a +5 edge. Each round both sides roll 1..100 plus force; the lower roll loses one troop. Each captured factory has a 2% salvage chance, capped at six techs.

## Milestone 3 — diplomacy, spies, council, Aethelgard

Rules follow Chapters 4, 5, 11, 12, and 14–15 of the Official Strategy Guide. Saves use six named slots plus Autosave (`spaceforce-save-slot-1`…`6`, `spaceforce-save-auto`). The legacy `spaceforce-moo1-save-v3` key is imported into Autosave and slot 1 on first run.

### Diplomacy (Chapter 11)

- Contact occurs when any two colonies are within the greater of the two empires' fuel ranges.
- Relations run from −100 to +100. Table 11-1 names each band. Permanent DP modifiers follow Table 11-2. Humans double positive DPs. On quiet turns the love nub gravitates 1 DP toward the Table 11-3 base.
- Core Reaction = starting DP + 5 per tech tribute − 5 per oath-break + personality modifier (Pacifist +20 … Xenophobic −50; Erratic −40 to +40).
- Non-aggression needs +15 DP and Core + treaty temp + d100 ≥ 75. Alliance needs +50 and ≥ 125. Peace needs ≥ 0. Trade needs ≥ 100 and cannot be signed at war.
- Max trade is 25% of the smaller empire's gross, offered in 5% steps. New routes start at −30% profit and grow by `(d200 + relations + 25) / 60` points per turn, capped at +100%.
- Tech exchange is 1-for-1. Acceptance uses Core + relations + Unfair Trade Advantage + d100 ≥ 100.
- Cash tribute grants +12 DP per 100% of the recipient's gross. Tech tribute grants +6 DP and +5 Core, capped at +30.
- Breaking a pact, alliance, or trade is an oath-break: −36 DP and −5 Core.

### Spies (Chapter 12)

- First spy costs `25 + 2 × computer level`. Each additional living spy in that empire doubles the cost. Nyxari pay half.
- Spy sliders spend 0–10% of gross per rival. Internal Security spends 0–20% and adds +2 security per percent.
- Step 1 Security: d100 + security + computer advantage (+20 Nyxari, −30 hiding). Step 2 Infiltration: d100 + spy computer advantage (+20 Nyxari); 85+ succeeds. Step 3 Espionage steal number is the best of 1..victim highest tech; Sabotage can destroy bases/factories or incite 2–10% rebels. Step 4 blames a confessing or identified spy unless a successful framer is present.
- A colony revolts at ≥ 50% rebels and then produces nothing and casts no Council votes. Troops sent to a rebelling colony fight the rebels in ground combat; a win clears the revolt and surviving troops join the population, while a loss only reduces the rebel count. Rebels do not decay on their own.

### Galactic Council (Chapter 4)

- Convenes once two-thirds of habitable stars (rounded down) are colonized and at least three empires remain, then every year divisible by 25.
- Votes = ceil(population / 100), ignoring rebelling colonies. The two largest empires are nominated. Two-thirds of all possible votes, rounded down, wins.
- AI votes for itself, then allies, then against a sole enemy, otherwise uses the relations coin-toss with Orion/Aethelgard, Terran, previous-vote, and human-player modifiers.
- A player win is Diplomatic Victory. An AI win may be accepted (defeat) or rejected, starting the Final War: all rivals ally, share tech, and refuse diplomacy.
- Conquest Victory eliminates every rival. Elimination Defeat is the loss of the last player colony.

### Aethelgard and GNN

- The commercial-clean Orion equivalent is **Aethelgard**, a Terran 120 Ultra Rich fertile world near the galactic center, locked while the Ancient Guardian lives.
- Guardian HP is 6000/7000/8000/9000/10000 by difficulty. Victory awards Death Ray plus 2–3 techs of level 20–50 and opens colonization. Aethelgard research is 4×.
- After turn 50, GNN event chance accumulates by difficulty (1%–2% per turn). Events include plague, rich/poor minerals, comet, space monster, rebellion, economic boom, and council warning.

## Milestone 4 — polish, QA, and ergonomics

- Each homeworld is guaranteed a colonizable world within colony-ship range. Colony scanners refresh explored stars. AI empires expand, design upgraded hulls, research, spy, and fight.
- Fog of war follows MOO1: unexplored stars hide names, planet class, colony banners, and ownership. Colony scanners chart stars at 3.2 / 5 / 7 / 9 pc (Deep / Improved / Advanced Space Scanner). Live scanner coverage from player colonies and ships reveals enemy fleets in transit or orbit. Explored stars outside live scan keep last-seen ownership. Enemy fleet destination and ETA stay hidden unless Relay Link (Hyperspace Communications) is known, or the fleet is inbound to a player colony inside scanner range.
- Control hotkeys: Esc closes the current submenu, F1 opens Quick Help, Enter/Space advances Next Turn, +/− zoom the galaxy.
- Game menu splits Music and SFX mute/volume and exposes Fullscreen. Save and Load use named slots plus Autosave.
- Phone landscape keeps 844×390 HUD unclipped. PWA icons ship as 192/512 PNG plus the existing manifest. Production builds register an auto-updating service worker that precaches the app shell and game assets for offline play.
