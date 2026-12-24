import { ModalHead } from './ModalHead'

type Props = { onClose: () => void }

export function Guide({ onClose }: Props) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal guide" onClick={(e) => e.stopPropagation()}>
        <ModalHead title="Quick Guide" onClose={onClose} />
        <p>Drag to orbit the galaxy. Scroll to zoom. Tap a star to open the system drawer. Tap empty space to close it.</p>
        <p>Use the bottom command bar for Planets, Tech, Design, Races, Leaders, News, and Game. Next Turn advances the campaign.</p>
        <p>Colony sliders always total 100%. Ship builds ships, Build / Industry constructs colony projects, Def speeds defense works, Tech fills research, Eco grows people.</p>
        <p>Tap an orbiting fleet icon to open its ship list. Select ships, Select All, or Split Fleet, then tap a destination star. Fuel range and ETA turns appear before dispatch; out-of-range stars are refused.</p>
        <p>Colony ships found worlds. Outpost ships plant orbital anchors on any unowned body, including gas giants and belts. Destroyers and larger hulls can bombard and invade.</p>
        <p>When a Colony or Outpost ship arrives, the System Colonization modal lists every orbit with biome, size, gravity, minerals, and food potential. Colony Bases settle a second world in the same star. Freighters ship surplus food and can move one colonist between friendly worlds.</p>
        <p>When hostile fleets share a star, tactical combat begins on a 22×14 arena: tap a tile to move, tap an enemy for telemetry, fire mounts, then DONE. Drag to pan, pinch or scroll to zoom, and use FIT or CENTER to reframe.</p>
        <p>Bombard or invade an enemy colony from orbit to open the Planetary Assault Cinema. Watch the orbital salvo or ground battle, use 2× or SKIP, then Close to return to the galaxy. Demo: add ?cinema=bombard or ?cinema=invade to the URL.</p>
        <p>A Stellar Converter on a Titan or Doom Star can destroy a world. The Stellar Converter Cinema plays the charge, core pierce, fracture, and asteroid-belt aftermath. Demo: add ?cinema=stellar to the URL.</p>
        <p>Research is split across Computers, Construction, Force Fields, Planetology, Propulsion, and Weapons. Breakthroughs, stolen files, and colony-archive salvage open a Command Bridge theater. SPACE or ESC skips remaining cutscenes.</p>
        <p>Galactic News Network broadcasts random events, first contact, wars, monster sightings, and vault news. Review them in News Log.</p>
        <p>Each star holds several orbital bodies. Use the Orbital Switcher to inspect worlds, gas giants, and asteroid belts, then colonize any habitable world.</p>
        <p>Races opens the diplomacy board: treaties, gifts, tribute, and 1-for-1 or tech-for-BC exchanges. Espionage trains spies into a pool, then assigns them to defense or a rival with Hide, Espionage, or Sabotage. Leaders hire admirals and governors. Special ship systems unlock on the tech tree, and Orbital Refit upgrades hulls at a shipyard.</p>
        <p>Aether Vault is sealed by the Orion Guardian. Mid-game, Space Crystals, Space Dragons, Space Eels, and Space Amoebas hunt colonies. Later, Rift Invaders can open a dimensional portal and field raiders, cruisers, and dreadnoughts.</p>
        <p>End Turn advances research, production, fleets, events, spies, monsters, invaders, and rival empires.</p>
        <p>PvP / Ranked opens Blitz: Draft/Ban, simultaneous turns, Daily Seed ladder, and YouTube Caster replays with Fog-of-War views.</p>
        <button className="btn primary" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}
