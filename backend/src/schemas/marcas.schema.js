import { z } from 'zod';

export const createMarcaSchema = z
  .object({
    nombre: z
      .string({ error: 'El nombre es obligatorio' })
      .trim()
      .min(1, 'El nombre es obligatorio')
      .max(100, 'Debe tener como máximo 100 caracteres'),
  })
  .strict();
