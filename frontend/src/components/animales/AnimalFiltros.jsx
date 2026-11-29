import { useEffect, useState } from 'react'
import { getAnimales } from '../../services/api.js'
import Autocompletar from '../Autocompletar.jsx'
import { VIAS_DE_INGRESO } from '../../data/viasIngreso.js'
import { ESTADOS_ANIMAL } from '../../data/estados.js'

// Valores iniciales: todos vacíos significa "sin filtros"
const filtrosVacios = {
  nombre: '',
  especie: '',
  via_ingreso: '',
  estado: '',
  edad_min: '',
  edad_max: '',
}

// Barra de filtros de la sección Animales (basada en HistorialFiltros).
// Guarda lo que se escribe en sus propios campos y solo avisa a AnimalSection al apretar "Buscar".
export default function AnimalFiltros({ onBuscar, vista, onCambiarVista }) {
  const [filtros, setFiltros] = useState(filtrosVacios)

    // Todos los animales (sin filtros), solo para sugerir nombres y especies mientras se escribe
  const [todosLosAnimales, setTodosLosAnimales] = useState([])
  useEffect(() => {
    // "activo" evita guardar la lista si el componente ya se cerró antes de que llegue la respuesta
    let activo = true
    getAnimales()
      .then((lista) => activo && setTodosLosAnimales(lista))
      .catch(() => {}) // sin la lista, los campos se pueden escribir igual, solo que sin sugerencias
    return () => {
      activo = false
    }
  }, [])

  // Opciones con la forma que espera Autocompletar: { valor, texto, detalle }
  // valor = id del animal (debe ser único), texto = nombre, detalle = especie (en gris a la derecha)
  const opcionesNombres = todosLosAnimales.map((animal) => ({
    valor: animal.id_animal,
    texto: animal.nombre_animal,
    detalle: animal.especie_animal,
  }))
  // Especies sin repetir: new Set descarta los duplicados y [... ] lo vuelve a convertir en arreglo
  const especies = [...new Set(['Perro', 'Gato', ...todosLosAnimales.map((animal) => animal.especie_animal)])]
  const opcionesEspecies = especies.map((especie) => ({ valor: especie, texto: especie }))

  // Cambia un solo campo sin tocar los demás (lo usan los Autocompletar)
  function cambiarValor(campo, valor) {
    setFiltros({ ...filtros, [campo]: valor })
  }

  function cambiarCampo(event) {
    setFiltros({ ...filtros, [event.target.name]: event.target.value })
  }

  // preventDefault evita que el <form> recargue la página
  function buscar(event) {
    event.preventDefault()
    onBuscar(filtros)
  }

  // Se vacían los campos y se vuelve a pedir la lista sin filtros
  function limpiar() {
    setFiltros(filtrosVacios)
    onBuscar(filtrosVacios)
  }

  return (
    <form
      className="historial-filtros animal-filtros"
      role="search"
      aria-label="Filtrar animales"
      onSubmit={buscar}
    >
      <label className="historial-filtros__campo">
        Nombre
        <Autocompletar
          name="nombre"
          opciones={opcionesNombres}
          texto={filtros.nombre}
          onCambiarTexto={(texto) => cambiarValor('nombre', texto)}
          onElegir={(opcion) => cambiarValor('nombre', opcion.texto)}
          placeholder="Ej: Firulais"
          maxLength={100}
        />
      </label>

      <label className="historial-filtros__campo">
        Especie
        <Autocompletar
          name="especie"
          opciones={opcionesEspecies}
          texto={filtros.especie}
          onCambiarTexto={(texto) => cambiarValor('especie', texto)}
          onElegir={(opcion) => cambiarValor('especie', opcion.texto)}
          placeholder="Ej: Perro"
          maxLength={100}
        />
      </label>

      <label className="historial-filtros__campo">
        Vía de ingreso
        <select name="via_ingreso" value={filtros.via_ingreso} onChange={cambiarCampo}>
          <option value="">Todas</option>
          {VIAS_DE_INGRESO.map((via) => (
            <option value={via} key={via}>
              {via}
            </option>
          ))}
        </select>
      </label>

      {/* Object.entries convierte { disponible: 'Disponible', ... } en [['disponible', 'Disponible'], ...]:
          la clave es lo que se envía al backend y el texto es lo que se ve. '' = no filtrar */}
      <label className="historial-filtros__campo">
        Estado
        <select name="estado" value={filtros.estado} onChange={cambiarCampo}>
          <option value="">Todos</option>
          {Object.entries(ESTADOS_ANIMAL).map(([valor, texto]) => (
            <option value={valor} key={valor}>
              {texto}
            </option>
          ))}
        </select>
      </label>

      {/* min y max hacen que el navegador no deje buscar con una edad mínima mayor que la máxima */}
      <label className="historial-filtros__campo">
        Edad desde
        <input
          name="edad_min"
          type="number"
          value={filtros.edad_min}
          onChange={cambiarCampo}
          min={0}
          max={filtros.edad_max || 40}
        />
      </label>

      <label className="historial-filtros__campo">
        Edad hasta
        <input
          name="edad_max"
          type="number"
          value={filtros.edad_max}
          onChange={cambiarCampo}
          min={filtros.edad_min || 0}
          max={40}
        />
      </label>

      <div className="historial-filtros__acciones">
        <button className="historial-filtros__buscar" type="submit">
          Buscar
        </button>
        <button className="historial-filtros__limpiar" type="button" onClick={limpiar}>
          Limpiar filtros
        </button>
      </div>

      {/* Botones para cambiar de vista (antes estaban en AnimalSection) */}
      <div className="historial-filtros__vistas" role="group" aria-label="Tipo de vista">
        <button
          className="historial-filtros__vista"
          type="button"
          aria-pressed={vista === 'tabla'}
          onClick={() => onCambiarVista('tabla')}
        >
          ☰ Tabla
        </button>
        <button
          className="historial-filtros__vista"
          type="button"
          aria-pressed={vista === 'tarjetas'}
          onClick={() => onCambiarVista('tarjetas')}
        >
          ▦ Tarjetas
        </button>
      </div>
    </form>
  )
}