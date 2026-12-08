import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// Dans Docker : http://backend:3000 (docker-compose); hors Docker : le backend local
const backend = process.env.BACKEND_URL ?? 'http://localhost:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    // Nom de domaine public derrière le proxy (Vite refuse les autres hôtes que localhost)
    allowedHosts: process.env.HOTE_PUBLIC ? [process.env.HOTE_PUBLIC] : [],
    // Le navigateur ne parle qu'au frontend : /api et /socket.io sont redirigés vers le backend
    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
        rewrite: (chemin) => chemin.replace(/^\/api/, ''),
      },
      '/socket.io': { target: backend, ws: true },
    },
    watch: {
      usePolling: true,
      interval: 500,
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.js',
    },
})
