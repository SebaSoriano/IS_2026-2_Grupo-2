import { useState } from 'react'
import Modal from '../../schedule/Modal.jsx'
import { agendarEntrevista } from '../../services/api.js'
import { CARGOS_POSTULACION } from '../../data/estados.js'
// usa los estilos del formulario de donaciones (donation-form, donation-field)
import '../donaciones/DonationForm.css'

const Formulario = 'form'
const Entrada = 'input'

// Convierte una fecha al formato del input datetime-local: "AAAA-MM-DDTHH:MM"
function formatoInput(fecha) {
  const dosDigitos = (numero) => String(numero).padStart(2, '0')
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}` +
    `T${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`
}

// Popup para elegir la fecha y hora de la entrevista de una postulación
export default function EntrevistaForm({ postulacion, onClose, onSaved }) {
  // Si ya tenía entrevista, se muestra esa fecha para poder cambiarla
  const [fecha, setFecha] = useState(
    postulacion.fecha_entrevista ? formatoInput(new Date(postulacion.fecha_entrevista)) : '',
  )
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function guardar(event) {
    event.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const respuesta = await agendarEntrevista(postulacion.id_postulacion, new Date(fecha).toISOString())
      // Se le avisa a PostulacionSection si el correo salió o no
      onSaved(respuesta.correo_enviado)
    } catch (errorGuardar) {
      setError(errorGuardar.details?.[0]?.mensaje ?? errorGuardar.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal title="Agendar entrevista" onClose={onClose}>
      <Formulario className="donation-form" onSubmit={guardar}>
        <p>
          <strong>{postulacion.nombre_postulante}</strong> postula como{' '}
          <strong>{CARGOS_POSTULACION[postulacion.cargo]}</strong>. Al agendar, le llegará un
          correo a <strong>{postulacion.correo}</strong> con la fecha y hora.
        </p>

        <label className="donation-field">
          Fecha y hora de la entrevista
          <Entrada
            type="datetime-local"
            value={fecha}
            onChange={(event) => setFecha(event.target.value)}
            min={formatoInput(new Date())}
            required
          />
        </label>

        {error && <p className="donation-form__error" role="alert">{error}</p>}

        <div className="modal__actions">
          <button type="button" className="modal__button" onClick={onClose} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="modal__button modal__button--primary" disabled={enviando}>
            {enviando ? 'Guardando...' : 'Agendar entrevista'}
          </button>
        </div>
      </Formulario>
    </Modal>
  )
}