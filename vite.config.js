import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Site lives at https://<user>.github.io/shop/
export default defineConfig({
  base: '/shop/',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: { outDir: 'dist', sourcemap: false },
})
