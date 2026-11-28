import { useEffect, useState } from 'react'
import {
  aceptarPostulacion,
  getPostulaciones,
  rechazarPostulacion,
  urlCv,
} from '../../services/api.js'
import { CARGOS_POSTULACION, ESTADOS_POSTULACION } from '../../data/estados.js'
import EntrevistaForm from './EntrevistaForm.jsx'
// la tabla usa los mismos estilos que la de adopciones
import '../adopciones/AdoptionSection.css'
import './PostulacionSection.css'

const Entrada = 'input'

// Postulaciones que todavía se pueden decidir
const ESTADOS_ABIERTOS = ['pendiente', 'entrevista_agendada']

// dd-mm-aaaa (fecha de nacimiento y de postulación)
function formatearFecha(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleDateString('es-CL', { timeZone: 'UTC' })
}

// fecha y hora de la entrevista, ej: 05-12-2026, 10:30
function formatearFechaHora(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}

// Pestaña Postulaciones de la intranet. Solo la ve el Admin (ver soloAdmin en sections.js);
// el backend también responde 403 a cualquier otro rol.
export default function PostulacionSection() {
  // 'revision' (pendientes y con entrevista) o 'historial' (aceptadas y rechazadas)
  const [vista, setVista] = useState('revision')
  const [postulaciones, setPostulaciones] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [errorCarga, setErrorCarga] = useState('')
  const [seleccionadoId, setSeleccionadoId] = useState(null)
  const [popupEntrevista, setPopupEntrevista] = useState(false)
  const [trabajando, setTrabajando] = useState(false)
  const [mensaje, setMensaje] = useState(null)

  useEffect(() => {
    getPostulaciones()
      .then((lista) => {
        setPostulaciones(lista)
        setEstado('listo')
      })
      .catch((error) => {
        setErrorCarga(error.message)
        setEstado('error')
      })
  }, [])

  const visibles = postulaciones.filter((postulacion) =>
    vista === 'revision'
      ? ESTADOS_ABIERTOS.includes(postulacion.estado)
      : !ESTADOS_ABIERTOS.includes(postulacion.estado),
  )
  const seleccionada = visibles.find((p) => p.id_postulacion === seleccionadoId) ?? null

  async function recargar(textoExito) {
    try {
      setPostulaciones(await getPostulaciones())
      setSeleccionadoId(null)
      setMensaje({ tipo: 'exito', texto: textoExito })
    } catch {
      setMensaje({ tipo: 'error', texto: 'El cambio se guardó, pero no se pudo actualizar la tabla. Recarga la página.' })
    }
  }

  function cambiarVista(nuevaVista) {
    setVista(nuevaVista)
    setMensaje(null)
    setSeleccionadoId(null)
  }

  function alternarSeleccion(id) {
    setSeleccionadoId(seleccionadoId === id ? null : id)
  }

  // EntrevistaForm avisa si el correo al postulante salió (true) o falló (false)
  function entrevistaAgendada(correoEnviado) {
    setPopupEntrevista(false)
    recargar(
      correoEnviado
        ? 'Entrevista agendada: se le envió un correo al postulante con la fecha'
        : 'Entrevista agendada, pero no se pudo enviar el correo: avísale al postulante por teléfono',
    )
  }

  // Para "Aceptar" y "Rechazar": confirma, llama al backend y recarga.
  // textoExito puede ser un texto o una función que arma el texto con la respuesta del backend
  async function ejecutar(accion, pregunta, textoExito) {
    if (!window.confirm(pregunta)) return
    setMensaje(null)
    setTrabajando(true)
    try {
      const respuesta = await accion(seleccionada.id_postulacion)
      await recargar(typeof textoExito === 'function' ? textoExito(respuesta) : textoExito)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    } finally {
      setTrabajando(false)
    }
  }

  function aceptar() {
    const p = seleccionada
    ejecutar(
      aceptarPostulacion,
      `¿Aceptar a ${p.nombre_postulante} como ${CARGOS_POSTULACION[p.cargo]}? Se le creará una cuenta en la intranet y se le enviará una contraseña temporal por correo.`,
      // Si el correo falló, el backend devuelve la contraseña temporal UNA sola vez para que la Admin la entregue
      (respuesta) => respuesta.correo_enviado
        ? `${p.nombre_postulante} fue aceptado/a: se le envió un correo a ${p.correo} con su RUT y una contraseña temporal`
        : `${p.nombre_postulante} fue aceptado/a, pero no se pudo enviar el correo. Entrégale estos datos en persona o por teléfono (no se volverán a mostrar): RUT ${p.rut_postulante}, contraseña temporal ${respuesta.contrasena_temporal}`,
    )
  }

  function rechazar() {
    const p = seleccionada
    ejecutar(
      rechazarPostulacion,
      `¿Rechazar la postulación de ${p.nombre_postulante}?`,
      'Postulación rechazada',
    )
  }

  return (
    <>
      <div className="area-actions area-actions--postulaciones" role="group" aria-label="Acciones de postulaciones">
        <button
          className={`area-action${vista === 'revision' ? ' is-active' : ''}`}
          type="button"
          aria-pressed={vista === 'revision'}
          onClick={() => cambiarVista('revision')}
        >
          En revisión
        </button>
        <button
          className={`area-action${vista === 'historial' ? ' is-active' : ''}`}
          type="button"
          aria-pressed={vista === 'historial'}
          onClick={() => cambiarVista('historial')}
        >
          Historial
        </button>

        {vista === 'revision' && (
          <>
            <button
              className="area-action"
              type="button"
              onClick={() => { setMensaje(null); setPopupEntrevista(true) }}
              disabled={!seleccionada || trabajando}
            >
              {seleccionada?.estado === 'entrevista_agendada' ? 'Cambiar Entrevista' : 'Agendar Entrevista'}
            </button>
            {/* Aceptar y rechazar se puede en cualquier momento, con o sin entrevista */}
            <button className="area-action" type="button" onClick={aceptar} disabled={!seleccionada || trabajando}>
              Aceptar
            </button>
            <button className="area-action" type="button" onClick={rechazar} disabled={!seleccionada || trabajando}>
              Rechazar
            </button>
            {!seleccionada && (
              <p className="adoption-actions-help">
                Selecciona una postulación para agendar la entrevista, aceptarla o rechazarla.
              </p>
            )}
          </>
        )}
      </div>

      <div className="adoption-table-container" aria-busy={estado === 'cargando'}>
        {mensaje && (
          <p className={`adoption-message adoption-message--${mensaje.tipo}`} role="status">
            {mensaje.texto}
          </p>
        )}
        {estado === 'cargando' && <p role="status">Cargando postulaciones...</p>}
        {estado === 'error' && (
          <p className="adoption-message adoption-message--error" role="alert">
            No se pudieron cargar las postulaciones: {errorCarga}
          </p>
        )}

        {estado === 'listo' && (
          <div className="adoption-table-scroll">
            <table className="adoption-table">
              <caption>{vista === 'revision' ? 'Postulaciones en revisión' : 'Postulaciones aceptadas y rechazadas'}</caption>
              <thead>
                <tr>
                  {vista === 'revision' && <th scope="col">Seleccionar</th>}
                  <th scope="col">Fecha</th>
                  <th scope="col">Nombre</th>
                  <th scope="col">RUT</th>
                  <th scope="col">Cargo</th>
                  <th scope="col">Correo</th>
                  <th scope="col">Teléfono</th>
                  <th scope="col">Nacimiento</th>
                  <th scope="col">CV</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Entrevista</th>
                  {vista === 'historial' && <th scope="col">Resuelta</th>}
                  <th scope="col">Motivación</th>
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 ? (
                  <tr>
                    <td className="adoption-table-empty" colSpan="12">
                      {vista === 'revision' ? 'No hay postulaciones en revisión.' : 'Todavía no hay postulaciones resueltas.'}
                    </td>
                  </tr>
                ) : (
                  visibles.map((p) => (
                    <tr
                      key={p.id_postulacion}
                      className={p.id_postulacion === seleccionadoId ? 'is-selected' : ''}
                      onClick={vista === 'revision' ? () => alternarSeleccion(p.id_postulacion) : undefined}
                    >
                      {vista === 'revision' && (
                        <td>
                          <Entrada
                            type="checkbox"
                            aria-label={`Seleccionar postulación de ${p.nombre_postulante}`}
                            checked={p.id_postulacion === seleccionadoId}
                            onChange={() => alternarSeleccion(p.id_postulacion)}
                            onClick={(event) => event.stopPropagation()}
                          />
                        </td>
                      )}
                      <td>{formatearFecha(p.fecha_postulacion)}</td>
                      <td>{p.nombre_postulante}</td>
                      <td>{p.rut_postulante}</td>
                      <td>{CARGOS_POSTULACION[p.cargo] ?? p.cargo}</td>
                      <td>{p.correo}</td>
                      <td>{p.telefono}</td>
                      <td>{formatearFecha(p.fecha_nacimiento)}</td>
                      <td>
                        {p.cv ? (
                          <a href={urlCv(p.id_postulacion)} target="_blank" rel="noreferrer"
                            onClick={(event) => event.stopPropagation()}>
                            Ver PDF
                          </a>
                        ) : '—'}
                      </td>
                      <td>{ESTADOS_POSTULACION[p.estado] ?? p.estado}</td>
                      <td>{formatearFechaHora(p.fecha_entrevista)}</td>
                      {vista === 'historial' && <td>{formatearFecha(p.fecha_resolucion)}</td>}
                      <td>{p.motivacion || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {popupEntrevista && seleccionada && (
        <EntrevistaForm
          postulacion={seleccionada}
          onClose={() => setPopupEntrevista(false)}
          onSaved={entrevistaAgendada}
        />
      )}
    </>
  )
}