export function starSeed(starId: string): number {
  let hash = 2166136261
  for (let i = 0; i < starId.length; i += 1) hash = Math.imul(hash ^ starId.charCodeAt(i), 16777619)
  return hash >>> 0 || 7
}
