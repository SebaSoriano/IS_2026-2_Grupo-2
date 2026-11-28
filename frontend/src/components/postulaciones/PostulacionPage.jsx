import { useState } from 'react'
import { enviarPostulacion } from '../../services/api.js'
import { CARGOS_POSTULACION } from '../../data/estados.js'
// usa los mismos estilos que el formulario público de adopción (adoptar__...)
import '../adopciones/AdoptionRequestPage.css'

// Etiquetas HTML guardadas en constantes (funcionan igual que escribirlas directo)
const Formulario = 'form'
const Entrada = 'input'
const Selector = 'select'
const Opcion = 'option'
const AreaTexto = 'textarea'
const Imagen = 'img'

// El CV: solo PDF y máximo 5 MB (lo mismo que revisa el backend)
const TAMANO_MAXIMO_CV = 5 * 1024 * 1024

// Campos del formulario: los datos con que se crea la cuenta de la intranet si la aceptan
const formularioVacio = {
  rut_postulante: '',
  nombre_postulante: '',
  correo: '',
  telefono: '',
  fecha_nacimiento: '',
  cargo: '',
  motivacion: '',
}

// Fecha de hoy como AAAA-MM-DD (para no dejar elegir una fecha de nacimiento futura)
function fechaDeHoy() {
  const hoy = new Date()
  const mes = String(hoy.getMonth() + 1).padStart(2, '0')
  const dia = String(hoy.getDate()).padStart(2, '0')
  return `${hoy.getFullYear()}-${mes}-${dia}`
}

