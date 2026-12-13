/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          yellow: '#FFD629',
          magenta: '#D41478',
          yellowLight: '#FFF4BD',
          magentaLight: '#FCE1EF',
          ink: '#2D2D37',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Poppins', 'Hind Siliguri', 'system-ui', 'sans-serif'],
        bangla: ['"Hind Siliguri"', 'Inter', 'sans-serif'],
      },
      maxWidth: { page: '1280px' },
      boxShadow: {
        card: '0 1px 3px rgba(45,45,55,0.08)',
        lift: '0 8px 24px rgba(45,45,55,0.12)',
      },
    },
  },
  plugins: [],
}
