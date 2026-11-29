import { useEffect, useState } from 'react'
import Modal from '../../schedule/Modal.jsx'
import { actualizarAdoptante, getAdoptantes, urlCertificado } from '../../services/api.js'
import { TIPOS_VIVIENDA } from '../../data/estados.js'
// usa los estilos de los formularios de donaciones y de la tabla de adopciones
import '../donaciones/DonationForm.css'
import './AdoptantesModal.css'

// Pasa un adoptante de la base de datos a los valores del formulario (todo como texto)
function formularioDesdeAdoptante(adoptante) {
  return {
    nombre_adoptante: adoptante.nombre_adoptante ?? '',
    direccion: adoptante.direccion,
    telefono: adoptante.telefono,
    correo: adoptante.correo,
    tipo_vivienda: adoptante.tipo_vivienda,
    observaciones_adoptante: adoptante.observaciones_adoptante ?? '',
  }
}

// Popup (solo Admin) con la lista de adoptantes registrados.
// "Modificar" cambia el contenido del mismo popup por un formulario con los datos de esa persona.
export default function AdoptantesModal({ onClose }) {
  const [adoptantes, setAdoptantes] = useState([])
  const [estado, setEstado] = useState('cargando') // 'cargando', 'listo' o 'error'
  const [errorCarga, setErrorCarga] = useState('')
  // Adoptante que se está modificando (null = se ve la lista)
  const [editando, setEditando] = useState(null)
  const [formulario, setFormulario] = useState(null)
  const [errores, setErrores] = useState({})
  const [mensajeError, setMensajeError] = useState('')
  const [enviando, setEnviando] = useState(false)
  // Para avisarle a AdoptionSection al cerrar si hay que recargar sus tablas
  const [huboCambios, setHuboCambios] = useState(false)
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    let activo = true
    getAdoptantes()
      .then((lista) => {
        if (!activo) return
        setAdoptantes(lista)
        setEstado('listo')
      })
      .catch((error) => {
        if (!activo) return
        setErrorCarga(error.message)
        setEstado('error')
      })
    return () => {
      activo = false
    }
  }, [])

  function empezarAModificar(adoptante) {
    setEditando(adoptante)
    setFormulario(formularioDesdeAdoptante(adoptante))
    setErrores({})
    setMensajeError('')
    setAviso('')
  }

  function volverALista() {
    if (enviando) return
    setEditando(null)
    setFormulario(null)
  }

  function cambiarCampo(event) {
    setFormulario({ ...formulario, [event.target.name]: event.target.value })
  }

  async function guardar(event) {
    event.preventDefault()
    setErrores({})
    setMensajeError('')
    setEnviando(true)

    const datos = {
      nombre_adoptante: formulario.nombre_adoptante,
      direccion: formulario.direccion,
      telefono: formulario.telefono.trim(),
      correo: formulario.correo.trim(),
      tipo_vivienda: formulario.tipo_vivienda,
      observaciones_adoptante: formulario.observaciones_adoptante,
    }

    try {
      const actualizado = await actualizarAdoptante(editando.id_adoptante, datos)
      // Se reemplaza en la lista SOLO el adoptante modificado (los demás quedan igual)
      setAdoptantes(
        adoptantes.map((actual) =>
          actual.id_adoptante === actualizado.id_adoptante ? { ...actual, ...actualizado } : actual,
        ),
      )
      setHuboCambios(true)
      setAviso(`Se guardaron los datos de ${actualizado.nombre_adoptante}`)
      setEditando(null)
      setFormulario(null)
    } catch (error) {
      if (error.details && error.details.length > 0) {
        const erroresPorCampo = {}
        for (const detalle of error.details) {
          erroresPorCampo[detalle.campo] = detalle.mensaje
        }
        setErrores(erroresPorCampo)
        setMensajeError('Revisa los campos marcados')
      } else {
        setMensajeError(error.message)
      }
    } finally {
      setEnviando(false)
    }
  }

  // La x, Escape y el click fuera llaman a esta función
  function cerrar() {
    if (enviando) return
    onClose(huboCambios)
  }

  return (
    <Modal
      title={editando ? `Modificar a ${editando.nombre_adoptante ?? 'adoptante'}` : 'Adoptantes registrados'}
      onClose={cerrar}
      className="adoptantes-modal"
    >
      {/* ---------- Vista 1: la lista ---------- */}
      {!editando && (
        <>
          {estado === 'cargando' && <p role="status">Cargando adoptantes...</p>}
          {estado === 'error' && (
            <p className="donation-form__error" role="alert">
              No se pudieron cargar los adoptantes: {errorCarga}
            </p>
          )}
          {aviso && <p className="adoptantes-modal__aviso" role="status">{aviso}</p>}

          {estado === 'listo' && (
            <div className="adoption-table-scroll">
              <table className="adoption-table">
                <caption>Adoptantes registrados</caption>
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col">Teléfono</th>
                    <th scope="col">Correo</th>
                    <th scope="col">Dirección</th>
                    <th scope="col">Vivienda</th>
                    <th scope="col">Certificado</th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {adoptantes.length === 0 ? (
                    <tr>
                      <td className="adoption-table-empty" colSpan="7">
                        No hay adoptantes registrados.
                      </td>
                    </tr>
                  ) : (
                    adoptantes.map((adoptante) => (
                      <tr key={adoptante.id_adoptante}>
                        <td>{adoptante.nombre_adoptante ?? '—'}</td>
                        <td>{adoptante.telefono}</td>
                        <td>{adoptante.correo}</td>
                        <td>{adoptante.direccion}</td>
                        <td>{TIPOS_VIVIENDA[adoptante.tipo_vivienda] ?? '—'}</td>
                        <td>
                          {adoptante.certificado_antecedentes ? (
                            <a href={urlCertificado(adoptante.id_adoptante)} target="_blank" rel="noreferrer">
                              Ver PDF
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="modal__button"
                            onClick={() => empezarAModificar(adoptante)}
                          >
                            Modificar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ---------- Vista 2: el formulario para modificar ---------- */}
      {editando && formulario && (
        <form className="donation-form" onSubmit={guardar}>
          {mensajeError && <p className="donation-form__error" role="alert">{mensajeError}</p>}

          <label className="donation-field">
            Nombre completo
            <input name="nombre_adoptante" value={formulario.nombre_adoptante} onChange={cambiarCampo}
              minLength={2} maxLength={100} required />
            {errores.nombre_adoptante && <span className="donation-form__error">{errores.nombre_adoptante}</span>}
          </label>

          <label className="donation-field">
            Dirección
            <input name="direccion" value={formulario.direccion} onChange={cambiarCampo}
              minLength={5} maxLength={200} required />
            {errores.direccion && <span className="donation-form__error">{errores.direccion}</span>}
          </label>

          <label className="donation-field">
            Teléfono
            <input name="telefono" type="tel" value={formulario.telefono} onChange={cambiarCampo}
              placeholder="+56912345678" required />
            {errores.telefono && <span className="donation-form__error">{errores.telefono}</span>}
          </label>

          <label className="donation-field">
            Correo
            <input name="correo" type="email" value={formulario.correo} onChange={cambiarCampo} required />
            {errores.correo && <span className="donation-form__error">{errores.correo}</span>}
          </label>

          <label className="donation-field">
            Tipo de vivienda
            <select name="tipo_vivienda" value={formulario.tipo_vivienda} onChange={cambiarCampo} required>
              {Object.entries(TIPOS_VIVIENDA).map(([valor, texto]) => (
                <option value={valor} key={valor}>{texto}</option>
              ))}
            </select>
            {errores.tipo_vivienda && <span className="donation-form__error">{errores.tipo_vivienda}</span>}
          </label>

          <label className="donation-field">
            Observaciones (opcional)
            <textarea name="observaciones_adoptante" value={formulario.observaciones_adoptante}
              onChange={cambiarCampo} rows={3} maxLength={500} />
            {errores.observaciones_adoptante && (
              <span className="donation-form__error">{errores.observaciones_adoptante}</span>
            )}
          </label>

          <div className="modal__actions">
            <button type="button" className="modal__button" onClick={volverALista} disabled={enviando}>
              Volver a la lista
            </button>
            <button type="submit" className="modal__button modal__button--primary" disabled={enviando}>
              {enviando ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}