import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Match the static-build setup used by web.pakistani-law.
export default defineConfig({
  // base: 'https://legalworld.blr1.digitaloceanspaces.com/legalworld/static/',
  server: {
    host: true,
    port: 8000,
  },
  plugins: [react()],
})
