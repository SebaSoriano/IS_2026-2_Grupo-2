import { useEffect, useState } from 'react'
import { eliminarUsuario, getUsuarios } from '../../services/api.js'
import { nombreDelRol } from '../../data/roles.js'
import VolunteerForm from './VolunteerForm.jsx'
import PostulacionSection from '../postulaciones/PostulacionSection.jsx'
import '../historialMedico/HistorialSection.css'
import '../inventario/InventorySection.css'
import './VolunteerSection.css'
import { usePermisos } from '../../sesion/sesion.js'

// Botones de vistas
const VISTAS = [
  { clave: 'voluntarios', etiqueta: 'Voluntarios' },
  { clave: 'postulaciones', etiqueta: 'Postulaciones' },
]

// Botones de filros de la vista de postulacion
const FILTROS_POSTULACION = [
  { clave: 'revision', etiqueta: 'En revisión' },
  { clave: 'historial', etiqueta: 'Historial' },
]

// Muestra una fecha de la base de datos como dd-mm-aaaa
function formatearFecha(valor) {
  if (!valor) return '—'
  return new Date(valor).toLocaleDateString('es-CL', { timeZone: 'UTC' })
}

export default function VolunteerSection() {
  // solo el Admin puede añadir, modificar o eliminar voluntarios;
  // la Veterinaria y el Voluntario ven la lista, pero no los botones
  const { puedeGestionarUsuarios } = usePermisos()
  const [usuarios, setUsuarios] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [errorCarga, setErrorCarga] = useState('')
  // RUT del voluntario seleccionado en la tabla (null = ninguno)
  const [seleccionadoRut, setSeleccionadoRut] = useState(null)
  // Qué popup está abierto: null, 'crear' o 'modificar'
  const [formularioAbierto, setFormularioAbierto] = useState(null)
  const [mensaje, setMensaje] = useState(null)
  // 'voluntarios' o 'postulaciones'
  const [vista, setVista] = useState('voluntarios')
  // filtro de postulaciones: 'revision' o 'historial'
  const [filtroPostulacion, setFiltroPostulacion] = useState('revision')

  // Cargar los voluntarios al entrar a la pestaña
  useEffect(() => {
    getUsuarios()
      .then((lista) => {
        setUsuarios(lista)
        setEstado('listo')
      })
      .catch((error) => {
        setErrorCarga(error.message)
        setEstado('error')
      })
  }, [])

  const usuarioSeleccionado = usuarios.find((usuario) => usuario.rut_usuario === seleccionadoRut) ?? null

  function cambiarVista(nuevaVista) {
    setVista(nuevaVista)
    setMensaje(null)
  }

  function abrirCrear() {
    setMensaje(null)
    setFormularioAbierto('crear')
  }

  function abrirModificar() {
    setMensaje(null)
    setFormularioAbierto('modificar')
  }

  function cerrarFormulario() {
    setFormularioAbierto(null)
  }

  // VolunteerForm llama a esta función cuando el backend guardó al voluntario
  function usuarioGuardado(usuario) {
    if (formularioAbierto === 'crear') {
      setUsuarios([usuario, ...usuarios])
      setMensaje({ tipo: 'exito', texto: `Voluntario ${usuario.nombre_usuario} registrado` })
    } else {
      setUsuarios(
        usuarios.map((actual) =>
          actual.rut_usuario === usuario.rut_usuario ? { ...actual, ...usuario } : actual,
        ),
      )
      setMensaje({ tipo: 'exito', texto: `Voluntario ${usuario.nombre_usuario} modificado` })
    }
    setFormularioAbierto(null)
  }

  async function eliminarSeleccionado() {
    if (!usuarioSeleccionado) return

    const confirmado = window.confirm(
      `¿Eliminar a ${usuarioSeleccionado.nombre_usuario} (${usuarioSeleccionado.rut_usuario})?`,
    )
    if (!confirmado) return

    setMensaje(null)
    try {
      await eliminarUsuario(usuarioSeleccionado.rut_usuario)
      setUsuarios(
        usuarios.filter((usuario) => usuario.rut_usuario !== usuarioSeleccionado.rut_usuario),
      )
      setSeleccionadoRut(null)
      setMensaje({ tipo: 'exito', texto: 'Voluntario eliminado' })
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    }
  }

  return (
    <>
      <div
        className="area-actions area-actions--voluntarios"
        role="group"
        aria-label="Acciones de voluntarios"
      >
        {puedeGestionarUsuarios && vista === 'voluntarios' && (
          <>
          <button className="area-action" type="button" onClick={abrirCrear}>
            Añadir Voluntario
          </button>
          <button
            className="area-action"
            type="button"
            onClick={abrirModificar}
            disabled={!usuarioSeleccionado}
          >
            Modificar Voluntario
          </button>
          <button
            className="area-action"
            type="button"
            onClick={eliminarSeleccionado}
            disabled={!usuarioSeleccionado}
          >
            Eliminar Voluntario
          </button>
          {!usuarioSeleccionado && (
            <p className="volunteer-actions-help">
              Selecciona un voluntario en la tabla para modificarlo o eliminarlo.
            </p>
          )}
          </>
        )}
      </div>

      {/* la sección es una grilla de 2 columnas (botones | contenido): el contenido va en un solo bloque */}
      <div className="volunteer-contenido">
        {/* misma cajita de filtros que Historial médico, Animales y Donaciones.
            Solo el Admin la ve, porque es el único que puede revisar postulaciones */}
        {puedeGestionarUsuarios && (
          <div className="historial-filtros volunteer-filtros" role="search" aria-label="Filtrar voluntarios">
            <div className="inventory-views volunteer-filtros__vistas" role="group" aria-label="Vista de voluntarios">
              {VISTAS.map(({ clave, etiqueta }) => (
                <button
                  key={clave}
                  type="button"
                  className="inventory-view-button"
                  aria-pressed={vista === clave}
                  onClick={() => cambiarVista(clave)}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
            {vista === 'postulaciones' && (
              <div className="historial-filtros__vistas" role="group" aria-label="Filtrar postulaciones">
                {FILTROS_POSTULACION.map(({ clave, etiqueta }) => (
                  <button
                    key={clave}
                    type="button"
                    className="historial-filtros__vista"
                    aria-pressed={filtroPostulacion === clave}
                    onClick={() => setFiltroPostulacion(clave)}
                  >
                    {etiqueta}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {vista === 'postulaciones' && <PostulacionSection vista={filtroPostulacion} />}

        {vista === 'voluntarios' && (
          <div className="volunteer-table-container" aria-busy={estado === 'cargando'}>
            {mensaje && (
              <p className={`volunteer-message volunteer-message--${mensaje.tipo}`} role="status">
                {mensaje.texto}
              </p>
            )}
            {estado === 'cargando' && <p role="status">Cargando voluntarios...</p>}
            {estado === 'error' && (
              <p className="volunteer-message volunteer-message--error" role="alert">
                No se pudieron cargar los voluntarios: {errorCarga}
              </p>
            )}
            {estado === 'listo' && (
              <div className="volunteer-table-scroll">
                <table className="volunteer-table">
                  <caption>Voluntarios registrados</caption>
                  <thead>
                    <tr>
                      <th scope="col">Seleccionar</th>
                      <th scope="col">RUT</th>
                      <th scope="col">Nombre</th>
                      <th scope="col">Correo</th>
                      <th scope="col">Teléfono</th>
                      <th scope="col">Fecha de nacimiento</th>
                      <th scope="col">Rol</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuarios.length === 0 ? (
                      <tr>
                        <td className="volunteer-table-empty" colSpan="7">
                          No hay voluntarios registrados.
                        </td>
                      </tr>
                    ) : (
                      usuarios.map((usuario) => (
                        <tr
                          key={usuario.rut_usuario}
                          className={usuario.rut_usuario === seleccionadoRut ? 'is-selected' : ''}
                          onClick={() => setSeleccionadoRut(usuario.rut_usuario)}
                        >
                          <td>
                            <input
                              type="radio"
                              name="voluntario-seleccionado"
                              aria-label={`Seleccionar a ${usuario.nombre_usuario}`}
                              checked={usuario.rut_usuario === seleccionadoRut}
                              onChange={() => setSeleccionadoRut(usuario.rut_usuario)}
                            />
                          </td>
                          <td>{usuario.rut_usuario}</td>
                          <td>{usuario.nombre_usuario}</td>
                          <td>{usuario.correo || '—'}</td>
                          <td>{usuario.telefono || '—'}</td>
                          <td>{formatearFecha(usuario.fecha_nacimiento)}</td>
                          <td>{nombreDelRol(usuario.rol_id)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {formularioAbierto && (
        <VolunteerForm
          usuario={formularioAbierto === 'modificar' ? usuarioSeleccionado : null}
          onClose={cerrarFormulario}
          onSaved={usuarioGuardado}
        />
      )}
    </>
  )
}