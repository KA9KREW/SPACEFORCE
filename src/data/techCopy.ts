/** Original in-universe copy for every catalog tech. Mechanics follow the OSG; wording is new. */
export type TechCopy = {
  desc: string
  tip?: string
}

export const TECH_COPY: Record<string, TechCopy> = {
  scanner: {
    desc: 'A combat dish that paints enemy hulls with enough fidelity to read their fittings. Captains also gain a slight edge in who fires first.',
    tip: 'Fit this on scouts and escorts when you need to know what a rival fleet is actually carrying.',
  },
  'computer-1': {
    desc: 'The first dedicated fire-control brain, feeding gunners a cleaner firing solution than naked optics ever could.',
  },
  'ecm-1': {
    desc: 'A modest cloud of false echoes that makes bombs, spores, missiles, and torpedoes wander off the true hull.',
    tip: 'Early ECM is cheap insurance against missile boats and orbital bombardment.',
  },
  'scan-deep': {
    desc: 'Colony arrays reach five parsecs into the dark, while ships can sniff nearby traffic a single parsec out.',
    tip: 'Research this before a neighbour’s fleets start appearing unannounced on your frontier.',
  },
  'computer-2': {
    desc: 'A tighter targeting lattice that keeps beams on a jinking hull a heartbeat longer than Mark I ever managed.',
  },
  'ecm-2': {
    desc: 'A denser decoy field that spoofs a second layer of incoming guided fire and biological canisters.',
  },
  'robot-3': {
    desc: 'Factory brains learn to share a colonist’s attention, so one worker can keep three lines running at once.',
    tip: 'Refit existing factories after this lands; old lines stay capped until you pay the upgrade.',
  },
  'computer-3': {
    desc: 'Combat software now predicts evasive burns, lifting beam accuracy another full mark.',
  },
  'ecm-3': {
    desc: 'Jammers throw a third veil of ghosts, punishing anyone who still relies on unguided saturation fire.',
  },
  'scan-wide': {
    desc: 'Improved arrays watch seven parsecs from a colony and two from a hull, and they can read a fleet’s heading and arrival time.',
    tip: 'Once this is online, enemy destinations stop being a guess.',
  },
  'computer-4': {
    desc: 'Fourth-generation fire control stitches sensor returns into a single predicted intercept point.',
  },
  'ecm-4': {
    desc: 'Four stacked jammer bands make even well-guided missiles spend their fuel chasing phantoms.',
  },
  'robot-4': {
    desc: 'Each colonist can now shepherd four factories, turning crowded worlds into industrial engines.',
    tip: 'Pair this with cheaper foundries so the extra factory slots actually get filled.',
  },
  'computer-5': {
    desc: 'Mark V computers ride the shot through last-instant course changes that used to spoil a volley.',
  },
  'ecm-5': {
    desc: 'A fifth jammer mark thickens the electronic fog around every hull that can spare the power.',
  },
  'scan-far': {
    desc: 'Advanced arrays chart worlds nine parsecs from a colony and spot ships three parsecs from a hull.',
    tip: 'This is the scanner that lets a core world watch almost an entire theatre.',
  },
  'computer-6': {
    desc: 'Sixth-mark fire control treats enemy ECM as noise to be filtered rather than a wall.',
  },
  'ecm-6': {
    desc: 'Six layers of decoys keep late-war missile racks from walking fire onto your capital ships.',
  },
  'robot-5': {
    desc: 'Robotic overseers let a single colonist run five factories without the line stalling.',
  },
  'computer-7': {
    desc: 'Seventh-mark computers hold a firing solution through cloak flicker and high-speed passes.',
  },
  'ecm-7': {
    desc: 'A seventh jammer mark is often the difference between a torpedo hit and a wasted launch.',
  },
  relay: {
    desc: 'Hyperspace relays let the admiralty speak to fleets already in transit and change their destination mid-jump.',
    tip: 'Without this, a launched fleet is committed until it arrives.',
  },
  'computer-8': {
    desc: 'Eighth-mark fire control fuses battle-scanner tracks with predictive gunnery in real time.',
  },
  'ecm-8': {
    desc: 'Eight jammer bands turn even elite missile crews into gamblers.',
  },
  'robot-6': {
    desc: 'Six factories per colonist becomes possible once the control lattice can juggle that many lines.',
    tip: 'Late robotic upgrades are expensive to refit; start the conversion on core worlds first.',
  },
  'computer-9': {
    desc: 'Ninth-mark computers keep beams honest against the fastest drives and heaviest ECM of the age.',
  },
  'ecm-9': {
    desc: 'A ninth jammer mark is standard kit for any hull expected to survive a torpedo ambush.',
  },
  'computer-10': {
    desc: 'Tenth-mark fire control is a theatre-level brain packed into a shipboard cabinet.',
  },
  oracle: {
    desc: 'An oracle lattice times every beam on a hull to strike as one blow, cutting the worth of enemy shields in half.',
    tip: 'Oracle ships want many beam mounts; the volley is the whole point.',
  },
  'ecm-10': {
    desc: 'The last jammer mark wraps a ship in ten layers of false returns.',
  },
  'robot-7': {
    desc: 'Peak robotic control lets one colonist operate seven factories, the industrial ceiling of the age.',
  },
  nullifier: {
    desc: 'A logic scrambler that, on a hit, chews several marks off the target’s battle computers and ECM.',
    tip: 'Bring this when a rival’s fire control or jammers outclass your own.',
  },
  'computer-11': {
    desc: 'The final fire-control mark, squeezing the last points of accuracy out of shipboard sensors.',
  },

  reserve: {
    desc: 'Auxiliary tanks bolted into spare hull volume, stretching how far a ship can sail from a friendly colony.',
    tip: 'Colony ships and early scouts live or die by this extra reach.',
  },
  'factory-9': {
    desc: 'Standardised foundry tooling shaves the first credit off every new factory’s bill.',
  },
  'waste-80': {
    desc: 'Cleaner smelters and sealed stacks cut factory pollution to four-fifths of the old rate.',
    tip: 'Waste techs free Eco spending for terraforming instead of endless cleanup.',
  },
  'factory-8': {
    desc: 'A second industrial pass drops factory cost again, so colonies industrialise faster on the same Ind budget.',
  },
  'armor-duralloy': {
    desc: 'Duralloy plate thickens hulls and transports, and the same alloy improves the kit of ground troops.',
  },
  suits: {
    desc: 'Powered battle suits that both protect infantry and add strength to every ground assault.',
    tip: 'Suits do not stack; only the best suit your empire knows will count.',
  },
  'factory-7': {
    desc: 'Foundry seven trims another credit from factory construction as colonial industry matures.',
  },
  repair: {
    desc: 'Hull automata that knit a portion of battle damage while the fight is still underway.',
    tip: 'Repair gear rewards ships that survive the first exchange.',
  },
  'waste-60': {
    desc: 'Further process control drops industrial waste to sixty percent of the original filthy baseline.',
  },
  'armor-zortrium': {
    desc: 'Zortrium armour doubles down on hull integrity and gives infantry a harder personal plate.',
  },
  'factory-6': {
    desc: 'Six-credit factories make it realistic to fill a world’s robotic slots without starving research.',
  },
  'factory-5': {
    desc: 'A five-credit foundry turns mid-game colonies into factory farms in a handful of turns.',
    tip: 'This is often the industrial breakpoint where production races pull ahead.',
  },
  exo: {
    desc: 'Armoured exoskeletons give infantry limited flight and a much heavier punch in ground combat.',
  },
  'waste-40': {
    desc: 'Waste streams fall to forty percent as factories learn to recycle their own slag.',
  },
  'armor-andrium': {
    desc: 'Andrium plate is dense enough to shrug off hits that would have opened earlier hulls.',
  },
  'factory-4': {
    desc: 'Four-credit factories make even poor worlds worth industrialising.',
  },
  'factory-3': {
    desc: 'Three-credit foundries are late-empire industry: cheap, fast, and hungry for robotic slots.',
  },
  'armor-tritanium': {
    desc: 'Tritanium armour triples the punishment a hull can take compared with the original titanium skin.',
  },
  'waste-20': {
    desc: 'Only a fifth of the old pollution remains once this process package is standard.',
  },
  'damage-control': {
    desc: 'Advanced damage parties restore a larger share of hull integrity between combat rounds.',
    tip: 'Stack this with heavy armour if you expect long slugging matches.',
  },
  'factory-2': {
    desc: 'Two-credit factories are almost an afterthought on the colonial ledger.',
  },
  'power-armor': {
    desc: 'The finest ground harness: anti-grav mobility wrapped in heavy plate.',
    tip: 'Power armour is the suit that decides late invasions.',
  },
  'armor-adamantium': {
    desc: 'Adamantium plate is nearly mythic, and the same metal armours the troops who ride those ships.',
  },
  'waste-0': {
    desc: 'Closed-cycle industry ends factory pollution entirely, freeing Eco for growth and terraforming.',
    tip: 'Once waste is gone, Eco can sit on CLEAN or buy colonists instead of scrubbing slag.',
  },
  'armor-neutronium': {
    desc: 'Neutronium is the last word in hull protection, and it lends the same stubbornness to ground troops.',
  },

  'shield-1': {
    desc: 'A thin deflector skin that soaks a single point of ordinary weapon damage on every hit.',
  },
  'shield-2': {
    desc: 'Class II screens absorb two points per hit, enough to blunt early lasers and nuclear missiles.',
  },
  'personal-shield': {
    desc: 'A directional field worn by infantry, turning aside hand weapons in the press of a ground fight.',
  },
  'shield-3': {
    desc: 'Class III deflectors are the first screens that make missile boats work for every kill.',
  },
  'planet-5': {
    desc: 'A colony-wide Class V envelope that stacks with missile-base shields during bombardment.',
    tip: 'Planetary shields buy time; they do not replace bases.',
  },
  'shield-4': {
    desc: 'Class IV screens keep medium hulls in the fight after the first missile volley.',
  },
  repulsor: {
    desc: 'A short-range tractor shove that knocks an attacking ship one space away from the defender.',
    tip: 'Repulsors punish anyone who tries to sit at point-blank beam range.',
  },
  'shield-5': {
    desc: 'Class V deflectors absorb five points a hit and start to blunt heavier beams.',
  },
  'absorb-shield': {
    desc: 'Personal absorption fields drink incoming small-arms fire and harden every ground roll.',
  },
  'planet-10': {
    desc: 'A Class X planetary shield that makes casual bombardment expensive.',
  },
  'shield-6': {
    desc: 'Class VI screens are the mid-war standard for any hull that expects to close with the enemy.',
  },
  cloak: {
    desc: 'A cloaking field that hides a ship until it fires, then drops so the guns can speak, and returns if the ship stays quiet.',
    tip: 'Cloaked ships usually shoot first; plan the opening volley around that.',
  },
  'shield-7': {
    desc: 'Class VII deflectors keep capital ships alive under late-war beam fire.',
  },
  zyro: {
    desc: 'A Zyro screen that burns most incoming missiles and torpedoes, though newer warheads slip through more often.',
    tip: 'Zyro is the answer when a rival still lives by missile racks.',
  },
  'planet-15': {
    desc: 'Class XV colony shields turn a world into a fortress against anything short of a full siege fleet.',
  },
  'shield-9': {
    desc: 'Class IX screens skip a mark and jump straight to heavier absorption.',
  },
  stasis: {
    desc: 'A stasis projector that freezes one enemy group for a turn; frozen ships neither fire nor take fire.',
    tip: 'Freeze the stack that would otherwise delete you this round.',
  },
  'barrier-shield': {
    desc: 'A personal barrier that wraps each soldier in a nearly closed field.',
  },
  'shield-11': {
    desc: 'Class XI deflectors are late capital-ship kit, soaking eleven points on every ordinary hit.',
  },
  'planet-20': {
    desc: 'The heaviest colony shield, a Class XX envelope meant to outlast a determined bombardment.',
  },
  'black-hole': {
    desc: 'A collapse generator that tears a fraction of an enemy stack out of space, weaker against shields and inertial gear.',
    tip: 'Black holes shine against unshielded swarms and suffer against nullifier hulls.',
  },
  'shield-13': {
    desc: 'Class XIII screens are among the last deflector upgrades a designer can buy.',
  },
  lightning: {
    desc: 'A lightning screen that vaporises almost every missile, with only the newest warheads having a real chance to leak through.',
  },
  'shield-15': {
    desc: 'Class XV is the peak shipboard deflector, absorbing fifteen points from each ordinary hit.',
  },

  'eco-2': {
    desc: 'Colonial scrubbers that erase two units of industrial waste for every BC spent on cleanup.',
  },
  'terra-10': {
    desc: 'The first terraforming step, raising a world’s population ceiling by ten million at five BC per million.',
    tip: 'Terraform worlds you intend to keep; the ceiling stays with the planet.',
  },
  'env-barren': {
    desc: 'Sealed habitats and imported air that let colonists settle barren worlds as well as ordinary ones.',
    tip: 'Hostile worlds grow slowly until atmosphere work makes them ordinary.',
  },
  'eco-3': {
    desc: 'Improved restoration plants clear three waste units per BC.',
  },
  'env-tundra': {
    desc: 'Cold-world engineering opens tundra planets to settlement.',
  },
  'terra-20': {
    desc: 'Terraforming crews can now raise a world’s ceiling by twenty million.',
  },
  'env-dead': {
    desc: 'Dead worlds become colonisable once life-support can fake a biosphere from nothing.',
  },
  spores: {
    desc: 'A biological strike that permanently lowers a world’s maximum population by a million per hit, and angers every watching empire.',
    tip: 'Bio weapons win sieges and lose the Galactic Council.',
  },
  'env-inferno': {
    desc: 'Heat-proof colonies make inferno worlds liveable, if never pleasant.',
  },
  'eco-5': {
    desc: 'Enhanced eco plants clear five waste units for each BC.',
  },
  'terra-30': {
    desc: 'Terraforming +30 raises ceilings faster, and each million now costs only four BC.',
  },
  'env-toxic': {
    desc: 'Toxic worlds open to colonies once filters and sealants can keep the air out of the lungs.',
  },
  soil: {
    desc: 'Soil enrichment turns a standard world fertile, lifting growth and the base population size for a one-time fee.',
    tip: 'Enrich core worlds after atmosphere work, not before.',
  },
  'antidote-1': {
    desc: 'A bio-toxin antidote that cancels a million casualties from each biological attack.',
  },
  'env-radiated': {
    desc: 'The last hostile-environment package, opening radiated worlds and every lesser class.',
  },
  'terra-40': {
    desc: 'Terraforming +40 keeps raising ceilings while the per-million cost stays at four BC.',
  },
  'clone-10': {
    desc: 'Cloning vats grow replacement colonists for ten BC a million, half the old purchase price.',
    tip: 'Cloning refills a conquered or bombarded world faster than natural growth.',
  },
  atmosphere: {
    desc: 'Atmospheric terraforming converts a hostile world into a standard minimal planet and restores normal growth.',
    tip: 'This is how a barren rock becomes a real colony instead of a life-support camp.',
  },
  'eco-10': {
    desc: 'Advanced restoration clears ten waste units per BC.',
  },
  'terra-50': {
    desc: 'Terraforming +50 raises ceilings by fifty million at three BC per million.',
  },
  virus: {
    desc: 'A engineered blight that cuts two million from a world’s population cap with every successful strike.',
  },
  gaia: {
    desc: 'Gaia soil lifts a fertile or standard world into a garden planet, doubling growth and raising base size.',
    tip: 'Gaia is a late luxury for worlds that already have atmosphere and soil.',
  },
  'terra-60': {
    desc: 'Terraforming +60 continues the climb toward worlds that can hold a true imperial capital.',
  },
  'eco-20': {
    desc: 'Complete eco restoration clears twenty waste units for every BC, making cleanup almost free.',
  },
  'antidote-2': {
    desc: 'A universal antidote that cancels two million bio casualties on each attack.',
  },
  'terra-80': {
    desc: 'Terraforming +80 raises ceilings by eighty million at only two BC per million.',
  },
  terminator: {
    desc: 'The last biological horror, cutting three million from a world’s cap with each hit and drawing galactic outrage.',
  },
  'clone-5': {
    desc: 'Rapid cloning grows a million colonists for five BC.',
  },
  'terra-100': {
    desc: 'Terraforming +100 pushes population ceilings toward the practical maximum.',
  },
  'terra-120': {
    desc: 'Complete terraforming adds one hundred twenty million to a world’s ceiling at two BC per million.',
  },

  'engine-1': {
    desc: 'The first practical star drive, crawling at one parsec a turn and allowing only the simplest combat manoeuvres.',
  },
  'fuel-4': {
    desc: 'Hydrogen cells stretch colonial range to four parsecs, opening the first neighbouring stars.',
    tip: 'Range techs decide which worlds you can even reach.',
  },
  'fuel-5': {
    desc: 'Deuterium cells push range to five parsecs.',
  },
  'engine-2': {
    desc: 'Nuclear drives double cruise speed to warp 2 and unlock a second class of combat manoeuvre.',
  },
  'fuel-6': {
    desc: 'Irridium cells carry fleets six parsecs from the nearest colony.',
  },
  stabilizer: {
    desc: 'An inertial field that adds two manoeuvre classes in combat and blunts black-hole attacks.',
    tip: 'Stabilizers help beams hit and help the hull survive collapse weapons.',
  },
  'engine-3': {
    desc: 'Sub-light drives cruise at warp 3 and allow class III combat manoeuvres.',
  },
  'fuel-7': {
    desc: 'Dotomite crystals extend range to seven parsecs.',
  },
  pulsar: {
    desc: 'An engine tap that dumps a spherical burst into every adjacent hull, harder when more pulsar ships fire together.',
  },
  'engine-4': {
    desc: 'Fusion drives reach warp 4 and class IV manoeuvres.',
  },
  'fuel-8': {
    desc: 'Uridium cells push range to eight parsecs.',
  },
  dissipator: {
    desc: 'A warp breaker that, on a hit, often strips a point of combat speed until the target is dead in space.',
    tip: 'Dissipators keep a fleeing stack from warping out.',
  },
  'fuel-9': {
    desc: 'Reajax II cells extend range to nine parsecs.',
  },
  'engine-5': {
    desc: 'Impulse drives cruise at warp 5 with class V manoeuvres.',
  },
  gate: {
    desc: 'Star gates let fleets step instantly between any two friendly colonies that both host a gate.',
    tip: 'Gates are expensive to build and to keep lit; put them on the worlds that matter.',
  },
  'fuel-10': {
    desc: 'Trilithium crystals stretch range to ten parsecs.',
  },
  'engine-6': {
    desc: 'Ion drives cruise at warp 6 with class VI manoeuvres.',
  },
  focus: {
    desc: 'High-energy focus lenses stretch every beam’s reach by three spaces.',
    tip: 'Focus lets a beam fleet fight without closing into missile and pulsar range.',
  },
  'engine-7': {
    desc: 'Antimatter drives cruise at warp 7 with class VII manoeuvres.',
  },
  teleport: {
    desc: 'A sub-space jump that relocates a stack anywhere on the battle map and usually grants first fire.',
    tip: 'Teleporters fail if the enemy world mounts an interdictor.',
  },
  'ion-pulsar': {
    desc: 'A heavier engine burst that scours adjacent armour, gaining a point of damage for every firing ship.',
  },
  'fuel-inf': {
    desc: 'Self-replenishing thorium cells that let a ship sail any distance from a colony.',
    tip: 'Unlimited range ends the tyranny of fuel lines.',
  },
  'engine-8': {
    desc: 'Phased drives cruise at warp 8 with class VIII manoeuvres.',
  },
  interdictor: {
    desc: 'A gravity well around a colony that kills enemy teleporters; missile bases receive it automatically.',
  },
  drop: {
    desc: 'Combat transporters that often beam invasion troops down before orbital defences can fire.',
    tip: 'Drop beams are less reliable against worlds whose bases carry interdictors.',
  },
  'null-drive': {
    desc: 'An inertial nullifier that adds two manoeuvre classes beyond a stabilizer and further weakens black-hole attacks.',
  },
  'engine-9': {
    desc: 'Hyper drives cruise at warp 9 with class IX manoeuvres, the fastest practical starflight.',
  },
  displace: {
    desc: 'A displacement field that flickers a stack out of normal space, dodging a third of directed shots.',
  },

  'hand-laser': {
    desc: 'Personal lasers issued to invasion troops, adding a modest edge to every ground combat roll.',
  },
  'hand-ion': {
    desc: 'Ion rifles that hit harder than sidearm lasers and raise the ground-combat bonus.',
  },
  'hand-fusion': {
    desc: 'Fusion rifles, inaccurate in the lab sense and devastating in a trench.',
  },
  'hand-phasor': {
    desc: 'Hand phasors that unmake armour and flesh with phased energy.',
  },
  'hand-plasma': {
    desc: 'The last infantry rifle, a plasma weapon that decides late-war ground campaigns.',
  },
  interceptor: {
    desc: 'Anti-missile rockets that swat a share of incoming warheads, less often as missile tech improves.',
    tip: 'Interceptors are the poor captain’s Zyro screen.',
  },
  'ion-stream': {
    desc: 'An ion projector that chews a percentage of every ship in the target group, more so when several projectors fire.',
  },
  'neutron-stream': {
    desc: 'A neutron stream that strips a larger bite of armour from an entire enemy group.',
  },

  laser: {
    desc: 'The first shipboard beam: short-ranged, modest damage, and still the weapon every navy starts with.',
    tip: 'Heavy lasers trade mounts for extra reach and punch.',
  },
  gatling: {
    desc: 'A laser battery that fires four times in a volley, turning a light beam into a spray of hits.',
  },
  pellet: {
    desc: 'A neutron pellet gun whose stream halves the worth of enemy shields.',
  },
  'ion-cannon': {
    desc: 'A heavier beam than the laser, with a heavy mount that hits harder and reaches farther.',
  },
  'mass-driver': {
    desc: 'A linear accelerator whose slugs ignore half of a target’s shield strength.',
  },
  neutron: {
    desc: 'A neutron blaster with a respectable damage band and a heavy mount for capital hulls.',
  },
  graviton: {
    desc: 'A streaming graviton beam that tears hulls and spills leftover damage onto the next ship in the stack.',
    tip: 'Streaming beams are murder on packed squadrons of small ships.',
  },
  hard: {
    desc: 'A hard beam that converts energy to matter, hits in a tight damage band, and halves shields.',
  },
  'fusion-beam': {
    desc: 'A fusion beam with a heavy mount that nearly doubles the top of its damage range.',
  },
  megabolt: {
    desc: 'A spray of energy bolts with a generous hit chance and a wide damage spread.',
  },
  phasor: {
    desc: 'Phased-energy beams that become a capital-ship staple, especially in heavy mounts.',
  },
  'auto-blaster': {
    desc: 'An automatic neutron blaster that fires three times each volley.',
  },
  tachyon: {
    desc: 'A streaming tachyon beam whose leftover damage walks down a stack.',
  },
  gauss: {
    desc: 'A four-shot gauss cannon whose rounds also cut enemy shields in half.',
  },
  particle: {
    desc: 'A particle beam that reaches two spaces, hits hard, and halves shields.',
    tip: 'Range-2 beams start to matter once enemies kite at distance.',
  },
  plasma: {
    desc: 'A plasma cannon with a wide damage band, still a one-space knife-fight weapon.',
  },
  disruptor: {
    desc: 'A two-space disruptor that throws heavy bolts without needing a heavy mount.',
  },
  'pulse-phasor': {
    desc: 'A phasor that pulses three times a volley.',
  },
  'tri-focus': {
    desc: 'Three plasma beams fired as one triad, among the hardest single-mount hits in the catalogue.',
  },
  converter: {
    desc: 'A stellar converter that wraps the target and strikes four times at three-space range.',
    tip: 'Converters ignore the usual knife-fight geometry of beams.',
  },
  'death-ray': {
    desc: 'An ancient Guardian weapon of grotesque power, short-ranged and almost impossible to survive.',
    tip: 'This prize appears only after the Guardian of Aethelgard falls.',
  },
  mauler: {
    desc: 'A mauler device that dumps a huge packet of focused energy into a one-space target.',
  },
  'nuclear-missile': {
    desc: 'The first guided warhead: slow, lightly damaging, and still enough to threaten unshielded hulls.',
  },
  'swift-rocket': {
    desc: 'A faster rocket with a heavier punch than the nuclear missile.',
  },
  'heavy-rocket': {
    desc: 'A heavier rocket with a first-generation targeting computer.',
  },
  'cluster-v': {
    desc: 'A scatter pack that splits into five warheads, each as strong as a swift rocket.',
    tip: 'MIRVs overwhelm point defence by arriving as a crowd.',
  },
  lance: {
    desc: 'A merculite lance with better speed and a stronger onboard tracker.',
  },
  needle: {
    desc: 'A needle missile that flies faster and tracks with a sophisticated computer.',
  },
  'antimatter-torpedo': {
    desc: 'An antimatter torpedo that hits hard but can fire only every other turn.',
  },
  'cluster-vii': {
    desc: 'A seven-warhead scatter pack built on the heavy-rocket chassis.',
  },
  pulson: {
    desc: 'A pulson missile with an antimatter warhead and a strong tracker.',
  },
  hercular: {
    desc: 'A hercular missile that flies faster still and tracks with a fifth-level computer.',
  },
  hellfire: {
    desc: 'Hellfire torpedoes that strike as four separate 25-point hits and fire only every other turn.',
    tip: 'Hellfire is built to burn through stacked shields.',
  },
  zeon: {
    desc: 'The finest conventional missile, fast and guided by a sixth-level computer.',
  },
  proton: {
    desc: 'A proton torpedo that delivers a single crushing hit every other turn.',
  },
  'cluster-x': {
    desc: 'A ten-warhead scatter pack based on the needle missile.',
  },
  'plasma-torpedo': {
    desc: 'A plasma torpedo of enormous yield that loses strength with every space it flies.',
  },
  'fusion-bomb': {
    desc: 'A fusion bomb meant for planetary bombardment, useless against ships.',
  },
  'antimatter-bomb': {
    desc: 'An antimatter bomb that hits worlds far harder than fusion charges.',
  },
  'omega-bomb': {
    desc: 'An omega bomb for sieges that need to crack a shielded colony quickly.',
  },
  'neutronium-bomb': {
    desc: 'The heaviest planetary bomb, reserved for worlds that refuse to fall.',
  },
  'nuclear-bomb': {
    desc: 'The first orbital bomb, a crude nuclear charge for softening a colony.',
  },
}
