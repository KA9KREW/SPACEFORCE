import { useEffect, useRef, useState } from 'react'
import { isMuted, isMusicMuted, playSfx, setMuted, setMusicMode, setMusicMuted, unlockAudio } from './audio/sfx'
import {
  BLITZ_P1,
  BLITZ_P2,
  SAVE_KEY,
  applyCommand,
  applyCommandAs,
  fleetCanReach,
  applyCommandList,
  autoDraft,
  blitzResult,
  createGame,
  createReplayShell,
  deserializeGame,
  dismissCombat,
  empireScore,
  emptyDraft,
  factionsFromDraft,
  generateBlitzGalaxy,
  isReplayCommand,
  planAiBlitzCommands,
  resolveBlitzTurn,
  serializeGame,
  viewForFog,
  type BlitzDraft,
  type BlitzReplay,
  type BlitzRuleset,
  type Command,
  type GameState,
  type NewGameOptions,
  type TurnSummaryItem,
} from './sim'
import { loadIdentity } from './net/identity'
import { saveLocalReplay } from './net/local'
import { connectRoom } from './net/socket'
import { cinemaDemoKind, createAssaultCinemaDemo, createStellarCinemaDemo, stellarCinemaDemoRequested } from './ui/assaultCinemaModel'
import { StellarConverterCinema } from './ui/StellarConverterCinema'
import { ColonyFoundingCutscene } from './ui/ColonyFoundingCutscene'
import { EndingOverlay } from './ui/EndingOverlay'
import { PlanetaryAssaultCinema } from './ui/PlanetaryAssaultCinema'
import { ColonizeModal } from './ui/ColonizeModal'
import { ColonySurfaceModal } from './ui/ColonySurfaceModal'
import { CombatCanvas, type CombatCanvasHandle } from './ui/CombatCanvas'
import { CombatHUD } from './ui/CombatHUD'
import { DiplomacyModal } from './ui/DiplomacyModal'
import { DraftScreen } from './ui/DraftScreen'
import { EspionageModal } from './ui/EspionageModal'
import { FleetOrderPanel } from './ui/FleetOrderPanel'
import { FleetsModal } from './ui/FleetsModal'
import { GalaxyCanvas } from './ui/GalaxyCanvas'
import { GameModal } from './ui/GameModal'
import { Guide } from './ui/Guide'
import { HUD, type ActivePanel } from './ui/HUD'
import { InstallPrompt } from './ui/InstallPrompt'
import { LeadersModal } from './ui/LeadersModal'
import { MainMenu } from './ui/MainMenu'
import { NewGame } from './ui/NewGame'
import { NewsLog } from './ui/NewsLog'
import { NewsModal } from './ui/NewsModal'
import { PlanetsModal } from './ui/PlanetsModal'
import { PvpHub, recordDailyResult, type PvpLaunch } from './ui/PvpHub'
import { RankModal } from './ui/RankModal'
import { ReplayCaster } from './ui/ReplayCaster'
import { RotateBanner } from './ui/RotateBanner'
import { SaveLoad } from './ui/SaveLoad'
import { ShipDesigner } from './ui/ShipDesigner'
import { TechCutsceneModal } from './ui/TechCutsceneModal'
import { TechModal } from './ui/TechModal'
import { TurnSummary } from './ui/TurnSummary'
import './styles.css'

type Screen = 'menu' | 'setup' | 'pvp' | 'draft' | 'game' | 'caster'

type BlitzSession = {
  launch: PvpLaunch
  ruleset: BlitzRuleset
  seed: number
  draft: BlitzDraft
  slot: 0 | 1
  pending: Command[]
  locked: boolean
  deadline: number
  replay: BlitzReplay | null
  dayKey?: string
}

function readSave(): GameState | null {
  const raw = localStorage.getItem(SAVE_KEY)
  if (!raw) return null
  try {
    return deserializeGame(raw)
  } catch {
    return null
  }
}

