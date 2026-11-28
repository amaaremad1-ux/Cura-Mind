import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_API_PROXY_TARGET

  return {
    plugins: [react(), tailwindcss()],
    // Research data (raw/processed datasets and model artifacts) can be large
    // and is written by external Python jobs. Watching it can lock files on
    // Windows and crash the dev server, so it is excluded from the watcher.
    server: {
      watch: {
        ignored: ['**/research/**'],
      },
      proxy: proxyTarget
        ? {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
            },
          }
        : undefined,
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.js'],
      include: ['src/**/*.test.{js,jsx}'],
      exclude: ['e2e/**', 'node_modules/**'],
    },
  }
})
