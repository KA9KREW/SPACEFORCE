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
import { Guide } from './ui/Guide'
import { HUD } from './ui/HUD'
import { InstallPrompt } from './ui/InstallPrompt'
import { LeadersModal } from './ui/LeadersModal'
import { MainMenu } from './ui/MainMenu'
import { NewGame } from './ui/NewGame'
import { NewsLog } from './ui/NewsLog'
import { NewsModal } from './ui/NewsModal'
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
  const [guide, setGuide] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [techOpen, setTechOpen] = useState(false)
  const [designOpen, setDesignOpen] = useState(false)
  const [diploOpen, setDiploOpen] = useState(false)
  const [newsOpen, setNewsOpen] = useState(false)
  const [spyOpen, setSpyOpen] = useState(false)
  const [leadersOpen, setLeadersOpen] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [hasSave, setHasSave] = useState(() => Boolean(localStorage.getItem(SAVE_KEY)))
  const [sfxMuted, setSfxMutedState] = useState(false)
  const [musicMuted, setMusicMutedState] = useState(false)
  const [combatMode, setCombatMode] = useState<'move' | 'fire'>('move')
  const [bombardPulse, setBombardPulse] = useState(0)
  const [invadePulse, setInvadePulse] = useState(0)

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
    if (game?.pendingNews) playSfx('gnn')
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
      if (ev.key === 'Escape') {
        setGuide(false)
        setSaveOpen(false)
        setTechOpen(false)
        setDesignOpen(false)
        setDiploOpen(false)
        setNewsOpen(false)
        setSpyOpen(false)
        setLeadersOpen(false)
      }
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
            if (game.selectedFleetId) {
              dispatch({ type: 'moveFleet', fleetId: game.selectedFleetId, starId })
            }
            dispatch({ type: 'selectStar', starId })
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
            onMenu={() => setScreen('menu')}
            onSaveLoad={() => setSaveOpen(true)}
            onTech={() => setTechOpen(true)}
            onDesign={() => setDesignOpen(true)}
            onDiplo={() => setDiploOpen(true)}
            onNews={() => setNewsOpen(true)}
            onEspionage={() => setSpyOpen(true)}
            onLeaders={() => setLeadersOpen(true)}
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
        {techOpen && game ? <TechModal state={game} dispatch={dispatch} onClose={() => setTechOpen(false)} /> : null}
        {designOpen && game ? <ShipDesigner state={game} dispatch={dispatch} onClose={() => setDesignOpen(false)} /> : null}
        {diploOpen && game ? (
          <DiplomacyModal
            state={game}
            dispatch={dispatch}
            onClose={() => setDiploOpen(false)}
            onEspionage={() => {
              setDiploOpen(false)
              setSpyOpen(true)
            }}
          />
        ) : null}
        {spyOpen && game ? <EspionageModal state={game} dispatch={dispatch} onClose={() => setSpyOpen(false)} /> : null}
        {leadersOpen && game ? <LeadersModal state={game} dispatch={dispatch} onClose={() => setLeadersOpen(false)} /> : null}
        {newsOpen && game ? <NewsLog state={game} onClose={() => setNewsOpen(false)} /> : null}
        {screen === 'game' && game?.pendingNews && game.phase !== 'combat' && game.phase !== 'assault' ? (
          <NewsModal state={game} dispatch={dispatch} />
        ) : null}
      </div>
    </div>
  )
}
