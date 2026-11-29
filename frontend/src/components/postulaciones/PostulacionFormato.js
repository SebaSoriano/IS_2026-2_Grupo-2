// Datos y formatos que usan la tabla y el detalle de postulaciones

// Postulaciones que todavía se pueden decidir
export const ESTADOS_ABIERTOS = ['pendiente', 'entrevista_agendada']

// dd-mm-aaaa (fecha de nacimiento y de postulación)
export function formatearFecha(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleDateString('es-CL', { timeZone: 'UTC' })
}

// fecha y hora de la entrevista, ej: 05-12-2026, 10:30
export function formatearFechaHora(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}