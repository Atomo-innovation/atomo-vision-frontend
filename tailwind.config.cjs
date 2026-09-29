/** @type {import('tailwindcss').Config} */
const defaultTheme = require('tailwindcss/defaultTheme');

module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['class'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: {
        '2xl': '1440px',
      },
    },
    extend: {
      fontFamily: {
        display: ['Poppins', ...defaultTheme.fontFamily.sans],
        heading: ['Poppins', ...defaultTheme.fontFamily.sans],
        sans: ['Inter', ...defaultTheme.fontFamily.sans],
        mono: ['JetBrains Mono', ...defaultTheme.fontFamily.mono],
      },
      colors: {
        grafana: {
          blue: '#1b55f5',
          'blue-hover': '#1545c9',
          orange: '#ff671d',
          'orange-hover': '#e85610',
          canvas: '#f1f5f9',
          surface: '#ffffff',
          subtle: '#f8fafc',
          border: '#e2e8f0',
          muted: '#64748b',
          text: '#0f172a',
        },
        brand: {
          blue: '#1b55f5',
          'blue-hover': '#1545c9',
          orange: '#ff671d',
          'orange-hover': '#e85610',
          cyan: '#06b6d4',
          emerald: '#10b981',
          crimson: '#ef4444',
          canvas: '#f1f5f9',
          surface: '#ffffff',
          dark: '#080c14',
          'dark-card': '#111724',
          'dark-elevated': '#182030',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        ptz: {
          DEFAULT: 'hsl(var(--ptz))',
          foreground: 'hsl(var(--ptz-foreground))',
        },
        telemetry: 'hsl(var(--telemetry-cyan))',
        live: 'hsl(var(--live-emerald))',
        alert: 'hsl(var(--alert-crimson))',
        warning: 'hsl(var(--warning-amber))',
      },
      borderRadius: {
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
        elevated:
          '0 4px 12px -2px rgba(15, 23, 42, 0.06), 0 2px 4px -2px rgba(15, 23, 42, 0.04)',
        'rim-light':
          'inset 0 1px 0 0 rgba(255, 255, 255, 0.9), 0 1px 2px rgba(15, 23, 42, 0.04)',
        'rim-dark':
          'inset 0 1px 0 0 rgba(255, 255, 255, 0.09), inset 0 0 0 1px rgba(255, 255, 255, 0.04)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        smooth: 'cubic-bezier(0.25, 1, 0.5, 1)',
        exit: 'cubic-bezier(0.5, 0, 0.75, 0)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        // Coss UI toast deduplication replay animations
        'toast-success-odd': {
          '0%': { scale: '1' },
          '30%': { scale: '1.025' },
          '60%': { scale: '0.99' },
          '100%': { scale: '1' },
        },
        'toast-success-even': {
          '0%': { scale: '1' },
          '30%': { scale: '1.025' },
          '60%': { scale: '0.99' },
          '100%': { scale: '1' },
        },
        'toast-error-odd': {
          '0%': { translate: '0 0' },
          '25%': { translate: '-3px 0' },
          '50%': { translate: '3px 0' },
          '75%': { translate: '-3px 0' },
          '100%': { translate: '0 0' },
        },
        'toast-error-even': {
          '0%': { translate: '0 0' },
          '25%': { translate: '-3px 0' },
          '50%': { translate: '3px 0' },
          '75%': { translate: '-3px 0' },
          '100%': { translate: '0 0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'toast-success-odd':
          'toast-success-odd 0.32s cubic-bezier(0.5, 1, 0.89, 1)',
        'toast-success-even':
          'toast-success-even 0.32s cubic-bezier(0.5, 1, 0.89, 1)',
        'toast-error-odd':
          'toast-error-odd 0.28s cubic-bezier(0.5, 1, 0.89, 1)',
        'toast-error-even':
          'toast-error-even 0.28s cubic-bezier(0.5, 1, 0.89, 1)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
