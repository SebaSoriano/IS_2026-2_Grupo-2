import { useCallback, useEffect, useRef, useState } from 'react'
import { scheduleActions } from '../data/scheduleActions.js'
import {
  actualizarTurno,
  crearTurno,
  eliminarTurno,
  getHorarios,
  getTurnoParaLlegada,
  registrarLlegada,
} from '../services/api.js'
import AttendanceSection from './AttendanceSection.jsx'
import ExportModal from './ExportModal.jsx'
import Modal from './Modal.jsx'
import MonthPicker from './MonthPicker.jsx'
import MonthSchedule from './MonthSchedule.jsx'
import TurnoForm from './TurnoForm.jsx'
import TurnoSelector from './TurnoSelector.jsx'
import WeekPicker from './WeekPicker.jsx'
import { diaDeHoy, lunesDe, mesActual, semanaActual } from './calendario.js'
import { bloquesDelDia, formatearHora, horasDelTurno } from './horas.js'
import { usePermisos, useSesion } from '../sesion/sesion.js'

// estas acciones abren un pop-up para editar turnos; Exportar abre su propio pop-up
const MODAL_POR_ACCION = {
  'Añadir turno': 'crear',
  'Editar turno': 'editar',
  'Borrar turno': 'borrar',
}

const RUTA_HORARIO = '/intranet/horario'
const RUTA_ASISTENCIA = '/intranet/horario/asistencia'

// la vista sale de la URL: /intranet/horario/asistencia muestra la asistencia, si no el horario
const vistaDesdeRuta = () =>
  window.location.pathname.replace(/\/+$/, '') === RUTA_ASISTENCIA ? 'asistencia' : 'horario'

// botones para cambiar de vista: [valor, icono, texto]
const VISTAS = [
  ['horario', '▦', 'Calendario'],
  ['asistencia', '✓', 'Asistencia'],
]

// cada cuanto se revisa si la persona tiene un turno en curso, para mostrar u ocultar el boton "Llegué"
const REVISAR_LLEGADA_CADA_MS = 60 * 1000

