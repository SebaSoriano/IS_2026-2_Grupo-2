import { Router } from 'express';
import insumosRouter from './insumos.routes.js';
import animalesRoutes from './animales.routes.js';
import turnosRoutes from './turnos.routes.js';
import horariosRoutes from './horarios.routes.js';
import asistenciasRoutes from './asistencias.routes.js';
import adopcionesRoutes from './adopciones.routes.js';
import donacionesRoutes from './donaciones.routes.js';
import cuentasTransfRoutes from './cuentasTransf.routes.js';
import historialRoutes from './historial.routes.js';
import procedimientosRoutes from './procedimientos.routes.js';
import marcasRoutes from './marcas.routes.js';
import usuariosRoutes from './usuario.routes.js';
import animalesPublicosRoutes from './animalesPublicos.routes.js';
import postulacionesRoutes from './postulaciones.routes.js';
import authRoutes from './authRoutes.js';
import { requireAuth, requireEdicion } from '../middlewares/auth.middleware.js';

const router = Router();

// ---------- Rutas públicas (no piden sesión) ----------

// Para comprobar rápido que el servidor responde
router.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// login, logout y me; cada ruta de auth decide adentro si pide sesión
router.use('/auth', authRoutes);

// donaciones tiene una ruta pública (POST /web, la usa la página pública),
// por eso la protección se pone dentro de donaciones.routes.js y no aquí
router.use('/donaciones', donacionesRoutes);

// adopciones también tiene rutas públicas (ver el animal y enviar una solicitud),
// por eso la protección se pone dentro de adopciones.routes.js y no aquí
router.use('/adopciones', adopcionesRoutes);

// Catálogo público de animales; este router se monta sin conSesion.
router.use('/animalesPublicos', animalesPublicosRoutes);

// postulaciones: enviar una es pública (formulario "Sé voluntario");
// todo lo demás es solo del Admin, y eso se revisa dentro de postulaciones.routes.js
router.use('/postulaciones', postulacionesRoutes);

// ---------- Rutas de la intranet (piden sesión) ----------
// Cada sección pasa por dos middlewares, en este orden:
// 1. requireAuth: si no hay una cookie con un token válido responde 401 (no autenticado)
// 2. requireEdicion: deja leer (GET) y agregar (POST) a todos los roles,
//    pero modificar y eliminar (PUT, PATCH y DELETE) solo a Admin y Veterinaria;
//    si el Voluntario intenta modificar o eliminar, le responde 403 (prohibido)
// Express acepta un arreglo de middlewares, así no se repiten los dos en cada línea.
const conSesion = [requireAuth, requireEdicion];

router.use('/insumos', conSesion, insumosRouter);
router.use('/animales', conSesion, animalesRoutes);
// en turnos el Voluntario también puede editar y borrar, pero solo sus propios turnos,
// por eso aquí va solo requireAuth y los permisos se revisan en turnos.routes.js y en turno.service.js
router.use('/turnos', requireAuth, turnosRoutes);
router.use('/horarios', conSesion, horariosRoutes);
router.use('/asistencias', conSesion, asistenciasRoutes);
router.use('/historial', conSesion, historialRoutes);
// catálogo de procedimientos médicos que sugiere el formulario del historial
router.use('/procedimientos', conSesion, procedimientosRoutes);
// catálogo de marcas que sugiere el formulario de inventario
router.use('/marcas', conSesion, marcasRoutes);
// en usuarios, además, modificar y eliminar es solo del Admin (ver usuario.routes.js)
router.use('/usuarios', conSesion, usuariosRoutes);
router.use('/cuentas-transferencia', cuentasTransfRoutes);
export default router;