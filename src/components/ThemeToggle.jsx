import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext.jsx'

export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme()
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`theme-toggle ${isDark ? 'dark' : 'light'} ${className}`}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Light mode' : 'Dark mode'}
    >
      <span className="absolute left-[9px] text-amber-300/80 pointer-events-none">
        <Sun size={13} />
      </span>
      <span className="absolute right-[9px] text-indigo-300/80 pointer-events-none">
        <Moon size={13} />
      </span>
      <span className="knob relative z-10">
        {isDark ? <Moon size={13} /> : <Sun size={13} />}
      </span>
    </button>
  )
}
