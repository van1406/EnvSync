/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        ink: {
          950: '#05060f',
          900: '#080a18',
          850: '#0b0e20',
          800: '#101430',
        },
        accent: {
          cyan: '#22d3ee',
          blue: '#4f7cff',
          violet: '#a855f7',
          pink: '#f472b6',
        },
      },
      boxShadow: {
        glass: '0 24px 60px -20px rgba(8, 10, 30, 0.65)',
        glow: '0 0 40px -8px rgba(79, 124, 255, 0.45)',
      },
      keyframes: {
        floaty: {
          '0%,100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-120%)' },
          '100%': { transform: 'translateX(220%)' },
        },
        spinSlow: {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        floaty: 'floaty 7s ease-in-out infinite',
        shimmer: 'shimmer 3.5s ease-in-out infinite',
        spinSlow: 'spinSlow 9s linear infinite',
      },
    },
  },
  plugins: [],
}
