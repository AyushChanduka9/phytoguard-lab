import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // three.js is one 577 kB file, fetched only by the two pages that draw the leaves.
  build: { chunkSizeWarningLimit: 600 },
})
