import {
  DIAS_LARGOS,
  describirSemana,
  nombreDelMes,
  semanasDelCalendario,
  sumarDias,
  turnosPorFecha,
} from './calendario.js'
import { bloquesDelDia, formatearHora, horasDelTurno, rangoHoras } from './horas.js'

// hoja que se imprime al exportar; en pantalla no se ve (ver .hoja-impresion en Schedule.css)
// la pagina se imprime sin margen para que el navegador no agregue su encabezado y pie
// (titulo de la pestaña, fecha, URL y numero de pagina); el margen lo ponen las filas vacias
// del thead y tfoot del marco, que el navegador repite en cada pagina
// tipo: 'horario-semanal' (datos = respuesta de getHorarios)
//       'horario-mensual' o 'asistencia-semanal' (datos = usuarios con sus turnos, de getAsistencias)

const TITULOS = {
  'horario-semanal': 'Horario semanal',
  'horario-mensual': 'Horario mensual',
  'asistencia-semanal': 'Asistencia semanal',
}

const porHoraDeInicio = (a, b) => a.hora_inicio.localeCompare(b.hora_inicio)

export default function HojaImpresion({ tipo, semana, mes, datos }) {
  const periodo = tipo === 'horario-mensual' ? nombreDelMes(mes) : describirSemana(semana)
  const fechaImpresion = new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="hoja-impresion">
      {/* solo mientras esta hoja existe la impresion sale en A4 horizontal y sin margen del navegador */}
      <style>{'@page { size: A4 landscape; margin: 0; }'}</style>

      <table className="hoja-impresion__marco" role="presentation">
        <thead>
          <tr><td className="hoja-impresion__margen" /></tr>
        </thead>
        <tfoot>
          <tr><td className="hoja-impresion__margen" /></tr>
        </tfoot>
        <tbody>
          <tr>
            <td className="hoja-impresion__contenido">
              <header className="hoja-impresion__header">
                <h1>{TITULOS[tipo]}</h1>
                <p>{periodo}</p>
              </header>

              {tipo === 'horario-semanal' && <HorarioSemanal horarios={datos} />}
              {tipo === 'horario-mensual' && <HorarioMensual usuarios={datos} mes={mes} />}
              {tipo === 'asistencia-semanal' && <AsistenciaSemanal usuarios={datos} semana={semana} />}

              <footer className="hoja-impresion__pie">Impreso el {fechaImpresion}</footer>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

// misma grilla que la tabla de la pantalla: una fila por bloque de una hora y una columna por dia
function HorarioSemanal({ horarios }) {
  const ocupacion = horarios.map((horario) => {
    const porHora = {}
    for (const turno of horario.turnos) {
      for (const h of horasDelTurno(turno)) porHora[h] = [...(porHora[h] ?? []), turno]
    }
    return porHora
  })

  return (
    <table className="hoja-tabla hoja-tabla--semanal">
      <thead>
        <tr>
          <th scope="col" className="hoja-tabla__hora">Hora</th>
          {horarios.map((horario) => (
            <th scope="col" key={horario.id}>
              {horario.dia} <span className="hoja-tabla__numero">{Number(horario.fecha.slice(8, 10))}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {bloquesDelDia.map((h) => (
          <tr key={h}>
            <th scope="row" className="hoja-tabla__hora">
              {formatearHora(h)}–{formatearHora(h + 1)}
            </th>
            {horarios.map((horario, i) => {
              const turnos = ocupacion[i][h] ?? []
              return (
                <td key={horario.id} className={turnos.length > 0 ? 'has-turno' : undefined}>
                  {turnos.map((turno) => (
                    <span className="hoja-tabla__nombre" key={turno.id}>{turno.usuario.nombre_usuario}</span>
                  ))}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// calendario del mes (lunes a domingo); en cada dia sus turnos ordenados por hora de llegada
function HorarioMensual({ usuarios, mes }) {
  const porFecha = turnosPorFecha(usuarios)

  return (
    <table className="hoja-tabla hoja-tabla--mensual">
      <thead>
        <tr>
          {DIAS_LARGOS.map((dia) => <th scope="col" key={dia}>{dia}</th>)}
        </tr>
      </thead>
      <tbody>
        {semanasDelCalendario(mes).map((semana) => (
          <tr key={semana.find(Boolean).fecha}>
            {semana.map((dia, i) => {
              if (!dia) return <td key={`vacia-${i}`} className="is-fuera-de-mes" />
              const turnos = porFecha.get(dia.fecha) ?? []
              return (
                <td key={dia.fecha} className={turnos.length > 0 ? 'has-turno' : undefined}>
                  <span className="hoja-tabla__dia">{dia.numero}</span>
                  {turnos.map((turno) => (
                    <span className="hoja-tabla__turno" key={turno.id}>
                      <strong>{rangoHoras(turno)}</strong> {turno.nombre}
                    </span>
                  ))}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

// staff con turnos en la semana; en cada dia sus turnos con un tick (llego a la hora), la hora si llego tarde,
// con una "x" (no registro llegada) o sin marca si el turno aun no termina
function AsistenciaSemanal({ usuarios, semana }) {
  const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(semana, i))

  const filas = usuarios
    .map((usuario) => {
      const turnos = usuario.turnos.filter((turno) => fechas.includes(turno.fecha.slice(0, 10)))
      const terminados = turnos.filter((turno) => turno.estado !== 'pendiente')
      return {
        ...usuario,
        turnos,
        total: terminados.length,
        presentes: terminados.filter((turno) => turno.estado === 'a-tiempo').length,
      }
    })
    .filter((usuario) => usuario.turnos.length > 0)

  if (filas.length === 0) {
    return <p className="hoja-impresion__vacio">No hay turnos registrados en esta semana.</p>
  }

  return (
    <>
      <table className="hoja-tabla hoja-tabla--asistencia">
        <thead>
          <tr>
            <th scope="col" className="hoja-tabla__persona">Nombre</th>
            {fechas.map((fecha, i) => (
              <th scope="col" key={fecha}>
                {DIAS_LARGOS[i]} <span className="hoja-tabla__numero">{Number(fecha.slice(8, 10))}</span>
              </th>
            ))}
            <th scope="col" className="hoja-tabla__total">A la hora</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((usuario) => (
            <tr key={usuario.rut_usuario}>
              <th scope="row" className="hoja-tabla__persona">
                {usuario.nombre_usuario}
                <small>{usuario.rut_usuario}</small>
              </th>
              {fechas.map((fecha) => {
                const turnos = usuario.turnos.filter((turno) => turno.fecha.slice(0, 10) === fecha).sort(porHoraDeInicio)
                if (turnos.length === 0) return <td key={fecha} className="is-sin-turno" />
                return (
                  <td key={fecha}>
                    {turnos.map((turno) => {
                      const estado = {
                        'a-tiempo': 'is-presente',
                        tarde: 'is-tarde',
                        ausente: 'is-ausente',
                        pendiente: 'is-futuro',
                      }[turno.estado]
                      return (
                        <span className={`hoja-tabla__marca ${estado}`} key={turno.id}>
                          {rangoHoras(turno)}
                          {estado === 'is-presente' && ' ✓'}
                          {estado === 'is-tarde' && ` (llegó ${turno.hora_llegada})`}
                          {estado === 'is-ausente' && ' ✗'}
                        </span>
                      )
                    })}
                  </td>
                )
              })}
              <td className="hoja-tabla__total">{usuario.total > 0 ? `${usuario.presentes}/${usuario.total}` : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="hoja-leyenda">
        <li><span className="hoja-tabla__marca is-presente">✓</span> Llegó a la hora</li>
        <li><span className="hoja-tabla__marca is-tarde">(llegó 09:40)</span> Llegó tarde, a esa hora</li>
        <li><span className="hoja-tabla__marca is-ausente">✗</span> No registró llegada</li>
        <li><span className="hoja-tabla__marca is-futuro">08:00</span> Turno que aún no termina</li>
        <li><span className="hoja-leyenda__muestra" /> Sin turno</li>
      </ul>
    </>
  )
}
