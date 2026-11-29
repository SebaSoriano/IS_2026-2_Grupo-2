import { useState } from 'react'
import Modal from '../../schedule/Modal.jsx'
import { agendarVisita } from '../../services/api.js'
// usa los estilos del formulario de donaciones (donation-form, donation-field)
import '../donaciones/DonationForm.css'
import CampoFecha from '../fecha/CampoFecha.jsx'
import { hoyIso } from '../../utils/fechas.js'

const dosDigitos = (numero) => String(numero).padStart(2, '0')

// Separa una visita guardada en { fecha: "AAAA-MM-DD", hora: "HH:MM" } (hora del navegador)
function separarFechaHora(valor) {
  const fecha = new Date(valor)
  return {
    fecha: `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`,
    hora: `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`,
  }
}

// Popup para elegir la fecha y hora de la visita de una solicitud
export default function VisitaForm({ solicitud, onClose, onSaved }) {
  // Si ya tenía visita, se muestra esa fecha para poder cambiarla
  const visitaAnterior = solicitud.fecha_visita
    ? separarFechaHora(solicitud.fecha_visita)
    : { fecha: '', hora: '' }
  const [fecha, setFecha] = useState(visitaAnterior.fecha)
  const [hora, setHora] = useState(visitaAnterior.hora)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function guardar(event) {
    event.preventDefault()
    setError('')
    setEnviando(true)
    try {
      const respuesta = await agendarVisita(solicitud.id_solicitud, `${fecha}T${hora}`)
      // Se le avisa a AdoptionSection si el correo al adoptante salió o no
      onSaved(respuesta.correo_enviado)
    } catch (errorGuardar) {
      // Si es un error de validación, se muestra el mensaje del campo
      setError(errorGuardar.details?.[0]?.mensaje ?? errorGuardar.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal title="Agendar visita" onClose={onClose}>
      <form className="donation-form" onSubmit={guardar}>
        <p>
          <strong>{solicitud.adoptante.nombre_adoptante ?? 'Adoptante'}</strong> quiere adoptar a{' '}
          <strong>{solicitud.animal.nombre_animal}</strong>. Al agendar la visita, el animal
          queda <strong>en proceso de adopción</strong>.
        </p>

        <label className="donation-field">
          Fecha de la visita
          {/* Se escribe como DD-MM-AAAA; CampoFecha entrega "AAAA-MM-DD" */}
          <CampoFecha
            name="fecha_visita"
            value={fecha}
            onChange={(event) => setFecha(event.target.value)}
            min={hoyIso()}
            required
          />
        </label>

        <label className="donation-field">
          Hora de la visita
          <input
            type="time"
            value={hora}
            onChange={(event) => setHora(event.target.value)}
            required
          />
        </label>

        {error && <p className="donation-form__error" role="alert">{error}</p>}

        <div className="modal__actions">
          <button type="button" className="modal__button" onClick={onClose} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="modal__button modal__button--primary" disabled={enviando}>
            {enviando ? 'Guardando...' : 'Agendar visita'}
          </button>
        </div>
      </form>
    </Modal>
  )
}