export default function ScheduleSection() {
  // cada botón se muestra según lo que hace:
  // - "Añadir turno" crea un turno nuevo: lo ven todos los roles (puedeAgregar)
  // - "Editar turno" y "Borrar turno" también los ven todos los roles, pero en la lista solo aparecen
  //   los turnos que cada uno puede cambiar (puedeModificarTurno): el Admin todos, el resto solo los propios
  // - "Exportar" solo muestra información: lo ve cualquiera
  const { puedeAgregar, puedeAsignarTurnos, puedeModificarTurno } = usePermisos()
  // Veterinaria y Voluntario solo añaden turnos a su nombre: el formulario parte con su persona fija
  const sesion = useSesion()
  const personaPropia = sesion ? { rut_usuario: sesion.rut, nombre_usuario: sesion.nombre } : null
  const accionesVisibles = scheduleActions.filter((action) => {
    const modal = MODAL_POR_ACCION[action]
    if (modal === 'crear' || modal === 'editar' || modal === 'borrar') return puedeAgregar
    return true
  })
  const [horarios, setHorarios] = useState([])
  const [estado, setEstado] = useState('loading')
  const [errorCarga, setErrorCarga] = useState('')
  // modal abierto ('crear', 'editar' o 'borrar') y el turno elegido para editar o borrar
  const [modal, setModal] = useState(null)
  const [turnoElegido, setTurnoElegido] = useState(null)
  const [errorBorrar, setErrorBorrar] = useState('')
  const [borrando, setBorrando] = useState(false)
  const [vista, setVista] = useState(vistaDesdeRuta)
  // semana que se ve en la tabla ("AAAA-MM-DD" de su lunes), parte en la semana actual
  const [semana, setSemana] = useState(semanaActual)
  // el horario se ve por 'semana' (tabla por horas) o por 'mes' (calendario); el mes parte en el actual
  const [escala, setEscala] = useState('semana')
  const [mes, setMes] = useState(mesActual)
  // cuenta los cambios de turnos para que la asistencia recargue los dias con turno
  const [cambiosTurnos, setCambiosTurnos] = useState(0)
  // turno de la persona de la sesion en que puede apretar "Llegué" ahora (null: el boton no se muestra)
  const [turnoLlegada, setTurnoLlegada] = useState(null)
  const [registrandoLlegada, setRegistrandoLlegada] = useState(false)
  const [errorLlegada, setErrorLlegada] = useState('')

  // el servidor decide si hay un turno en curso (desde 10 min antes del inicio hasta que termina)
  // se revisa al entrar, cada minuto y cuando cambian los turnos (ej: se añadio uno para ahora)
  // si falla la consulta simplemente no se muestra el boton
  useEffect(() => {
    let activo = true
    const revisar = () =>
      getTurnoParaLlegada()
        .then((turno) => activo && setTurnoLlegada(turno))
        .catch(() => activo && setTurnoLlegada(null))
    revisar()
    const intervalo = setInterval(revisar, REVISAR_LLEGADA_CADA_MS)
    return () => {
      activo = false
      clearInterval(intervalo)
    }
  }, [cambiosTurnos])

  const marcarLlegada = async () => {
    setRegistrandoLlegada(true)
    setErrorLlegada('')
    try {
      await registrarLlegada()
      setTurnoLlegada(null)
      // recarga la asistencia y vuelve a revisar si queda otro turno en curso
      setCambiosTurnos((cambios) => cambios + 1)
    } catch (error) {
      setErrorLlegada(error.message)
    } finally {
      setRegistrandoLlegada(false)
    }
  }

  // con los botones atras/adelante del navegador (o el link de Horario) la vista sigue a la URL
  useEffect(() => {
    const sincronizarVista = () => setVista(vistaDesdeRuta())
    window.addEventListener('popstate', sincronizarVista)
    return () => window.removeEventListener('popstate', sincronizarVista)
  }, [])

  // botones Calendario / Asistencia: cambian la URL y la vista los sigue
  const cambiarVista = (nuevaVista) => {
    if (nuevaVista === vista) return
    window.history.pushState(null, '', nuevaVista === 'asistencia' ? RUTA_ASISTENCIA : RUTA_HORARIO)
    setVista(vistaDesdeRuta())
  }

  // numero de la ultima carga pedida: si llega la respuesta de una carga anterior, se descarta
  const ultimaCarga = useRef(0)

  const cargarHorarios = useCallback(() => {
    const carga = ++ultimaCarga.current
    return getHorarios(semana)
      .then((data) => {
        if (carga !== ultimaCarga.current) return
        setHorarios(data)
        setEstado('success')
      })
      .catch((error) => {
        if (carga !== ultimaCarga.current) return
        setErrorCarga(error.message)
        setEstado('error')
      })
  }, [semana])

  useEffect(() => {
    cargarHorarios()
  }, [cargarHorarios])

  const cambiarSemana = (nuevaSemana) => {
    setEstado('loading')
    setSemana(nuevaSemana)
  }

  // click en un dia del calendario mensual: abre su semana en la vista Semana
  const verSemana = (lunes) => {
    if (lunes !== semana) cambiarSemana(lunes)
    setEscala('semana')
  }

  const dias = horarios.map(({ id, dia }) => ({ id, dia }))
  // turnos de la semana con su dia y fecha (ej: "Jueves 15") para el selector de editar y borrar
  // los de dias que ya pasaron quedan fuera porque no se pueden editar ni borrar,
  // y los de otras personas tambien, si quien tiene la sesion no es Admin
  const hoy = diaDeHoy()
  const turnosEditables = horarios.flatMap((horario) =>
    horario.turnos
      .filter((turno) => turno.fecha.slice(0, 10) >= hoy && puedeModificarTurno(turno))
      .map((turno) => ({ ...turno, dia: `${horario.dia} ${Number(turno.fecha.slice(8, 10))}` })),
  )
  const sinTurnosEditables = puedeAsignarTurnos
    ? 'No hay turnos de hoy en adelante en esta semana. Los turnos de días que ya pasaron no se pueden editar ni borrar.'
    : 'No tienes turnos de hoy en adelante en esta semana. Solo puedes editar y borrar tus propios turnos, y los de días que ya pasaron no se pueden cambiar.'
  // el Admin busca entre los turnos de todos (por nombre o dia); el resto solo ve los suyos, asi que busca por dia
  const placeholderBuscarTurno = puedeAsignarTurnos ? 'Nombre o día...' : 'Día...'

  const abrirModal = (tipo) => {
    setTurnoElegido(null)
    setErrorBorrar('')
    setModal(tipo)
  }

  const cerrarModal = () => {
    setModal(null)
    setTurnoElegido(null)
  }

  // despues de guardar se muestra la semana del turno (si es otra) o se recarga la actual
  const guardarYRecargar = async (peticion) => {
    const resultado = await peticion
    const semanaDelTurno = resultado?.fecha ? lunesDe(resultado.fecha.slice(0, 10)) : semana
    if (semanaDelTurno !== semana) cambiarSemana(semanaDelTurno)
    else await cargarHorarios()
    setCambiosTurnos((cambios) => cambios + 1)
    cerrarModal()
  }

  const confirmarBorrado = async () => {
    setBorrando(true)
    setErrorBorrar('')
    try {
      await guardarYRecargar(eliminarTurno(turnoElegido.id))
    } catch (error) {
      setErrorBorrar(error.message)
    } finally {
      setBorrando(false)
    }
  }

  return (
    <div className="schedule">
      <div className="area-actions area-actions--horario" role="group" aria-label="Acciones de horario">
        {accionesVisibles.map((action) => (
          <button
            className="area-action"
            type="button"
            key={action}
            onClick={
              action === 'Exportar'
                ? () => abrirModal('exportar')
                : MODAL_POR_ACCION[action]
                  ? () => abrirModal(MODAL_POR_ACCION[action])
                  : undefined
            }
            disabled={MODAL_POR_ACCION[action] && estado !== 'success'}
          >
            {action}
          </button>
        ))}
        {turnoLlegada && (
          <button
            className="area-action area-action--llegue"
            type="button"
            onClick={marcarLlegada}
            disabled={registrandoLlegada}
            title={`Registrar tu llegada al turno de las ${turnoLlegada.hora_inicio}`}
          >
            {registrandoLlegada ? 'Registrando...' : 'Llegué'}
          </button>
        )}
        {errorLlegada && <p className="area-actions__error" role="alert">{errorLlegada}</p>}
      </div>

      <div className="schedule-table-container">
        {/* barra de arriba: Semana | Mes y el selector de periodo al centro (solo en el calendario),
            y los botones de vista a la derecha (en las dos vistas) */}
        <div className="schedule-barra">
          {vista === 'horario' && (
            <div className="schedule-week">
              <div className="schedule-escala" role="group" aria-label="Ver horario por">
                {[['semana', 'Semana'], ['mes', 'Mes']].map(([valor, texto]) => (
                  <button
                    type="button"
                    key={valor}
                    className={escala === valor ? 'is-active' : undefined}
                    aria-pressed={escala === valor}
                    onClick={() => setEscala(valor)}
                  >
                    {texto}
                  </button>
                ))}
              </div>
              {escala === 'semana' ? (
                <WeekPicker lunes={semana} onChange={cambiarSemana} />
              ) : (
                <MonthPicker mes={mes} onChange={setMes} />
              )}
            </div>
          )}
          <div className="schedule-vistas" role="group" aria-label="Tipo de vista">
            {VISTAS.map(([valor, icono, texto]) => (
              <button
                className="schedule-vista"
                type="button"
                key={valor}
                aria-pressed={vista === valor}
                onClick={() => cambiarVista(valor)}
              >
                <span aria-hidden="true">{icono}</span> {texto}
              </button>
            ))}
          </div>
        </div>

        {vista === 'asistencia' && <AttendanceSection cambiosTurnos={cambiosTurnos} />}

        <div aria-busy={escala === 'semana' && estado === 'loading'} hidden={vista === 'asistencia'}>
          {escala === 'mes' ? (
            <MonthSchedule mes={mes} cambiosTurnos={cambiosTurnos} onVerSemana={verSemana} />
          ) : (
            <>
              {estado === 'loading' && <p role="status">Cargando horario...</p>}
              {estado === 'error' && (
                <p className="inventory-error" role="alert">
                  No se pudo cargar el horario: {errorCarga}
                </p>
              )}
              {estado === 'success' && <ScheduleTable horarios={horarios} />}
            </>
          )}
        </div>
      </div>

      {modal === 'exportar' && (
        <ExportModal
          tipoInicial={escala === 'mes' ? 'horario-mensual' : 'horario-semanal'}
          semanaInicial={semana}
          mesInicial={mes}
          onClose={cerrarModal}
        />
      )}

      {modal === 'crear' && (
        <Modal title="Añadir turno" onClose={cerrarModal}>
          <TurnoForm
            dias={dias}
            personaFija={puedeAsignarTurnos ? null : personaPropia}
            textoBoton="Añadir turno"
            onCancel={cerrarModal}
            onSubmit={(turno) => guardarYRecargar(crearTurno(turno))}
          />
        </Modal>
      )}

      {modal === 'editar' && (
        <Modal title="Editar turno" onClose={cerrarModal}>
          {turnoElegido ? (
            <TurnoForm
              dias={dias}
              turno={turnoElegido}
              personaFija={puedeAsignarTurnos ? null : turnoElegido.usuario}
              textoBoton="Guardar cambios"
              onCancel={() => setTurnoElegido(null)}
              onSubmit={(turno) => guardarYRecargar(actualizarTurno(turnoElegido.id, turno))}
            />
          ) : (
            <TurnoSelector
              turnos={turnosEditables}
              onSelect={setTurnoElegido}
              mensajeVacio={sinTurnosEditables}
              placeholder={placeholderBuscarTurno}
            />
          )}
        </Modal>
      )}

      {modal === 'borrar' && (
        <Modal title="Borrar turno" onClose={cerrarModal}>
          {turnoElegido ? (
            <div className="turno-form">
              <p>
                ¿Seguro que quieres borrar el turno de{' '}
                <strong>{turnoElegido.usuario.nombre_usuario}</strong> el{' '}
                <strong>{turnoElegido.dia}</strong> desde las {turnoElegido.hora_inicio}
                {turnoElegido.hora_fin && ` hasta las ${turnoElegido.hora_fin}`}?
              </p>
              {errorBorrar && <p className="turno-form__error" role="alert">{errorBorrar}</p>}
              <div className="modal__actions">
                <button type="button" className="modal__button" onClick={() => setTurnoElegido(null)}>
                  Volver
                </button>
                <button
                  type="button"
                  className="modal__button modal__button--danger"
                  onClick={confirmarBorrado}
                  disabled={borrando}
                >
                  {borrando ? 'Borrando...' : 'Borrar turno'}
                </button>
              </div>
            </div>
          ) : (
            <TurnoSelector
              turnos={turnosEditables}
              onSelect={setTurnoElegido}
              mensajeVacio={sinTurnosEditables}
              placeholder={placeholderBuscarTurno}
            />
          )}
        </Modal>
      )}
    </div>
  )
}

