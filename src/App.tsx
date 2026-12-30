import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  BANNER_COLORS,
  clampOpponents,
  DIFFICULTIES,
  ENVIRONMENT_DEFS,
  GALAXY_SIZES,
  maxOpponentsFor,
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
  SLIDER_IDS,
  applyCommand,
  canColonize,
  canReach,
  colonyAt,
  colonyNet,
  colonyRebelling,
  createGame,
  empireById,
  empireGross,
  fleetsAt,
  fuelRange,
  nearestColonyDistance,
  playerEmpire,
  productionBudget,
  fleetDestIntel,
  fleetVisibleTo,
  isTroopTransport,
  knownColonies,
  scannerRange,
  troopCount,
  starById,
  travelEta,
  turnBlocker,
  visibleColonyOwner,
  visibleFleets,
  type BombardReport,
  type Command,
  type GameState,
  type SliderId,
} from './sim'
import { GalaxyCanvas } from './ui/GalaxyCanvas'
import { TechScreen } from './ui/TechScreen'
import { TechLibrary } from './ui/TechLibrary'
import { DesignScreen } from './ui/DesignScreen'
import { CombatScreen } from './ui/CombatScreen'
import { BombardCinema } from './ui/BombardCinema'
import { createBombardDemo, createCombatDemo, createGalaxyDemo, createInvadeDemo, createLandingDemo, demoKindFromUrl, landingDemoStartsLanded } from './ui/combatDemo'
import { isColonyLandingEnabled, setColonyLandingEnabled } from './ui/colonyLandingSettings'
import { isInvasionSceneEnabled, setInvasionSceneEnabled } from './ui/invasionSceneSettings'
import { PlanetPreview } from './ui/PlanetPreview'
import { PlanetShowcase } from './ui/PlanetShowcase'
import { PlanetView } from './ui/PlanetView'
import { previewColonyReadout } from './ui/colonyPreview'
import { FleetScreen } from './ui/FleetScreen'
import { ShipPreview3D } from './ui/ShipPreview3D'
import { inspectDesign, previewDesignId } from './ui/shipReadout'
import { InstallPrompt } from './ui/InstallPrompt'
import { AudiencePanel } from './ui/AudiencePanel'
import { RacesScreen } from './ui/RacesScreen'
import { publicUrl } from './ui/publicUrl'
import { CampaignNoticeGate, CouncilModal, CouncilVerdictModal, VictoryScreen } from './ui/CampaignModals'
import { campaignNotice } from './ui/campaignNotice'
import { enterImmersive, isTouchDevice, toggleFullscreen } from './ui/fullscreen'
import { BUILD_ID } from './ui/buildId'
import { HelpOverlay } from './ui/HelpOverlay'
import { LockToggle } from './ui/LockToggle'
import { SaveLoadScreen } from './ui/SaveLoadScreen'
import { hasAnySave, migrateLegacySave, readLatestSave, writeAutosave } from './ui/saveSlots'
import type { GalaxyHit } from './render/galaxyView'

const ColonyLanding = lazy(() => import('./ui/ColonyLanding').then((mod) => ({ default: mod.ColonyLanding })))
const InvasionCinema = lazy(() => import('./ui/InvasionCinema').then((mod) => ({ default: mod.InvasionCinema })))

type Screen = 'menu' | 'setup' | 'game'
type Overlay = null | 'game' | 'design' | 'fleet' | 'map' | 'races' | 'planets' | 'tech' | 'library' | 'planet' | 'save' | 'load' | 'reloc' | 'trans' | 'colonize'

const SLIDER_LABEL: Record<SliderId, string> = { ship: 'Ship', def: 'Def', ind: 'Ind', eco: 'Eco', tech: 'Tech' }