// Página pública /postular. La abre el botón "SE VOLUNTARIO" de la página principal.
export default function PostulacionPage() {
  const [formulario, setFormulario] = useState(formularioVacio)
  const [cv, setCv] = useState(null)
  const [errores, setErrores] = useState({})
  const [mensajeError, setMensajeError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviada, setEnviada] = useState(false)

  const esVeterinario = formulario.cargo === 'veterinario'

  function cambiarCampo(event) {
    setFormulario({ ...formulario, [event.target.name]: event.target.value })
  }

  // Al elegir el archivo: revisa que sea PDF y que no pese más de 5 MB
  function elegirCv(event) {
    const archivo = event.target.files[0] ?? null
    let error
    if (archivo && archivo.type !== 'application/pdf') error = 'El currículum debe ser un archivo PDF'
    else if (archivo && archivo.size > TAMANO_MAXIMO_CV) error = 'El currículum puede pesar como máximo 5 MB'

    setErrores({ ...errores, cv: error })
    if (error) {
      event.target.value = ''
      setCv(null)
      return
    }
    setCv(archivo)
  }

  async function enviar(event) {
    event.preventDefault()
    setErrores({})
    setMensajeError('')

    if (esVeterinario && !cv) {
      setErrores({ cv: 'Para postular como veterinario debes adjuntar tu currículum' })
      setMensajeError('Revisa los campos marcados')
      return
    }

    // FormData: lleva los campos de texto y el archivo en la misma petición
    // (confirmar_contrasena no se envía: solo sirve para revisar que se escribió bien)
    const formData = new FormData()
    for (const campo of ['rut_postulante', 'nombre_postulante', 'correo', 'telefono', 'fecha_nacimiento', 'cargo']) {
      formData.append(campo, formulario[campo].trim())
    }
    if (formulario.motivacion.trim() !== '') formData.append('motivacion', formulario.motivacion)
    if (cv) formData.append('cv', cv)

    setEnviando(true)
    try {
      await enviarPostulacion(formData)
      setEnviada(true)
    } catch (error) {
      if (error.details && error.details.length > 0) {
        const erroresPorCampo = {}
        for (const detalle of error.details) {
          erroresPorCampo[detalle.campo] = detalle.mensaje
        }
        setErrores(erroresPorCampo)
        setMensajeError('Revisa los campos marcados')
      } else {
        // ej: 409 "Ya tienes una postulación en revisión", o el servidor no responde
        setMensajeError(error.message)
      }
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="adoptar">
      <header className="adoptar__header">
        <Imagen className="adoptar__logo" src="/logo_straypaws.png" alt="Stray Paws" />
        <a className="adoptar__volver" href="/">← Volver al inicio</a>
      </header>

      {enviada ? (
        <section className="adoptar__tarjeta">
          <h1>¡Gracias por postular!</h1>
          <p>
            Recibimos tu postulación. El refugio la revisará y te escribirá a{' '}
            <strong>{formulario.correo}</strong> para coordinar una entrevista.
          </p>
          <a className="adoptar__boton" href="/">Volver al inicio</a>
        </section>
      ) : (
        <section className="adoptar__tarjeta">
          <div>
            <h1>Postula para ser parte del refugio</h1>
            <p>
              Si te aceptan, te enviaremos por correo una contraseña para entrar a la intranet con tu RUT.
            </p>
          </div>

          <Formulario className="adoptar__formulario" onSubmit={enviar}>
            {mensajeError && <p className="adoptar__error" role="alert">{mensajeError}</p>}

            <label className="adoptar__campo">
              ¿A qué cargo postulas?
              <Selector name="cargo" value={formulario.cargo} onChange={cambiarCampo} required>
                <Opcion value="">Selecciona una opción</Opcion>
                {Object.entries(CARGOS_POSTULACION).map(([valor, texto]) => (
                  <Opcion value={valor} key={valor}>{texto}</Opcion>
                ))}
              </Selector>
              {errores.cargo && <span className="adoptar__error">{errores.cargo}</span>}
            </label>

            <label className="adoptar__campo">
              RUT (sin puntos y con guion)
              <Entrada name="rut_postulante" value={formulario.rut_postulante} onChange={cambiarCampo}
                placeholder="12345678-9" pattern="\d{7,8}-[\dkK]" required />
              {errores.rut_postulante && <span className="adoptar__error">{errores.rut_postulante}</span>}
            </label>

            <label className="adoptar__campo">
              Nombre completo
              <Entrada name="nombre_postulante" value={formulario.nombre_postulante} onChange={cambiarCampo}
                minLength={2} maxLength={100} autoComplete="name" required />
              {errores.nombre_postulante && <span className="adoptar__error">{errores.nombre_postulante}</span>}
            </label>

            <label className="adoptar__campo">
              Correo electrónico
              <Entrada name="correo" type="email" value={formulario.correo} onChange={cambiarCampo}
                maxLength={100} autoComplete="email" required />
              {errores.correo && <span className="adoptar__error">{errores.correo}</span>}
            </label>

            <label className="adoptar__campo">
              Teléfono
              <Entrada name="telefono" type="tel" value={formulario.telefono} onChange={cambiarCampo}
                placeholder="+56912345678" autoComplete="tel" required />
              {errores.telefono && <span className="adoptar__error">{errores.telefono}</span>}
            </label>

            <label className="adoptar__campo">
              Fecha de nacimiento
              <Entrada name="fecha_nacimiento" type="date" value={formulario.fecha_nacimiento}
                onChange={cambiarCampo} max={fechaDeHoy()} required />
              {errores.fecha_nacimiento && <span className="adoptar__error">{errores.fecha_nacimiento}</span>}
            </label>

            <label className="adoptar__campo">
              Currículum (PDF, máximo 5 MB){esVeterinario ? '' : ' (opcional)'}
              <Entrada type="file" accept="application/pdf" onChange={elegirCv} required={esVeterinario} />
              {errores.cv && <span className="adoptar__error">{errores.cv}</span>}
            </label>

            <label className="adoptar__campo">
              Cuéntanos por qué quieres ser parte del refugio (opcional)
              <AreaTexto name="motivacion" value={formulario.motivacion} onChange={cambiarCampo}
                rows={3} maxLength={500} />
              {errores.motivacion && <span className="adoptar__error">{errores.motivacion}</span>}
            </label>

            <button className="adoptar__boton" type="submit" disabled={enviando}>
              {enviando ? 'Enviando...' : 'Enviar postulación'}
            </button>
          </Formulario>
        </section>
      )}
    </main>
  )
}