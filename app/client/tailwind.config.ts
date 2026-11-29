import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}', './context/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#FFFDF7',
        ink: '#111111',
        yolk: '#FFD93D',
        punch: '#FF6B6B',
        sky: '#6BCBFF',
        mint: '#6BCB77',
        lilac: '#CDB4DB',
      },
      boxShadow: {
        brutal: '5px 5px 0 #111111',
        'brutal-sm': '3px 3px 0 #111111',
        'brutal-lg': '8px 8px 0 #111111',
      },
      borderRadius: {
        brutal: '0px',
      },
      fontFamily: {
        display: ['"Arial Black"', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        body: ['"Trebuchet MS"', 'Arial', 'sans-serif'],
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        marquee: 'marquee 22s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
