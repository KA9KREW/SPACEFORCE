import { useState } from 'react'
import {
  OBJECTIVE_LABEL,
  PERSONALITY_LABEL,
  RACE_BY_ID,
  TECH_BY_ID,
  TECH_FIELDS,
  TREATY_LABEL,
  relationsName,
  type TechDef,
} from '../data'
import { TechDetailPanel } from './TechDetail'
import {
  empireById,
  getLink,
  playerEmpire,
  tradeCap,
  unknownTechs,
  type Command,
  type GameState,
} from '../sim'
import { LeaderPortrait } from './LeaderPortrait'

type AudienceMenu = 'main' | 'treaty' | 'trade' | 'threat' | 'tribute' | 'gift' | 'exchange'

const FIELD_NAME = Object.fromEntries(TECH_FIELDS.map((field) => [field.id, field.name])) as Record<string, string>
const TRIBUTE_AMOUNTS = [50, 100, 250] as const

function techLine(id: string): string {
  const tech = TECH_BY_ID[id]
  if (!tech) return id
  return `${tech.name} · ${FIELD_NAME[tech.field] ?? tech.field} Lv ${tech.level}`
}

function tradeAmounts(cap: number): number[] {
  if (cap < 25) return []
  const amounts = [25, 50, 100].filter((amount) => amount <= cap)
  if (cap > 100 && !amounts.includes(cap)) amounts.push(cap)
  if (cap >= 25 && cap < 100 && !amounts.includes(cap) && cap !== 25 && cap !== 50) amounts.push(cap)
  return amounts
}

