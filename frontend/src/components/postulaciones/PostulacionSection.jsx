import { useEffect, useState } from 'react'
import { aceptarPostulacion, getPostulaciones, rechazarPostulacion } from '../../services/api.js'
import { CARGOS_POSTULACION } from '../../data/estados.js'
import EntrevistaForm from './EntrevistaForm.jsx'
import PostulacionDetalleModal, { EstadoPostulacion } from './PostulacionDetalleModal.jsx'
import { ESTADOS_ABIERTOS, formatearFecha, formatearFechaHora } from './PostulacionFormato.js'
import '../donaciones/DonationSection.css'
import './PostulacionSection.css'

// Las 2 vistas, con los mismos botones que Monetarias / Insumos en Donaciones
const VISTAS = [
  { clave: 'revision', etiqueta: 'En revisión' },
  { clave: 'historial', etiqueta: 'Historial' },
]

// Pestaña Postulaciones de la intranet. Solo la ve el Admin (ver soloAdmin en sections.js);
// el backend también responde 403 a cualquier otro rol.
// En la tabla va solo lo principal; al hacer click en una fila se abre el detalle con las acciones.
export default function PostulacionSection() {
  const [vista, setVista] = useState('revision')
  const [postulaciones, setPostulaciones] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [errorCarga, setErrorCarga] = useState('')
  // postulación abierta en el detalle (null = cerrado)
  const [detalle, setDetalle] = useState(null)
  // postulación a la que se le está agendando la entrevista (null = popup cerrado)
  const [agendando, setAgendando] = useState(null)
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

  async function recargar(texto, tipo = 'exito') {
    try {
      setPostulaciones(await getPostulaciones())
      setMensaje({ tipo, texto })
    } catch {
      setMensaje({ tipo: 'error', texto: 'El cambio se guardó, pero no se pudo actualizar la tabla. Recarga la página.' })
    }
  }

  function cambiarVista(nuevaVista) {
    setVista(nuevaVista)
    setMensaje(null)
  }

  // EntrevistaForm avisa si el correo al postulante salió (true) o falló (false)
  function entrevistaAgendada(correoEnviado) {
    setAgendando(null)
    if (correoEnviado) {
      recargar('Entrevista agendada: se le envió un correo al postulante con la fecha')
    } else {
      recargar('Entrevista agendada, pero no se pudo enviar el correo: avísale al postulante por teléfono', 'error')
    }
  }

  async function aceptar(p) {
    const pregunta = `¿Aceptar a ${p.nombre_postulante} como ${CARGOS_POSTULACION[p.cargo]}? ` +
      'Se le creará una cuenta en la intranet y se le enviará una contraseña temporal por correo.'
    if (!window.confirm(pregunta)) return
    setTrabajando(true)
    try {
      const respuesta = await aceptarPostulacion(p.id_postulacion)
      if (respuesta.correo_enviado) {
        await recargar(`${p.nombre_postulante} fue aceptado/a: se le envió un correo a ${p.correo} con su RUT y una contraseña temporal`)
      } else {
        // Si el correo falló, el backend devuelve la contraseña temporal UNA sola vez para que la Admin la entregue
        await recargar(
          `${p.nombre_postulante} fue aceptado/a, pero no se pudo enviar el correo. Entrégale estos datos en persona ` +
          `o por teléfono (no se volverán a mostrar): RUT ${p.rut_postulante}, contraseña temporal ${respuesta.contrasena_temporal}`,
          'error',
        )
      }
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    } finally {
      setTrabajando(false)
    }
  }

  async function rechazar(p) {
    if (!window.confirm(`¿Rechazar la postulación de ${p.nombre_postulante}?`)) return
    setTrabajando(true)
    try {
      await rechazarPostulacion(p.id_postulacion)
      await recargar(`Postulación de ${p.nombre_postulante} rechazada`)
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    } finally {
      setTrabajando(false)
    }
  }

  // El detalle avisa qué botón se apretó: se cierra el detalle y se hace la acción
  function elegirAccion(accion) {
    const p = detalle
    setDetalle(null)
    setMensaje(null)
    if (accion === 'entrevista') setAgendando(p)
    if (accion === 'aceptar') aceptar(p)
    if (accion === 'rechazar') rechazar(p)
  }

  return (
    <div className="donation-contenido">
      <div className="inventory-table-container" aria-busy={estado === 'cargando' || trabajando}>
        <div className="donation-barra">
          <div className="donation-vistas" role="group" aria-label="Vista de postulaciones">
            {VISTAS.map(({ clave, etiqueta }) => (
              <button
                key={clave}
                type="button"
                className="donation-vista"
                aria-pressed={vista === clave}
                onClick={() => cambiarVista(clave)}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        </div>

        {mensaje && (
          <p className={`postulacion-mensaje postulacion-mensaje--${mensaje.tipo}`} role="status">
            {mensaje.texto}
          </p>
        )}
        {estado === 'cargando' && <p role="status">Cargando postulaciones...</p>}
        {estado === 'error' && (
          <p className="postulacion-mensaje postulacion-mensaje--error" role="alert">
            No se pudieron cargar las postulaciones: {errorCarga}
          </p>
        )}

        {estado === 'listo' && (
          <div className="inventory-table-scroll">
            <table className="inventory-table">
              <caption>{vista === 'revision' ? 'Postulaciones en revisión' : 'Postulaciones aceptadas y rechazadas'}</caption>
              <thead>
                <tr>
                  <th scope="col">Postulante</th>
                  <th scope="col">Cargo</th>
                  <th scope="col">Fecha</th>
                  <th scope="col">{vista === 'revision' ? 'Entrevista' : 'Resuelta el'}</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {visibles.length === 0 ? (
                  <tr>
                    <td className="inventory-empty" colSpan={5}>
                      {vista === 'revision' ? 'No hay postulaciones en revisión.' : 'Todavía no hay postulaciones resueltas.'}
                    </td>
                  </tr>
                ) : (
                  visibles.map((p) => (
                    <tr key={p.id_postulacion} className="donation-fila" onClick={() => setDetalle(p)}>
                      <td>
                        {/* el nombre es un botón: así se puede abrir el detalle con el teclado */}
                        <button
                          type="button"
                          className="donation-fila__abrir"
                          onClick={(event) => { event.stopPropagation(); setDetalle(p) }}
                        >
                          {p.nombre_postulante}
                        </button>
                      </td>
                      <td>{CARGOS_POSTULACION[p.cargo] ?? p.cargo}</td>
                      <td>{formatearFecha(p.fecha_postulacion)}</td>
                      <td>
                        {vista === 'revision'
                          ? formatearFechaHora(p.fecha_entrevista)
                          : formatearFecha(p.fecha_resolucion)}
                      </td>
                      <td><EstadoPostulacion estado={p.estado} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detalle && (
        <PostulacionDetalleModal
          postulacion={detalle}
          onClose={() => setDetalle(null)}
          onAccion={elegirAccion}
        />
      )}
      {agendando && (
        <EntrevistaForm
          postulacion={agendando}
          onClose={() => setAgendando(null)}
          onSaved={entrevistaAgendada}
        />
      )}
    </div>
  )
}