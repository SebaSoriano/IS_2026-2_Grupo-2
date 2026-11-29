// La fecha de nacimiento llega del backend como "2022-03-06T00:00:00.000Z" (a las 00:00 UTC),
// por eso del nacimiento se usan los métodos getUTC; de hoy, la fecha local

// Devuelve la edad cumplida como { anios, meses }
export function calcularEdad(fechaNacimiento) {
  const nacimiento = new Date(fechaNacimiento)
  const hoy = new Date()

  // meses completos entre las dos fechas
  let meses =
    (hoy.getFullYear() - nacimiento.getUTCFullYear()) * 12 +
    (hoy.getMonth() - nacimiento.getUTCMonth())
  // si todavía no llega el día del mes en que nació, ese mes no está cumplido
  if (hoy.getDate() < nacimiento.getUTCDate()) meses -= 1
  if (meses < 0) meses = 0

  return { anios: Math.floor(meses / 12), meses: meses % 12 }
}

// Texto para mostrar la edad: "3 años", "1 año", "5 meses", "Menos de 1 mes"
export function textoEdad(fechaNacimiento) {
  if (!fechaNacimiento) return '—'
  const { anios, meses } = calcularEdad(fechaNacimiento)
  if (anios === 0) {
    if (meses === 0) return 'Menos de 1 mes'
    return meses === 1 ? '1 mes' : `${meses} meses`
  }
  return anios === 1 ? '1 año' : `${anios} años`
}