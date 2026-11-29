import express from 'express'
import cookieParser from 'cookie-parser'
import indexRouter from './routes/index.routes.js'
import { errorHandler } from './middlewares/error.middleware.js'
import { CARPETA_FOTOS_ANIMALES } from './config/uploads.js'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startExpirationNotifications } from './services/insumo-expiration-notifier.service.js'

const app = express()

// En desarrollo las peticiones llegan a traves del proxy de Vite, que corre en esta misma maquina,
// y el backend ve siempre 127.0.0.1. Vite anota la IP real del navegador en el header X-Forwarded-For.
// 'loopback' = solo se le cree ese header a quien se conecta desde esta maquina (Vite);
// si alguien llega directo desde otro computador con un header falso, se ignora y req.ip es su IP real.
// En produccion Express entrega el frontend sin proxy, asi que req.ip ya es la IP del navegador.
app.set('trust proxy', 'loopback')

app.use(express.json())
app.use(cookieParser())
// Todas las rutas de la API quedan bajo /api
app.use('/api', indexRouter)

app.use('/uploads/animales', express.static(CARPETA_FOTOS_ANIMALES))
// En produccion el frontend lo entrega este mismo servidor:
// asi la pagina y la API comparten dominio y puerto.
const CARPETA_FRONTEND = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'frontend', 'dist')
if (fs.existsSync(path.join(CARPETA_FRONTEND, 'index.html'))) {
  app.use(express.static(CARPETA_FRONTEND))
  // cualquier otra ruta la resuelve React Router en el navegador
  app.get('/{*ruta}', (req, res) => res.sendFile(path.join(CARPETA_FRONTEND, 'index.html')))
}
// Cualquier ruta que no exista responde JSON en vez del HTML por defecto de Express
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }))

// Esto siempre al final,
// para que capture cualquier error que haya ocurrido en los controllers o middlewares previos
app.use(errorHandler)

startExpirationNotifications()

export default app

