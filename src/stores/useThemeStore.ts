import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'black' | 'eyecare'

interface ThemeState {
  theme: Theme
  setTheme: (theme: Theme) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: 'dark',
      setTheme: (theme) => {
        set({ theme })
        applyTheme(theme)
      },
    }),
    { name: 'storycode-theme' }
  )
)

// 应用主题到 document
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.setAttribute('data-theme', theme)

  const configs: Record<Theme, Record<string, string>> = {
    dark: {
      '--bg-primary': '#0A0A0B',
      '--bg-secondary': '#111113',
      '--bg-tertiary': '#1A1A1D',
      '--text-primary': '#FAFAFA',
      '--text-secondary': '#A1A1AA',
      '--text-tertiary': '#71717A',
      '--text-disabled': '#52525B',
    },
    black: {
      '--bg-primary': '#000000',
      '--bg-secondary': '#050505',
      '--bg-tertiary': '#0A0A0A',
      '--text-primary': '#E5E5E5',
      '--text-secondary': '#999999',
      '--text-tertiary': '#666666',
      '--text-disabled': '#444444',
    },
    eyecare: {
      '--bg-primary': '#1a2b1f',
      '--bg-secondary': '#1f3325',
      '--bg-tertiary': '#243a2b',
      '--text-primary': '#d4c9a8',
      '--text-secondary': '#b8ae8e',
      '--text-tertiary': '#8b8568',
      '--text-disabled': '#5c5745',
    },
  }

  const config = configs[theme]
  for (const [key, value] of Object.entries(config)) {
    root.style.setProperty(key, value)
  }

  // 极黑模式下移除毛玻璃效果
  if (theme === 'black') {
    root.style.setProperty('--glass-bg', 'rgba(8,8,8,0.95)')
    root.style.setProperty('--glass-border', 'rgba(255,255,255,0.04)')
    root.style.setProperty('--glass-blur', '0px')
  } else if (theme === 'eyecare') {
    root.style.setProperty('--glass-bg', 'rgba(30,50,35,0.85)')
    root.style.setProperty('--glass-border', 'rgba(180,160,120,0.08)')
    root.style.setProperty('--glass-blur', '12px')
  } else {
    root.style.setProperty('--glass-bg', 'rgba(18,18,20,0.75)')
    root.style.setProperty('--glass-border', 'rgba(255,255,255,0.06)')
    root.style.setProperty('--glass-blur', '24px')
  }
}

// 初始化主题
export function initTheme() {
  const theme = useThemeStore.getState().theme
  applyTheme(theme)
}
