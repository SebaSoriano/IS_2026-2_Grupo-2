import { Router } from 'express';
import { createMarca, getMarcas } from '../controllers/marcas.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createMarcaSchema } from '../schemas/marcas.schema.js';

const router = Router();

router.get('/', getMarcas);
router.post('/', validate(createMarcaSchema, 'body'), createMarca);

export default router;
