/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Open Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      borderRadius: {
        hpanel: '2px',
        control: '3px',
        popover: '4px',
        modal: '5px'
      },
      colors: {
        brand: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          soft: 'var(--color-primary-soft)',
          border: 'var(--color-primary-border)'
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          orange: 'var(--color-accent-orange)'
        },
        chrome: {
          DEFAULT: 'var(--color-chrome)',
          elevated: 'var(--color-chrome-elevated)',
          border: 'var(--color-chrome-border)'
        },
        canvas: {
          DEFAULT: 'var(--color-canvas)',
          subtle: 'var(--color-canvas-subtle)'
        },
        surface: 'var(--color-surface)',
        edge: {
          DEFAULT: 'var(--color-border)',
          strong: 'var(--color-border-strong)'
        },
        ink: {
          DEFAULT: 'var(--color-ink)',
          secondary: 'var(--color-ink-secondary)',
          muted: 'var(--color-ink-muted)'
        },
        status: {
          active: 'var(--color-status-active)',
          'active-bg': 'var(--color-status-active-bg)',
          info: 'var(--color-status-info)',
          'info-bg': 'var(--color-status-info-bg)',
          pending: 'var(--color-status-pending)',
          'pending-bg': 'var(--color-status-pending-bg)',
          danger: 'var(--color-status-danger)',
          'danger-bg': 'var(--color-status-danger-bg)'
        },
        tier: {
          gold: 'var(--color-tier-gold)',
          'gold-bg': 'var(--color-tier-gold-bg)',
          silver: 'var(--color-tier-silver)',
          'silver-bg': 'var(--color-tier-silver-bg)',
          bronze: 'var(--color-tier-bronze)',
          'bronze-bg': 'var(--color-tier-bronze-bg)'
        }
      }
    }
  },
  plugins: []
};
