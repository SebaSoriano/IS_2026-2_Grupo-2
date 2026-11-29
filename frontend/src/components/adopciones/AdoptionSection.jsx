import { useEffect, useState } from 'react'
import {
  getAdopciones,
  getSolicitudesAdopcion,
  marcarAdoptado,
  rechazarSolicitud,
  urlCertificado,
} from '../../services/api.js'
import { ESTADOS_SOLICITUD, TIPOS_VIVIENDA } from '../../data/estados.js'
import AdoptionForm from './AdoptionForm.jsx'
import VisitaForm from './VisitaForm.jsx'
import SolicitudExistenteForm from './SolicitudExistenteForm.jsx'
import AdoptantesModal from './AdoptantesModal.jsx'
import './AdoptionSection.css'
// Se reutilizan las clases de la barra de filtros y de los textos de ayuda de Historial Médico
import '../historialMedico/HistorialSection.css'
import { usePermisos } from '../../sesion/sesion.js'

// Muestra una fecha de la base de datos como dd-mm-aaaa
function formatearFecha(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleDateString('es-CL', { timeZone: 'UTC' })
}

// Muestra fecha y hora (para la visita), ej: 20-11-2026, 15:30
function formatearFechaHora(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}

const FILAS_POR_PAGINA = 15

// Encabezado de la tabla: título a la izquierda y botones Anterior / Siguiente a la derecha.
function EncabezadoTabla({ id, titulo, pagina, totalPaginas, onCambiarPagina }) {
  return (
    <div className="historial-tabla-bloque__encabezado">
      <h3 className="historial-tabla-bloque__titulo" id={id}>
        {titulo}
      </h3>

      {/* La paginación solo aparece si hay más de una página, igual que en Historial Médico */}
      {totalPaginas > 1 && (
        <nav className="historial-paginacion" aria-label={`Páginas de ${titulo}`}>
          <button
            type="button"
            onClick={() => onCambiarPagina(pagina - 1)}
            disabled={pagina === 1}
          >
            Anterior
          </button>
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <button
            type="button"
            onClick={() => onCambiarPagina(pagina + 1)}
            disabled={pagina === totalPaginas}
          >
            Siguiente
          </button>
        </nav>
      )}
    </div>
  )
}

// Pide las dos listas al mismo tiempo. Está fuera del componente porque no usa su estado
function pedirDatos() {
  return Promise.all([getSolicitudesAdopcion(), getAdopciones()])
}