function helpScreenFor(opts: {
  screen: 'menu' | 'setup' | 'game'
  overlay: string | null
  combat: boolean
  fleet: boolean
}): string {
  if (opts.combat) return 'combat'
  if (opts.screen !== 'game') return opts.screen
  if (opts.fleet) return 'fleet'
  if (opts.overlay === 'design' || opts.overlay === 'tech' || opts.overlay === 'library' || opts.overlay === 'races') return opts.overlay
  return 'game'
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [state, setState] = useState<GameState | null>(null)
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [libraryBack, setLibraryBack] = useState<Overlay>(null)
  const [selectedFleetId, setSelectedFleetId] = useState<string | null>(null)
  const [hoverStarId, setHoverStarId] = useState<string | null>(null)
  const [previewDest, setPreviewDest] = useState<string | null>(null)
  const [sendCounts, setSendCounts] = useState<Record<string, number>>({})
  const [mapMode, setMapMode] = useState<'colonies' | 'environments' | 'minerals' | 'fleets'>('colonies')
  const [mapFilter, setMapFilter] = useState<'all' | 'habitable' | 'unexplored'>('all')
  const [transPop, setTransPop] = useState(5)
  const [reserveAmt, setReserveAmt] = useState(0)
  const [audioOn, setAudioOn] = useState(() => !isMuted())
  const [musicOn, setMusicOn] = useState(() => !isMusicMuted())
  const [sfxVol, setSfxVol] = useState(() => getSfxVolume())
  const [musicVol, setMusicVol] = useState(() => getMusicVolume())
  const [helpOpen, setHelpOpen] = useState(false)
  const [turnError, setTurnError] = useState<string | null>(null)
  const [bombardReport, setBombardReport] = useState<BombardReport | null>(null)
  const [planetView, setPlanetView] = useState<{ starId: string; fromPlanets: boolean } | null>(null)
  const [colonizeStage, setColonizeStage] = useState<'ask' | 'scene' | 'name'>('ask')
  const [landingOn, setLandingOn] = useState(() => isColonyLandingEnabled())
  const [invasionOn, setInvasionOn] = useState(() => isInvasionSceneEnabled())
  const [landingDemoLanded, setLandingDemoLanded] = useState(false)
  const galaxyZoom = useRef<((direction: number) => void) | null>(null)
  const lastAutoTurn = useRef<number | null>(null)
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
    setState((current) => {
      if (!current) return current
      try {
        return applyCommand(current, command)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.error(`Command ${command.type} failed`, error)
        queueMicrotask(() => setTurnError(command.type === 'endTurn' ? `Next Turn failed: ${message}` : `Action failed: ${message}`))
        return current
      }
    })
  }

  const requestNextTurn = (current: GameState | null) => {
    if (!current) return
    const blocker = turnBlocker(current)
    if (blocker === 'midTurn') {
      console.warn('Next Turn blocked by stale midTurn; resuming the interrupted turn.')
    } else if (blocker) {
      console.warn(`Next Turn blocked by ${blocker}`)
    }
    playSfx('turn')
    setSelectedFleetId(null)
    setPreviewDest(null)
    setTurnError(null)
    dispatch({ type: 'endTurn' })
  }

  useEffect(() => {
    migrateLegacySave()
  }, [])

  useEffect(() => {
    const kind = demoKindFromUrl()
    if (!kind) return
    const game =
      kind === 'combat'
        ? createCombatDemo()
        : kind === 'bombard'
          ? createBombardDemo()
          : kind === 'landing'
            ? createLandingDemo()
            : kind === 'galaxy'
              ? createGalaxyDemo()
              : createInvadeDemo()
    setState(game)
    setScreen('game')
    setOverlay(null)
    if (kind === 'landing') {
      setLandingDemoLanded(landingDemoStartsLanded())
      setColonizeStage(isColonyLandingEnabled() ? 'scene' : 'name')
    }
  }, [])

  useEffect(() => {
    if (state && !state.pendingColonize) {
      setColonizeStage('ask')
      setLandingDemoLanded(false)
    }
  }, [state, state?.pendingColonize])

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
        if (state) {
          const notice = campaignNotice(state)
          if (notice === 'tech') {
            dispatch({ type: 'ackTech' })
            return
          }
          if (notice === 'salvage') {
            dispatch({ type: 'ackSalvage' })
            return
          }
          if (notice === 'spy') {
            if (state.pendingSteal || state.pendingSabotage) dispatch({ type: 'skipCovert' })
            else if (state.pendingSpy) dispatch({ type: 'ackSpy' })
            return
          }
          if (notice === 'gnn') {
            dispatch({ type: 'ackGnn' })
            return
          }
        }
        if (state?.pendingAudience) {
          dispatch({ type: state.pendingAudience.fromId === state.playerId || state.pendingAudience.kind === 'greeting' ? 'closeAudience' : 'answerAudience', accept: false })
          return
        }
        if (state?.pendingCouncil || state?.pendingCouncilVerdict || state?.winnerId) return
        if (overlay === 'reloc' || overlay === 'trans') {
          setOverlay(planetView ? 'planet' : null)
          return
        }
        if (overlay === 'planet') {
          setPlanetView(null)
          setOverlay(null)
          return
        }
        if (overlay === 'library') {
          setOverlay(libraryBack)
          return
        }
        if (overlay) {
          setOverlay(null)
          return
        }
        setPreviewDest(null)
        setSelectedFleetId(null)
        if (state?.selectedStarId) dispatch({ type: 'selectStar', starId: null })
        return
      }
      if (typing(event)) return
      if ((event.key === '+' || event.key === '=' || event.key === '-' || event.key === '_') && screen === 'game' && !state?.pendingBattle) {
        event.preventDefault()
        galaxyZoom.current?.(event.key === '-' || event.key === '_' ? -1 : 1)
        return
      }
      if ((event.key === 'Enter' || event.key === ' ') && screen === 'game' && !overlay && !helpOpen) {
        event.preventDefault()
        requestNextTurn(state)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen, libraryBack, overlay, planetView, screen, state])

  useEffect(() => {
    setMusicMode(state?.pendingBattle ? 'combat' : 'galaxy')
  }, [state?.pendingBattle])

  useEffect(() => {
    if (state?.pendingTech) playSfx('research')
  }, [state?.pendingTech])

  useEffect(() => {
    if (state?.pendingGnn) playSfx('gnn')
  }, [state?.pendingGnn])

  useEffect(() => {
    if (screen !== 'game' || !state || demoKindFromUrl()) return
    if (lastAutoTurn.current === null) {
      lastAutoTurn.current = state.turn
      return
    }
    if (state.turn === lastAutoTurn.current) return
    lastAutoTurn.current = state.turn
    const result = writeAutosave(state)
    if (!result.ok) setTurnError(result.message)
  }, [screen, state])

  const selectedStar = state ? starById(state, state.selectedStarId) : undefined
  const selectedColony = state && selectedStar ? colonyAt(state, selectedStar.id) : undefined
  const player = state ? playerEmpire(state) : null
  const selectedFleet = state?.fleets.find((fleet) => fleet.id === selectedFleetId) ?? null
  const orbitFleet =
    state && selectedStar && player
      ? fleetsAt(state, selectedStar.id, player.id)[0] ?? null
      : null
  const activeFleet = selectedFleet ?? (overlay === null && selectedColony?.ownerId !== player?.id ? orbitFleet : selectedFleet)

  const previewInRange = (() => {
    if (!state || !activeFleet || !previewDest) return true
    const dest = starById(state, previewDest)
    if (!dest) return true
    return canReach(state, { ...activeFleet, ships: { ...activeFleet.ships, ...sendCounts } }, dest)
  })()

  const startGame = () => {
    unlockAudio()
    playSfx('click')
    const game = createGame({ ...setup, opponents: clampOpponents(setup.galaxySize, setup.opponents), seed: Date.now() >>> 0 })
    lastAutoTurn.current = game.turn
    setState(game)
    setScreen('game')
    setOverlay(null)
    setPlanetView(null)
    setSelectedFleetId(null)
    if (isTouchDevice()) void enterImmersive()
  }

  const applyLoadedGame = (saved: GameState) => {
    unlockAudio()
    lastAutoTurn.current = saved.turn
    setState(saved)
    setScreen('game')
    setOverlay(null)
    setPlanetView(null)
    setSelectedFleetId(null)
  }

  const continueGame = () => {
    const saved = readLatestSave()
    if (!saved) return
    applyLoadedGame(saved)
  }

  const onGalaxyClick = (hit: GalaxyHit) => {
    if (!state) return
    playSfx('click')
    if (selectedFleetId && hit.starId) {
      const selected = state.fleets.find((item) => item.id === selectedFleetId)
      if (selected && !isTroopTransport(selected)) {
        setPreviewDest(hit.starId)
        return
      }
    }
    if (hit.fleetId) {
      const fleet = state.fleets.find((item) => item.id === hit.fleetId)
      if (fleet && fleet.ownerId !== state.playerId && !fleetVisibleTo(state, playerEmpire(state), fleet)) return
      if (fleet && isTroopTransport(fleet)) {
        setSelectedFleetId(fleet.id)
        setSendCounts({ ...fleet.ships })
        setPreviewDest(null)
        return
      }
      if (fleet?.ownerId === state.playerId) {
        setSelectedFleetId(fleet.id)
        setSendCounts({ ...fleet.ships })
        setPreviewDest(null)
        dispatch({ type: 'selectStar', starId: fleet.starId ?? fleet.destStarId })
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
    const hasSave = hasAnySave()
    return (
      <div className="app menu-screen">
        <GalaxyCanvas state={null} menuMode onHover={() => undefined} onClick={() => undefined} />
        <div className="menu-card">
          <h1>SPACEFORCE</h1>
          <p className="muted">Scout, colonize, and command an interstellar empire across a living galaxy.</p>
          <div className="menu-actions">
            <button className="btn primary" onClick={() => setScreen('setup')}>New Game</button>
            <button className="btn" disabled={!hasSave} onClick={continueGame}>Continue</button>
            <button className="btn" disabled={!hasSave} onClick={() => setOverlay('load')}>Load</button>
          </div>
          <p className="build-stamp" data-testid="build-stamp">{BUILD_ID}</p>
        </div>
        {overlay === 'load' && (
          <SaveLoadScreen
            mode="load"
            state={null}
            onClose={() => setOverlay(null)}
            onLoaded={applyLoadedGame}
          />
        )}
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
              <select
                value={setup.galaxySize}
                onChange={(e) => {
                  const galaxySize = e.target.value as GalaxySize
                  setSetup({ ...setup, galaxySize, opponents: clampOpponents(galaxySize, setup.opponents) })
                }}
              >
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
                {Array.from({ length: maxOpponentsFor(setup.galaxySize) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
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
                <img className="race-card-portrait" src={publicUrl(item.portrait)} alt="" />
                <b style={{ color: item.color }}>{item.shortName}</b>
                <span>{item.traits[0]}</span>
              </button>
            ))}
          </div>
          <div className="trait-box">
            <img className="trait-portrait" src={publicUrl(race.portrait)} alt="" />
            <div>
              <b>{race.name}</b>
              <p>{race.lore}</p>
              <ul>{race.traits.map((trait) => <li key={trait}>{trait}</li>)}</ul>
            </div>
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

  if (state.pendingBattle || state.pendingBattleReport) {
    return (
      <div className="app combat-app">
        <CombatScreen state={state} dispatch={dispatch} />
        {helpOpen && <HelpOverlay screen="combat" onClose={() => setHelpOpen(false)} />}
      </div>
    )
  }

  const showTransportPanel = Boolean(selectedFleet && isTroopTransport(selectedFleet) && fleetVisibleTo(state, player, selectedFleet))
  const showFleetPanel = Boolean(selectedFleetId && selectedFleet && !isTroopTransport(selectedFleet))
  const friendlyColony = selectedColony && selectedColony.ownerId === player.id ? selectedColony : null
  const budget = friendlyColony ? productionBudget(state, friendlyColony) : 0
  const viewedStar = planetView ? starById(state, planetView.starId) : selectedStar
  const viewedColony = viewedStar ? colonyAt(state, viewedStar.id) : undefined
  const viewedFriendly = viewedColony && viewedColony.ownerId === player.id ? viewedColony : null

  const closeSidebar = () => {
    playSfx('click')
    setSelectedFleetId(null)
    setPreviewDest(null)
    dispatch({ type: 'selectStar', starId: null })
  }

  const openPlanetView = (starId: string, fromPlanets: boolean) => {
    playSfx('click')
    dispatch({ type: 'selectStar', starId })
    setSelectedFleetId(null)
    setPreviewDest(null)
    setPlanetView({ starId, fromPlanets })
    setOverlay('planet')
  }

  const closePlanetView = () => {
    setPlanetView(null)
    setOverlay(null)
  }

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
          {showTransportPanel && selectedFleet ? (
            <TransportPanel
              state={state}
              fleetId={selectedFleet.id}
              onClose={() => {
                setSelectedFleetId(null)
                setPreviewDest(null)
              }}
              onRecall={() => {
                dispatch({ type: 'recallFleet', fleetId: selectedFleet.id })
                setSelectedFleetId(null)
                setPreviewDest(null)
              }}
            />
          ) : showFleetPanel && selectedFleet ? (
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
                if (!previewDest) return
                playSfx('launch')
                if (selectedFleet.destStarId) {
                  dispatch({ type: 'redirectFleet', fleetId: selectedFleet.id, destStarId: previewDest })
                } else {
                  if (previewDest === selectedFleet.starId) return
                  dispatch({ type: 'sendFleet', fleetId: selectedFleet.id, destStarId: previewDest, ships: { ...selectedFleet.ships, ...sendCounts } })
                }
                setSelectedFleetId(null)
                setPreviewDest(null)
              }}
              onRecall={() => {
                dispatch({ type: 'recallFleet', fleetId: selectedFleet.id })
                setSelectedFleetId(null)
                setPreviewDest(null)
              }}
            />
          ) : friendlyColony && selectedStar?.planet ? (
            <ColonyPanel
              state={state}
              starId={selectedStar.id}
              budget={budget}
              onPlanet={() => openPlanetView(selectedStar.id, false)}
              onClose={closeSidebar}
              onReloc={() => setOverlay('reloc')}
              onTrans={() => setOverlay('trans')}
              dispatch={dispatch}
              reserveAmt={reserveAmt}
              setReserveAmt={setReserveAmt}
            />
          ) : (
            <StarInfo
              state={state}
              starId={selectedStar?.id ?? hoverStarId}
              selected={Boolean(selectedStar)}
              onClose={closeSidebar}
              onView={selectedStar?.planet && player.explored.includes(selectedStar.id) ? () => openPlanetView(selectedStar.id, false) : undefined}
            />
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
          onClick={() => requestNextTurn(state)}
        >
          Next Turn
        </button>
      </nav>

      {overlay === 'save' && (
        <SaveLoadScreen
          mode="save"
          state={state}
          onClose={() => setOverlay(null)}
          onLoaded={applyLoadedGame}
        />
      )}
      {overlay === 'load' && (
        <SaveLoadScreen
          mode="load"
          state={state}
          onClose={() => setOverlay(null)}
          onLoaded={applyLoadedGame}
        />
      )}
      {overlay === 'game' && (
        <Modal title="Game" onClose={() => setOverlay(null)}>
          <div className="stack">
            <button className="btn" onClick={() => setOverlay('save')}>Save</button>
            <button className="btn" onClick={() => setOverlay('load')}>Load</button>
            <button className="btn" onClick={continueGame}>Continue</button>
            <button className="btn" onClick={() => { setScreen('setup'); setOverlay(null) }}>New Game</button>
            <button className="btn" onClick={() => { lastAutoTurn.current = null; setScreen('menu'); setOverlay(null); setState(null) }}>Quit to Title</button>
            <button className="btn" data-testid="music-toggle" onClick={() => { const next = !musicOn; setMusicOn(next); setMusicMuted(!next); unlockAudio() }}>{musicOn ? 'Music On' : 'Music Off'}</button>
            <label className="audio-row">Music volume
              <input data-testid="music-volume" type="range" min={0} max={100} value={Math.round(musicVol * 100)} onChange={(e) => { const next = Number(e.target.value) / 100; setMusicVol(next); setMusicVolume(next); unlockAudio() }} />
            </label>
            <button className="btn" data-testid="sfx-toggle" onClick={() => { const next = !audioOn; setAudioOn(next); setMuted(!next); unlockAudio() }}>{audioOn ? 'SFX On' : 'SFX Off'}</button>
            <label className="audio-row">SFX volume
              <input data-testid="sfx-volume" type="range" min={0} max={100} value={Math.round(sfxVol * 100)} onChange={(e) => { const next = Number(e.target.value) / 100; setSfxVol(next); setSfxVolume(next); unlockAudio() }} />
            </label>
            <button className="btn" data-testid="colony-landing-toggle" onClick={() => { const next = !landingOn; setLandingOn(next); setColonyLandingEnabled(next) }}>{landingOn ? 'Colony landing scene: On' : 'Colony landing scene: Off'}</button>
            <button className="btn" data-testid="invasion-scene-toggle" onClick={() => { const next = !invasionOn; setInvasionOn(next); setInvasionSceneEnabled(next) }}>{invasionOn ? 'Invasion scene: On' : 'Invasion scene: Off'}</button>
            <button className="btn" data-testid="fullscreen-toggle" onClick={() => { void toggleFullscreen() }}>Fullscreen</button>
            <button className="btn" data-testid="game-tech-library" onClick={() => { setLibraryBack(null); setOverlay('library') }}>Tech Library</button>
            <button className="btn" onClick={() => setHelpOpen(true)}>Quick Help (F1)</button>
            <p className="build-stamp" data-testid="build-stamp">{BUILD_ID}</p>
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
      <CampaignNoticeGate state={state} dispatch={dispatch} />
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
          onLibrary={() => { setLibraryBack('tech'); setOverlay('library') }}
        />
      )}
      {overlay === 'library' && (
        <TechLibrary state={state} onClose={() => setOverlay(libraryBack)} />
      )}
      {(state.pendingBombard || bombardReport) && (
        <BombardCinema
          state={state}
          report={bombardReport}
          onBomb={() => {
            if (!state.pendingBombard) return
            playSfx('bombard')
            const starId = state.pendingBombard.starId
            const colony = colonyAt(state, starId)
            const before = {
              pop: colony?.pop ?? 0,
              factories: colony?.factories ?? 0,
              bases: colony?.bases ?? 0,
            }
            const attacker = empireById(state, state.pendingBombard.attackerId)
            const payloads = new Set<string>()
            for (const fleet of state.fleets) {
              if (fleet.ownerId !== state.pendingBombard.attackerId || fleet.starId !== starId) continue
              for (const designId of Object.keys(fleet.ships)) {
                attacker?.designs.find((item) => item.id === designId)?.weapons.forEach((mount) => payloads.add(mount.id))
              }
            }
            const next = applyCommand(state, { type: 'bombard', accept: true })
            setState(next)
            setBombardReport(next.bombardReport ?? {
              hits: 0,
              popLost: 0,
              factoriesLost: 0,
              basesLost: 0,
              destroyed: false,
              popBefore: before.pop,
              popAfter: before.pop,
              factoriesBefore: before.factories,
              factoriesAfter: before.factories,
              basesBefore: before.bases,
              basesAfter: before.bases,
              payloads: payloads.size ? [...payloads] : ['laser'],
            })
          }}
          onHold={() => {
            setBombardReport(null)
            dispatch({ type: 'bombard', accept: false })
          }}
          onContinue={() => setBombardReport(null)}
        />
      )}
      {state.pendingInvasion && !bombardReport && (
        <Suspense fallback={<div className="invasion-cinema" />}>
          <InvasionCinema state={state} report={state.pendingInvasion} onContinue={() => dispatch({ type: 'ackInvasion' })} />
        </Suspense>
      )}
      {overlay === 'planets' && (
        <Modal title="Planets" onClose={() => setOverlay(null)} wide>
          <table className="data-table">
            <thead><tr><th>Colony</th><th>Pop</th><th>Fact</th><th>Bases</th><th>Prod</th><th>Waste</th><th>Build</th><th>Ship</th><th>Def</th><th>Ind</th><th>Eco</th><th>Tech</th><th></th></tr></thead>
            <tbody>
              {state.colonies.filter((c) => c.ownerId === player.id).map((colony) => (
                <tr key={colony.starId} data-testid={`planets-row-${colony.starId}`} onClick={() => openPlanetView(colony.starId, true)}>
                  <td>{colony.name}</td>
                  <td>{colony.pop}</td>
                  <td>{colony.factories}</td>
                  <td>{colony.bases}</td>
                  <td>{Math.floor(colonyNet(state, colony))}</td>
                  <td>{Math.floor(colony.waste)}</td>
                  <td>{player.designs.find((design) => design.id === colony.buildDesignId)?.name ?? colony.buildDesignId}</td>
                  {SLIDER_IDS.map((id) => <td key={id}>{colony.sliders[id]}</td>)}
                  <td className="planets-row-actions">
                    <button className="btn" data-testid={`planets-view-${colony.starId}`} onClick={(event) => { event.stopPropagation(); openPlanetView(colony.starId, true) }}>View</button>
                    <button className="btn" data-testid={`planets-map-${colony.starId}`} onClick={(event) => { event.stopPropagation(); playSfx('click'); dispatch({ type: 'selectStar', starId: colony.starId }); setOverlay(null) }}>Map</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Empire gross {Math.floor(empireGross(state, player.id))} BC · Tax {Math.round(player.taxRate * 100)}% · Reserve {Math.floor(player.treasury)} BC</p>
          <label className="audio-row">Empire Reserve Tax
            <input data-testid="tax-slider" type="range" min={0} max={20} value={Math.round(player.taxRate * 100)} onChange={(e) => dispatch({ type: 'setTax', rate: Number(e.target.value) / 100 })} />
          </label>
        </Modal>
      )}
      {overlay === 'fleet' && (
        <FleetScreen
          state={state}
          onClose={() => setOverlay(null)}
          onDesign={() => setOverlay('design')}
          onDeploy={(fleetId, starId) => {
            const fleet = state.fleets.find((item) => item.id === fleetId)
            dispatch({ type: 'selectStar', starId })
            setSelectedFleetId(fleetId)
            setSendCounts({ ...(fleet?.ships ?? {}) })
            setPreviewDest(null)
            setOverlay(null)
          }}
        />
      )}
      {overlay === 'map' && (
        <Modal title="Galaxy Map" onClose={() => setOverlay(null)} wide>
          <div className="row">
            {(['colonies', 'environments', 'minerals', 'fleets'] as const).map((mode) => (
              <button key={mode} className={`btn ${mapMode === mode ? 'primary' : ''}`} onClick={() => setMapMode(mode)}>{mode}</button>
            ))}
            {(['all', 'habitable', 'unexplored'] as const).map((filter) => (
              <button key={filter} className={`btn ${mapFilter === filter ? 'primary' : ''}`} onClick={() => setMapFilter(filter)}>{filter}</button>
            ))}
          </div>
          <p className="muted">Fuel range {fuelRange(player)} pc · Scanner {scannerRange(player).toFixed(1)} pc. Rings are drawn on the Control map around the selected colony.</p>
          <div className="map-grid">
            {state.stars.filter((star) => {
              if (mapFilter === 'unexplored') return !player.explored.includes(star.id)
              if (!player.explored.includes(star.id) && mapFilter !== 'all') return false
              if (mapFilter === 'habitable') return Boolean(star.planet)
              return true
            }).map((star) => {
              const explored = player.explored.includes(star.id)
              const ownerId = visibleColonyOwner(state, player, star.id)
              const env = star.planet ? ENVIRONMENT_DEFS[star.planet.environment] : null
              const fleets = visibleFleets(state, player).filter((fleet) => fleet.starId === star.id)
              return (
                <button key={star.id} className="map-star" onClick={() => { dispatch({ type: 'selectStar', starId: star.id }); setOverlay(null) }}>
                  <b>{explored ? star.name : 'Unexplored'}</b>
                  {mapMode === 'colonies' && <span style={{ color: ownerId ? empireById(state, ownerId)?.color : '#89a' }}>{ownerId ? '▲' : explored ? '·' : '?'}</span>}
                  {mapMode === 'environments' && <span style={{ color: env && canColonize(player, star) ? '#6dff8a' : '#ff6b6b' }}>{explored ? env?.letter ?? '-' : '?'}</span>}
                  {mapMode === 'minerals' && <span>{explored ? (star.planet ? SPECIAL_LABEL[star.planet.special] || 'Average' : 'None') : '?'}</span>}
                  {mapMode === 'fleets' && <span>{fleets.length ? `${fleets.length} fleet` : '—'}</span>}
                </button>
              )
            })}
          </div>
          <div className="map-key">
            {mapMode === 'colonies' && state.empires.map((empire) => <span key={empire.id}><i className="swatch" style={{ background: empire.color }} /> {empire.name}</span>)}
            {mapMode === 'environments' && <span>Green letters can be colonized now. Red letters need later planetology.</span>}
            {mapMode === 'minerals' && <span>Rich / Ultra Rich boost industry. Poor worlds penalize it. Artifacts boost research.</span>}
            {mapMode === 'fleets' && state.fleets.filter((fleet) => fleet.ownerId === player.id && fleet.destStarId).map((fleet) => (
              <span key={fleet.id}>{starById(state, fleet.fromStarId)?.name} → {starById(state, fleet.destStarId)?.name} · ETA {fleet.remaining}</span>
            ))}
          </div>
        </Modal>
      )}
      {overlay === 'planet' && planetView && viewedStar?.planet && (
        <PlanetView
          state={state}
          starId={planetView.starId}
          fromPlanets={planetView.fromPlanets}
          dispatch={dispatch}
          onClose={closePlanetView}
          onBackToPlanets={() => { setPlanetView(null); setOverlay('planets') }}
          onCycle={(starId) => {
            dispatch({ type: 'selectStar', starId })
            setPlanetView({ starId, fromPlanets: planetView.fromPlanets })
          }}
          onReloc={() => setOverlay('reloc')}
          onTrans={() => setOverlay('trans')}
        />
      )}
      {overlay === 'reloc' && viewedFriendly && (
        <Modal title="Relocation rally" onClose={() => setOverlay(planetView ? 'planet' : null)}>
          <p>Newly built ships will rally toward this colony.</p>
          <button className="btn" onClick={() => { dispatch({ type: 'setReloc', starId: viewedFriendly.starId, destStarId: null }); setOverlay(planetView ? 'planet' : null) }}>Clear rally</button>
          {state.colonies.filter((c) => c.ownerId === player.id).map((colony) => (
            <button key={colony.starId} className={`btn ${viewedFriendly.relocStarId === colony.starId ? 'primary' : ''}`} onClick={() => { dispatch({ type: 'setReloc', starId: viewedFriendly.starId, destStarId: colony.starId }); setOverlay(planetView ? 'planet' : null) }}>{colony.name}</button>
          ))}
        </Modal>
      )}
      {overlay === 'trans' && viewedFriendly && (
        <Modal title="Transport population" onClose={() => setOverlay(planetView ? 'planet' : null)}>
          <label className="audio-row">Colonists to send
            <input data-testid="trans-pop" type="range" min={1} max={Math.max(1, viewedFriendly.pop - 1)} value={Math.min(transPop, Math.max(1, viewedFriendly.pop - 1))} onChange={(e) => setTransPop(Number(e.target.value))} />
            <span>{Math.min(transPop, Math.max(1, viewedFriendly.pop - 1))} million</span>
          </label>
          {knownColonies(state, player).filter((c) => c.starId !== viewedFriendly.starId).map((colony) => (
            <button key={colony.starId} className="btn" onClick={() => { dispatch({ type: 'sendTransports', fromStarId: viewedFriendly.starId, toStarId: colony.starId, pop: Math.min(transPop, viewedFriendly.pop - 1) }); setOverlay(planetView ? 'planet' : null) }}>
              Send to {colony.name}{colony.ownerId === player.id ? (colonyRebelling(colony) ? ' (reclaim)' : '') : ' (invade)'}
            </button>
          ))}
        </Modal>
      )}
      {state.pendingColonize && colonizeStage === 'ask' && (
        <Modal title="Build a new colony?" onClose={() => undefined} locked>
          <div className="planet-modal">
            {starById(state, state.pendingColonize.starId)?.planet && (
              <PlanetPreview biome={starById(state, state.pendingColonize.starId)!.planet!.environment} colonized={false} />
            )}
            <div>
              <p>A colony ship has arrived at {starById(state, state.pendingColonize.starId)?.name}.</p>
              <div className="row">
                <button className="btn" onClick={() => { dispatch({ type: 'colonize', accept: false }); setColonizeStage('ask'); setOverlay(null) }}>NO</button>
                <button className="btn primary" onClick={() => { playSfx('colonize'); setColonizeStage(landingOn ? 'scene' : 'name'); setOverlay(null) }}>YES</button>
              </div>
            </div>
          </div>
        </Modal>
      )}
      {state.pendingColonize && (colonizeStage === 'scene' || colonizeStage === 'name') && (
        <Suspense fallback={<div className="colony-landing" />}>
          <ColonyLanding
            state={state}
            namingOnly={colonizeStage === 'name'}
            startLanded={landingDemoLanded}
            onConfirm={(name) => {
              dispatch({ type: 'colonize', accept: true, name })
              setColonizeStage('ask')
              setLandingDemoLanded(false)
              setOverlay(null)
            }}
          />
        </Suspense>
      )}
      {helpOpen && (
        <HelpOverlay
          screen={helpScreenFor({ screen, overlay, combat: Boolean(state.pendingBattle), fleet: showFleetPanel })}
          onClose={() => setHelpOpen(false)}
        />
      )}
      <InstallPrompt enabled={screen === 'game'} />
      {turnError && (
        <div className="turn-error-toast" data-testid="turn-error-toast" role="alert">
          <span>{turnError}</span>
          <button className="btn" onClick={() => setTurnError(null)}>OK</button>
        </div>
      )}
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
  onClose,
  onReloc,
  onTrans,
  dispatch,
  reserveAmt,
  setReserveAmt,
}: {
  state: GameState
  starId: string
  budget: number
  onPlanet: () => void
  onClose: () => void
  onReloc: () => void
  onTrans: () => void
  dispatch: (command: Command) => void
  reserveAmt: number
  setReserveAmt: (value: number) => void
}) {
  const colony = colonyAt(state, starId)!
  const star = starById(state, starId)!
  const player = playerEmpire(state)
  const env = star.planet ? ENVIRONMENT_DEFS[star.planet.environment] : null
  return (
    <div className="colony-panel">
      <div className="colony-head">
        <button className="planet-head" onClick={onPlanet}>
          <div>
            <b>{colony.name}</b>
            <div className="env-badge">{env?.name}{star.planet?.fertile ? ' · Fertile' : ''}{star.planet && SPECIAL_LABEL[star.planet.special] ? ` · ${SPECIAL_LABEL[star.planet.special]}` : ''}</div>
          </div>
        </button>
        <button className="btn" data-testid="colony-view" onClick={onPlanet}>View</button>
        <button className="btn colony-close" data-testid="colony-close" aria-label="Close colony panel" onClick={onClose}>✕</button>
      </div>
      <div className="colony-stats">
        <span>Pop {colony.pop}</span>
        <span>Fact {colony.factories}</span>
        <span>Bases {colony.bases}</span>
        <span>Shield {colony.planetShield}</span>
        <span>Prod {Math.floor(colonyNet(state, colony))}</span>
      </div>
      {SLIDER_IDS.map((id) => {
        const readout = previewColonyReadout(state, starId, id, budget)
        return (
          <div key={id} className="slider-row">
            <LockToggle
              locked={colony.locks[id]}
              onToggle={() => dispatch({ type: 'toggleLock', starId, slider: id })}
              testId={`colony-lock-${id}`}
            />
            <span>{SLIDER_LABEL[id]}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={colony.sliders[id]}
              disabled={colony.locks[id]}
              onChange={(e) => dispatch({ type: 'setSlider', starId, slider: id, value: Number(e.target.value) })}
            />
            <em className={readout.alert ? 'waste' : undefined}>{readout.text}</em>
          </div>
        )
      })}
      <label className="build-row">Build
        <select value={colony.buildDesignId} onChange={(e) => dispatch({ type: 'setBuildDesign', starId, designId: e.target.value })}>
          {player.designs.map((design) => <option key={design.id} value={design.id}>{design.name}</option>)}
        </select>
      </label>
      <div className="row colony-actions">
        <button className="btn" onClick={onReloc}>RELOC</button>
        <button className="btn" onClick={onTrans}>TRANS</button>
        <button className="btn" data-testid="reserve-apply" disabled={player.treasury <= 0} onClick={() => { dispatch({ type: 'transferReserve', starId, amount: Math.min(reserveAmt || Math.floor(player.treasury), Math.floor(player.treasury)) }); setReserveAmt(0) }}>RESERVE</button>
      </div>
      <label className="audio-row">Reserve {Math.floor(colony.reserve)} / {Math.floor(player.treasury)} BC
        <input data-testid="reserve-slider" type="range" min={0} max={Math.max(0, Math.floor(player.treasury))} value={Math.min(reserveAmt, Math.floor(player.treasury))} onChange={(e) => setReserveAmt(Number(e.target.value))} />
      </label>
      {star.planet && (
        <PlanetShowcase
          starId={star.id}
          colonized
          shielded={colony.planetShield > 0}
          onOpen={onPlanet}
          readout={{
            environment: star.planet.environment,
            special: star.planet.special,
            maxPop: star.planet.maxPop,
            fertile: star.planet.fertile,
            shield: colony.planetShield,
            bases: colony.bases,
          }}
        />
      )}
    </div>
  )
}

function TransportPanel({
  state,
  fleetId,
  onClose,
  onRecall,
}: {
  state: GameState
  fleetId: string
  onClose: () => void
  onRecall: () => void
}) {
  const fleet = state.fleets.find((item) => item.id === fleetId)
  const player = playerEmpire(state)
  if (!fleet || !fleetVisibleTo(state, player, fleet)) {
    return (
      <div className="transport-panel" data-testid="transport-panel">
        <h3>Troop Transport</h3>
        <p className="muted">Transport contact lost.</p>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    )
  }
  const empire = empireById(state, fleet.ownerId)
  const origin = starById(state, fleet.fromStarId ?? fleet.starId)
  const intel = fleetDestIntel(state, player, fleet)
  const dest = intel ? starById(state, intel.destStarId) : null
  const originVisible = Boolean(origin && (fleet.ownerId === player.id || player.explored.includes(origin.id)))
  const own = fleet.ownerId === player.id
  return (
    <div className="transport-panel" data-testid="transport-panel">
      <div className="colony-head">
        <h3>Troop Transport</h3>
        <button className="btn colony-close" data-testid="transport-close" aria-label="Close transport panel" onClick={onClose}>✕</button>
      </div>
      <p><b style={{ color: empire?.color }}>{empire?.name ?? 'Unknown empire'}</b></p>
      <p>{troopCount(fleet)} troops aboard</p>
      <p>
        {(originVisible ? origin?.name : 'Unknown origin')} → {dest?.name ?? (own ? starById(state, fleet.destStarId)?.name : 'Unknown destination')}
      </p>
      <p className="muted">
        {fleet.destStarId
          ? intel || own
            ? `ETA ${intel?.remaining ?? fleet.remaining} turns`
            : 'Destination unknown'
          : 'In orbit'}
      </p>
      <div className="row">
        {own && fleet.destStarId ? <button className="btn" onClick={onRecall}>Recall</button> : null}
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

function FleetPanel({
  state,
  fleetId,
  sendCounts,
  previewDest,
  onCounts,
  onCancel,
  onAccept,
  onRecall,
}: {
  state: GameState
  fleetId: string
  sendCounts: Record<string, number>
  previewDest: string | null
  onCounts: (next: Record<string, number>) => void
  onCancel: () => void
  onAccept: () => void
  onRecall: () => void
}) {
  const fleet = state.fleets.find((item) => item.id === fleetId)!
  const empire = empireById(state, fleet.ownerId)!
  const dest = previewDest ? starById(state, previewDest) : null
  const sameStar = Boolean(dest && fleet.starId && dest.id === fleet.starId)
  const counts = { ...fleet.ships, ...sendCounts }
  const sendingFleet = { ...fleet, ships: counts }
  const inRange = dest && !sameStar ? canReach(state, { ...sendingFleet, starId: fleet.starId ?? fleet.fromStarId }, dest) : true
  const eta = dest && !sameStar ? travelEta(state, { ...sendingFleet, starId: fleet.starId ?? fleet.fromStarId }, dest) : 0
  const sending = Object.values(counts).some((n) => n > 0)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const previewId = previewDesignId(empire, fleet, counts, highlightId)
  const preview = inspectDesign(state, empire, previewId, { ...fleet, ships: counts })
  return (
    <div className="fleet-panel">
      <h3>Fleet Deployment</h3>
      {fleet.destStarId && <p className="muted">In transit · ETA {fleet.remaining} · {starById(state, fleet.destStarId)?.name}</p>}
      {[...empire.designs.map((design) => design.id), 'transport'].map((designId) => {
        const design = empire.designs.find((item) => item.id === designId)
        const have = fleet.ships[designId] ?? 0
        if (have <= 0 && (counts[designId] ?? 0) <= 0) return null
        const send = counts[designId] ?? have
        return (
          <div key={designId} className={`fleet-row ${previewId === designId ? 'on' : ''}`}>
            <button className="fleet-design-pick" onClick={() => setHighlightId(designId)}>{design?.name ?? 'Transport'}</button>
            <span>{have}</span>
            <div className="row">
              <button className="btn" onClick={() => { setHighlightId(designId); onCounts({ ...counts, [designId]: 0 }) }}>«</button>
              <button className="btn" onClick={() => { setHighlightId(designId); onCounts({ ...counts, [designId]: Math.max(0, send - 1) }) }}>‹</button>
              <b>{send}</b>
              <button className="btn" onClick={() => { setHighlightId(designId); onCounts({ ...counts, [designId]: Math.min(have, send + 1) }) }}>›</button>
              <button className="btn" onClick={() => { setHighlightId(designId); onCounts({ ...counts, [designId]: have }) }}>»</button>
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
        {fleet.destStarId && <button className="btn" onClick={onRecall}>Recall</button>}
        <button className="btn primary" disabled={!dest || sameStar || !inRange || (!fleet.destStarId && !sending)} onClick={onAccept}>{fleet.destStarId ? 'Redirect' : 'Accept'}</button>
      </div>
      <div className="design-preview-wrap fleet-deploy-preview" data-testid="fleet-deploy-preview">
        <ShipPreview3D hull={preview.hull} color={empire.color} raceId={empire.raceId} />
      </div>
    </div>
  )
}

function StarInfo({
  state,
  starId,
  selected,
  onClose,
  onView,
}: {
  state: GameState
  starId: string | null | undefined
  selected: boolean
  onClose: () => void
  onView?: () => void
}) {
  const star = starById(state, starId)
  const player = playerEmpire(state)
  if (!star) return <div className="star-info"><p>Select a star or colony.</p></div>
  const explored = player.explored.includes(star.id)
  const ownerId = visibleColonyOwner(state, player, star.id)
  const range = nearestColonyDistance(state, player.id, star)
  const seenFleets = visibleFleets(state, player).filter((fleet) => fleet.starId === star.id)
  const ownerName = ownerId ? empireById(state, ownerId)?.name : null
  return (
    <div className="star-info">
      <div className="colony-head">
        <h3>{explored ? star.name : 'Unexplored star'}</h3>
        {onView ? <button className="btn" data-testid="colony-view" onClick={onView}>View</button> : null}
        {selected ? <button className="btn colony-close" data-testid="colony-close" aria-label="Close planet panel" onClick={onClose}>✕</button> : null}
      </div>
      <p>{star.color} star · {range.toFixed(1)} parsecs from nearest colony</p>
      {explored && star.planet && <p>{ENVIRONMENT_DEFS[star.planet.environment].name} · max pop {star.planet.maxPop} · {SPECIAL_LABEL[star.planet.special] || 'average minerals'}</p>}
      {explored && !star.planet && <p>No habitable planet.</p>}
      {ownerId && <p>Colony of {ownerName}</p>}
      {seenFleets.filter((fleet) => fleet.ownerId !== player.id).map((fleet) => {
        const dest = fleetDestIntel(state, player, fleet)
        return (
          <p key={fleet.id}>
            {empireById(state, fleet.ownerId)?.name} fleet in orbit
            {dest ? ` · ETA ${dest.remaining}` : ''}
          </p>
        )
      })}
      {!explored && <p>Send a scout to chart this system.</p>}
      {explored && star.planet && (
        <PlanetShowcase
          starId={star.id}
          colonized={Boolean(ownerId)}
          shielded={false}
          onOpen={onView}
          readout={{
            environment: star.planet.environment,
            special: star.planet.special,
            maxPop: star.planet.maxPop,
            fertile: star.planet.fertile,
            ownerLabel: ownerName ? `Colony of ${ownerName}` : 'Unclaimed',
          }}
        />
      )}
    </div>
  )
}
