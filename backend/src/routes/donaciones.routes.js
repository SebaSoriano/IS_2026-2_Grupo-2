import { Router } from 'express';
import * as c from '../controllers/donaciones.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createDonacionPresencialSchema,
  createDonacionWebSchema,
  filtrosDonacionSchema,
  updateDonacionSchema,
  agendarDonacionSchema,
  confirmarDonacionSchema,
} from '../schemas/donaciones.schema.js';
import { idParamSchema } from '../schemas/idParam.schema.js';
import { requireAuth, requireRol } from '../middlewares/auth.middleware.js';
import { recibirComprobante } from '../middlewares/upload.middleware.js';
import { ROLES } from '../config/roles.js';

const router = Router();
const id = validate(idParamSchema, 'params');

// formulario de donacion web (no pide autenticacion)
router.post('/web', recibirComprobante, validate(createDonacionWebSchema), c.createDonacionWeb);

// pide autenticacion para las demas rutas
router.use(requireAuth);

router.get('/', validate(filtrosDonacionSchema, 'query'), c.getDonaciones);
router.get('/estadisticas', c.getEstadisticas);
router.get('/:id', id, c.getDonacionById);
router.get('/:id/comprobante', id, c.getComprobante);
router.get('/:id/comprobante-confirmacion', id, c.getComprobanteConfirmacion);

router.post('/', recibirComprobante, validate(createDonacionPresencialSchema), c.createDonacionPresencial);

router.patch('/:id/agendar', id, validate(agendarDonacionSchema), c.agendarDonacion);
router.patch('/:id/confirmar', id, recibirComprobante, validate(confirmarDonacionSchema), c.confirmarDonacion);
router.patch('/:id/rechazar', id, c.rechazarDonacion);
router.patch('/:id', requireRol(ROLES.ADMIN), id, validate(updateDonacionSchema), c.updateDonacion);

router.delete('/:id', requireRol(ROLES.ADMIN), id, c.deleteDonacion);

export default router;