const HELP: Record<string, { title: string; lines: string[] }> = {
  menu: {
    title: 'Main Menu',
    lines: ['New Game starts a campaign.', 'Continue restores the latest save. Load picks Autosave or one of six named slots.', 'F1 toggles this help. Esc closes overlays.'],
  },
  setup: {
    title: 'New Game',
    lines: ['Pick galaxy size, difficulty, opponents, race, and banner. Huge galaxies allow all 10 races.', 'Begin Campaign opens the Control screen.', 'Esc returns to the previous overlay or menu.'],
  },
  game: {
    title: 'Control Screen',
    lines: [
      'Click a star to inspect it. View or the planet preview opens Planet View. Friendly colonies keep the five sliders, TRANS, RELOC, and RESERVE.',
      'Planets lists your colonies. Click a row or View to open Planet View. Map jumps to that star. ‹ › cycle colonies.',
      'Select orbiting ships to open Fleet Deployment. Green lines are in range. Recall or redirect fleets in transit.',
      'Enter or Space advances Next Turn when no modal is open.',
      '+ / − zoom the galaxy map. Esc closes the current submenu, then the colony sidebar.',
      'A colony ship in orbit asks Build a new colony? YES plays the landing scene, then Colony Name. Game menu can turn the landing scene off.',
      'Ground invasions play the MOO1 landing and troop fight. Game menu can turn the invasion scene off and show only the result.',
      'Game · Design · Fleet · Map · Races · Planets · Tech · Next Turn',
      'Game menu Save writes a named slot. Load picks Autosave or a slot. Autosave updates each turn.',
      'Game menu and the Tech screen open the Tech Library of discovered technologies.',
    ],
  },
  fleet: {
    title: 'Fleet Deployment',
    lines: ['Use « ‹ › » to choose how many ships to send. Click a ship name to inspect it in 3D.', 'Pick a destination star. ETA shows turns to arrival.', 'Accept launches the fleet. Cancel or Esc closes the panel.', 'Fleet opens a ship view: pick a design or fleet, then a class, to read its specs.'],
  },
  design: {
    title: 'Ship Design',
    lines: ['Pick a slot or New, then set hull, systems, weapons, and specials.', 'Drag the ship preview to orbit. Wheel or pinch zooms.', 'Build saves a legal design into one of six slots. Scrap refunds 25% of remaining hulls. Esc closes Design.'],
  },
  tech: {
    title: 'Technology',
    lines: ['Six research sliders always total 100. Locks pin a field.', 'Bulbs fill toward the base cost, then show breakthrough chance.', 'Tap a known or researching tech to read its description and effect.', 'Library opens the encyclopedia of discovered technologies.', 'Equal restores the default split. Esc or OK closes Tech.'],
  },
  library: {
    title: 'Tech Library',
    lines: ['Known technologies are grouped by the six research fields.', 'Search filters by name, field, description, or effect.', 'Tap a tech for the detail panel. Unknown techs stay hidden or show as ???.', 'Esc, OK, Close, or a tap outside the detail panel dismisses it.'],
  },
  races: {
    title: 'Races',
    lines: ['Report shows contacted empires. Audience opens the MOO1 chamber: treaty, trade, tribute, and tech exchange.', 'Spies sets funding and mission. Internal Security spends 0–20%.', 'Esc or OK closes Races. Good Bye leaves Audience.'],
  },
  combat: {
    title: 'Tactical Combat',
    lines: ['Move, then Fire, or Fire then Move. Specials uses cloak, repulsor, stasis, or black-hole gear.', 'Planet inspects the colony. Scan reads a stack’s HP, shields, defenses, speed, weapons, and specials.', 'Wait delays the stack. Retreat leaves the battle. Auto plays the fight on the board; tap Auto or Manual to take control back. Speed cycles 1x / 2x / 4x. A battle report follows every fight. Esc does not abandon combat.'],
  },
}

export function HelpOverlay({ screen, onClose }: { screen: string; onClose: () => void }) {
  const page = HELP[screen] ?? HELP.game!
  return (
    <div className="modal-back" data-testid="help-overlay" onClick={onClose}>
      <div className="modal help-modal" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>Quick Help · {page.title}</h2>
          <button className="btn" onClick={onClose}>OK</button>
        </header>
        <ul className="help-list">
          {page.lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <p className="muted">F1 closes help. Classic MOO1 hotkeys stay available on every Control screen.</p>
      </div>
    </div>
  )
}

