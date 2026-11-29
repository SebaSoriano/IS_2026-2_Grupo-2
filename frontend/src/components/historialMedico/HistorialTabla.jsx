import { useState } from 'react'
import { formatearFecha } from '../../utils/fechas.js'
import { cantidadConUnidad, nombreInsumo } from '../../utils/insumos.js'
import TextoExpandible from './TextoExpandible.jsx'
// formatearFecha muestra las fechas en formato chileno DD-MM-AAAA (ver utils/fechas.js)

// Texto de la columna Insumos: cada insumo usado con su cantidad, separados por coma.
// Los de tipo "estado" no tienen cantidad, así que dicen "usado" o, si con este registro
// se terminó el envase, "se terminó el envase"
// Por ejemplo: "Gasas estériles (2 unidades), Suero fisiológico (usado)"
function textoInsumos(insumos) {
  if (!insumos || insumos.length === 0) return 'Sin insumos'
  return insumos
    .map((insumo) =>
      insumo.cantidad == null
        ? `${nombreInsumo(insumo)} (${insumo.envase_terminado ? 'se terminó el envase' : 'usado'})`
        : `${nombreInsumo(insumo)} (${cantidadConUnidad(insumo.cantidad, insumo.unidad_medida)})`,
    )
    .join(', ')
}

// columna: el nombre que entiende el backend ('animal', 'fecha', ...)
// orden: el orden actual { columna, direccion } que guarda HistorialSection
// aria-sort le dice al lector de pantalla si la columna está ordenada y hacia dónde.
function EncabezadoOrdenable({ columna, texto, orden, onOrdenar }) {
  const activa = orden.columna === columna
  const ascendente = orden.direccion === 'asc'

  // title: lo que hará el próximo click (aparece al dejar el mouse sobre el encabezado)
  let siguiente = 'Ordenar de menor a mayor'
  if (activa && ascendente) siguiente = 'Ordenar de mayor a menor'
  if (activa && !ascendente) siguiente = 'Volver al orden de registro'

  return (
    <th scope="col" aria-sort={activa ? (ascendente ? 'ascending' : 'descending') : 'none'}>
      <button className="historial-orden-boton" type="button" onClick={() => onOrdenar(columna)} title={siguiente}>
        {texto}
        <span className="historial-orden-flecha" aria-hidden="true">
          {activa ? (ascendente ? ' ▲' : ' ▼') : ''}
        </span>
      </button>
    </th>
  )
}

