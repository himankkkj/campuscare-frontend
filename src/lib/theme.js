// Light / dark / system theme. index.html applies the saved choice before first paint
// (no flash); these helpers read and change it at runtime.

export function readTheme() {
  try {
    return localStorage.getItem('theme') ?? 'system'
  } catch {
    return 'system' // storage blocked (private mode): fall back to the device setting
  }
}

export function applyTheme(theme) {
  try {
    if (theme === 'system') localStorage.removeItem('theme')
    else localStorage.setItem('theme', theme)
  } catch {
    // storage blocked: still switch for this visit
  }
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
