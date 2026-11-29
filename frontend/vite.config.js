import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        // agrega el header X-Forwarded-For con la IP real del navegador,
        // el backend la usa para el boton "Llegué" (ver 'trust proxy' en backend/src/app.js)
        xfwd: true,
      },
      // Las fotos subidas las entrega el backend
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})