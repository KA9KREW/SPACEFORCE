export function LockToggle({
  locked,
  onToggle,
  testId,
}: {
  locked: boolean
  onToggle: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      className={`lock ${locked ? 'on' : ''}`}
      data-testid={testId}
      data-locked={locked ? 'true' : 'false'}
      aria-pressed={locked}
      aria-label={locked ? 'Unlock slider' : 'Lock slider'}
      title={locked ? 'Locked' : 'Unlocked'}
      onClick={onToggle}
    >
      {locked ? <ClosedPadlock /> : <OpenPadlock />}
    </button>
  )
}

function OpenPadlock() {
  return (
    <svg className="lock-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" data-lock-icon="open">
      <path
        d="M8 11V8.2A4 4 0 0 1 15.6 6.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <rect x="5" y="11" width="14" height="10" rx="2.1" fill="none" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="12" cy="16" r="1.35" fill="currentColor" />
    </svg>
  )
}

function ClosedPadlock() {
  return (
    <svg className="lock-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" data-lock-icon="closed">
      <path
        d="M8 11V8a4 4 0 0 1 8 0v3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <rect x="5" y="11" width="14" height="10" rx="2.1" fill="currentColor" />
      <circle cx="12" cy="16" r="1.35" fill="#1a1204" />
    </svg>
  )
}
