import Modal from '../../schedule/Modal.jsx'
import { urlCv } from '../../services/api.js'
import { CARGOS_POSTULACION, ESTADOS_POSTULACION } from '../../data/estados.js'
// usa los estilos del detalle de donaciones (donation-detalle, donation-badge)
import '../donaciones/DonationSection.css'
import './PostulacionSection.css'
import { ESTADOS_ABIERTOS, formatearDia, formatearFecha, formatearFechaHora } from './PostulacionFormato.js'

// Etiqueta de color con el estado (los colores están en PostulacionSection.css)
export function EstadoPostulacion({ estado }) {
  return (
    <span className={`donation-badge postulacion-badge--${estado}`}>
      {ESTADOS_POSTULACION[estado] ?? estado}
    </span>
  )
}

// una fila "etiqueta: valor" de la lista de datos
function Dato({ etiqueta, children }) {
  return (
    <>
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </>
  )
}

// Detalle completo de una postulación y sus acciones.
// onAccion recibe el nombre de la acción elegida: 'entrevista', 'aceptar' o 'rechazar'
export default function PostulacionDetalleModal({ postulacion, onClose, onAccion }) {
  const abierta = ESTADOS_ABIERTOS.includes(postulacion.estado)

  return (
    <Modal
      title={`Postulación de ${postulacion.nombre_postulante}`}
      onClose={onClose}
      className="donation-modal-detalle"
    >
      <dl className="donation-detalle">
        <Dato etiqueta="Cargo">{CARGOS_POSTULACION[postulacion.cargo] ?? postulacion.cargo}</Dato>
        <Dato etiqueta="Estado"><EstadoPostulacion estado={postulacion.estado} /></Dato>
        <Dato etiqueta="Fecha de postulación">{formatearDia(postulacion.fecha_postulacion)}</Dato>
        <Dato etiqueta="RUT">{postulacion.rut_postulante}</Dato>
        <Dato etiqueta="Correo">{postulacion.correo}</Dato>
        <Dato etiqueta="Teléfono">{postulacion.telefono}</Dato>
        <Dato etiqueta="Fecha de nacimiento">{formatearFecha(postulacion.fecha_nacimiento)}</Dato>
        <Dato etiqueta="Entrevista">{formatearFechaHora(postulacion.fecha_entrevista)}</Dato>
        {!abierta && <Dato etiqueta="Resuelta el">{formatearDia(postulacion.fecha_resolucion)}</Dato>}
        <Dato etiqueta="Currículum">
          {postulacion.cv ? (
            <a href={urlCv(postulacion.id_postulacion)} target="_blank" rel="noreferrer">
              Ver PDF en una pestaña nueva
            </a>
          ) : 'No adjuntó'}
        </Dato>
      </dl>

      {postulacion.motivacion && (
        <section className="donation-detalle__seccion">
          <h3>Por qué quiere ser parte del refugio</h3>
          <p className="postulacion-motivacion">{postulacion.motivacion}</p>
        </section>
      )}

      <div className="modal__actions">
        <button type="button" className="modal__button" onClick={onClose}>
          Cerrar
        </button>
        {/* Aceptar y rechazar se puede en cualquier momento mientras siga abierta, con o sin entrevista */}
        {abierta && (
          <>
            <button type="button" className="modal__button modal__button--danger" onClick={() => onAccion('rechazar')}>
              Rechazar
            </button>
            <button type="button" className="modal__button" onClick={() => onAccion('entrevista')}>
              {postulacion.estado === 'entrevista_agendada' ? 'Cambiar entrevista' : 'Agendar entrevista'}
            </button>
            <button type="button" className="modal__button modal__button--primary" onClick={() => onAccion('aceptar')}>
              Aceptar
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}