import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Build only: the dev server needs a websocket and inline scripts.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: "default-src 'self'; connect-src 'none'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'",
    },
  }],
}

export default defineConfig({
  base: './', // works under any GitHub Pages sub-path
  plugins: [react(), tailwindcss(), csp],
  build: { chunkSizeWarningLimit: 3000 }, // the worker carries the token table
  worker: { format: 'es' },
})
