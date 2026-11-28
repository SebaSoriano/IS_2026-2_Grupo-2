import { z } from 'zod';
import { tipoInsumo } from './insumos.schema.js';

export const TIPOS_DONACION = ['monetaria', 'insumos'];
export const METODOS_PAGO = ['efectivo', 'transferencia'];
export const ESTADOS_DONACION = ['pendiente', 'agendada', 'confirmada', 'rechazada'];
export const ORIGENES_DONACION = ['presencial', 'web'];
import { tipoInsumo, fechaVencimiento } from './insumos.schema.js';

export const rut = z.string().trim().regex(/^\d{7,8}-[\dkK]$/, 'Debe ser un RUT con formato 12345678-9');

// Campos que comparten el registro presencial y el web
const camposDonacion = {
  tipo_donacion: z.enum(TIPOS_DONACION, { error: `Debe ser uno de: ${TIPOS_DONACION.join(', ')}` }),
  monto_donacion: z.number({ error: 'Debe ser un número' })
    .int('Debe ser un número entero')
    .positive('Debe ser mayor a 0')
    .max(100_000_000, 'El monto es demasiado alto')
    .optional(),
  metodo_pago: z.enum(METODOS_PAGO, { error: `Debe ser uno de: ${METODOS_PAGO.join(', ')}` }).optional(),
  comprobante_url: z.url('Debe ser una URL válida').max(255).optional(),
  descripcion_insumos: z.string().trim().min(1, 'No puede estar vacío').max(500).optional(),
};

// Reglas que dependen del tipo: una monetaria necesita monto y método, una de insumos necesita descripción
const reglasPorTipo = (datos, ctx) => {
  const error = (campo, message) => ctx.addIssue({ code: 'custom', path: [campo], message });

  if (datos.tipo_donacion === 'monetaria') {
    if (datos.monto_donacion === undefined) error('monto_donacion', 'El monto es obligatorio en donaciones monetarias');
    if (datos.metodo_pago === undefined) error('metodo_pago', 'El método de pago es obligatorio en donaciones monetarias');
    if (datos.descripcion_insumos !== undefined) error('descripcion_insumos', 'Solo aplica a donaciones de insumos');
    if (datos.comprobante_url !== undefined && datos.metodo_pago !== 'transferencia') {
      error('comprobante_url', 'El comprobante solo aplica a transferencias');
    }
  } else {
    if (datos.descripcion_insumos === undefined) error('descripcion_insumos', 'Describe los insumos donados');
    for (const campo of ['monto_donacion', 'metodo_pago', 'comprobante_url']) {
      if (datos[campo] !== undefined) error(campo, 'Solo aplica a donaciones monetarias');
    }
  }
};
// Los insumos recibidos se agregan al registro de insumos
const insumoDonado = z.object({
  tipo_insumo: tipoInsumo,
  cantidad: z.number().int('Debe ser entero').min(1, 'Mínimo 1').max(99, 'Máximo 99'),
  descripcion: z.string().trim().max(255).optional(),
  // misma regla que el inventario: formato AAAA-MM-DD y no puede ser anterior a hoy
  fecha_vencimiento: fechaVencimiento.optional(),
}).strict();

const listaInsumos = z.array(insumoDonado).min(1, 'Indica al menos un insumo').max(30).optional();

// POST /api/donaciones/web (formulario público del donante)
// Un formulario con archivo (multipart) manda todo como texto
const montoDesdeFormulario = z.coerce
  .number({ error: 'Debe ser un número' })
  .int('Debe ser un número entero')
  .positive('Debe ser mayor a 0')
  .max(100_000_000, 'El monto es demasiado alto')
  .optional();
// POST /api/donaciones (lo registra un voluntario)
// POST /api/donaciones (lo registra un voluntario). Puede venir como JSON o, con comprobante, como multipart
export const createDonacionPresencialSchema = z
  .object({
    ...camposDonacion,
    monto_donacion: montoDesdeFormulario,
    fecha_donacion: z.coerce
      .date({ error: 'Debe ser una fecha válida (AAAA-MM-DD)' })
      .refine((fecha) => fecha <= new Date(), 'La fecha no puede ser futura')
      .optional(),
    insumos: listaInsumos,
    donante_nombre: z.string().trim().min(1, 'No puede estar vacío').max(100).optional(),
    donante_correo: z.email('Debe ser un correo válido').max(100).optional(),
    donante_telefono: z.string().trim().regex(/^\+?\d{8,14}$/, 'Teléfono inválido').optional(),
  })
  .omit({ comprobante_url: true }) // el comprobante llega como archivo, no como texto
  .strict()
  .superRefine(reglasPorTipo);

