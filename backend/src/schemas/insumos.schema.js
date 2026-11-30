import { z } from 'zod';
import { hoy } from '../utils/fechas.js';
import { contieneLetra } from '../utils/texto.js';

const fecha = z.string()
  .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Debe ser una fecha válida')
  .refine((value) => {
    const fechaIso = /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(value)?.[1];
    if (fechaIso) return fechaIso <= hoy().toISOString().slice(0, 10);
    return new Date(value) <= new Date();
  }, 'La fecha de ingreso no puede ser futura')
  .transform((value) => new Date(value));

function getTomorrowDateString() {
  const today = new Date();
  today.setDate(today.getDate() + 1);
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function isValidDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const fechaVencimiento = z.string()
  .refine(isValidDateOnly, 'Debe ser una fecha válida')
  .pipe(z.string().refine(
    (value) => value >= getTomorrowDateString(),
    'La fecha de vencimiento debe ser posterior al día actual',
  ))
  .transform((value) => new Date(value));


export const tipoInsumo = z.string()
  .trim()
  .pipe(z.enum([
    'Alimentación',
    'Higiene y aseo',
    'Salud',
    'Limpieza',
    'Accesorios y juguetes',
    'Otros',
  ], 'tipo_insumo debe ser uno de los tipos permitidos'));

export const unidadMedida = z.enum(['kg', 'g', 'unidad']);

function validarUnidadYCantidad(datos, ctx, esCreacion = false) {
  const error = (campo, mensaje) => ctx.addIssue({
    code: 'custom',
    path: [campo],
    message: mensaje,
  });

  const esAlimentacion = datos.tipo_insumo === 'Alimentación';
  if (datos.tipo_insumo && datos.unidad_medida) {
    if (!esAlimentacion && datos.unidad_medida !== 'unidad') {
      error('unidad_medida', 'Este tipo de insumo se registra en unidades');
    }
  }

  if (datos.cantidad !== undefined) {
    const esGramoDeAlimentacion =
      datos.tipo_insumo === 'Alimentación' && datos.unidad_medida === 'g';
    const maximo = esGramoDeAlimentacion ? 99_999 : 1_000;

    if (datos.cantidad > maximo) {
      error(
        'cantidad',
        esGramoDeAlimentacion
          ? 'La cantidad máxima es 99999 g'
          : `La cantidad máxima es 1000 ${datos.unidad_medida === 'kg' ? 'kg' : 'unidades'}`,
      );
    }
  }

  if (esCreacion && !esAlimentacion && datos.unidad_medida !== 'unidad') {
    error('unidad_medida', 'Este tipo de insumo se registra en unidades');
  }
}

const insumoSchema = z.object({
  tipo_insumo: tipoInsumo,
  unidad_medida: unidadMedida,
  marca: z.string()
    .trim()
    .max(100, 'marca no puede superar 100 caracteres')
    .transform((value) => value || null)
    .refine((value) => value === null || contieneLetra(value), 'marca debe contener al menos una letra')
    .nullable()
    .optional(),
  fecha_ingreso: fecha,
  fecha_vencimiento: fechaVencimiento.nullable().optional(),
  descripcion: z.string()
    .trim()
    .max(255, 'descripcion no puede superar 255 caracteres')
    .transform((value) => value || null)
    .refine((value) => value === null || contieneLetra(value), 'descripcion debe contener al menos una letra')
    .nullable()
    .optional(),
  cantidad: z.number()
    .int('cantidad debe ser un entero')
    .min(0, 'cantidad debe ser mayor o igual a 0')
    .max(99_999, 'cantidad no puede superar 99999'),
}).strict();


export const tipoControl = z.enum(['contable', 'estado'], 'tipo_control debe ser contable o estado');

export const createInsumoSchema = insumoSchema
  .extend({ tipo_control: tipoControl.default('contable') })
  .superRefine((datos, ctx) => {
    validarUnidadYCantidad(datos, ctx, true);
    // los envases se cuentan uno por uno: no tiene sentido un "frasco" medido en kg
    if (datos.tipo_control === 'estado' && datos.unidad_medida !== 'unidad') {
      ctx.addIssue({
        code: 'custom',
        path: ['unidad_medida'],
        message: 'Los insumos controlados por estado de envase se cuentan en unidades (envases)',
      });
    }
  });
export const updateInsumoSchema = insumoSchema
  .partial()
  .extend({ sumar_stock: z.literal(true).optional() })
  .strict()
  .superRefine((datos, ctx) => {
    validarUnidadYCantidad(datos, ctx);
    if (datos.sumar_stock !== true) return;

    const camposPermitidos = new Set([
      'sumar_stock',
      'tipo_insumo',
      'unidad_medida',
      'marca',
      'descripcion',
      'fecha_vencimiento',
      'cantidad',
    ]);

    if (Object.keys(datos).some((campo) => !camposPermitidos.has(campo))) {
      ctx.addIssue({
        code: 'custom',
        path: ['sumar_stock'],
        message: 'Para sumar stock solo se envían los datos del lote y la cantidad',
      });
    }
    if (!datos.tipo_insumo || !datos.unidad_medida || datos.cantidad === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['sumar_stock'],
        message: 'Faltan datos para identificar el lote y la cantidad que se suma',
      });
    }
    if (datos.cantidad !== undefined && datos.cantidad < 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['cantidad'],
        message: 'La cantidad que se suma debe ser mayor que cero',
      });
    }
  })
  .refine((data) => Object.keys(data).length > 0, 'Debe enviar al menos un campo para modificar');

export const exportarInsumosPdfSchema = z.object({
  tipo_insumo: tipoInsumo.optional(),
  estado: z.union([
    z.literal(''),
    z.enum(['vigente', 'por_vencer', 'vencido', 'agotado']),
  ]).default(''),
  orden: z.enum([
    'id',
    'tipo_insumo',
    'marca',
    'descripcion',
    'cantidad',
    'fecha_ingreso',
    'fecha_vencimiento',
    'usuario',
  ]).default('id'),
  direccion: z.enum(['ascending', 'descending']).default('ascending'),
}).strict();