export default function AdoptionSection() {
  // Mirar lo pueden todos; añadir lo pueden todos; agendar, rechazar y marcar como adoptado solo el Admin
  const { puedeAgregar, puedeGestionarAdopciones } = usePermisos()
  // Qué tabla se ve: 'solicitudes' o 'historial'
  const [vista, setVista] = useState('solicitudes')
  const [solicitudes, setSolicitudes] = useState([])
  const [adopciones, setAdopciones] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [errorCarga, setErrorCarga] = useState('')
  // id_solicitud seleccionada (null = ninguna)
  const [seleccionadoId, setSeleccionadoId] = useState(null)
  // Qué popup está abierto: null, 'ingresar' (añadir adoptante), 'solicitud', 'adoptantes' o 'visita'
  const [popup, setPopup] = useState(null)
  const [trabajando, setTrabajando] = useState(false)
  const [mensaje, setMensaje] = useState(null)
  // Página que se está viendo de la tabla actual (empieza en 1)
  const [pagina, setPagina] = useState(1)

  // Cargar las dos listas al entrar a la pestaña
  useEffect(() => {
    pedirDatos()
      .then(([listaSolicitudes, listaAdopciones]) => {
        setSolicitudes(listaSolicitudes)
        setAdopciones(listaAdopciones)
        setEstado('listo')
      })
      .catch((error) => {
        setErrorCarga(error.message)
        setEstado('error')
      })
  }, [])

  const solicitudSeleccionada =
    solicitudes.find((solicitud) => solicitud.id_solicitud === seleccionadoId) ?? null

  // Vuelve a pedir las listas después de cualquier cambio
  // (el backend cambia varias cosas a la vez: la solicitud, el animal y otras solicitudes)
  async function recargar(textoExito) {
    try {
      const [listaSolicitudes, listaAdopciones] = await pedirDatos()
      setSolicitudes(listaSolicitudes)
      setAdopciones(listaAdopciones)
      setSeleccionadoId(null)
      setMensaje({ tipo: 'exito', texto: textoExito })
    } catch {
      setMensaje({ tipo: 'error', texto: 'El cambio se guardó, pero no se pudo actualizar la tabla. Recarga la página.' })
    }
  }

  function cambiarVista(nuevaVista) {
    setVista(nuevaVista)
    // cada tabla parte en su página 1
    setPagina(1)
    setMensaje(null)
    setSeleccionadoId(null)
  }

  // Igual que en Historial Médico: al cambiar de página se quita la selección,
  // porque la fila seleccionada ya no se ve
  function cambiarPagina(nuevaPagina) {
    setPagina(nuevaPagina)
    setSeleccionadoId(null)
  }

  // Si se aprieta la misma solicitud, se deselecciona; si es otra, se selecciona esa
  function alternarSeleccion(id) {
    setSeleccionadoId(seleccionadoId === id ? null : id)
  }

  function abrirPopup(nombre) {
    setMensaje(null)
    setPopup(nombre)
  }

  // Los popups llaman a estas funciones cuando el backend guardó
  
  // AdoptionForm avisa si se eligió un animal (true) o solo se registró la persona (false)
  function adoptanteIngresado(conAnimal) {
    setPopup(null)
    if (conAnimal) {
      recargar('Adoptante añadido: el animal quedó en proceso de adopción')
    } else {
      recargar('Adoptante añadido: puedes asignarle un animal con "Añadir Solicitud"')
    }
  }

  function solicitudIngresada() {
    setPopup(null)
    recargar('Solicitud añadida: el animal quedó en proceso de adopción')
  }

  // VisitaForm avisa si el correo al adoptante se envió (true) o falló (false)
  function visitaAgendada(correoEnviado) {
    setPopup(null)
    if (correoEnviado) {
      recargar('Visita agendada: se le envió un correo al adoptante con la fecha')
    } else {
      recargar('Visita agendada, pero no se pudo enviar el correo: avísale al adoptante por teléfono')
    }
  }

  // AdoptantesModal avisa al cerrar si se modificó algún adoptante:
  // en ese caso se recargan las tablas, porque muestran sus datos (nombre, teléfono, correo...)
  function adoptantesCerrado(huboCambios) {
    setPopup(null)
    if (huboCambios) recargar('Se actualizaron los datos de los adoptantes')
  }

  // Para "Rechazar" y "Marcar como adoptado": confirma, llama al backend y recarga
  async function ejecutar(accion, pregunta, textoExito) {
    if (!window.confirm(pregunta)) return
    setMensaje(null)
    setTrabajando(true)
    try {
      await accion(solicitudSeleccionada.id_solicitud)
      await recargar(textoExito)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    } finally {
      setTrabajando(false)
    }
  }

  function rechazar() {
    const solicitud = solicitudSeleccionada
    ejecutar(
      rechazarSolicitud,
      `¿Rechazar la solicitud de ${solicitud.adoptante.nombre_adoptante} por ${solicitud.animal.nombre_animal}?`,
      'Solicitud rechazada',
    )
  }

  function adoptar() {
    const solicitud = solicitudSeleccionada
    ejecutar(
      marcarAdoptado,
      `¿Confirmar que ${solicitud.adoptante.nombre_adoptante} adoptó a ${solicitud.animal.nombre_animal}?`,
      `${solicitud.animal.nombre_animal} quedó registrado como adoptado`,
    )
  }

  // ---------- Paginación ----------
  // Lista completa de la tabla que se está viendo
  const filas = vista === 'solicitudes' ? solicitudes : adopciones
  const totalPaginas = Math.max(1, Math.ceil(filas.length / FILAS_POR_PAGINA))
  // Si después de rechazar o adoptar la lista se achica y la página ya no existe
  const paginaActual = Math.min(pagina, totalPaginas)
  // slice(desde, hasta) corta la lista: la página 1 son las filas 0 a 14, la 2 de 15 a 29...
  const inicio = (paginaActual - 1) * FILAS_POR_PAGINA
  const solicitudesDePagina = solicitudes.slice(inicio, inicio + FILAS_POR_PAGINA)
  const adopcionesDePagina = adopciones.slice(inicio, inicio + FILAS_POR_PAGINA)

  // Qué botones se pueden usar según el estado de la solicitud seleccionada
  const estadoSeleccionada = solicitudSeleccionada?.estado
  const sePuedeAgendar = estadoSeleccionada === 'pendiente' || estadoSeleccionada === 'en_proceso'
  const sePuedeAdoptar = estadoSeleccionada === 'en_proceso'

  return (
    <>
      {/* Columna de botones de la izquierda, igual que en Animales e Historial Médico:
          primero los de "Añadir", después los que necesitan una fila seleccionada y al final los de "Ver".
          Los botones para cambiar de vista ya no están aquí: se movieron a la barra de arriba de la tabla */}
      <div
        className="area-actions area-actions--adopcion"
        role="group"
        aria-label="Acciones de adopción"
      >
        {/* "Añadir Adoptante" y "Añadir Solicitud" los ven todos los roles, también el Voluntario.
            Solo aparecen en la vista de solicitudes, porque lo que se añade es una solicitud abierta */}
        {puedeAgregar && vista === 'solicitudes' && (
          <>
            <button className="area-action" type="button" onClick={() => abrirPopup('ingresar')}>
              Añadir Adoptante
            </button>
            <button className="area-action" type="button" onClick={() => abrirPopup('solicitud')}>
              Añadir Solicitud
            </button>
          </>
        )}

        {/* Agendar, rechazar y marcar como adoptado es solo del Admin */}
        {puedeGestionarAdopciones && vista === 'solicitudes' && (
          <>
            <button
              className="area-action"
              type="button"
              onClick={() => abrirPopup('visita')}
              disabled={!sePuedeAgendar || trabajando}
            >
              {estadoSeleccionada === 'en_proceso' ? 'Cambiar Visita' : 'Agendar Visita'}
            </button>
            <button
              className="area-action"
              type="button"
              onClick={rechazar}
              disabled={!solicitudSeleccionada || trabajando}
            >
              Rechazar Solicitud
            </button>
            <button
              className="area-action"
              type="button"
              onClick={adoptar}
              disabled={!sePuedeAdoptar || trabajando}
            >
              Marcar como Adoptado
            </button>
          </>
        )}

        {/* "Ver Adoptantes" (ver y modificar sus datos) es solo del Admin (el backend también lo exige).
            Va después de las acciones, como "Ver tratamientos" en Historial Médico */}
        {puedeGestionarAdopciones && (
          <button className="area-action" type="button" onClick={() => abrirPopup('adoptantes')}>
            Ver Adoptantes
          </button>
        )}

        {puedeGestionarAdopciones && vista === 'solicitudes' && !solicitudSeleccionada && (
          <p className="historial-ayuda">
            Selecciona una solicitud para agendar la visita, rechazarla o marcar la adopción.
          </p>
        )}
      </div>

      {/* historial-contenido es la misma grilla de Historial Médico: la barra arriba y la tabla abajo,
          separadas por 16px. adoption-table-container se deja por si se le quiere dar algo propio */}
      <div className="historial-contenido adoption-table-container" aria-busy={estado === 'cargando'}>
        {/* Barra de arriba de la tabla con los botones para cambiar de vista.
            Usa las mismas clases que la barra de filtros de Animales e Historial Médico
            (historial-filtros y historial-filtros__vistas), así se ve igual sin escribir CSS nuevo.
            Adopción no tiene filtros, por eso la barra solo trae los botones de vista, que
            quedan a la derecha porque historial-filtros__vistas tiene margin-left: auto.
            aria-pressed indica cuál está activo (se pinta verde, igual que "Tabla" o "Tarjetas").
            adopcion-vistas (en AdoptionSection.css) hace que el recuadro solo rodee los botones */}
        <div className="historial-filtros adopcion-vistas">
          <div className="historial-filtros__vistas" role="group" aria-label="Tipo de vista">
            <button
              className="historial-filtros__vista"
              type="button"
              aria-pressed={vista === 'solicitudes'}
              onClick={() => cambiarVista('solicitudes')}
            >
              ☰ Solicitudes
            </button>
            <button
              className="historial-filtros__vista"
              type="button"
              aria-pressed={vista === 'historial'}
              onClick={() => cambiarVista('historial')}
            >
              ✓ Adopciones Registradas
            </button>
          </div>
        </div>

        {mensaje && (
          <p className={`adoption-message adoption-message--${mensaje.tipo}`} role="status">
            {mensaje.texto}
          </p>
        )}
        {estado === 'cargando' && <p role="status">Cargando adopciones...</p>}
        {estado === 'error' && (
          <p className="adoption-message adoption-message--error" role="alert">
            No se pudieron cargar los datos: {errorCarga}
          </p>
        )}

        {estado === 'listo' && vista === 'solicitudes' && (
          // historial-tabla-bloque: el mismo recuadro de la tabla de Historial Médico,
          // con el encabezado (título y paginación) arriba y la tabla abajo
          <div className="historial-tabla-bloque">
            <EncabezadoTabla
              id="adopcion-tabla-solicitudes"
              titulo={`Solicitudes de adopción abiertas (${solicitudes.length} en total)`}
              pagina={paginaActual}
              totalPaginas={totalPaginas}
              onCambiarPagina={cambiarPagina}
            />
            {/* solo la tabla se desliza de lado si no cabe; el encabezado queda quieto */}
            <div className="historial-tabla-bloque__scroll">
              <table className="adoption-table" aria-labelledby="adopcion-tabla-solicitudes">
                <thead>
                  <tr>
                    <th scope="col">Seleccionar</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Animal</th>
                    <th scope="col">Especie</th>
                    <th scope="col">Adoptante</th>
                    <th scope="col">Teléfono</th>
                    <th scope="col">Correo</th>
                    <th scope="col">Vivienda</th>
                    <th scope="col">Certificado</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Visita</th>
                    <th scope="col">Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {solicitudes.length === 0 ? (
                    <tr>
                      <td className="adoption-table-empty" colSpan="12">
                        No hay solicitudes abiertas.
                      </td>
                    </tr>
                  ) : (
                    solicitudesDePagina.map((solicitud) => (
                      <tr
                        key={solicitud.id_solicitud}
                        className={solicitud.id_solicitud === seleccionadoId ? 'is-selected' : ''}
                        onClick={() => alternarSeleccion(solicitud.id_solicitud)}
                      >
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar solicitud de ${solicitud.adoptante.nombre_adoptante} por ${solicitud.animal.nombre_animal}`}
                            checked={solicitud.id_solicitud === seleccionadoId}
                            onChange={() => alternarSeleccion(solicitud.id_solicitud)}
                            onClick={(event) => event.stopPropagation()}
                          />
                        </td>
                        <td>{formatearFecha(solicitud.fecha_solicitud)}</td>
                        <td>{solicitud.animal.nombre_animal}</td>
                        <td>{solicitud.animal.especie_animal}</td>
                        <td>{solicitud.adoptante.nombre_adoptante ?? '—'}</td>
                        <td>{solicitud.adoptante.telefono}</td>
                        <td>{solicitud.adoptante.correo}</td>
                        <td>{TIPOS_VIVIENDA[solicitud.adoptante.tipo_vivienda] ?? '—'}</td>
                        <td>
                          {/* Solo el Admin puede abrir el PDF (el backend también lo exige) */}
                          {solicitud.adoptante.certificado_antecedentes && puedeGestionarAdopciones ? (
                            <a
                              href={urlCertificado(solicitud.adoptante.id_adoptante)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(event) => event.stopPropagation()}
                            >
                              Ver PDF
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{ESTADOS_SOLICITUD[solicitud.estado] ?? solicitud.estado}</td>
                        <td>{formatearFechaHora(solicitud.fecha_visita)}</td>
                        <td>{solicitud.adoptante.observaciones_adoptante || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {estado === 'listo' && vista === 'historial' && (
          <div className="historial-tabla-bloque">
            <EncabezadoTabla
              id="adopcion-tabla-adopciones"
              titulo={`Adopciones registradas (${adopciones.length} en total)`}
              pagina={paginaActual}
              totalPaginas={totalPaginas}
              onCambiarPagina={cambiarPagina}
            />
            <div className="historial-tabla-bloque__scroll">
              <table className="adoption-table" aria-labelledby="adopcion-tabla-adopciones">
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Animal</th>
                    <th scope="col">Especie</th>
                    <th scope="col">Adoptante</th>
                    <th scope="col">Dirección</th>
                    <th scope="col">Teléfono</th>
                    <th scope="col">Correo</th>
                    <th scope="col">Registrada por</th>
                  </tr>
                </thead>
                <tbody>
                  {adopciones.length === 0 ? (
                    <tr>
                      <td className="adoption-table-empty" colSpan="8">
                        Todavía no hay adopciones registradas.
                      </td>
                    </tr>
                  ) : (
                    adopcionesDePagina.map((adopcion) => (
                      <tr key={`${adopcion.id_animal}-${adopcion.id_adoptante}`}>
                        <td>{formatearFecha(adopcion.fecha_adopcion)}</td>
                        <td>{adopcion.animal?.nombre_animal ?? '—'}</td>
                        <td>{adopcion.animal?.especie_animal ?? '—'}</td>
                        <td>{adopcion.adoptante?.nombre_adoptante ?? '—'}</td>
                        <td>{adopcion.adoptante?.direccion ?? '—'}</td>
                        <td>{adopcion.adoptante?.telefono ?? '—'}</td>
                        <td>{adopcion.adoptante?.correo ?? '—'}</td>
                        <td>{adopcion.usuario?.nombre_usuario ?? '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {popup === 'ingresar' && (
        <AdoptionForm onClose={() => setPopup(null)} onSaved={adoptanteIngresado} />
      )}
      {popup === 'solicitud' && (
        <SolicitudExistenteForm onClose={() => setPopup(null)} onSaved={solicitudIngresada} />
      )}
      {popup === 'adoptantes' && (
        <AdoptantesModal onClose={adoptantesCerrado} />
      )}
      {popup === 'visita' && solicitudSeleccionada && (
        <VisitaForm
          solicitud={solicitudSeleccionada}
          onClose={() => setPopup(null)}
          onSaved={visitaAgendada}
        />
      )}
    </>
  )
}