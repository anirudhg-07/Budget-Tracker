import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
  // three.js is large, but it loads separately and never blocks the page.
  build: { chunkSizeWarningLimit: 1100 },
})
