import express from 'express'
import cookieParser from 'cookie-parser'
import indexRouter from './routes/index.routes.js'
import { errorHandler } from './middlewares/error.middleware.js'
import { CARPETA_FOTOS_ANIMALES } from './config/uploads.js'
import { startExpirationNotifications } from './services/insumo-expiration-notifier.service.js'

const app = express()

// Las peticiones de la pagina llegan a traves del proxy de Vite (npm run dev en local, npm run preview en el servidor),
// que corre en esta misma maquina, y el backend ve siempre 127.0.0.1. Vite anota la IP real del navegador
// en el header X-Forwarded-For.
// 'loopback' = solo se le cree ese header a quien se conecta desde esta maquina (Vite);
// si alguien llega directo desde otro computador con un header falso, se ignora y req.ip es su IP real.
app.set('trust proxy', 'loopback')

app.use(express.json())
app.use(cookieParser())
// Todas las rutas de la API quedan bajo /api
app.use('/api', indexRouter)

app.use('/uploads/animales', express.static(CARPETA_FOTOS_ANIMALES))
// El backend es solo API: la pagina la entrega el frontend por separado (vite preview en el servidor)
// Cualquier ruta que no exista responde JSON en vez del HTML por defecto de Express
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }))

// Esto siempre al final,
// para que capture cualquier error que haya ocurrido en los controllers o middlewares previos
app.use(errorHandler)

startExpirationNotifications()

export default app

