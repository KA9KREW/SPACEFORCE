const HELP: Record<string, { title: string; lines: string[] }> = {
  menu: {
    title: 'Main Menu',
    lines: ['New Game starts a campaign.', 'Continue / Load restores spaceforce-moo1-save-v3.', 'F1 toggles this help. Esc closes overlays.'],
  },
  setup: {
    title: 'New Game',
    lines: ['Pick galaxy size, difficulty, opponents, race, and banner.', 'Begin Campaign opens the Control screen.', 'Esc returns to the previous overlay or menu.'],
  },
  game: {
    title: 'Control Screen',
    lines: [
      'Click a star to inspect it. Click a friendly colony for the five sliders.',
      'Select orbiting ships to open Fleet Deployment. Green lines are in range.',
      'Enter or Space advances Next Turn when no modal is open.',
      '+ / − zoom the galaxy map. Esc closes the current submenu.',
      'Game · Design · Fleet · Map · Races · Planets · Tech · Next Turn',
    ],
  },
  fleet: {
    title: 'Fleet Deployment',
    lines: ['Use « ‹ › » to choose how many ships to send.', 'Pick a destination star. ETA shows turns to arrival.', 'Accept launches the fleet. Cancel or Esc closes the panel.'],
  },
  design: {
    title: 'Ship Design',
    lines: ['Pick a slot or New, then set hull, systems, weapons, and specials.', 'Drag the ship preview to orbit. Wheel or pinch zooms.', 'Build saves a legal design into one of six slots. Scrap refunds 25% of remaining hulls. Esc closes Design.'],
  },
  tech: {
    title: 'Technology',
    lines: ['Six research sliders always total 100. Locks pin a field.', 'Bulbs fill toward the base cost, then show breakthrough chance.', 'Equal restores the default split. Esc or OK closes Tech.'],
  },
  races: {
    title: 'Races',
    lines: ['Report shows contacted empires. Audience opens treaties, trade, and tech swaps.', 'Spies sets funding and mission. Internal Security spends 0–20%.', 'Esc or OK closes Races.'],
  },
  combat: {
    title: 'Tactical Combat',
    lines: ['Move, then Fire, or Fire then Move. Done ends the stack.', 'Retreat leaves the battle. Auto plays the current stack.', 'Auto-Resolve finishes the fight. Esc does not abandon combat.'],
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

export function helpScreenFor(opts: {
  screen: 'menu' | 'setup' | 'game'
  overlay: string | null
  combat: boolean
  fleet: boolean
}): string {
  if (opts.combat) return 'combat'
  if (opts.screen !== 'game') return opts.screen
  if (opts.fleet) return 'fleet'
  if (opts.overlay === 'design' || opts.overlay === 'tech' || opts.overlay === 'races') return opts.overlay
  return 'game'
}
