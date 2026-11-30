import { z } from 'zod';
import { contieneLetra } from '../utils/texto.js';

export const createMarcaSchema = z
  .object({
    nombre: z
      .string({ error: 'El nombre es obligatorio' })
      .trim()
      .min(1, 'El nombre es obligatorio')
      .refine(contieneLetra, 'Debe contener al menos una letra')
      .max(100, 'Debe tener como máximo 100 caracteres'),
  })
  .strict();
