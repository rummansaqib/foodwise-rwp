import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// The app is 100% frontend (no server), so this config is minimal.
// VITE_BASE_PATH lets the same build be hosted under a sub-path, e.g. GitHub Pages:
//   VITE_BASE_PATH=/foodwise-rwp/ npm run build
// It defaults to '/' for local development.
export default defineConfig({
    plugins: [react()],
    base: process.env.VITE_BASE_PATH || '/',
    test: { include: ['tests/**/*.test.ts'] }, // unit tests of the AI code (npm test)
});