export function AudiencePanel({
  state,
  dispatch,
}: {
  state: GameState
  dispatch: (command: Command) => void
}) {
  const offer = state.pendingAudience!
  const other = empireById(state, offer.fromId === state.playerId ? offer.toId : offer.fromId)!
  const player = playerEmpire(state)
  const view = getLink(state, other.id, player.id)
  const mine = getLink(state, player.id, other.id)
  const gifts = unknownTechs(player, other)
  const wants = unknownTechs(other, player)
  const cap = tradeCap(state, player.id, other.id)
  const trades = tradeAmounts(cap)
  const incoming = offer.fromId !== player.id && offer.kind !== 'greeting'
  const [menu, setMenu] = useState<AudienceMenu>('main')
  const [giveId, setGiveId] = useState(gifts[0] ?? '')
  const [takeId, setTakeId] = useState(wants[0] ?? '')
  const [inspect, setInspect] = useState<TechDef | null>(null)
  const race = RACE_BY_ID[other.raceId]
  const giveTech = TECH_BY_ID[giveId]
  const takeTech = TECH_BY_ID[takeId]
  const mood = relationsName(view.relations)
  const pip = `${(view.relations + 100) / 2}%`
  const close = () => dispatch({ type: incoming ? 'answerAudience' : 'closeAudience', accept: false })

  const napReason =
    view.treaty === 'war' ? 'You are at war. Propose a Peace Treaty first.' :
    view.treaty === 'nap' || view.treaty === 'alliance' ? 'A treaty is already in force.' :
    view.relations < 15 ? 'They will not sign while relations are below Relaxed.' : ''
  const allianceReason =
    view.treaty === 'war' ? 'You are at war. Propose a Peace Treaty first.' :
    view.treaty === 'alliance' ? 'You are already allied.' :
    view.relations < 50 ? 'Alliance needs Friendly relations (50 or better).' : ''
  const peaceReason = view.treaty === 'war' ? '' : 'You are not at war.'
  const tradeReason =
    view.treaty === 'war' ? 'Cannot trade while at war.' :
    cap < 25 ? 'Trade needs both empires to produce at least 100 BC.' : ''
  const breakTreatyWhat = view.treaty === 'alliance' ? 'alliance' : view.treaty === 'nap' ? 'nap' : view.treaty === 'peace' ? 'peace' : null

  return (
    <div
      className="modal-back"
      data-testid="audience-modal"
      onClick={close}
    >
      <div className="modal wide audience-modal audience-chamber" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2 style={{ color: other.color }}>Audience Chamber · {other.name}</h2>
          <button className="btn" onClick={close}>{incoming ? 'Reject' : 'Good Bye'}</button>
        </header>
        <div className="audience-stage">
          <aside className="diplomat-card" data-testid="diplomat-card">
            <LeaderPortrait raceId={other.raceId} name={other.leaderName} relations={view.relations} speaking hideCaption />
            <div className="diplomat-id">
              <b>{other.leaderName} · {other.name}</b>
              <span className="personality-badge">{PERSONALITY_LABEL[other.personality]} {OBJECTIVE_LABEL[other.objective]}</span>
            </div>
            <div className="diplomat-status">
              <div>Treaty: <b>{TREATY_LABEL[view.treaty]}</b></div>
              <div>Trade: <b>{mine.tradeBc > 0 ? `${mine.tradeBc} BC/yr · ${Math.round(mine.tradeProfit)}%` : 'No agreement'}</b></div>
            </div>
            <div className="relations-block">
              <div className="relations-bar audience-relations" data-testid="relations-bar">
                <i style={{ left: pip }} />
              </div>
              <div className="love-nub" style={{ marginLeft: pip }} />
              <div className="relations-mood">{mood}</div>
            </div>
          </aside>
          <div className="audience-right">
            <div className="audience-speech" data-testid="audience-speech">
              <p className="eyebrow">{other.leaderName} speaks</p>
              <p>{offer.text}</p>
            </div>
            {incoming && offer.kind === 'warning' ? (
              <div className="audience-menu">
                <button className="btn primary" onClick={() => dispatch({ type: 'answerAudience', accept: true })}>Acknowledge</button>
              </div>
            ) : incoming ? (
              <div className="audience-menu">
                <button className="btn primary" onClick={() => dispatch({ type: 'answerAudience', accept: true })}>Accept</button>
                <button className="btn" onClick={() => dispatch({ type: 'answerAudience', accept: false })}>Reject</button>
              </div>
            ) : menu === 'main' ? (
              <div className="audience-menu" data-testid="audience-menu">
                <button className="btn" onClick={() => setMenu('treaty')}>Propose Treaty</button>
                <button className="btn" onClick={() => setMenu('trade')}>Form Trade Agreement</button>
                <button className="btn" onClick={() => setMenu('threat')}>Threaten / Break Treaty</button>
                <button className="btn" onClick={() => setMenu('tribute')}>Offer Tribute</button>
                <button className="btn" onClick={() => setMenu('exchange')}>Exchange Technology</button>
                <button className="btn primary" onClick={close}>Good Bye</button>
              </div>
            ) : menu === 'treaty' ? (
              <div className="audience-menu">
                <p className="menu-kicker">Propose Treaty</p>
                <button className="btn" disabled={Boolean(napReason)} title={napReason} onClick={() => dispatch({ type: 'proposeTreaty', targetId: other.id, treaty: 'nap' })}>Non-Aggression Pact</button>
                {napReason && <p className="menu-reason">{napReason}</p>}
                <button className="btn" disabled={Boolean(allianceReason)} title={allianceReason} onClick={() => dispatch({ type: 'proposeTreaty', targetId: other.id, treaty: 'alliance' })}>Alliance</button>
                {allianceReason && <p className="menu-reason">{allianceReason}</p>}
                <button className="btn" disabled={Boolean(peaceReason)} title={peaceReason} onClick={() => dispatch({ type: 'proposeTreaty', targetId: other.id, treaty: 'peace' })}>Peace Treaty</button>
                {peaceReason && <p className="menu-reason">{peaceReason}</p>}
                <button className="btn" onClick={() => setMenu('main')}>Back</button>
              </div>
            ) : menu === 'trade' ? (
              <div className="audience-menu">
                <p className="menu-kicker">Form Trade Agreement</p>
                {tradeReason ? <p className="menu-reason">{tradeReason}</p> : trades.map((amount) => (
                  <button key={amount} className="btn" onClick={() => dispatch({ type: 'offerTrade', targetId: other.id, amount })}>
                    Trade {amount} BC/yr
                  </button>
                ))}
                <button className="btn" onClick={() => setMenu('main')}>Back</button>
              </div>
            ) : menu === 'threat' ? (
              <div className="audience-menu">
                <p className="menu-kicker">Threaten / Break Treaty</p>
                <button
                  className="btn"
                  disabled={!breakTreatyWhat}
                  title={breakTreatyWhat ? '' : 'No treaty to break.'}
                  onClick={() => breakTreatyWhat && dispatch({ type: 'breakTreaty', targetId: other.id, what: breakTreatyWhat })}
                >
                  Break Treaty
                </button>
                {!breakTreatyWhat && <p className="menu-reason">No treaty to break.</p>}
                <button
                  className="btn"
                  disabled={mine.tradeBc <= 0}
                  title={mine.tradeBc <= 0 ? 'No trade agreement.' : ''}
                  onClick={() => dispatch({ type: 'breakTreaty', targetId: other.id, what: 'trade' })}
                >
                  Break Trade
                </button>
                {mine.tradeBc <= 0 && <p className="menu-reason">No trade agreement.</p>}
                <button className="btn" onClick={() => dispatch({ type: 'demandTribute', targetId: other.id })}>Demand Tribute</button>
                <button className="btn" onClick={() => dispatch({ type: 'threaten', targetId: other.id })}>Threaten</button>
                <button className="btn" onClick={() => dispatch({ type: 'declareWar', targetId: other.id })}>Declare War</button>
                <button className="btn" onClick={() => setMenu('main')}>Back</button>
              </div>
            ) : menu === 'tribute' ? (
              <div className="audience-menu">
                <p className="menu-kicker">Offer Tribute · Reserve {Math.floor(player.treasury)} BC</p>
                {TRIBUTE_AMOUNTS.map((amount) => (
                  <button
                    key={amount}
                    className="btn"
                    disabled={player.treasury < amount}
                    title={player.treasury < amount ? `Need ${amount} BC in reserve.` : ''}
                    onClick={() => dispatch({ type: 'giveTribute', targetId: other.id, bc: amount })}
                  >
                    Offer {amount} BC
                  </button>
                ))}
                <button className="btn" disabled={gifts.length === 0} onClick={() => setMenu('gift')}>Gift Technology</button>
                {gifts.length === 0 && <p className="menu-reason">You have no technology they lack.</p>}
                <button className="btn" onClick={() => setMenu('main')}>Back</button>
              </div>
            ) : menu === 'gift' ? (
              <div className="audience-menu">
                <p className="menu-kicker">Gift Technology · Your techs they lack</p>
                {gifts.length === 0 ? (
                  <p className="menu-reason">You have no technology they lack.</p>
                ) : (
                  <div className="tech-pick-list">
                    {gifts.map((id) => (
                      <button
                        key={id}
                        className={`btn tech-pick ${giveId === id ? 'primary' : ''}`}
                        onClick={() => {
                          setGiveId(id)
                          const tech = TECH_BY_ID[id]
                          if (tech) setInspect(tech)
                        }}
                      >
                        {techLine(id)}
                      </button>
                    ))}
                  </div>
                )}
                {giveId && gifts.includes(giveId) && (
                  <button className="btn primary" onClick={() => dispatch({ type: 'giveTribute', targetId: other.id, techId: giveId })}>
                    Gift {TECH_BY_ID[giveId]?.name}
                  </button>
                )}
                <button className="btn" onClick={() => setMenu('tribute')}>Back</button>
              </div>
            ) : (
              <div className="tech-exchange" data-testid="tech-exchange">
                <p className="menu-kicker">Exchange Technology</p>
                <div className="tech-exchange-cols">
                  <section className="tech-col">
                    <h3>Request from {race.shortName}</h3>
                    <p className="muted">Their techs you lack</p>
                    {wants.length === 0 ? (
                      <p className="menu-reason">They have no technology you lack.</p>
                    ) : (
                      <div className="tech-pick-list">
                        {wants.map((id) => (
                          <button
                            key={id}
                            className={`btn tech-pick ${takeId === id ? 'primary' : ''}`}
                            onClick={() => {
                              setTakeId(id)
                              const tech = TECH_BY_ID[id]
                              if (tech) setInspect(tech)
                            }}
                          >
                            {techLine(id)}
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                  <section className="tech-col">
                    <h3>Offer in Return</h3>
                    <p className="muted">Your techs they lack</p>
                    {gifts.length === 0 ? (
                      <p className="menu-reason">You have no technology they lack.</p>
                    ) : (
                      <div className="tech-pick-list">
                        {gifts.map((id) => (
                          <button
                            key={id}
                            className={`btn tech-pick ${giveId === id ? 'primary' : ''}`}
                            onClick={() => {
                              setGiveId(id)
                              const tech = TECH_BY_ID[id]
                              if (tech) setInspect(tech)
                            }}
                          >
                            {techLine(id)}
                          </button>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
                <p className="exchange-summary" data-testid="exchange-summary">
                  {giveTech && takeTech && gifts.includes(giveId) && wants.includes(takeId)
                    ? `Offer your ${giveTech.name} (Lv ${giveTech.level}) for ${race.shortName} ${takeTech.name} (Lv ${takeTech.level})`
                    : wants.length === 0 || gifts.length === 0
                      ? 'An exchange needs a technology on both sides.'
                      : 'Select one technology from each column.'}
                </p>
                <div className="row">
                  <button
                    className="btn primary"
                    disabled={!giveTech || !takeTech || !gifts.includes(giveId) || !wants.includes(takeId)}
                    onClick={() => dispatch({ type: 'exchangeTech', targetId: other.id, giveId, takeId })}
                  >
                    Propose Exchange
                  </button>
                  <button className="btn" onClick={() => setMenu('main')}>Back</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {inspect ? <TechDetailPanel tech={inspect} onClose={() => setInspect(null)} /> : null}
    </div>
  )
}
