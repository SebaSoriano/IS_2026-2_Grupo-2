import { useEffect, useState } from 'react'
import { getAnimales } from '../../services/api.js'
import { ESTADOS_ANIMAL, SEXOS_ANIMAL } from '../../data/estados.js'
import AnimalForm from './AnimalForm.jsx'
import { textoEdad } from '../../utils/edad.js'
import AnimalFiltros from './AnimalFiltros.jsx'
import AnimalCarrusel from './AnimalCarrusel.jsx'
import HistorialTarjetas from '../historialMedico/HistorialTarjetas.jsx'
import './AnimalSection.css'
// Se importa para usar los estilos de las tarjetas y de los botones Tabla/Tarjetas
import '../historialMedico/HistorialSection.css'
import { usePermisos } from '../../sesion/sesion.js'

// Cantidad de animales por página, la misma que usan Historial Médico y Adopción.
// La paginación se hace en el navegador: GET /api/animales entrega la lista completa
// (no recibe página ni límite) y el frontend muestra solo un pedazo de 15 animales.
// Se usa para las dos vistas: en Tarjetas también se ven 15 animales por página.
const ANIMALES_POR_PAGINA = 15

export default function AnimalSection() {
  // todos los roles ven "Añadir Animal" (puedeAgregar);
  // "Modificar" y "Eliminar" solo los ven Admin y Veterinaria (puedeEditar), el Voluntario no
  const { puedeAgregar, puedeEditar } = usePermisos()
  const [animales, setAnimales] = useState([])
  // Estado de la carga: 'cargando', 'listo' o 'error'
  const [estado, setEstado] = useState('cargando')
  const [errorCarga, setErrorCarga] = useState('')
  // id del animal seleccionado (null = ninguno)
  const [seleccionadoId, setSeleccionadoId] = useState(null)
  // Qué popup está abierto: null (ninguno), 'crear' o 'modificar'
  const [formularioAbierto, setFormularioAbierto] = useState(null)
  const [mensaje, setMensaje] = useState(null)
  // Cómo se muestran los animales: 'tabla' o 'tarjetas'
  const [vista, setVista] = useState('tabla')

  // Filtros aplicados con "Buscar" ({} = sin filtros)
  const [filtros, setFiltros] = useState({})
  // true = el popup del carrusel de fotos está abierto
  const [carruselAbierto, setCarruselAbierto] = useState(false)
  // Página que se está viendo (empieza en 1). La comparten la tabla y las tarjetas
  const [pagina, setPagina] = useState(1)

  // Pedir los animales al entrar a la pestaña y cada vez que cambian los filtros.
  // "cancelado" evita que una respuesta vieja pise a una nueva si se busca dos veces seguidas
  // (al cambiar los filtros, React ejecuta el return de la búsqueda anterior)
  useEffect(() => {
    let cancelado = false

    getAnimales(filtros)
      .then((lista) => {
        if (cancelado) return
        setAnimales(lista)
        setEstado('listo')
      })
      .catch((error) => {
        if (cancelado) return
        setErrorCarga(error.message)
        setEstado('error')
      })

    return () => {
      cancelado = true
    }
  }, [filtros])

  // Lo llama AnimalFiltros al apretar "Buscar" o "Limpiar filtros"
  function buscar(nuevosFiltros) {
    setFiltros(nuevosFiltros)
    setSeleccionadoId(null)
    setMensaje(null)
    // Con otros filtros la lista cambia, así que se vuelve a la primera página
    setPagina(1)
  }

  // ¿Hay algún filtro con valor? Sirve para elegir el mensaje cuando la lista sale vacía
  const hayFiltros = Object.values(filtros).some((valor) => valor !== '')

  const animalSeleccionado =
    animales.find((animal) => animal.id_animal === seleccionadoId) ?? null

  const totalPaginas = Math.max(1, Math.ceil(animales.length / ANIMALES_POR_PAGINA))
  // Si la página guardada ya no existe se muestra la última que queda
  const paginaActual = Math.min(pagina, totalPaginas)
  // slice(inicio, fin) saca una copia de la lista desde "inicio" hasta antes de "fin".
  const inicio = (paginaActual - 1) * ANIMALES_POR_PAGINA
  const animalesDeLaPagina = animales.slice(inicio, inicio + ANIMALES_POR_PAGINA)

  function cambiarPagina(nuevaPagina) {
    setPagina(nuevaPagina)
    setSeleccionadoId(null)
  }

  // Si se aprieta el animal que ya estaba seleccionado, se deselecciona;
  // si se aprieta otro, se selecciona ese
  function alternarSeleccion(id) {
    if (seleccionadoId === id) {
      setSeleccionadoId(null)
    } else {
      setSeleccionadoId(id)
    }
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
  
  // AnimalCarrusel llama a esta función después de eliminar una foto:
  // se reemplaza el animal en la lista para que la tabla y el carrusel muestren las fotos que quedan
  function fotoEliminada(animal) {
    setAnimales(
      animales.map((actual) =>
        actual.id_animal === animal.id_animal ? { ...actual, ...animal } : actual,
      ),
    )
    setMensaje({ tipo: 'exito', texto: 'Foto eliminada' })
  }

  // AnimalForm llama a esta función cuando el backend guardó el animal
  function animalGuardado(animal, avisoFoto) {
    if (formularioAbierto === 'crear') {
      // fotos: [] va primero: si el backend devolvió fotos, las de "animal" la reemplazan
      // (el backend ya devuelve estado_animal: 'disponible')
      setAnimales([{ fotos: [], ...animal }, ...animales])
      // El animal nuevo queda primero en la lista, así que se vuelve a la página 1 para verlo
      setPagina(1)
      setMensaje({ tipo: 'exito', texto: `Animal registrado con el id ${animal.nombre_animal}` })
    } else {
      setAnimales(
        animales.map((actual) =>
          actual.id_animal === animal.id_animal ? { ...actual, ...animal } : actual,
        ),
      )
      setMensaje({ tipo: 'exito', texto: `Animal ${animal.nombre_animal} modificado` })
    }

    // Si el animal se guardó pero la foto falló, se avisa
    if (avisoFoto) {
      setMensaje({
        tipo: 'error',
        texto: `El animal se guardó, pero la foto no se pudo subir: ${avisoFoto}`,
      })
    }

    setFormularioAbierto(null)
  }

  return (
    <>
      <div
        className="area-actions area-actions--animales"
        role="group"
        aria-label="Acciones de animales"
      >
        {puedeAgregar && (
          <button className="area-action" type="button" onClick={abrirCrear}>
            Añadir Animal
          </button>
        )}
        {puedeEditar && (
          <>
            <button
              className="area-action"
              type="button"
              onClick={abrirModificar}
              disabled={!animalSeleccionado}
            >
              Modificar Animal
            </button>

            {!animalSeleccionado && (
              <p className="animal-actions-help">
                Selecciona un animal para modificarlo o ver sus fotos. Apriétalo otra vez
                para deseleccionarlo.
              </p>
            )}
          </>
        )}
        {/* Ver las fotos lo puede hacer cualquier rol; eliminarlas solo Admin y Veterinaria */}
        <button
          className="area-action"
          type="button"
          onClick={() => setCarruselAbierto(true)}
          disabled={!animalSeleccionado}
        >
          Ver Fotos
        </button>
      </div>

      <div className="animal-table-container" aria-busy={estado === 'cargando'}>
        {/* Barra de filtros; también trae los botones Tabla / Tarjetas */}
        <AnimalFiltros onBuscar={buscar} vista={vista} onCambiarVista={setVista} />

        {mensaje && (
          <p className={`animal-message animal-message--${mensaje.tipo}`} role="status">
            {mensaje.texto}
          </p>
        )}
        {estado === 'cargando' && <p role="status">Cargando animales...</p>}
        {estado === 'error' && (
          <p className="animal-message animal-message--error" role="alert">
            No se pudieron cargar los animales: {errorCarga}
          </p>
        )}

        {estado === 'listo' && (
          <div className="historial-tabla-bloque">
            <div className="historial-tabla-bloque__encabezado">
              <h3 className="historial-tabla-bloque__titulo" id="animal-tabla-titulo">
                Animales registrados ({animales.length} en total)
              </h3>

              {/* La paginación solo aparece si hay más de una página */}
              {totalPaginas > 1 && (
                <nav className="historial-paginacion" aria-label="Páginas de animales">
                  <button
                    type="button"
                    onClick={() => cambiarPagina(paginaActual - 1)}
                    disabled={paginaActual === 1}
                  >
                    Anterior
                  </button>
                  <span>
                    Página {paginaActual} de {totalPaginas}
                  </span>
                  <button
                    type="button"
                    onClick={() => cambiarPagina(paginaActual + 1)}
                    disabled={paginaActual === totalPaginas}
                  >
                    Siguiente
                  </button>
                </nav>
              )}
            </div>

            {/* Vista Tarjetas: solo los animales de la página actual */}
            {vista === 'tarjetas' && (
              <div className="animal-tarjetas-pagina">
                <HistorialTarjetas
                  animales={animalesDeLaPagina}
                  seleccionadoId={seleccionadoId}
                  onElegirAnimal={(animal) => alternarSeleccion(animal.id_animal)}
                />
              </div>
            )}

            {/* Vista Tabla: solo los animales de la página actual */}
            {vista === 'tabla' && (
              <div className="historial-tabla-bloque__scroll">
                <table className="animal-table" aria-labelledby="animal-tabla-titulo">
                  <thead>
                    <tr>
                      <th scope="col">Seleccionar</th>
                      <th scope="col">Foto</th>
                      <th scope="col">Nombre</th>
                      <th scope="col">Especie</th>
                      <th scope="col">Sexo</th>
                      <th scope="col">Vía de ingreso</th>
                      <th scope="col">Edad</th>
                      <th scope="col">Peso (kg)</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {animales.length === 0 ? (
                      <tr>
                        <td className="animal-table-empty" colSpan="10">
                          {hayFiltros
                            ? 'No hay animales que coincidan con los filtros.'
                            : 'No hay animales registrados.'}
                        </td>
                      </tr>
                    ) : (
                      animalesDeLaPagina.map((animal) => (
                        <tr
                          key={animal.id_animal}
                          className={animal.id_animal === seleccionadoId ? 'is-selected' : ''}
                          onClick={() => alternarSeleccion(animal.id_animal)}
                        >
                          <td>
                            {/* checkbox en vez de radio: un radio no se puede desmarcar */}
                            <input
                              type="checkbox"
                              aria-label={`Seleccionar animal ${animal.nombre_animal}`}
                              checked={animal.id_animal === seleccionadoId}
                              onChange={() => alternarSeleccion(animal.id_animal)}
                              onClick={(event) => event.stopPropagation()}
                            />
                          </td>
                          <td>
                            {animal.foto_animal ? (
                              <img
                                className="animal-table__foto"
                                src={animal.foto_animal}
                                alt={`Foto de ${animal.nombre_animal}`}
                              />
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>{animal.nombre_animal || '—'}</td>
                          <td>{animal.especie_animal}</td>
                          <td>{SEXOS_ANIMAL[animal.sexo_animal] ?? '—'}</td>
                          <td>{animal.via_ingreso}</td>
                          <td>{textoEdad(animal.fecha_nacimiento_animal)}</td>
                          <td>{animal.peso_animal}</td>
                          <td>
                            {/* la clase cambia el color según el estado (ver AnimalSection.css) */}
                            <span className={`animal-estado animal-estado--${animal.estado_animal}`}>
                              {ESTADOS_ANIMAL[animal.estado_animal] ?? animal.estado_animal}
                            </span>
                          </td>
                          <td>{animal.observaciones_animal || '—'}</td>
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
        <AnimalForm
          animal={formularioAbierto === 'modificar' ? animalSeleccionado : null}
          onClose={cerrarFormulario}
          onSaved={animalGuardado}
        />
      )}
            {carruselAbierto && animalSeleccionado && (
        <AnimalCarrusel
          animal={animalSeleccionado}
          puedeEliminar={puedeEditar && animalSeleccionado.estado_animal !== 'adoptado'}
          onClose={() => setCarruselAbierto(false)}
          onFotoEliminada={fotoEliminada}
        />
      )}
    </>
  )
}