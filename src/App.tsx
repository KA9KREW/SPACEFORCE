import { useEffect, useMemo, useState } from 'react'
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
import { GalaxyCanvas } from './ui/GalaxyCanvas'
import { Guide } from './ui/Guide'
import { HUD } from './ui/HUD'
import { MainMenu } from './ui/MainMenu'
import { NewGame } from './ui/NewGame'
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
    }),
  )
  const [guide, setGuide] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [techOpen, setTechOpen] = useState(false)
  const [designOpen, setDesignOpen] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [hasSave, setHasSave] = useState(() => Boolean(localStorage.getItem(SAVE_KEY)))
  const [hover, setHover] = useState<string | null>(null)

  const dispatch = (command: Command) => {
    setGame((prev) => (prev ? applyCommand(prev, command) : prev))
  }

  const start = (options: NewGameOptions) => {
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
    ;(window as unknown as { __sf?: GameState | null }).__sf = game
  }, [game])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setGuide(false)
        setSaveOpen(false)
        setTechOpen(false)
        setDesignOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const galaxyState = screen === 'game' ? game : menuPreview
  const inCombat = Boolean(game?.phase === 'combat' && game.combat && !game.combat.winnerEmpireId) || Boolean(game?.combat?.winnerEmpireId && game.phase === 'galaxy' && game.combat.playerInvolved)
  const showCombat = Boolean(game?.combat && (game.phase === 'combat' || game.combat.winnerEmpireId))

  const hoverName = useMemo(() => {
    if (!hover || !galaxyState) return null
    return galaxyState.stars.find((s) => s.id === hover)?.name ?? null
  }, [galaxyState, hover])

  return (
    <div className="app">
      {showCombat && game?.combat ? (
        <CombatCanvas
          game={game}
          combat={game.combat}
          onShip={(shipId) => {
            const combat = game.combat
            if (!combat) return
            const target = combat.ships.find((s) => s.id === shipId)
            const selected = combat.selectedShipId
            if (selected && target && target.empireId !== game.playerEmpireId) {
              dispatch({ type: 'combatFire', shipId: selected, targetId: shipId })
            } else {
              dispatch({ type: 'combatSelect', shipId })
            }
          }}
          onCell={(x, y) => {
            if (game.combat?.selectedShipId) {
              dispatch({ type: 'combatMove', shipId: game.combat.selectedShipId, x, y })
            }
          }}
        />
      ) : (
        <GalaxyCanvas
          state={galaxyState}
          menuMode={screen !== 'game'}
          onHover={setHover}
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
          />
        ) : null}
        {screen === 'game' && game?.phase === 'assault' ? <AssaultHUD state={game} dispatch={dispatch} /> : null}
        {screen === 'game' && game && showCombat ? (
          <CombatHUD
            state={game}
            dispatch={dispatch}
            onDismiss={() => setGame(dismissCombat(game))}
          />
        ) : null}
        {hoverName && screen === 'game' ? <div className="banner">{hoverName}</div> : null}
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
      </div>
      <span style={{ display: 'none' }}>{inCombat ? 'combat' : 'galaxy'}</span>
    </div>
  )
}
