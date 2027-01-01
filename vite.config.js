import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pageTags from './scripts/page-tags.js'

// Invoice links are opened at nested public URLs such as
// `/invoice/view/<token>`.  Relative asset paths make browsers request
// `/invoice/view/<token>/assets/...`, which is normally rewritten to
// `index.html` by the production host and rejected as a module script.
// Use root-relative build assets so public PDF links load the JavaScript
// bundle from `/assets/...` regardless of the current route.
export default defineConfig({
  base: '/',
  server: {
    host: true,
    port: 8001,
  },
  // iPhones and Macs that stopped at Safari 15 can still open the site.
  build: { target: ['es2020', 'safari15', 'chrome100', 'firefox100', 'edge100'] },
  plugins: [react(), pageTags()],
})