// Reglas propias de la web: solo transferencias, y hay que indicar a qué cuenta se transfirió
const reglasWeb = (datos, ctx) => {
  const error = (campo, message) => ctx.addIssue({ code: 'custom', path: [campo], message });

  if (datos.tipo_donacion === 'monetaria') {
    if (datos.metodo_pago !== undefined && datos.metodo_pago !== 'transferencia') {
      error('metodo_pago', 'Por la web solo se aceptan transferencias');
    }
    if (datos.id_cuenta === undefined) error('id_cuenta', 'Indica la cuenta a la que transferiste');
  } else if (datos.id_cuenta !== undefined) {
    error('id_cuenta', 'Solo aplica a donaciones monetarias');
  }
};

// POST /api/donaciones/web (formulario público; el comprobante viaja como archivo, no en el body)
export const createDonacionWebSchema = z
  .object({
    ...camposDonacion,
    monto_donacion: montoDesdeFormulario,
    id_cuenta: z.coerce.number({ error: 'Debe ser un número' }).int().positive().optional(),
    donante_nombre: z.string().trim().min(1, 'No puede estar vacío').max(100),
    donante_correo: z.email('Debe ser un correo válido').max(100),
    donante_telefono: z.string().trim().regex(/^\+?\d{8,14}$/, 'Teléfono inválido').optional(),
  })
  .omit({ comprobante_url: true }) // el donante no puede mandar un "comprobante_url" propio
  .strict()
  .superRefine(reglasPorTipo)
  .superRefine(reglasWeb);

// GET /api/donaciones?estado=&tipo_donacion=&origen=&fecha_desde=&fecha_hasta=&categoria_insumo=
export const filtrosDonacionSchema = z.object({
  estado: z.enum(ESTADOS_DONACION).optional(),
  tipo_donacion: z.enum(TIPOS_DONACION).optional(),
  origen: z.enum(ORIGENES_DONACION).optional(),
  // instantes ISO: el navegador manda el inicio y el fin del día en su propia hora
  fecha_desde: z.coerce.date({ error: 'Debe ser una fecha válida' }).optional(),
  fecha_hasta: z.coerce.date({ error: 'Debe ser una fecha válida' }).optional(),
  categoria_insumo: tipoInsumo.optional(),
}).strict()
  .refine(
    (d) => !d.fecha_desde || !d.fecha_hasta || d.fecha_desde <= d.fecha_hasta,
    { message: '"Desde" no puede ser posterior a "Hasta"', path: ['fecha_desde'] },
  );

// PATCH /api/donaciones/:id (el tipo no se puede cambiar: si se equivocó, se borra y se registra de nuevo)
const { tipo_donacion, ...camposEditables } = camposDonacion;
export const updateDonacionSchema = z.object({
  ...camposEditables,
  fecha_donacion: z.coerce.date().refine((f) => f <= new Date(), 'La fecha no puede ser futura'),
  donante_nombre: z.string().trim().min(1).max(100),
  donante_correo: z.email('Correo inválido').max(100),
  donante_telefono: z.string().trim().regex(/^\+?\d{8,14}$/, 'Teléfono inválido'),
}).partial().strict()
  .refine((d) => Object.keys(d).length > 0, 'Debe enviar al menos un campo para modificar');

// PATCH /api/donaciones/:id/agendar
const inicioDeHoy = () => {
  const hoy = new Date();
  hoy.setUTCHours(0, 0, 0, 0);
  return hoy;
};

export const agendarDonacionSchema = z.object({
  fecha_agendada: z.coerce.date().refine((f) => f >= inicioDeHoy(), 'La fecha agendada no puede ser anterior a hoy'),
}).strict();

// PATCH /api/donaciones/:id/confirmar
export const confirmarDonacionSchema = z.object({
    insumos: listaInsumos,
}).strict();
