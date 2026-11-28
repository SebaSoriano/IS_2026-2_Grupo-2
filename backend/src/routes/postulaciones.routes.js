import { Router } from 'express';
import {
  createPostulacion,
  getPostulaciones,
  getCv,
  agendarEntrevista,
  aceptarPostulacion,
  rechazarPostulacion,
} from '../controllers/postulaciones.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { recibirCv } from '../middlewares/upload.middleware.js';
import { requireAuth, requireRol } from '../middlewares/auth.middleware.js';
import { idParamSchema } from '../schemas/idParam.schema.js';
import { postulacionSchema, entrevistaSchema } from '../schemas/postulaciones.schema.js';
import { ROLES } from '../config/roles.js';

const router = Router();
const id = validate(idParamSchema, 'params');

// ---------- Pública: el formulario "Sé voluntario" de la página principal ----------
// recibirCv va ANTES de validate: multer es el que lee el formulario y llena req.body y req.file
router.post('/', recibirCv, validate(postulacionSchema, 'body'), createPostulacion);

// ---------- Desde aquí hacia abajo: solo el Admin con sesión ----------
router.use(requireAuth, requireRol(ROLES.ADMIN));

router.get('/', getPostulaciones);
router.get('/:id/cv', id, getCv);
router.patch('/:id/entrevista', id, validate(entrevistaSchema, 'body'), agendarEntrevista);
router.patch('/:id/aceptar', id, aceptarPostulacion);
router.patch('/:id/rechazar', id, rechazarPostulacion);

export default router;