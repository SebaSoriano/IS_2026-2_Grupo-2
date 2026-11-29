import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// a donde se reenvian /api y /uploads: en local el backend corre en el 3000,
// en el servidor se arranca con BACKEND_URL=http://localhost:80 (el backend corre en el puerto 80)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3000'

// https://vite.dev/config/
// el proxy sirve para "npm run dev" y tambien para "npm run preview" (produccion):
// vite preview usa este mismo proxy si no se le configura uno propio
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: BACKEND_URL,
        changeOrigin: true,
        // agrega el header X-Forwarded-For con la IP real del navegador,
        // el backend la usa para el boton "Llegué" (ver 'trust proxy' en backend/src/app.js)
        xfwd: true,
      },
      // Las fotos subidas las entrega el backend
      '/uploads': {
        target: BACKEND_URL,
        changeOrigin: true,
      },
    },
  },
})