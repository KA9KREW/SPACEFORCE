import { FACTION_BY_ID, FACTIONS, type FactionId } from '../data'
import { applyDraftAction, availableDraftFactions, type BlitzDraft, type DraftAction } from '../sim'

type Props = {
  draft: BlitzDraft
  slot: 0 | 1
  hotseat: boolean
  onDraft: (draft: BlitzDraft) => void
  onCancel: () => void
}

function nextStep(draft: BlitzDraft): DraftAction | null {
  const n = draft.actions.length
  if (n === 0) return { slot: 0, kind: 'ban', factionId: 'terran' }
  if (n === 1) return { slot: 1, kind: 'ban', factionId: 'terran' }
  if (n === 2) return { slot: 0, kind: 'pick', factionId: 'terran' }
  if (n === 3) return { slot: 1, kind: 'pick', factionId: 'terran' }
  return null
}

export function DraftScreen({ draft, slot, hotseat, onDraft, onCancel }: Props) {
  const step = nextStep(draft)
  const acting = step?.slot ?? slot
  const canAct = hotseat || acting === slot
  const pool = availableDraftFactions(draft)

  const choose = (factionId: FactionId) => {
    if (!step || !canAct) return
    onDraft(applyDraftAction(draft, { slot: step.slot, kind: step.kind, factionId }))
  }

  return (
    <div className="menu">
      <div className="setup pvp-hub">
        <h2>Faction Draft / Ban</h2>
        <p className="muted">
          {step ? `Player ${acting + 1} ${step.kind}s a faction.` : 'Draft complete.'} Bans: {draft.bans.map((id) => FACTION_BY_ID[id].shortName).join(', ') || 'none'}
        </p>
        <div className="faction-grid">
          {FACTIONS.map((f) => {
            const banned = draft.bans.includes(f.id)
            const picked = draft.picks.includes(f.id)
            return (
              <button
                key={f.id}
                className={`faction ${picked ? 'active' : ''}`}
                disabled={banned || picked || !canAct || !pool.includes(f.id)}
                onClick={() => choose(f.id)}
              >
                <div><span className="swatch" style={{ background: f.color }} />{f.name}</div>
                <div className="muted">{banned ? 'Banned' : picked ? 'Picked' : f.archetype}</div>
              </button>
            )
          })}
        </div>
        <div className="row">
          <button className="btn" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  )
}
