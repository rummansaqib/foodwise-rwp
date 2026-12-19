import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Base path is configurable via the VITE_BASE_PATH env var so this project
// can be deployed to GitHub Pages under a repository sub-path, e.g.:
//   VITE_BASE_PATH=/foodwise-rwp/ npm run build
// Defaults to '/' for local dev and root-domain hosting.
//
// In development, /api/* is proxied to the FoodWise API gateway (port 8080),
// which forwards to the FastAPI backend (port 8000). Start both with ./run.sh.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || '/',
  test: { include: ['tests/**/*.test.ts'] }, // unit tests of the AI code (npm test)
  server: {
    proxy: {
      '/api': { target: process.env.FOODWISE_GATEWAY_URL || 'http://127.0.0.1:8080', changeOrigin: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: process.env.FOODWISE_GATEWAY_URL || 'http://127.0.0.1:8080', changeOrigin: true },
    },
  },
})
