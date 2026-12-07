/** @type {import('tailwindcss').Config} */
import colors from 'tailwindcss/colors'

export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Filament natively switches themes using the 'class' strategy
  theme: {
    extend: {
      colors: {
        // Filament's standard color naming schema
        // as the admin panel (Filament's defaults): danger red, success green, warning amber, info blue
        danger: colors.red,
        primary: { // Filament Color::Fuchsia (matches admin panel)
          50: 'oklch(0.977 0.017 320.058 / <alpha-value>)',
          100: 'oklch(0.952 0.037 318.852 / <alpha-value>)',
          200: 'oklch(0.903 0.076 319.62 / <alpha-value>)',
          300: 'oklch(0.833 0.145 321.434 / <alpha-value>)',
          400: 'oklch(0.74 0.238 322.16 / <alpha-value>)',
          500: 'oklch(0.667 0.295 322.15 / <alpha-value>)',
          600: 'oklch(0.591 0.293 322.896 / <alpha-value>)',
          700: 'oklch(0.518 0.253 323.949 / <alpha-value>)',
          800: 'oklch(0.452 0.211 324.591 / <alpha-value>)',
          900: 'oklch(0.401 0.17 325.612 / <alpha-value>)',
          950: 'oklch(0.293 0.136 325.661 / <alpha-value>)'
        },
        success: colors.green,
        warning: colors.amber,
        info: colors.blue,
        gray: colors.slate, // Filament v4/v5 moved from 'gray' to the crisper 'slate'
      },
      fontFamily: {
        // Filament leans into native, highly readable sans-serif system stacks
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'Noto Sans', 'sans-serif'],
      },
      boxShadow: {
        // Filament's signature card and section borders use an incredibly subtle, sharp double shadow
        'filament': '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)',
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'), // Essential for replicating Filament's beautiful form input architectures
  ],
}