import { z } from 'zod';
import { rut } from './usuario.schema.js';

// "AAAA-MM-DD" que no sea futura; se entrega convertida a Date
const fechaPasada = z.string()
  .refine((valor) => !Number.isNaN(Date.parse(valor)), { message: 'Debe ser una fecha válida (AAAA-MM-DD)', abort: true })
  .refine((valor) => new Date(valor) <= new Date(), 'La fecha no puede ser futura')
  .transform((valor) => new Date(valor));

// "2026-12-01T15:30" (lo que entrega un input datetime-local); debe ser en el futuro
const fechaHoraFutura = z.string()
  .refine((valor) => !Number.isNaN(Date.parse(valor)), { message: 'Debe ser una fecha y hora válidas', abort: true })
  .refine((valor) => new Date(valor) > new Date(), 'La entrevista debe ser en el futuro')
  .transform((valor) => new Date(valor));

// POST /api/postulaciones (página pública). Llega como multipart/form-data (por el CV),
// así que todo viaja como texto. Las reglas son las mismas de createUsuarioSchema,
// para que al aceptar la postulación el usuario se pueda crear sin errores.
export const postulacionSchema = z.object({
  rut_postulante:    rut,
  nombre_postulante: z.string().trim().min(2, 'Debe tener al menos 2 caracteres').max(100, 'Debe tener como máximo 100 caracteres'),
  correo:            z.string().trim().max(100, 'Debe tener como máximo 100 caracteres').regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Debe ser un correo válido'),
  telefono:          z.string().trim().regex(/^\+?\d{8,14}$/, 'Debe tener entre 8 y 14 dígitos (puede empezar con +)'),
  fecha_nacimiento:  fechaPasada,
  cargo:             z.enum(['voluntario', 'veterinario'], 'Debe elegir voluntario o veterinario'),
  motivacion:        z.string().trim().max(500, 'Debe tener como máximo 500 caracteres').optional(),
});

// PATCH /api/postulaciones/:id/entrevista
export const entrevistaSchema = z.object({
  fecha_entrevista: fechaHoraFutura,
});