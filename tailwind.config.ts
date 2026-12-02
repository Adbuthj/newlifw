import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f7f5',
          100: '#e6ece7',
          200: '#cedad0',
          300: '#a9bfa9',
          400: '#7f9d81',
          500: '#5b7c5e',
          600: '#456148',
          700: '#374e3a',
          800: '#2d3f30',
          900: '#263428',
        },
        warm: {
          50: '#fcfaf7',
          100: '#f7f1e8',
          200: '#ede1ce',
          300: '#dfc8a7',
          400: '#cca879',
          500: '#ba8c54',
          600: '#a57542',
          700: '#895d36',
          800: '#6f4c30',
          900: '#5b3f2a',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-merriweather)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