// Tabla del historial médico con su paginación. Este componente solo muestra datos:
// no pide nada al backend
export default function HistorialTabla({
  registros,
  total,
  pagina,
  totalPaginas,
  seleccionadoId,
  onSeleccionar,
  onCambiarPagina,
  orden,
  onOrdenar,
}) {
  // Click en una fila o en su casilla: si ya estaba seleccionada se deselecciona (null),
  // si no, pasa a ser la seleccionada. Es lo mismo que hace la tabla de Animales.
  const alternarSeleccion = (id) => onSeleccionar(id === seleccionadoId ? null : id)

  // el id de las filas que tienen sus textos abiertos con "Ver más" se guarda aquí, por fila.
  const [filasExpandidas, setFilasExpandidas] = useState(new Set())

  // Abre la fila si estaba cerrada y la cierra si estaba abierta.
  function alternarFila(id) {
    setFilasExpandidas((actuales) => {
      const nuevas = new Set(actuales)
      if (nuevas.has(id)) nuevas.delete(id)
      else nuevas.add(id)
      return nuevas
    })
  }

  return (
    // el encabezado, con el título a la izquierda y la paginación a la derecha
    <div className="historial-tabla-bloque">
      <div className="historial-tabla-bloque__encabezado">
        <h3 className="historial-tabla-bloque__titulo" id="historial-tabla-titulo">
          Últimos registros médicos ({total} en total)
        </h3>

        {/* La paginación solo aparece si hay más de una página */}
        {totalPaginas > 1 && (
          <nav className="historial-paginacion" aria-label="Páginas del historial">
            <button
              type="button"
              onClick={() => onCambiarPagina(pagina - 1)}
              disabled={pagina === 1}
            >
              Anterior
            </button>
            <span>
              Página {pagina} de {totalPaginas}
            </span>
            <button
              type="button"
              onClick={() => onCambiarPagina(pagina + 1)}
              disabled={pagina === totalPaginas}
            >
              Siguiente
            </button>
          </nav>
        )}
      </div>

      <div className="historial-tabla-bloque__scroll">
        <table className="historial-tabla historial-tabla--registros" aria-labelledby="historial-tabla-titulo">
          {/* colgroup define el ancho de cada columna (ver .historial-tabla__col-... en
              HistorialSection.css). Junto con table-layout: fixed, el ancho ya no depende del
              texto de la página actual, así que la tabla no cambia de tamaño al ordenar o al
              cambiar de página. Hay un col por cada columna, en el mismo orden que los th */}
          <colgroup>
            <col className="historial-tabla__col-seleccionar" />
            <col className="historial-tabla__col-nombre" />
            <col className="historial-tabla__col-especie" />
            <col className="historial-tabla__col-tratamiento" />
            <col className="historial-tabla__col-fecha" />
            <col className="historial-tabla__col-veterinario" />
            <col className="historial-tabla__col-insumos" />
            <col className="historial-tabla__col-observaciones" />
          </colgroup>
          <thead>
            <tr>
              {/* el título "Seleccionar" ocupaba mucho ancho para una casilla, así que se oculta
                  a la vista (como en Inventario) pero los lectores de pantalla lo siguen leyendo */}
              <th scope="col">
                <span className="visually-hidden">Seleccionar</span>
              </th>
              {/* Las columnas de texto se ordenan de la A a la Z, la fecha de la más antigua
                  a la más reciente, e Insumos por cuántos se usaron */}
              <EncabezadoOrdenable columna="animal" texto="Nombre" orden={orden} onOrdenar={onOrdenar} />
              <EncabezadoOrdenable columna="especie" texto="Especie" orden={orden} onOrdenar={onOrdenar} />
              <EncabezadoOrdenable columna="tratamiento" texto="Tipo de tratamiento" orden={orden} onOrdenar={onOrdenar} />
              <EncabezadoOrdenable columna="fecha" texto="Fecha" orden={orden} onOrdenar={onOrdenar} />
              <EncabezadoOrdenable columna="veterinario" texto="Veterinario" orden={orden} onOrdenar={onOrdenar} />
              <EncabezadoOrdenable columna="insumos" texto="Insumos" orden={orden} onOrdenar={onOrdenar} />
              <EncabezadoOrdenable columna="observaciones" texto="Observaciones" orden={orden} onOrdenar={onOrdenar} />
            </tr>
          </thead>
          <tbody>
            {registros.length === 0 ? (
              <tr>
                <td className="historial-tabla__vacia" colSpan="8">
                  No hay registros médicos que coincidan con la búsqueda.
                </td>
              </tr>
            ) : (
              registros.map((registro) => (
                <tr
                  key={registro.id_historial}
                  className={registro.id_historial === seleccionadoId ? 'is-selected' : ''}
                  onClick={() => alternarSeleccion(registro.id_historial)}
                >
                  <td>
                    {/* checkbox en vez de radio se puede desmarcar.
                        stopPropagation evita que el click llegue también a la fila*/}
                    <input
                      type="checkbox"
                      aria-label={`Seleccionar registro ${registro.id_historial}`}
                      checked={registro.id_historial === seleccionadoId}
                      onChange={() => alternarSeleccion(registro.id_historial)}
                      onClick={(event) => event.stopPropagation()}
                    />
                  </td>
                  {/* El nombre viene del animal relacionado (animales.nombre_animal) */}
                  <td>{registro.animal.nombre_animal}</td>
                  {/* la especie también viene del animal relacionado (Perro o Gato) */}
                  <td>{registro.animal.especie_animal}</td>
                  <td>{registro.tratamiento}</td>
                  <td className="historial-tabla__fecha">
                    {formatearFecha(registro.fecha_tratamiento)}
                  </td>
                  <td>{registro.veterinario}</td>
                  {/* Insumos y observaciones pueden ser largos: se muestran los primeros
                      50 caracteres y el botón "Ver más" abre el texto completo.
                      Los dos reciben el mismo "expandido", así que se abren y se cierran juntos */}
                  <td>
                    <TextoExpandible
                      texto={textoInsumos(registro.insumos)}
                      expandido={filasExpandidas.has(registro.id_historial)}
                      onAlternar={() => alternarFila(registro.id_historial)}
                    />
                  </td>
                  <td>
                    {registro.observaciones ? (
                      <TextoExpandible
                        texto={registro.observaciones}
                        expandido={filasExpandidas.has(registro.id_historial)}
                        onAlternar={() => alternarFila(registro.id_historial)}
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}