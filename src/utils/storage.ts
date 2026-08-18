const PREFIX = 'time-garden-'

export function saveState<T>(key: string, state: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(state))
  } catch (e) {
    console.warn('Failed to save state:', e)
  }
}

export function loadState<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    console.warn('Failed to load state:', e)
    return null
  }
}

export function clearState(key: string): void {
  localStorage.removeItem(PREFIX + key)
}

export function clearAllState(): void {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(PREFIX)) keys.push(k)
  }
  keys.forEach((k) => localStorage.removeItem(k))
}
