import type { CSSProperties } from 'react'
import type { DiploMood } from './portraits'

type Props = {
  src: string
  alt: string
  accent?: string
  mood?: DiploMood
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

export function PortraitFrame({ src, alt, accent, mood, size = 'md', className = '' }: Props) {
  const style = accent ? ({ '--portrait-accent': accent } as CSSProperties) : undefined
  return (
    <span className={`portrait-frame size-${size} ${mood ? `mood-${mood}` : ''} ${className}`.trim()} style={style}>
      <img src={src} alt={alt} draggable={false} />
    </span>
  )
}
