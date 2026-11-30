import { z } from 'zod';
import { MAX_ID } from './idParam.schema.js';

// Recibe fecha y hora, ej: "2026-11-20T15:30" (VisitaForm junta la fecha y la hora así) y la entrega convertida a Date. Debe ser en el futuro.
// y la entrega convertida a Date. Debe ser en el futuro.
const fechaHoraFutura = z.string()
    .refine((valor) => !Number.isNaN(Date.parse(valor)), { message: 'Debe ser una fecha y hora válidas', abort: true })
    .refine((valor) => new Date(valor) > new Date(), 'La visita debe ser en el futuro')
    .transform((valor) => new Date(valor));

// Datos de una persona adoptante (las columnas de la tabla "adoptante")
const adoptanteSchema = z.object({
    nombre_adoptante: z.string().trim().min(2, 'Debe tener al menos 2 caracteres').max(100, 'Debe tener como máximo 100 caracteres'),
    direccion: z.string().trim().min(5, 'Debe tener al menos 5 caracteres').max(200, 'Debe tener como máximo 200 caracteres'),
    telefono: z.string().trim().regex(/^\+?\d{8,15}$/, 'Debe tener entre 8 y 15 dígitos (puede empezar con +)'),
    correo: z.string().trim().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Debe ser un correo válido'),
    tipo_vivienda: z.enum(['casa', 'departamento'], 'Debe elegir casa o departamento'),
    observaciones_adoptante: z.string().trim().max(500, 'Debe tener como máximo 500 caracteres').optional(),
});

// Llega como multipart/form-data (por el PDF): ahí TODO viaja como texto,
// por eso z.coerce.number() convierte "5" en 5
export const solicitudAdopcionSchema = adoptanteSchema.extend({
    id_animal: z.coerce.number().int().positive('Debe elegir un animal').max(MAX_ID, 'El id no es válido'),
});

// POST /api/adopciones/solicitudes/manual (intranet)
// Adoptante + animal OPCIONAL: si no viene, solo se registra la persona
export const ingresoManualSchema = adoptanteSchema.extend({
    id_animal: z.coerce.number().int().positive('Debe elegir un animal').max(MAX_ID, 'El id no es válido').optional(),
});

// PUT /api/adopciones/adoptantes/:id (solo Admin)
// Los mismos campos del adoptante, todos opcionales, pero debe venir al menos uno
export const actualizarAdoptanteSchema = adoptanteSchema
    .partial()
    .refine((datos) => Object.keys(datos).length > 0, 'Debe enviar al menos un campo para modificar');
    
// POST /api/adopciones/solicitudes/existente
// Un adoptante que ya está registrado + un animal disponible
export const solicitudExistenteSchema = z.object({
    id_adoptante: z.coerce.number().int().positive('Debe elegir un adoptante').max(MAX_ID, 'El id no es válido'),
    id_animal: z.coerce.number().int().positive('Debe elegir un animal').max(MAX_ID, 'El id no es válido'),
});

// PATCH /api/adopciones/solicitudes/:id/visita
export const visitaSchema = z.object({
    fecha_visita: fechaHoraFutura,
});