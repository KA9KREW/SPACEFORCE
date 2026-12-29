import type { ReactNode } from 'react'
import { publicUrl } from './publicUrl'

export function EventCardPortrait({
  src,
  name,
  role,
  alt,
  testId,
  speaking,
}: {
  src: string
  name: string
  role: string
  alt: string
  testId?: string
  speaking?: boolean
}) {
  return (
    <div className={`leader-portrait event-card mood-tense ${speaking ? 'speaking' : ''}`} data-testid={testId}>
      <div className="portrait-glow" />
      <div className="portrait-layer back" />
      <img className="portrait-layer face" src={publicUrl(src)} alt={alt} loading="lazy" />
      <div className="portrait-layer scan" />
      <div className="portrait-layer pulse" />
      <div className="portrait-caption">
        <b>{name}</b>
        <span>{role}</span>
      </div>
    </div>
  )
}

export function EventCardModal({
  testId,
  title,
  portraitSrc,
  portraitName,
  portraitRole,
  portraitAlt,
  portraitTestId,
  eyebrow,
  onOk,
  hideOk,
  children,
}: {
  testId: string
  title: string
  portraitSrc: string
  portraitName: string
  portraitRole: string
  portraitAlt: string
  portraitTestId?: string
  eyebrow?: string
  onOk?: () => void
  hideOk?: boolean
  children: ReactNode
}) {
  return (
    <div className="modal-back" data-testid={testId}>
      <div className="modal wide event-card-modal" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>{title}</h2>
          {!hideOk && onOk ? (
            <button className="btn" onClick={onOk}>
              OK
            </button>
          ) : null}
        </header>
        <div className="event-card-body">
          <EventCardPortrait
            src={portraitSrc}
            name={portraitName}
            role={portraitRole}
            alt={portraitAlt}
            testId={portraitTestId}
          />
          <div className="event-card-copy">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
