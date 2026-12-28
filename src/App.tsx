import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BANNER_COLORS,
  DIFFICULTIES,
  ENVIRONMENT_DEFS,
  GALAXY_SIZES,
  RACES,
  SPECIAL_LABEL,
  type Difficulty,
  type GalaxySize,
  type RaceId,
} from './data'
import {
  getMusicVolume,
  getSfxVolume,
  isMusicMuted,
  isMuted,
  playSfx,
  setMusicMode,
  setMusicMuted,
  setMusicVolume,
  setMuted,
  setSfxVolume,
  unlockAudio,
} from './audio/sfx'
import {
  SAVE_KEY,
  SLIDER_IDS,
  applyCommand,
  canColonize,
  canReach,
  colonyAt,
  colonyGross,
  colonyNet,
  createGame,
  deserializeGame,
  empireById,
  empireGross,
  factoryCost,
  fleetsAt,
  nearestColonyDistance,
  playerEmpire,
  productionBudget,
  serializeGame,
  shipCount,
  starById,
  travelEta,
  type Command,
  type GameState,
  type SliderId,
} from './sim'
import { GalaxyCanvas } from './ui/GalaxyCanvas'
import { TechScreen } from './ui/TechScreen'
import { DesignScreen } from './ui/DesignScreen'
import { CombatScreen } from './ui/CombatScreen'
import { PlanetPreview } from './ui/PlanetPreview'
import { InstallPrompt } from './ui/InstallPrompt'
import { AudiencePanel, RacesScreen } from './ui/RacesScreen'
import { CouncilModal, CouncilVerdictModal, GnnModal, SpyModals, VictoryScreen } from './ui/CampaignModals'
import { enterImmersive, isTouchDevice, toggleFullscreen } from './ui/fullscreen'
import { HelpOverlay, helpScreenFor } from './ui/HelpOverlay'
import type { GalaxyHit } from './render/galaxyView'

type Screen = 'menu' | 'setup' | 'game'
type Overlay = null | 'game' | 'design' | 'fleet' | 'map' | 'races' | 'planets' | 'tech' | 'planet' | 'save' | 'load' | 'reloc' | 'trans' | 'colonize'

const SLIDER_LABEL: Record<SliderId, string> = { ship: 'Ship', def: 'Def', ind: 'Ind', eco: 'Eco', tech: 'Tech' }

