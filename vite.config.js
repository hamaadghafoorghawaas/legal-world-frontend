import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Match the static-build setup used by web.pakistani-law.
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 8001,
  },
  plugins: [react()],
})
