import { useEffect, useState } from 'react'
import { isMuted, isMusicMuted, playSfx, setMuted, setMusicMuted, unlockAudio } from './audio/sfx'
import {
  SAVE_KEY,
  applyCommand,
  createGame,
  deserializeGame,
  dismissCombat,
  serializeGame,
  type Command,
  type GameState,
  type NewGameOptions,
} from './sim'
import { AssaultHUD } from './ui/AssaultHUD'
import { CombatCanvas } from './ui/CombatCanvas'
import { CombatHUD } from './ui/CombatHUD'
import { DiplomacyModal } from './ui/DiplomacyModal'
import { EspionageModal } from './ui/EspionageModal'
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
import { RotateBanner } from './ui/RotateBanner'
import { SaveLoad } from './ui/SaveLoad'
import { ShipDesigner } from './ui/ShipDesigner'
import { TechModal } from './ui/TechModal'
import './styles.css'

type Screen = 'menu' | 'setup' | 'game'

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
  const [screen, setScreen] = useState<Screen>('menu')
  const [game, setGame] = useState<GameState | null>(null)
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
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [hasSave, setHasSave] = useState(() => Boolean(localStorage.getItem(SAVE_KEY)))
  const [sfxMuted, setSfxMutedState] = useState(false)
  const [musicMuted, setMusicMutedState] = useState(false)
  const [combatMode, setCombatMode] = useState<'move' | 'fire'>('move')
  const [bombardPulse, setBombardPulse] = useState(0)
  const [invadePulse, setInvadePulse] = useState(0)

  const closePanels = () => {
    setActivePanel(null)
    setGuide(false)
    setSaveOpen(false)
  }

  const openPanel = (panel: ActivePanel) => {
    setGuide(false)
    setSaveOpen(false)
    setActivePanel(panel)
  }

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
    if (command.type === 'assaultInvade' || command.type === 'combatInvade') playSfx('missile')
    if (command.type === 'newsChoice' || command.type === 'dismissNews') playSfx('click')
    setGame((prev) => (prev ? applyCommand(prev, command) : prev))
  }

  const start = (options: NewGameOptions) => {
    playSfx('click')
    setGame(createGame(options))
    setScreen('game')
    closePanels()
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
    setGame(loaded)
    setScreen('game')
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
  }, [game])

  useEffect(() => {
    if (game?.pendingNews) {
      playSfx('gnn')
      setActivePanel(null)
    }
  }, [game?.pendingNews?.id])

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
      if (ev.key === 'Escape') closePanels()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const galaxyState = screen === 'game' ? game : menuPreview
  const showAssault = Boolean(game?.phase === 'assault' && game.assault)
  const showCombat = Boolean(!showAssault && game?.combat && (game.phase === 'combat' || game.combat.winnerEmpireId))
  const showTactical = showCombat || showAssault

  return (
    <div className="app">
      {showTactical && game ? (
        <CombatCanvas
          game={game}
          combat={showCombat ? game.combat : null}
          assault={showAssault ? game.assault : null}
          bombardPulse={bombardPulse}
          invadePulse={invadePulse}
          onShip={(shipId) => {
            const combat = game.combat
            if (!combat) return
            const target = combat.ships.find((s) => s.id === shipId)
            const selected = combat.selectedShipId
            if (combatMode === 'fire' && selected && target && target.empireId !== game.playerEmpireId) {
              dispatch({ type: 'combatFire', shipId: selected, targetId: shipId })
            } else {
              dispatch({ type: 'combatSelect', shipId })
            }
          }}
          onCell={(x, y) => {
            if (combatMode === 'move' && game.combat?.selectedShipId) {
              dispatch({ type: 'combatMove', shipId: game.combat.selectedShipId, x, y })
            }
          }}
        />
      ) : (
        <GalaxyCanvas
          state={galaxyState}
          menuMode={screen !== 'game'}
          onHover={() => undefined}
          onClick={(starId) => {
            if (!game || screen !== 'game') return
            if (!starId) {
              dispatch({ type: 'selectStar', starId: null })
              closePanels()
              return
            }
            if (game.selectedFleetId) {
              dispatch({ type: 'moveFleet', fleetId: game.selectedFleetId, starId })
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
            onNew={() => setScreen('setup')}
            onContinue={load}
            onSaveLoad={() => setSaveOpen(true)}
            onGuide={() => setGuide(true)}
          />
        ) : null}
        {screen === 'setup' ? <NewGame onBack={() => setScreen('menu')} onStart={start} /> : null}
        {screen === 'game' && game && game.phase !== 'combat' && game.phase !== 'assault' ? (
          <HUD
            state={game}
            dispatch={dispatch}
            activePanel={activePanel}
            onPanel={openPanel}
            sfxMuted={sfxMuted}
            musicMuted={musicMuted}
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
          />
        ) : null}
        {screen === 'game' && game?.phase === 'assault' ? (
          <AssaultHUD
            state={game}
            dispatch={dispatch}
            onBombard={() => {
              setBombardPulse((n) => n + 1)
              dispatch({ type: 'assaultBombard' })
            }}
            onInvade={() => {
              setInvadePulse((n) => n + 1)
              dispatch({ type: 'assaultInvade' })
            }}
          />
        ) : null}
        {screen === 'game' && game && showCombat ? (
          <CombatHUD
            state={game}
            dispatch={dispatch}
            onDismiss={() => setGame(dismissCombat(game))}
            mode={combatMode}
            onMode={setCombatMode}
            onBombard={() => {
              setBombardPulse((n) => n + 1)
              dispatch({ type: 'combatBombard' })
            }}
            onInvade={() => {
              setInvadePulse((n) => n + 1)
              dispatch({ type: 'combatInvade' })
            }}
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
        {activePanel === 'planets' && game ? (
          <PlanetsModal
            state={game}
            dispatch={dispatch}
            onClose={() => setActivePanel(null)}
            onOpenSystem={() => setActivePanel('system')}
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
            onMenu={() => {
              setActivePanel(null)
              setScreen('menu')
            }}
            onClose={() => setActivePanel(null)}
          />
        ) : null}
        {screen === 'game' && game?.pendingNews && game.phase !== 'combat' && game.phase !== 'assault' ? (
          <NewsModal state={game} dispatch={dispatch} />
        ) : null}
      </div>
    </div>
  )
}