// tabla semanal: una fila por bloque de una hora y una columna por dia de la semana elegida
// un turno aparece en todos los bloques entre su hora de llegada y su hora de ida
// los dias que ya pasaron se ven mas apagados
function ScheduleTable({ horarios }) {
  const hoy = diaDeHoy()
  const esPasado = (horario) => horario.fecha.slice(0, 10) < hoy

  // para cada dia: hora -> nombres de quienes tienen turno en ese bloque
  const ocupacion = horarios.map((horario) => {
    const porHora = {}
    for (const turno of horario.turnos) {
      for (const h of horasDelTurno(turno)) {
        porHora[h] = [...(porHora[h] ?? []), turno]
      }
    }
    return porHora
  })

  return (
    <div className="schedule-table-scroll">
      <table className="schedule-table">
        <caption className="visually-hidden">Horario semanal de turnos</caption>
        <thead>
          <tr>
            <th scope="col">Hora</th>
            {horarios.map((horario) => (
              <th scope="col" key={horario.id} className={horario.fecha.slice(0, 10) === hoy ? 'is-hoy' : undefined}>
                {horario.dia}
                <span className="schedule-table__fecha">{Number(horario.fecha.slice(8, 10))}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bloquesDelDia.map((h) => (
            <tr key={h}>
              <th scope="row">
                {formatearHora(h)}
                <br />
                {formatearHora(h + 1)}
              </th>
              {horarios.map((horario, i) => {
                const turnosDelBloque = ocupacion[i][h] ?? []
                return (
                  <td
                    className={[turnosDelBloque.length > 0 && 'has-turno', esPasado(horario) && 'is-pasado'].filter(Boolean).join(' ') || undefined}
                    key={horario.id}
                  >
                    {turnosDelBloque.map((turno) => (
                      <span className="schedule-table__name" key={turno.id}>
                        {turno.usuario.nombre_usuario}
                      </span>
                    ))}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}