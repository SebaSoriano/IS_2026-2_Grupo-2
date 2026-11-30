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


// Postulaciones ya resueltas (pestaña Historial)
export const ESTADOS_CERRADOS = ['aceptada', 'rechazada']

// Filtros de la cajita de Voluntarios > Postulaciones (fechas en ISO corto "2026-11-30")
export const FILTROS_POSTULACION_VACIOS = { estado: '', fecha_desde: '', fecha_hasta: '' }

// dd-mm-aaaa en la hora de Chile. Se usa para fecha_postulacion y fecha_resolucion, que guardan
// también la hora: con UTC, una postulación enviada a las 22:00 aparecía con el día siguiente
export function formatearDia(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleDateString('es-CL')
}

// Deja solo las postulaciones de la pestaña ('revision' o 'historial') que cumplen los filtros.
// Igual que en Donaciones, "Desde" parte a las 00:00 y "Hasta" termina a las 23:59 de ese día
export function filtrarPostulaciones(postulaciones, pestana, filtros) {
  const estadosPestana = pestana === 'revision' ? ESTADOS_ABIERTOS : ESTADOS_CERRADOS
  const desde = filtros.fecha_desde ? new Date(`${filtros.fecha_desde}T00:00:00`) : null
  const hasta = filtros.fecha_hasta ? new Date(`${filtros.fecha_hasta}T23:59:59.999`) : null

  return postulaciones.filter((postulacion) => {
    const fecha = new Date(postulacion.fecha_postulacion)
    if (!estadosPestana.includes(postulacion.estado)) return false
    if (filtros.estado && postulacion.estado !== filtros.estado) return false
    if (desde && fecha < desde) return false
    if (hasta && fecha > hasta) return false
    return true
  })
}