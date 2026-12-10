import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // In development, /api calls go to the Express backend (no CORS setup needed locally).
  server: { proxy: { '/api': 'http://localhost:5000' } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    coverage: {
      include: ['src/**'],
      // coss ui kit, its hooks, tests and one-line wiring files are not ours to cover
      exclude: ['src/components/ui/**', 'src/hooks/**', 'src/lib/composer-*', 'src/**/*.test.*', 'src/test/**', 'src/main.jsx'],
      reporter: ['text-summary', 'text'],
    },
  },
})
