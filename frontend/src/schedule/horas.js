// bloques de una hora entre las 08:00 y las 20:00 (igual que el schema de turnos del backend)
export const HORA_MIN = 8
export const HORA_MAX = 20
export const HORA_PREDETERMINADA = 12

// 8 -> "08:00"
export const formatearHora = (h) => `${String(h).padStart(2, '0')}:00`

// "08:00" -> 8
export const leerHora = (texto) => Number(texto.slice(0, 2))

export const rango = (desde, hasta) =>
  Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i)

// filas de la tabla: 08:00-09:00 ... 19:00-20:00
export const bloquesDelDia = rango(HORA_MIN, HORA_MAX - 1)

// horas que cubre un turno; sin hora de ida el turno dura solo su bloque
export function horasDelTurno(turno) {
  const inicio = leerHora(turno.hora_inicio)
  const fin = turno.hora_fin ? leerHora(turno.hora_fin) : inicio + 1
  return rango(inicio, fin - 1)
}

// para un dia del horario: hora -> turnos que ocupan ese bloque
export function turnosPorHora(turnos) {
  const porHora = {}
  for (const turno of turnos) {
    for (const h of horasDelTurno(turno)) porHora[h] = [...(porHora[h] ?? []), turno]
  }
  return porHora
}

// "08:00 a 10:00", o solo la llegada si no tiene hora de ida
export const describirHoras = (turno) =>
  turno.hora_fin ? `${turno.hora_inicio} a ${turno.hora_fin}` : `${turno.hora_inicio} (sin hora de ida)`

// "08:00" a "12:00" -> "08:00–12:00"; sin hora de ida queda solo la llegada
export const rangoHoras = (turno) =>
  turno.hora_fin ? `${turno.hora_inicio.slice(0, 5)}–${turno.hora_fin.slice(0, 5)}` : turno.hora_inicio.slice(0, 5)