export default function App() {
  const [demoCinema, setDemoCinema] = useState(() => cinemaDemoKind())
  const [stellarDemo] = useState(() => stellarCinemaDemoRequested())
  const [screen, setScreen] = useState<Screen>(demoCinema || stellarDemo ? 'game' : 'menu')
  const [game, setGame] = useState<GameState | null>(() =>
    stellarDemo ? createStellarCinemaDemo() : demoCinema ? createAssaultCinemaDemo() : null,
  )
  const [menuPreview] = useState(() =>
    createGame({
      seed: 42,
      galaxySize: 'small',
      playerFactionId: 'terran',
      opponentCount: 1,
      difficulty: 'normal',
      crisisEnabled: true,
    }),
  )
  const [activePanel, setActivePanel] = useState<ActivePanel>(null)
  const [guide, setGuide] = useState(false)
  const [setupCustom, setSetupCustom] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [rankOpen, setRankOpen] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [hasSave, setHasSave] = useState(() => Boolean(localStorage.getItem(SAVE_KEY)))
  const [sfxMuted, setSfxMutedState] = useState(false)
  const [musicMuted, setMusicMutedState] = useState(false)
  const [blitz, setBlitz] = useState<BlitzSession | null>(null)
  const [caster, setCaster] = useState<BlitzReplay | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [focusStarId, setFocusStarId] = useState<string | null>(null)
  const [focusNonce, setFocusNonce] = useState(0)
  const [skipCutscenes, setSkipCutscenes] = useState(() => localStorage.getItem('spaceforce-skip-cutscenes') === '1')
  const [openTechAfterCutscene, setOpenTechAfterCutscene] = useState(false)
  const [founding, setFounding] = useState<{ planetName: string; biome: string } | null>(null)
  const knownColonies = useRef<Set<string> | null>(null)
  const combatViewRef = useRef<CombatCanvasHandle | null>(null)
  const [fleetShipIds, setFleetShipIds] = useState<string[]>([])
  const [fleetOrderOpen, setFleetOrderOpen] = useState(false)
  const [fleetDestId, setFleetDestId] = useState<string | null>(null)
  const [fleetRangeNote, setFleetRangeNote] = useState<string | null>(null)

  const closePanels = () => {
    setActivePanel(null)
    setGuide(false)
    setSaveOpen(false)
    setRankOpen(false)
  }

  const openPanel = (panel: ActivePanel) => {
    setGuide(false)
    setSaveOpen(false)
    setRankOpen(panel === 'pvp')
    setActivePanel(panel === 'pvp' ? 'pvp' : panel)
  }

  const actingEmpire = blitz ? (blitz.slot === 0 ? BLITZ_P1 : BLITZ_P2) : game?.playerEmpireId

  const dispatch = (command: Command) => {
    if (command.type === 'endTurn') playSfx('turn')
    else if (
      command.type !== 'selectStar' &&
      command.type !== 'selectPlanet' &&
      command.type !== 'selectFleet' &&
      command.type !== 'combatSelect'
    ) {
      playSfx('click')
    }
    if (command.type === 'combatFire') {
      const foe = game?.combat?.ships.find((s) => s.empireId !== game.playerEmpireId && s.hp > 0)
      if (foe?.unitKind === 'guardian') playSfx('guardian')
      else if (foe?.unitKind === 'invader' || foe?.unitKind === 'rift') playSfx('monster')
      else if (foe?.unitKind && foe.unitKind !== 'ship') playSfx('monster')
      else playSfx('laser')
    }
    if (command.type === 'assaultBombard' || command.type === 'combatBombard') playSfx('bombard')
    if (command.type === 'fireStellarConverter') playSfx('stellarCharge')
    if (command.type === 'assaultInvade' || command.type === 'combatInvade') playSfx('missile')
    if (command.type === 'newsChoice' || command.type === 'dismissNews') playSfx('click')
    if (blitz && game && actingEmpire) {
      if (command.type === 'endTurn') return
      setGame(applyCommandAs(game, actingEmpire, command))
      if (isReplayCommand(command)) {
        setBlitz((prev) => (prev ? { ...prev, pending: [...prev.pending, command] } : prev))
      }
      return
    }
    setGame((prev) => (prev ? applyCommand(prev, command) : prev))
  }

  const start = (options: NewGameOptions) => {
    playSfx('click')
    setBlitz(null)
    setGame(createGame(options))
    setScreen('game')
    knownColonies.current = null
    setFounding(null)
    closePanels()
  }

  const beginBlitzPlay = (session: BlitzSession, draft: BlitzDraft) => {
    const [p1, p2] = factionsFromDraft(draft)
    const nextGame = generateBlitzGalaxy(session.seed, p1, p2)
    const identity = loadIdentity()
    const replay = createReplayShell(
      session.seed,
      session.ruleset,
      [
        { id: identity.id, handle: identity.handle, factionId: p1, slot: 0 },
        { id: 'rival', handle: session.launch.kind === 'hotseat' ? 'Hotseat Rival' : 'AI Rival', factionId: p2, slot: 1 },
      ],
      draft,
    )
    setGame(viewForFog(nextGame, session.slot === 0 ? 'p1' : 'p2'))
    setBlitz({
      ...session,
      draft,
      replay,
      pending: [],
      locked: false,
      deadline: Date.now() + session.ruleset.turnTimer * 1000,
    })
    setScreen('game')
    closePanels()
  }

  const launchPvp = (launch: PvpLaunch) => {
    playSfx('click')
    if (launch.kind === 'replay') {
      setCaster(launch.replay)
      setScreen('caster')
      return
    }
    const session: BlitzSession = {
      launch,
      ruleset: launch.ruleset,
      seed: launch.kind === 'live' ? 1 : launch.seed,
      draft: emptyDraft(),
      slot: launch.kind === 'live' ? launch.slot : 0,
      pending: [],
      locked: false,
      deadline: Date.now(),
      replay: null,
      dayKey: launch.kind === 'daily' ? launch.dayKey : undefined,
    }
    if (launch.kind === 'daily' || launch.kind === 'practice') {
      beginBlitzPlay(session, autoDraft(launch.seed))
      return
    }
    setBlitz(session)
    setScreen('draft')
  }

  const lockBlitz = () => {
    if (!blitz || !game || blitz.locked) return
    playSfx('turn')
    if (blitz.launch.kind === 'hotseat' && blitz.slot === 0) {
      const replay = blitz.replay
        ? { ...blitz.replay, turnActions: [...blitz.replay.turnActions, { turn: game.turn, p1: blitz.pending, p2: [] }] }
        : null
      setBlitz({
        ...blitz,
        slot: 1,
        pending: [],
        locked: false,
        replay,
        deadline: Date.now() + blitz.ruleset.turnTimer * 1000,
      })
      const raw = generateIfNeeded(game)
      setGame(viewForFog(raw, 'p2'))
      return
    }
    resolveLocalTurn()
  }

  const generateIfNeeded = (state: GameState): GameState => {
    const clone = structuredClone(state)
    clone.playerEmpireId = BLITZ_P1
    return clone
  }

  const resolveLocalTurn = () => {
    if (!blitz || !game) return
    const raw = structuredClone(game)
    raw.playerEmpireId = BLITZ_P1
    raw.empires = raw.empires.map((e) => ({ ...e, isPlayer: e.id === BLITZ_P1 }))
    let p1 = blitz.slot === 0 ? blitz.pending : blitz.replay?.turnActions.at(-1)?.p1 ?? []
    let p2 = blitz.slot === 1 ? blitz.pending : []
    if (blitz.launch.kind === 'hotseat') {
      p1 = blitz.replay?.turnActions.at(-1)?.p1 ?? []
      p2 = blitz.pending
    } else if (blitz.launch.kind !== 'live') {
      p2 = planAiBlitzCommands(raw, BLITZ_P2)
    }
    let next = applyCommandList(raw, BLITZ_P1, p1)
    next = applyCommandList(next, BLITZ_P2, p2)
    const replay = blitz.replay
      ? {
          ...blitz.replay,
          turnActions:
            blitz.launch.kind === 'hotseat' && blitz.replay.turnActions.length
              ? blitz.replay.turnActions.map((step, i, all) =>
                  i === all.length - 1 ? { turn: raw.turn, p1, p2 } : step,
                )
              : [...blitz.replay.turnActions, { turn: raw.turn, p1, p2 }],
        }
      : null
    next = resolveBlitzTurn(next, blitz.ruleset)
    const result = blitzResult(next, blitz.ruleset)
    if (result && replay) {
      saveLocalReplay(replay)
      if (blitz.dayKey) {
        const score = empireScore(next, BLITZ_P1).total
        recordDailyResult(blitz.dayKey, score, next.turn, replay.players[0].factionId)
      }
    }
    setGame(viewForFog(next, 'p1'))
    setBlitz({
      ...blitz,
      slot: 0,
      pending: [],
      locked: Boolean(result),
      replay,
      deadline: Date.now() + blitz.ruleset.turnTimer * 1000,
    })
  }

  const save = () => {
    if (!game) return
    localStorage.setItem(SAVE_KEY, serializeGame(game))
    setHasSave(true)
    setSaveMsg('Campaign saved.')
  }

  const load = () => {
    const loaded = readSave()
    if (!loaded) {
      setSaveMsg('No save found.')
      return
    }
    setBlitz(null)
    setGame(loaded)
    setScreen('game')
    knownColonies.current = null
    setFounding(null)
    setSaveMsg('Campaign loaded.')
    setSaveOpen(false)
    setActivePanel(null)
  }

  useEffect(() => {
    const api = window as unknown as {
      __sf?: GameState | null
      __sfDispatch?: (command: Command) => void
    }
    api.__sf = game
    api.__sfDispatch = dispatch
    ;(api as { __sfOpenSystem?: () => void }).__sfOpenSystem = () => openPanel('system')
    ;(api as { __sfDemoCinema?: (kind?: 'bombard' | 'invade') => void }).__sfDemoCinema = (kind = 'bombard') => {
      const next = createAssaultCinemaDemo()
      setDemoCinema(kind)
      setGame(next)
      setScreen('game')
      const url = new URL(window.location.href)
      url.searchParams.set('cinema', kind)
      window.history.replaceState({}, '', url)
    }
    ;(api as { __sfPreviewCutscene?: (scene: GameState['pendingTechCutscene']) => void }).__sfPreviewCutscene = (scene) => {
      setGame((prev) => {
        if (!prev || !scene) return prev
        return { ...prev, pendingNews: null, pendingTechCutscene: scene, techCutsceneQueue: [] }
      })
    }
  }, [game])

  useEffect(() => {
    if (game?.pendingNews) {
      playSfx('gnn')
      setActivePanel(null)
    }
  }, [game?.pendingNews?.id])

  useEffect(() => {
    if (!game) {
      knownColonies.current = null
      return
    }
    const ids = game.colonies.filter((c) => c.empireId === game.playerEmpireId).map((c) => c.id)
    if (!knownColonies.current) {
      knownColonies.current = new Set(ids)
      return
    }
    const fresh = game.colonies.find((c) => c.empireId === game.playerEmpireId && !knownColonies.current!.has(c.id))
    knownColonies.current = new Set(ids)
    if (!fresh) return
    const planet = game.stars.flatMap((s) => s.planets).find((p) => p.id === fresh.planetId)
    setFounding({ planetName: planet?.name ?? 'New Colony', biome: planet?.biome ?? 'terran' })
  }, [game])

  useEffect(() => {
    const scene = game?.pendingTechCutscene
    if (!scene) return
    if (skipCutscenes) {
      dispatch({ type: 'skipTechCutscenes' })
      return
    }
    setActivePanel(null)
    if (scene.kind === 'research') playSfx('research')
    else if (scene.kind === 'invasion_salvage') playSfx('salvage')
    else if (scene.kind === 'spy_sabotage') playSfx('explode')
    else playSfx('spyTheft')
  }, [game?.pendingTechCutscene?.id, skipCutscenes])

  useEffect(() => {
    if (!openTechAfterCutscene) return
    if (game?.pendingTechCutscene) return
    setActivePanel('tech')
    setOpenTechAfterCutscene(false)
  }, [openTechAfterCutscene, game?.pendingTechCutscene])

  useEffect(() => {
    const tactical = game?.phase === 'combat' || game?.phase === 'assault' || Boolean(game?.combat?.winnerEmpireId)
    setMusicMode(tactical ? 'combat' : 'galaxy')
  }, [game?.phase, game?.combat?.winnerEmpireId, game?.assault])

  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('touchend', unlock, { passive: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('touchend', unlock)
    }
  }, [])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (game?.pendingTechCutscene) return
      if (ev.key === 'Escape') closePanels()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [game?.pendingTechCutscene])

  useEffect(() => {
    if (!blitz || screen !== 'game') return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [blitz, screen])

  useEffect(() => {
    if (!blitz || screen !== 'game' || blitz.locked) return
    if (now >= blitz.deadline) lockBlitz()
  }, [now, blitz, screen])

  useEffect(() => {
    if (blitz?.launch.kind !== 'live') return
    const identity = loadIdentity()
    const role = blitz.launch.slot === 0 ? 'p1' : 'p2'
    const ws = connectRoom(blitz.launch.code, identity, role, (room) => {
      const payload = room as { game?: GameState; draft?: BlitzDraft; phase?: string }
      if (payload.draft && !payload.draft.complete) {
        setBlitz((prev) => (prev ? { ...prev, draft: payload.draft! } : prev))
      }
      if (payload.game) {
        setGame(viewForFog(payload.game, role === 'p1' ? 'p1' : 'p2'))
        setScreen('game')
      }
    })
    return () => ws?.close()
  }, [blitz?.launch])

  const galaxyState = screen === 'game' ? game : menuPreview
  const showAssault = Boolean(game?.phase === 'assault' && game.assault)
  const showCombat = Boolean(!showAssault && game?.combat && (game.phase === 'combat' || game.combat.winnerEmpireId))
  const showTactical = showCombat
  const timerLeft = blitz ? Math.max(0, Math.ceil((blitz.deadline - now) / 1000)) : 0
  const scoreSelf = game && blitz ? empireScore(game, game.playerEmpireId).total : 0
  const scoreFoe = game && blitz ? empireScore(game, game.playerEmpireId === BLITZ_P1 ? BLITZ_P2 : BLITZ_P1).total : 0
  const hotseatLabel = blitz?.launch.kind === 'hotseat' ? `Hotseat P${blitz.slot + 1}` : blitz ? 'Blitz' : undefined

  const draftHotseat = blitz?.launch.kind === 'hotseat' || !blitz

  if (screen === 'caster' && caster) {
    return (
      <div className="app">
        <ReplayCaster
          replay={caster}
          onClose={() => {
            setCaster(null)
            setScreen('pvp')
          }}
        />
      </div>
    )
  }

  return (
    <div className="app">
      {showTactical && game ? (
        <CombatCanvas
          ref={combatViewRef}
          game={game}
          combat={showCombat ? game.combat : null}
          assault={null}
          bombardPulse={0}
          invadePulse={0}
          onShip={(shipId) => {
            const combat = game.combat
            if (!combat) return
            const target = combat.ships.find((s) => s.id === shipId)
            if (target && target.empireId !== game.playerEmpireId) {
              dispatch({ type: 'combatTarget', shipId })
            } else {
              dispatch({ type: 'combatSelect', shipId })
            }
          }}
          onCell={(x, y) => {
            if (game.combat?.activeShipId) {
              dispatch({ type: 'combatMove', shipId: game.combat.activeShipId, x, y })
            }
          }}
        />
      ) : (
        <GalaxyCanvas
          state={galaxyState}
          menuMode={screen !== 'game'}
          focusStarId={focusStarId}
          focusNonce={focusNonce}
          onHover={(starId) => {
            if (starId) setFleetDestId(starId)
          }}
          onClick={(hit) => {
            if (!game || screen !== 'game') return
            if (hit.fleetId) {
              const fleet = game.fleets.find((f) => f.id === hit.fleetId)
              if (fleet && fleet.empireId === game.playerEmpireId && fleet.eta <= 0) {
                dispatch({ type: 'selectFleet', fleetId: fleet.id })
                if (fleet.starId) dispatch({ type: 'selectStar', starId: fleet.starId })
                setFleetShipIds(fleet.ships.map((s) => s.id))
                setFleetOrderOpen(true)
                setFleetRangeNote(null)
                setActivePanel(null)
                return
              }
            }
            const starId = hit.starId
            if (!starId) {
              dispatch({ type: 'selectStar', starId: null })
              dispatch({ type: 'selectFleet', fleetId: null })
              setFleetOrderOpen(false)
              setFleetShipIds([])
              setFleetRangeNote(null)
              closePanels()
              return
            }
            if (fleetOrderOpen && game.selectedFleetId && fleetShipIds.length > 0) {
              const fleet = game.fleets.find((f) => f.id === game.selectedFleetId)
              const selected = fleet?.ships.filter((s) => fleetShipIds.includes(s.id)) ?? []
              if (fleet && selected.length > 0) {
                const preview = { ...fleet, ships: selected }
                setFleetDestId(starId)
                if (!fleetCanReach(game, preview, starId)) {
                  const dest = game.stars.find((s) => s.id === starId)
                  setFleetRangeNote(`${dest?.name ?? 'Destination'} is out of fuel range.`)
                  return
                }
                dispatch({ type: 'moveShips', fleetId: fleet.id, shipIds: fleetShipIds, starId })
                setFleetOrderOpen(false)
                setFleetShipIds([])
                setFleetRangeNote(null)
                return
              }
            }
            dispatch({ type: 'selectStar', starId })
            openPanel('system')
          }}
        />
      )}

      <div className="overlay">
        <RotateBanner />
        <InstallPrompt enabled={screen !== 'game'} />
        {screen === 'menu' ? (
          <MainMenu
            hasSave={hasSave}
            onNew={() => {
              setSetupCustom(false)
              setScreen('setup')
            }}
            onContinue={load}
            onSaveLoad={() => setSaveOpen(true)}
            onGuide={() => setGuide(true)}
            onPvp={() => setScreen('pvp')}
            onCustom={() => {
              setSetupCustom(true)
              setScreen('setup')
            }}
          />
        ) : null}
        {screen === 'setup' ? (
          <NewGame
            initialFaction={setupCustom ? 'custom' : 'terran'}
            onBack={() => setScreen('menu')}
            onStart={start}
          />
        ) : null}
        {screen === 'pvp' ? (
          <PvpHub onBack={() => setScreen('menu')} onLaunch={launchPvp} onRanks={() => setRankOpen(true)} />
        ) : null}
        {screen === 'draft' && blitz ? (
          <DraftScreen
            draft={blitz.draft}
            slot={blitz.slot}
            hotseat={Boolean(draftHotseat && blitz.launch.kind !== 'live')}
            onDraft={(draft) => {
              setBlitz({ ...blitz, draft })
              if (draft.complete) beginBlitzPlay({ ...blitz, draft }, draft)
            }}
            onCancel={() => {
              setBlitz(null)
              setScreen('pvp')
            }}
          />
        ) : null}
        {screen === 'game' && game && game.phase !== 'combat' && game.phase !== 'assault' && !showCombat ? (
          <HUD
            state={game}
            dispatch={dispatch}
            activePanel={activePanel}
            onPanel={openPanel}
            sfxMuted={sfxMuted}
            musicMuted={musicMuted}
            onSurface={() => openPanel('surface')}
            onMuteSfx={() => {
              const next = !isMuted()
              setMuted(next)
              setSfxMutedState(next)
            }}
            onMuteMusic={() => {
              const next = !isMusicMuted()
              setMusicMuted(next)
              setMusicMutedState(next)
            }}
            blitz={
              blitz
                ? {
                    timerLeft,
                    locked: blitz.locked,
                    scoreSelf,
                    scoreFoe,
                    hotseatLabel,
                    onLock: lockBlitz,
                  }
                : undefined
            }
          />
        ) : null}
        {screen === 'game' && game?.phase === 'assault' ? (
          <PlanetaryAssaultCinema state={game} dispatch={dispatch} demo={demoCinema} />
        ) : null}
        {screen === 'game' && game && showCombat ? (
          <CombatHUD
            state={game}
            dispatch={dispatch}
            onDismiss={() => setGame(dismissCombat(game))}
            onFit={() => combatViewRef.current?.fitArena()}
            onCenter={() => combatViewRef.current?.centerActive()}
          />
        ) : null}
        {guide ? <Guide onClose={() => setGuide(false)} /> : null}
        {saveOpen ? (
          <SaveLoad
            canSave={Boolean(game)}
            onSave={save}
            onLoad={load}
            onClose={() => setSaveOpen(false)}
            message={saveMsg}
          />
        ) : null}
        {rankOpen || activePanel === 'pvp' ? <RankModal onClose={() => { setRankOpen(false); setActivePanel(null) }} /> : null}
        {activePanel === 'planets' && game ? (
          <PlanetsModal
            state={game}
            dispatch={dispatch}
            onClose={() => setActivePanel(null)}
            onOpenSurface={() => setActivePanel('surface')}
          />
        ) : null}
        {screen === 'game' && game && fleetOrderOpen && !showCombat && game.phase === 'galaxy' ? (
          <FleetOrderPanel
            state={game}
            dispatch={dispatch}
            selectedShipIds={fleetShipIds}
            destStarId={fleetDestId}
            rangeNote={fleetRangeNote}
            onToggleShip={(shipId) =>
              setFleetShipIds((prev) => (prev.includes(shipId) ? prev.filter((id) => id !== shipId) : [...prev, shipId]))
            }
            onSelectAll={() => {
              const fleet = game.fleets.find((f) => f.id === game.selectedFleetId)
              setFleetShipIds(fleet?.ships.map((s) => s.id) ?? [])
            }}
            onClear={() => setFleetShipIds([])}
            onClose={() => {
              setFleetOrderOpen(false)
              setFleetRangeNote(null)
            }}
          />
        ) : null}
        {activePanel === 'fleets' && game ? (
          <FleetsModal
            state={game}
            dispatch={dispatch}
            onClose={() => setActivePanel(null)}
            onLocate={(starId) => {
              setFocusStarId(starId)
              setFocusNonce((n) => n + 1)
              dispatch({ type: 'selectStar', starId })
              setActivePanel('system')
            }}
          />
        ) : null}
        {activePanel === 'surface' && game ? (
          <ColonySurfaceModal state={game} dispatch={dispatch} onClose={() => setActivePanel(null)} />
        ) : null}
        {screen === 'game' && game && game.phase === 'galaxy' && !game.pendingNews && !game.pendingTechCutscene && (game.pendingColonizeStarId || game.pendingColonize) ? (
          <ColonizeModal
            state={game}
            dispatch={dispatch}
            onClose={() => undefined}
            onColonized={() => setActivePanel('surface')}
          />
        ) : null}
        {screen === 'game' && game && game.phase === 'galaxy' && !game.pendingNews && !game.pendingTechCutscene && !activePanel && !game.pendingColonizeStarId ? (
          <TurnSummary
            state={game}
            dispatch={dispatch}
            onJump={(item: TurnSummaryItem) => {
              if (item.starId) {
                dispatch({ type: 'selectStar', starId: item.starId })
                setFocusStarId(item.starId)
                setFocusNonce((n) => n + 1)
              }
              if (item.planetId) dispatch({ type: 'selectPlanet', planetId: item.planetId })
              if (item.fleetId) dispatch({ type: 'selectFleet', fleetId: item.fleetId })
              if (item.open === 'surface') setActivePanel('surface')
              else if (item.open === 'tech') setActivePanel('tech')
              else if (item.open === 'fleets') setActivePanel('fleets')
              else if (item.open === 'system') setActivePanel('system')
            }}
          />
        ) : null}
        {activePanel === 'tech' && game ? <TechModal state={game} dispatch={dispatch} onClose={() => setActivePanel(null)} /> : null}
        {activePanel === 'design' && game ? <ShipDesigner state={game} dispatch={dispatch} onClose={() => setActivePanel(null)} /> : null}
        {activePanel === 'diplomacy' && game ? (
          <DiplomacyModal
            state={game}
            dispatch={dispatch}
            onClose={() => setActivePanel(null)}
            onEspionage={() => setActivePanel('espionage')}
          />
        ) : null}
        {activePanel === 'espionage' && game ? <EspionageModal state={game} dispatch={dispatch} onClose={() => setActivePanel(null)} /> : null}
        {activePanel === 'leaders' && game ? <LeadersModal state={game} dispatch={dispatch} onClose={() => setActivePanel(null)} /> : null}
        {activePanel === 'news' && game ? <NewsLog state={game} onClose={() => setActivePanel(null)} /> : null}
        {activePanel === 'game' ? (
          <GameModal
            onSaveLoad={() => {
              setActivePanel(null)
              setSaveOpen(true)
            }}
            onGuide={() => {
              setActivePanel(null)
              setGuide(true)
            }}
            onPvp={() => {
              setActivePanel(null)
              setBlitz(null)
              setScreen('pvp')
            }}
            onRanks={() => {
              setActivePanel(null)
              setRankOpen(true)
            }}
            onMenu={() => {
              setActivePanel(null)
              setBlitz(null)
              setScreen('menu')
            }}
            onClose={() => setActivePanel(null)}
          />
        ) : null}
        {screen === 'game' && game?.pendingNews && !game.pendingTechCutscene && game.phase !== 'combat' && game.phase !== 'assault' && !showCombat ? (
          <NewsModal state={game} dispatch={dispatch} />
        ) : null}
        {screen === 'game' && game?.pendingTechCutscene && game.phase !== 'combat' && game.phase !== 'assault' && !showCombat ? (
          <TechCutsceneModal
            state={game}
            dispatch={dispatch}
            skipAll={skipCutscenes}
            onSkipAll={(next) => {
              setSkipCutscenes(next)
              localStorage.setItem('spaceforce-skip-cutscenes', next ? '1' : '0')
            }}
            onChooseTech={() => setOpenTechAfterCutscene(true)}
          />
        ) : null}
        {screen === 'game' && founding && !game?.pendingNews && !game?.pendingTechCutscene && !game?.pendingStellarCinema && game?.phase !== 'combat' && game?.phase !== 'assault' ? (
          <ColonyFoundingCutscene planetName={founding.planetName} biome={founding.biome} onSkip={() => setFounding(null)} />
        ) : null}
        {screen === 'game' && game?.pendingStellarCinema ? (
          <StellarConverterCinema
            cinema={game.pendingStellarCinema}
            onSkip={() => dispatch({ type: 'dismissStellarCinema' })}
          />
        ) : null}
        {screen === 'game' && game && !game.pendingNews && !game.pendingTechCutscene && !game.pendingStellarCinema && (game.phase === 'victory' || game.phase === 'defeat' || game.phase === 'council' || game.phase === 'crisis') ? (
          <EndingOverlay
            state={game}
            onMenu={() => {
              setGame(null)
              setBlitz(null)
              setScreen('menu')
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