function loadSave(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? deserializeGame(raw) : null
  } catch {
    return null
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [state, setState] = useState<GameState | null>(null)
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [selectedFleetId, setSelectedFleetId] = useState<string | null>(null)
  const [hoverStarId, setHoverStarId] = useState<string | null>(null)
  const [previewDest, setPreviewDest] = useState<string | null>(null)
  const [sendCounts, setSendCounts] = useState<Record<string, number>>({})
  const [mapMode, setMapMode] = useState<'colonies' | 'environments' | 'minerals'>('colonies')
  const [audioOn, setAudioOn] = useState(() => !isMuted())
  const [musicOn, setMusicOn] = useState(() => !isMusicMuted())
  const [sfxVol, setSfxVol] = useState(() => getSfxVolume())
  const [musicVol, setMusicVol] = useState(() => getMusicVolume())
  const [helpOpen, setHelpOpen] = useState(false)
  const galaxyZoom = useRef<((direction: number) => void) | null>(null)
  const [setup, setSetup] = useState({
    galaxySize: 'medium' as GalaxySize,
    difficulty: 'average' as Difficulty,
    opponents: 3,
    raceId: 'terran' as RaceId,
    color: BANNER_COLORS[0] as string,
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })

  const dispatch = (command: Command) => {
    setState((current) => (current ? applyCommand(current, command) : current))
  }

  useEffect(() => {
    const typing = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      return Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA' || target.isContentEditable))
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F1') {
        event.preventDefault()
        setHelpOpen((open) => !open)
        return
      }
      if (event.key === 'Escape') {
        if (helpOpen) {
          setHelpOpen(false)
          return
        }
        if (state?.pendingColonize || state?.pendingBattle || state?.pendingBombard || state?.pendingInvasion) return
        if (state?.pendingTech) {
          dispatch({ type: 'ackTech' })
          return
        }
        if (state?.pendingGnn) {
          dispatch({ type: 'ackGnn' })
          return
        }
        if (state?.pendingSpy) {
          dispatch({ type: 'ackSpy' })
          return
        }
        if (state?.pendingSteal || state?.pendingSabotage) {
          dispatch({ type: 'skipCovert' })
          return
        }
        if (state?.pendingAudience) {
          dispatch({ type: state.pendingAudience.fromId === state.playerId || state.pendingAudience.kind === 'greeting' ? 'closeAudience' : 'answerAudience', accept: false })
          return
        }
        if (state?.pendingCouncil || state?.pendingCouncilVerdict || state?.winnerId) return
        if (overlay) {
          setOverlay(null)
          return
        }
        setPreviewDest(null)
        setSelectedFleetId(null)
        return
      }
      if (typing(event)) return
      if ((event.key === '+' || event.key === '=' || event.key === '-' || event.key === '_') && screen === 'game' && !state?.pendingBattle) {
        event.preventDefault()
        galaxyZoom.current?.(event.key === '-' || event.key === '_' ? -1 : 1)
        return
      }
      if ((event.key === 'Enter' || event.key === ' ') && screen === 'game' && !overlay && !helpOpen) {
        if (
          state?.pendingColonize ||
          state?.pendingBattle ||
          state?.pendingBombard ||
          state?.pendingInvasion ||
          state?.pendingTech ||
          state?.pendingAudience ||
          state?.pendingCouncil ||
          state?.pendingCouncilVerdict ||
          state?.pendingGnn ||
          state?.pendingSpy ||
          state?.pendingSabotage ||
          state?.pendingSteal ||
          state?.winnerId
        ) {
          return
        }
        event.preventDefault()
        playSfx('turn')
        setSelectedFleetId(null)
        setPreviewDest(null)
        dispatch({ type: 'endTurn' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen, overlay, screen, state])

  useEffect(() => {
    if (state?.pendingColonize) setOverlay('colonize')
  }, [state?.pendingColonize])

  useEffect(() => {
    setMusicMode(state?.pendingBattle ? 'combat' : 'galaxy')
  }, [state?.pendingBattle])

  useEffect(() => {
    if (state?.pendingTech) playSfx('research')
  }, [state?.pendingTech?.id])

  useEffect(() => {
    if (state?.pendingGnn) playSfx('gnn')
  }, [state?.pendingGnn?.title])

  const selectedStar = state ? starById(state, state.selectedStarId) : undefined
  const selectedColony = state && selectedStar ? colonyAt(state, selectedStar.id) : undefined
  const player = state ? playerEmpire(state) : null
  const selectedFleet = state?.fleets.find((fleet) => fleet.id === selectedFleetId) ?? null
  const orbitFleet =
    state && selectedStar && player
      ? fleetsAt(state, selectedStar.id, player.id)[0] ?? null
      : null
  const activeFleet = selectedFleet ?? (overlay === null && selectedColony?.ownerId !== player?.id ? orbitFleet : selectedFleet)

  const previewInRange = useMemo(() => {
    if (!state || !activeFleet || !previewDest) return true
    const dest = starById(state, previewDest)
    if (!dest) return true
    return canReach(state, { ...activeFleet, ships: { ...activeFleet.ships, ...sendCounts } }, dest)
  }, [state, activeFleet, previewDest, sendCounts])

  const startGame = () => {
    unlockAudio()
    playSfx('click')
    const game = createGame({ ...setup, seed: Date.now() >>> 0 })
    setState(game)
    setScreen('game')
    setOverlay(null)
    setSelectedFleetId(null)
    if (isTouchDevice()) void enterImmersive()
  }

  const saveGame = () => {
    if (!state) return
    localStorage.setItem(SAVE_KEY, serializeGame(state))
    setOverlay(null)
  }

  const loadGame = () => {
    const saved = loadSave()
    if (!saved) return
    unlockAudio()
    setState(saved)
    setScreen('game')
    setOverlay(null)
  }

  const onGalaxyClick = (hit: GalaxyHit) => {
    if (!state) return
    playSfx('click')
    if (selectedFleetId && hit.starId) {
      setPreviewDest(hit.starId)
      return
    }
    if (hit.fleetId) {
      const fleet = state.fleets.find((item) => item.id === hit.fleetId)
      if (fleet?.ownerId === state.playerId && fleet.starId) {
        setSelectedFleetId(fleet.id)
        setSendCounts({ ...fleet.ships })
        setPreviewDest(null)
        dispatch({ type: 'selectStar', starId: fleet.starId })
        return
      }
    }
    if (hit.starId) {
      dispatch({ type: 'selectStar', starId: hit.starId })
      const fleet = fleetsAt(state, hit.starId, state.playerId)[0]
      if (fleet && !colonyAt(state, hit.starId)) {
        setSelectedFleetId(fleet.id)
        setSendCounts({ ...fleet.ships })
      } else {
        setSelectedFleetId(null)
      }
      setPreviewDest(null)
    }
  }

  if (screen === 'menu') {
    const hasSave = Boolean(loadSave())
    return (
      <div className="app menu-screen">
        <GalaxyCanvas state={null} menuMode onHover={() => undefined} onClick={() => undefined} />
        <div className="menu-card">
          <p className="eyebrow">SpaceForce</p>
          <h1>Master the Orion Spur</h1>
          <p className="muted">A faithful 4X reboot: scout, colonize, and grow an empire across a living galaxy.</p>
          <div className="menu-actions">
            <button className="btn primary" onClick={() => setScreen('setup')}>New Game</button>
            <button className="btn" disabled={!hasSave} onClick={loadGame}>Continue</button>
            <button className="btn" disabled={!hasSave} onClick={loadGame}>Load</button>
          </div>
        </div>
        {helpOpen && <HelpOverlay screen="menu" onClose={() => setHelpOpen(false)} />}
        <InstallPrompt />
      </div>
    )
  }

  if (screen === 'setup') {
    const race = RACES.find((item) => item.id === setup.raceId)!
    return (
      <div className="app setup-screen">
        <div className="setup-card">
          <header className="setup-head">
            <h1>New Game</h1>
            <button className="btn" onClick={() => setScreen('menu')}>Back</button>
          </header>
          <div className="setup-grid">
            <label>Galaxy
              <select value={setup.galaxySize} onChange={(e) => setSetup({ ...setup, galaxySize: e.target.value as GalaxySize })}>
                {Object.entries(GALAXY_SIZES).map(([id, spec]) => (
                  <option key={id} value={id}>{spec.label} ({spec.stars})</option>
                ))}
              </select>
            </label>
            <label>Difficulty
              <select value={setup.difficulty} onChange={(e) => setSetup({ ...setup, difficulty: e.target.value as Difficulty })}>
                {DIFFICULTIES.map((id) => <option key={id} value={id}>{id}</option>)}
              </select>
            </label>
            <label>Opponents
              <select value={setup.opponents} onChange={(e) => setSetup({ ...setup, opponents: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>Leader
              <input value={setup.leaderName} onChange={(e) => setSetup({ ...setup, leaderName: e.target.value })} />
            </label>
            <label>Homeworld
              <input value={setup.homeworldName} onChange={(e) => setSetup({ ...setup, homeworldName: e.target.value })} />
            </label>
          </div>
          <div className="race-grid">
            {RACES.map((item) => (
              <button
                key={item.id}
                className={`race-card ${setup.raceId === item.id ? 'on' : ''}`}
                onClick={() => setSetup({ ...setup, raceId: item.id, leaderName: item.defaultLeader, homeworldName: item.homeworld, color: item.color })}
              >
                <b style={{ color: item.color }}>{item.shortName}</b>
                <span>{item.traits[0]}</span>
              </button>
            ))}
          </div>
          <div className="trait-box">
            <b>{race.name}</b>
            <p>{race.lore}</p>
            <ul>{race.traits.map((trait) => <li key={trait}>{trait}</li>)}</ul>
          </div>
          <div className="banner-row">
            {BANNER_COLORS.map((color) => (
              <button key={color} className={`swatch ${setup.color === color ? 'on' : ''}`} style={{ background: color }} onClick={() => setSetup({ ...setup, color })} />
            ))}
          </div>
          <button className="btn primary wide" onClick={startGame}>Begin Campaign</button>
        </div>
        {helpOpen && <HelpOverlay screen="setup" onClose={() => setHelpOpen(false)} />}
      </div>
    )
  }

  if (!state || !player) return null

  if (state.pendingBattle) {
    return (
      <div className="app combat-app">
        <CombatScreen state={state} dispatch={dispatch} />
        {helpOpen && <HelpOverlay screen="combat" onClose={() => setHelpOpen(false)} />}
      </div>
    )
  }

  const showFleetPanel = Boolean(selectedFleetId && selectedFleet)
  const friendlyColony = selectedColony && selectedColony.ownerId === player.id ? selectedColony : null
  const budget = friendlyColony ? productionBudget(state, friendlyColony) : 0

  return (
    <div className="app play-screen">
      <div className="play-main">
        <GalaxyCanvas
          state={state}
          menuMode={false}
          previewFrom={selectedFleet?.starId ?? selectedFleet?.fromStarId}
          previewDest={previewDest && previewDest !== selectedFleet?.starId ? previewDest : null}
          previewInRange={previewInRange}
          onHover={setHoverStarId}
          onClick={onGalaxyClick}
          focusStarId={state.selectedStarId}
          zoomRef={galaxyZoom}
        />
        <div className="side-panel">
          {showFleetPanel && selectedFleet ? (
            <FleetPanel
              state={state}
              fleetId={selectedFleet.id}
              sendCounts={sendCounts}
              previewDest={previewDest}
              onCounts={setSendCounts}
              onCancel={() => {
                setSelectedFleetId(null)
                setPreviewDest(null)
              }}
              onAccept={() => {
                if (!previewDest || previewDest === selectedFleet.starId) return
                playSfx('launch')
                dispatch({ type: 'sendFleet', fleetId: selectedFleet.id, destStarId: previewDest, ships: { ...selectedFleet.ships, ...sendCounts } })
                setSelectedFleetId(null)
                setPreviewDest(null)
              }}
            />
          ) : friendlyColony && selectedStar?.planet ? (
            <ColonyPanel
              state={state}
              starId={selectedStar.id}
              budget={budget}
              onPlanet={() => setOverlay('planet')}
              onReloc={() => setOverlay('reloc')}
              onTrans={() => setOverlay('trans')}
              dispatch={dispatch}
            />
          ) : (
            <StarInfo state={state} starId={selectedStar?.id ?? hoverStarId} />
          )}
        </div>
      </div>
      <div className="event-bar">
        {state.events.slice(-2).map((event) => <span key={event.id}>{event.text}</span>)}
        <span className="muted">Year {state.year} · Turn {state.turn} · Reserve {Math.floor(player.treasury)} BC</span>
      </div>
      <nav className="bottom-bar">
        {([
          ['game', 'Game'],
          ['design', 'Design'],
          ['fleet', 'Fleet'],
          ['map', 'Map'],
          ['races', 'Races'],
          ['planets', 'Planets'],
          ['tech', 'Tech'],
        ] as const).map(([id, label]) => (
          <button key={id} className="btn bar" onClick={() => { playSfx('click'); setOverlay(id) }}>{label}</button>
        ))}
        <button
          className="btn bar primary"
          onClick={() => {
            playSfx('turn')
            setSelectedFleetId(null)
            setPreviewDest(null)
            dispatch({ type: 'endTurn' })
          }}
        >
          Next Turn
        </button>
      </nav>

      {overlay === 'game' && (
        <Modal title="Game" onClose={() => setOverlay(null)}>
          <div className="stack">
            <button className="btn" onClick={saveGame}>Save</button>
            <button className="btn" onClick={loadGame}>Load</button>
            <button className="btn" onClick={() => { setScreen('setup'); setOverlay(null) }}>New Game</button>
            <button className="btn" data-testid="music-toggle" onClick={() => { const next = !musicOn; setMusicOn(next); setMusicMuted(!next); unlockAudio() }}>{musicOn ? 'Music On' : 'Music Off'}</button>
            <label className="audio-row">Music volume
              <input data-testid="music-volume" type="range" min={0} max={100} value={Math.round(musicVol * 100)} onChange={(e) => { const next = Number(e.target.value) / 100; setMusicVol(next); setMusicVolume(next); unlockAudio() }} />
            </label>
            <button className="btn" data-testid="sfx-toggle" onClick={() => { const next = !audioOn; setAudioOn(next); setMuted(!next); unlockAudio() }}>{audioOn ? 'SFX On' : 'SFX Off'}</button>
            <label className="audio-row">SFX volume
              <input data-testid="sfx-volume" type="range" min={0} max={100} value={Math.round(sfxVol * 100)} onChange={(e) => { const next = Number(e.target.value) / 100; setSfxVol(next); setSfxVolume(next); unlockAudio() }} />
            </label>
            <button className="btn" data-testid="fullscreen-toggle" onClick={() => { void toggleFullscreen() }}>Fullscreen</button>
            <button className="btn" onClick={() => setHelpOpen(true)}>Quick Help (F1)</button>
          </div>
        </Modal>
      )}
      {overlay === 'design' && (
        <DesignScreen
          state={state}
          onClose={() => setOverlay(null)}
          onSave={(draft) => dispatch({ type: 'saveDesign', draft })}
          onScrap={(designId) => dispatch({ type: 'scrapDesign', designId })}
        />
      )}
      {overlay === 'races' && !state.pendingAudience && (
        <RacesScreen state={state} dispatch={dispatch} onClose={() => setOverlay(null)} />
      )}
      {state.pendingAudience && <AudiencePanel state={state} dispatch={dispatch} />}
      {state.pendingCouncil && <CouncilModal state={state} dispatch={dispatch} />}
      {state.pendingCouncilVerdict && <CouncilVerdictModal state={state} dispatch={dispatch} />}
      {state.pendingGnn && !state.pendingCouncil && <GnnModal state={state} dispatch={dispatch} />}
      <SpyModals state={state} dispatch={dispatch} />
      {state.winnerId && (
        <VictoryScreen
          state={state}
          onAgain={() => { setScreen('setup'); setState(null) }}
          onMenu={() => { setScreen('menu'); setState(null) }}
        />
      )}
      {overlay === 'tech' && (
        <TechScreen
          state={state}
          onClose={() => setOverlay(null)}
          onSlider={(field, value) => dispatch({ type: 'setResearchSlider', field, value })}
          onLock={(field) => dispatch({ type: 'toggleResearchLock', field })}
          onEqual={() => dispatch({ type: 'equalizeResearch' })}
          onProject={(field, techId) => dispatch({ type: 'setProject', field, techId })}
        />
      )}
      {state.pendingTech && (
        <Modal title="Breakthrough" onClose={() => dispatch({ type: 'ackTech' })} locked>
          <p><b>{state.pendingTech.name}</b></p>
          <p className="muted">{state.pendingTech.field}</p>
          <button className="btn primary" onClick={() => dispatch({ type: 'ackTech' })}>OK</button>
        </Modal>
      )}
      {state.pendingBombard && (
        <Modal title="Orbital bombardment" onClose={() => undefined} locked>
          <p>Your fleet holds orbit over {starById(state, state.pendingBombard.starId)?.name}. Bombard the colony?</p>
          <div className="row">
            <button className="btn primary" onClick={() => dispatch({ type: 'bombard', accept: true })}>Bomb</button>
            <button className="btn" onClick={() => dispatch({ type: 'bombard', accept: false })}>Hold</button>
          </div>
        </Modal>
      )}
      {state.pendingInvasion && (
        <Modal title="Ground assault" onClose={() => dispatch({ type: 'ackInvasion' })} locked>
          <div className="assault" data-testid="invasion-panel">
            <div>
              <b>Attacker</b>
              <p>{state.pendingInvasion.attackerTroops} → {state.pendingInvasion.attackerLeft}</p>
            </div>
            <div>
              <b>Defender</b>
              <p>{state.pendingInvasion.defenderTroops} → {state.pendingInvasion.defenderLeft}</p>
            </div>
          </div>
          <p>{state.pendingInvasion.captured ? 'Colony captured.' : 'The assault failed.'}</p>
          {state.pendingInvasion.salvage.length > 0 && <p>Salvaged: {state.pendingInvasion.salvage.join(', ')}</p>}
          <button className="btn primary" onClick={() => dispatch({ type: 'ackInvasion' })}>Continue</button>
        </Modal>
      )}
      {overlay === 'planets' && (
        <Modal title="Planets" onClose={() => setOverlay(null)} wide>
          <table className="data-table">
            <thead><tr><th>Colony</th><th>Pop</th><th>Fact</th><th>Prod</th><th>Ship</th><th>Def</th><th>Ind</th><th>Eco</th><th>Tech</th></tr></thead>
            <tbody>
              {state.colonies.filter((c) => c.ownerId === player.id).map((colony) => (
                <tr key={colony.starId} onClick={() => { dispatch({ type: 'selectStar', starId: colony.starId }); setOverlay(null) }}>
                  <td>{colony.name}</td>
                  <td>{colony.pop}</td>
                  <td>{colony.factories}</td>
                  <td>{Math.floor(colonyNet(state, colony))}</td>
                  {SLIDER_IDS.map((id) => <td key={id}>{colony.sliders[id]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p>Empire gross {Math.floor(empireGross(state, player.id))} BC · Tax {Math.round(player.taxRate * 100)}%</p>
          <input type="range" min={0} max={20} value={Math.round(player.taxRate * 100)} onChange={(e) => dispatch({ type: 'setTax', rate: Number(e.target.value) / 100 })} />
        </Modal>
      )}
      {overlay === 'fleet' && (
        <Modal title="Fleets" onClose={() => setOverlay(null)} wide>
          {state.fleets.filter((fleet) => fleet.ownerId === player.id && shipCount(fleet) > 0).map((fleet) => {
            const star = starById(state, fleet.starId ?? fleet.destStarId)
            return (
              <button
                key={fleet.id}
                className="row-line btnish"
                onClick={() => {
                  if (fleet.starId) dispatch({ type: 'selectStar', starId: fleet.starId })
                  setSelectedFleetId(fleet.starId ? fleet.id : null)
                  setSendCounts({ ...fleet.ships })
                  setPreviewDest(null)
                  setOverlay(null)
                }}
              >
                <b>{star?.name ?? 'In transit'}</b>
                <span>{Object.entries(fleet.ships).filter(([, n]) => n > 0).map(([id, n]) => `${n} ${id}`).join(', ')}</span>
                <span>{fleet.destStarId ? `ETA ${fleet.remaining}` : 'Orbit'}</span>
              </button>
            )
          })}
        </Modal>
      )}
      {overlay === 'map' && (
        <Modal title="Galaxy Map" onClose={() => setOverlay(null)} wide>
          <div className="row">
            {(['colonies', 'environments', 'minerals'] as const).map((mode) => (
              <button key={mode} className={`btn ${mapMode === mode ? 'primary' : ''}`} onClick={() => setMapMode(mode)}>{mode}</button>
            ))}
          </div>
          <div className="map-grid">
            {state.stars.filter((star) => player.explored.includes(star.id)).map((star) => {
              const colony = colonyAt(state, star.id)
              const env = star.planet ? ENVIRONMENT_DEFS[star.planet.environment] : null
              return (
                <button key={star.id} className="map-star" onClick={() => { dispatch({ type: 'selectStar', starId: star.id }); setOverlay(null) }}>
                  <b>{star.name}</b>
                  {mapMode === 'colonies' && <span style={{ color: colony ? empireById(state, colony.ownerId)?.color : '#89a' }}>{colony ? '▲' : '·'}</span>}
                  {mapMode === 'environments' && <span style={{ color: env && canColonize(player, star) ? '#6dff8a' : '#ff6b6b' }}>{env?.letter ?? '-'}</span>}
                  {mapMode === 'minerals' && <span>{star.planet ? SPECIAL_LABEL[star.planet.special] || 'Average' : 'None'}</span>}
                </button>
              )
            })}
          </div>
          <div className="map-key">
            {mapMode === 'colonies' && state.empires.map((empire) => <span key={empire.id}><i className="swatch" style={{ background: empire.color }} /> {empire.name}</span>)}
            {mapMode === 'environments' && <span>Green letters can be colonized now. Red letters need later planetology.</span>}
            {mapMode === 'minerals' && <span>Rich / Ultra Rich boost industry. Poor worlds penalize it. Artifacts boost research.</span>}
          </div>
        </Modal>
      )}
      {overlay === 'planet' && selectedStar?.planet && friendlyColony && (
        <Modal title={`${friendlyColony.name} · ${ENVIRONMENT_DEFS[selectedStar.planet.environment].name}`} onClose={() => setOverlay(null)}>
          <div className="planet-modal">
            <PlanetPreview biome={selectedStar.planet.environment} colonized />
            <div>
              <p>Planet Size {selectedStar.planet.maxPop}</p>
              <p>Factories {friendlyColony.factories}</p>
              <p>Waste {Math.floor(friendlyColony.waste)}</p>
              <p>Population {friendlyColony.pop}</p>
              <p>Growth {friendlyColony.lastGrowth}</p>
              <p>Bases {friendlyColony.bases}</p>
              <p>Orbit: {orbitFleet ? Object.entries(orbitFleet.ships).filter(([, n]) => n > 0).map(([id, n]) => `${n} ${id}`).join(', ') : 'none'}</p>
            </div>
          </div>
        </Modal>
      )}
      {overlay === 'reloc' && friendlyColony && (
        <Modal title="Relocation rally" onClose={() => setOverlay(null)}>
          <p>Newly built ships will rally toward this colony.</p>
          {state.colonies.filter((c) => c.ownerId === player.id).map((colony) => (
            <button key={colony.starId} className="btn" onClick={() => { dispatch({ type: 'setReloc', starId: friendlyColony.starId, destStarId: colony.starId }); setOverlay(null) }}>{colony.name}</button>
          ))}
        </Modal>
      )}
      {overlay === 'trans' && friendlyColony && (
        <Modal title="Transport population" onClose={() => setOverlay(null)}>
          {state.colonies.filter((c) => c.starId !== friendlyColony.starId).map((colony) => (
            <button key={colony.starId} className="btn" onClick={() => { dispatch({ type: 'sendTransports', fromStarId: friendlyColony.starId, toStarId: colony.starId, pop: 5 }); setOverlay(null) }}>
              Send 5 to {colony.name}{colony.ownerId === player.id ? '' : ' (invade)'}
            </button>
          ))}
        </Modal>
      )}
      {overlay === 'colonize' && state.pendingColonize && (
        <Modal title="Colonize world" onClose={() => undefined} locked>
          <div className="planet-modal">
            {starById(state, state.pendingColonize.starId)?.planet && (
              <PlanetPreview biome={starById(state, state.pendingColonize.starId)!.planet!.environment} colonized={false} />
            )}
            <div>
              <p>A colony ship has arrived at {starById(state, state.pendingColonize.starId)?.name}.</p>
              <div className="row">
                <button className="btn primary" onClick={() => { playSfx('colonize'); dispatch({ type: 'colonize', accept: true }); setOverlay(null) }}>Found Colony</button>
                <button className="btn" onClick={() => { dispatch({ type: 'colonize', accept: false }); setOverlay(null) }}>Leave</button>
              </div>
            </div>
          </div>
        </Modal>
      )}
      {helpOpen && (
        <HelpOverlay
          screen={helpScreenFor({ screen, overlay, combat: Boolean(state.pendingBattle), fleet: showFleetPanel })}
          onClose={() => setHelpOpen(false)}
        />
      )}
      <InstallPrompt enabled={screen === 'game'} />
    </div>
  )
}

function Modal({ title, onClose, children, wide, locked }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean; locked?: boolean }) {
  return (
    <div className="modal-back" onClick={locked ? undefined : onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{title}</h2>
          {locked ? null : <button className="btn" onClick={onClose}>OK</button>}
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

function ColonyPanel({
  state,
  starId,
  budget,
  onPlanet,
  onReloc,
  onTrans,
  dispatch,
}: {
  state: GameState
  starId: string
  budget: number
  onPlanet: () => void
  onReloc: () => void
  onTrans: () => void
  dispatch: (command: Command) => void
}) {
  const colony = colonyAt(state, starId)!
  const star = starById(state, starId)!
  const player = playerEmpire(state)
  const env = star.planet ? ENVIRONMENT_DEFS[star.planet.environment] : null
  return (
    <div className="colony-panel">
      <button className="planet-head" onClick={onPlanet}>
        {star.planet && <PlanetPreview biome={star.planet.environment} colonized />}
        <div>
          <b>{colony.name}</b>
          <div>{env?.name} {star.planet?.fertile ? 'Fertile' : ''} {SPECIAL_LABEL[star.planet?.special ?? 'none']}</div>
        </div>
      </button>
      <div className="stat-row"><span>Pop {colony.pop} / {star.planet?.maxPop}</span><span>Bases {colony.bases}</span></div>
      <div className="stat-row"><span>Prod {Math.floor(colonyNet(state, colony))}</span><span>({Math.floor(colonyGross(state, colony))})</span></div>
      {SLIDER_IDS.map((id) => (
        <div key={id} className="slider-row">
          <button className={`lock ${colony.locks[id] ? 'on' : ''}`} onClick={() => dispatch({ type: 'toggleLock', starId, slider: id })}>{colony.locks[id] ? '🔒' : '🔓'}</button>
          <span>{SLIDER_LABEL[id]}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={colony.sliders[id]}
            onChange={(e) => dispatch({ type: 'setSlider', starId, slider: id, value: Number(e.target.value) })}
          />
          <em>{previewSlider(state, starId, id, budget)}</em>
        </div>
      ))}
      <label className="build-row">Build
        <select value={colony.buildDesignId} onChange={(e) => dispatch({ type: 'setBuildDesign', starId, designId: e.target.value })}>
          {player.designs.map((design) => <option key={design.id} value={design.id}>{design.name}</option>)}
        </select>
      </label>
      <div className="row">
        <button className="btn" onClick={onReloc}>RELOC</button>
        <button className="btn" onClick={onTrans}>TRANS</button>
      </div>
    </div>
  )
}

function previewSlider(state: GameState, starId: string, slider: SliderId, budget: number): string {
  const colony = colonyAt(state, starId)!
  const spend = (colony.sliders[slider] / 100) * budget
  if (slider === 'ship') {
    const design = playerEmpire(state).designs.find((item) => item.id === colony.buildDesignId)
    if (!design) return '—'
    const left = Math.max(0, design.cost - colony.shipProgress)
    const turns = spend > 0 ? Math.ceil(left / spend) : '∞'
    return `${turns}t`
  }
  if (slider === 'def') return `${Math.floor(spend / 100)}b`
  if (slider === 'ind') return `${Math.floor(spend / Math.max(1, factoryCost(playerEmpire(state))))}f`
  if (slider === 'eco') return `clean`
  return `${Math.floor(spend)} RP`
}

function FleetPanel({
  state,
  fleetId,
  sendCounts,
  previewDest,
  onCounts,
  onCancel,
  onAccept,
}: {
  state: GameState
  fleetId: string
  sendCounts: Record<string, number>
  previewDest: string | null
  onCounts: (next: Record<string, number>) => void
  onCancel: () => void
  onAccept: () => void
}) {
  const fleet = state.fleets.find((item) => item.id === fleetId)!
  const empire = empireById(state, fleet.ownerId)!
  const dest = previewDest ? starById(state, previewDest) : null
  const sameStar = Boolean(dest && fleet.starId && dest.id === fleet.starId)
  const counts = { ...fleet.ships, ...sendCounts }
  const sendingFleet = { ...fleet, ships: counts }
  const inRange = dest && !sameStar ? canReach(state, sendingFleet, dest) : true
  const eta = dest && fleet.starId && !sameStar ? travelEta(state, sendingFleet, dest) : 0
  const sending = Object.values(counts).some((n) => n > 0)
  return (
    <div className="fleet-panel">
      <h3>Fleet Deployment</h3>
      {[...empire.designs.map((design) => design.id), 'transport'].map((designId) => {
        const design = empire.designs.find((item) => item.id === designId)
        const have = fleet.ships[designId] ?? 0
        if (have <= 0 && (counts[designId] ?? 0) <= 0) return null
        const send = counts[designId] ?? have
        return (
          <div key={designId} className="fleet-row">
            <b>{design?.name ?? 'Transport'}</b>
            <span>{have}</span>
            <div className="row">
              <button className="btn" onClick={() => onCounts({ ...counts, [designId]: 0 })}>«</button>
              <button className="btn" onClick={() => onCounts({ ...counts, [designId]: Math.max(0, send - 1) })}>‹</button>
              <b>{send}</b>
              <button className="btn" onClick={() => onCounts({ ...counts, [designId]: Math.min(have, send + 1) })}>›</button>
              <button className="btn" onClick={() => onCounts({ ...counts, [designId]: have })}>»</button>
            </div>
          </div>
        )
      })}
      <div className={`eta ${dest && (!inRange || sameStar) ? 'bad' : ''}`}>
        {!dest && 'Select a destination star'}
        {sameStar && 'Already at this star'}
        {dest && !sameStar && inRange && `ETA ${eta} TURNS`}
        {dest && !sameStar && !inRange && 'OUT OF RANGE'}
      </div>
      <div className="row">
        <button className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn primary" disabled={!dest || sameStar || !inRange || !sending} onClick={onAccept}>Accept</button>
      </div>
    </div>
  )
}

function StarInfo({ state, starId }: { state: GameState; starId: string | null | undefined }) {
  const star = starById(state, starId)
  const player = playerEmpire(state)
  if (!star) return <div className="star-info"><p>Select a star or colony.</p></div>
  const explored = player.explored.includes(star.id)
  const colony = colonyAt(state, star.id)
  const range = nearestColonyDistance(state, player.id, star)
  return (
    <div className="star-info">
      <h3>{explored ? star.name : 'Unexplored star'}</h3>
      <p>{star.color} star · {range.toFixed(1)} parsecs from nearest colony</p>
      {explored && star.planet && <p>{ENVIRONMENT_DEFS[star.planet.environment].name} · max pop {star.planet.maxPop} · {SPECIAL_LABEL[star.planet.special] || 'average minerals'}</p>}
      {explored && !star.planet && <p>No habitable planet.</p>}
      {colony && <p>Colony of {empireById(state, colony.ownerId)?.name}</p>}
      {!explored && <p>Send a scout to chart this system.</p>}
    </div>
  )
}
