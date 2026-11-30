import { useCallback, useEffect, useMemo, useState } from 'react'
import { descargarInsumosPdf } from '../../services/api.js'
import { ESTADOS_INSUMO, estadoInsumo, textoEstadoEnvase } from '../../utils/insumos.js'
import { CATEGORIAS_INSUMO } from '../../data/categoriasInsumo.js'
import CampoFecha from '../fecha/CampoFecha.jsx'
import InventoryExportDialog from './InventoryExportDialog.jsx'

function formatDate(value) {
  if (!value) return '—'

  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Fecha no válida'
    : new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC' }).format(date)
}

function getInsumoSortValue(insumo, key) {
  if (key === 'usuario') {
    return insumo.usuario?.nombre_usuario || null
  }

  const value = insumo[key]
  if (key === 'fecha_ingreso' || key === 'fecha_vencimiento') {
    if (!value) return null
    const timestamp = new Date(value).getTime()
    return Number.isNaN(timestamp) ? null : timestamp
  }

  return value ?? null
}

function SortableHeader({ activeSort, label, onSort, sortKey }) {
  return (
    <th
      scope="col"
      aria-sort={activeSort.key === sortKey ? activeSort.direction : 'none'}
    >
      <button
        className="inventory-sort-button"
        type="button"
        onClick={() => onSort(sortKey)}
      >
        {label}
        <span className="inventory-sort-indicator" aria-hidden="true">
          {activeSort.key === sortKey
            ? activeSort.direction === 'ascending'
              ? ' ▲'
              : ' ▼'
            : ''}
        </span>
      </button>
    </th>
  )
}

const REGISTROS_POR_PAGINA = 15

export default function InventoryItemsTable({
  insumos,
  selectedIds,
  onToggleSelection,
  puedeEditar,
  terminandoId,
  onMarcarTerminado,
  onExportadorChange,
}) {
  const [sort, setSort] = useState({ key: 'id', direction: 'ascending' })
  const [categoriaFiltro, setCategoriaFiltro] = useState('')
  // '' = todos los estados; si no, la clave de un estado (vigente, por_vencer, vencido, agotado)
  const [estadoFiltro, setEstadoFiltro] = useState('')
  const [vencimientoDesde, setVencimientoDesde] = useState('')
  const [vencimientoHasta, setVencimientoHasta] = useState('')
  const [versionFechas, setVersionFechas] = useState(0)
  const [exportando, setExportando] = useState(false)
  const [exportDialogOpen, setExportDialogOpen] = useState(false)
  const [errorExportacion, setErrorExportacion] = useState('')
  const [pagina, setPagina] = useState(1)
  const tiposInsumo = useMemo(
    () => [...new Set(insumos.map((insumo) => insumo.tipo_insumo).filter(Boolean))]
      .sort((primero, segundo) => primero.localeCompare(segundo, 'es')),
    [insumos],
  )

  const filteredInsumos = insumos.filter((insumo) => {
    if (categoriaFiltro && insumo.tipo_insumo !== categoriaFiltro) return false
    if (estadoFiltro && estadoInsumo(insumo).clave !== estadoFiltro) return false
    if (vencimientoDesde || vencimientoHasta) {
      if (!insumo.fecha_vencimiento) return false
      const vencimiento = insumo.fecha_vencimiento.slice(0, 10)
      if (vencimientoDesde && vencimiento < vencimientoDesde) return false
      if (vencimientoHasta && vencimiento > vencimientoHasta) return false
    }
    return true
  })

  const sortedInsumos = [...filteredInsumos].sort((first, second) => {
    const firstValue = getInsumoSortValue(first, sort.key)
    const secondValue = getInsumoSortValue(second, sort.key)

    if (firstValue == null || secondValue == null) {
      if (firstValue == null && secondValue == null) return 0
      return firstValue == null ? 1 : -1
    }

    const result =
      typeof firstValue === 'number' && typeof secondValue === 'number'
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), 'es', {
            numeric: true,
            sensitivity: 'base',
          })

    return sort.direction === 'ascending' ? result : -result
  })

  const sortBy = (key) => {
    setPagina(1)
    setSort((currentSort) => ({
      key,
      direction:
        currentSort.key === key && currentSort.direction === 'ascending'
          ? 'descending'
          : 'ascending',
    }))
  }

  const abrirExportacion = useCallback(() => {
    setErrorExportacion('')
    setExportDialogOpen(true)
  }, [])

  const exportarPdf = async (filtros) => {
    setErrorExportacion('')
    setExportando(true)
    try {
      await descargarInsumosPdf(filtros)
      setExportDialogOpen(false)
    } catch (error) {
      setErrorExportacion(error instanceof Error ? error.message : 'Error desconocido al generar el PDF')
    } finally {
      setExportando(false)
    }
  }

  useEffect(() => {
    onExportadorChange?.(abrirExportacion, exportando)
    return () => onExportadorChange?.(null, false)
  }, [abrirExportacion, exportando, onExportadorChange])

  const totalPaginas = Math.max(1, Math.ceil(sortedInsumos.length / REGISTROS_POR_PAGINA))
  const inicio = (pagina - 1) * REGISTROS_POR_PAGINA
  const insumosPagina = sortedInsumos.slice(inicio, inicio + REGISTROS_POR_PAGINA)

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas)
  }, [pagina, totalPaginas])

  const hayFiltros = Boolean(
    categoriaFiltro
    || estadoFiltro
    || vencimientoDesde
    || vencimientoHasta
  )

  const limpiarFiltros = () => {
    setCategoriaFiltro('')
    setEstadoFiltro('')
    setVencimientoDesde('')
    setVencimientoHasta('')
    setVersionFechas((version) => version + 1)
    setPagina(1)
  }

  return (
    <>
      <form
        className="historial-filtros inventory-filtros"
        role="search"
        aria-label="Filtrar insumos"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="historial-filtros__campo inventory-filtros__categoria">
          Categoría
          <select
            value={categoriaFiltro}
            onChange={(event) => {
              setCategoriaFiltro(event.target.value)
              setPagina(1)
            }}
          >
            <option value="">Todas</option>
            {CATEGORIAS_INSUMO.map((categoria) => (
              <option value={categoria} key={categoria}>{categoria}</option>
            ))}
          </select>
        </label>

        <label className="historial-filtros__campo">
          Estado
          <select
            value={estadoFiltro}
            onChange={(event) => {
              setEstadoFiltro(event.target.value)
              setPagina(1)
            }}
          >
            <option value="">Todos</option>
            {ESTADOS_INSUMO.map(({ clave, texto }) => (
              <option value={clave} key={clave}>{texto}</option>
            ))}
          </select>
        </label>

        <label className="historial-filtros__campo">
          Vencimiento desde
          <CampoFecha
            key={`vencimiento-desde-${versionFechas}`}
            name="vencimientoDesde"
            value={vencimientoDesde}
            max={vencimientoHasta || undefined}
            onChange={(event) => {
              setVencimientoDesde(event.target.value)
              setPagina(1)
            }}
          />
        </label>

        <label className="historial-filtros__campo">
          Vencimiento hasta
          <CampoFecha
            key={`vencimiento-hasta-${versionFechas}`}
            name="vencimientoHasta"
            value={vencimientoHasta}
            min={vencimientoDesde || undefined}
            onChange={(event) => {
              setVencimientoHasta(event.target.value)
              setPagina(1)
            }}
          />
        </label>

        <div className="historial-filtros__acciones">
          <button
            type="button"
            className="historial-filtros__limpiar"
            onClick={limpiarFiltros}
            disabled={!hayFiltros}
          >
            Limpiar filtros
          </button>
        </div>
      </form>
      <InventoryExportDialog
        isOpen={exportDialogOpen}
        tiposInsumo={tiposInsumo}
        estados={ESTADOS_INSUMO}
        exportando={exportando}
        error={errorExportacion}
        onClose={() => {
          setExportDialogOpen(false)
          setErrorExportacion('')
        }}
        onExport={exportarPdf}
      />
      <div className="inventory-table-scroll">
        <table className="inventory-table">
          <caption>Insumos registrados en el inventario</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Seleccionar registro</span>
              </th>
              <SortableHeader
                activeSort={sort}
                label="Tipo de insumo"
                onSort={sortBy}
                sortKey="tipo_insumo"
              />
              <SortableHeader
                activeSort={sort}
                label="Marca"
                onSort={sortBy}
                sortKey="marca"
              />
              <SortableHeader
                activeSort={sort}
                label="Descripción"
                onSort={sortBy}
                sortKey="descripcion"
              />
              <SortableHeader
                activeSort={sort}
                label="Cantidad"
                onSort={sortBy}
                sortKey="cantidad"
              />
              <SortableHeader
                activeSort={sort}
                label="Fecha de ingreso"
                onSort={sortBy}
                sortKey="fecha_ingreso"
              />
              <SortableHeader
                activeSort={sort}
                label="Fecha de vencimiento"
                onSort={sortBy}
                sortKey="fecha_vencimiento"
              />
              <SortableHeader
                activeSort={sort}
                label="Registrado por"
                onSort={sortBy}
                sortKey="usuario"
              />
              <th scope="col">Estado</th>
              <th scope="col">Envase</th>
            </tr>
          </thead>
          <tbody>
            {insumos.length === 0 ? (
              <tr>
                <td className="inventory-empty" colSpan="10">
                  No hay insumos registrados.
                </td>
              </tr>
            ) : sortedInsumos.length === 0 ? (
              <tr>
                <td className="inventory-empty" colSpan="10">
                  No se encontraron insumos con los filtros indicados.
                </td>
              </tr>
            ) : (
              insumosPagina.map((insumo) => {
                const estado = estadoInsumo(insumo)
                return (
                  <tr
                    className={estado.clave === 'vencido' ? 'inventory-row--expired' : ''}
                    key={insumo.id}
                  >
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(insumo.id)}
                        onChange={() => onToggleSelection(insumo.id)}
                        aria-label={`Seleccionar insumo ${insumo.id}`}
                      />
                    </td>
                    <td>{insumo.tipo_insumo}</td>
                    <td>{insumo.marca || '—'}</td>
                    <td>{insumo.descripcion || '—'}</td>
                    <td>
                      {insumo.cantidad} {insumo.unidad_medida === 'kg'
                        ? 'kg'
                        : insumo.unidad_medida === 'g'
                          ? 'g'
                          : 'unidades'}
                    </td>
                    <td>{formatDate(insumo.fecha_ingreso)}</td>
                    <td>{formatDate(insumo.fecha_vencimiento)}</td>
                    <td>{insumo.usuario?.nombre_usuario || '—'}</td>
                    <td>
                      <span className={`inventory-estado inventory-estado--${estado.clave}`}>
                        {estado.texto}
                      </span>
                    </td>
                    <td>
                      {/* solo los insumos de tipo "estado" tienen envase; los contables muestran una raya */}
                      {insumo.tipo_control === 'estado' ? (
                        <div className="inventory-envase">
                          <span className={`inventory-envase__estado inventory-envase__estado--${insumo.estado_envase}`}>
                            {textoEstadoEnvase(insumo)}
                          </span>
                          {puedeEditar && insumo.estado_envase !== 'terminado' && insumo.cantidad > 0 && (
                            <button
                              className="inventory-envase__terminar"
                              type="button"
                              onClick={() => onMarcarTerminado(insumo)}
                              disabled={terminandoId === insumo.id}
                            >
                              {terminandoId === insumo.id ? 'Guardando...' : 'Se terminó'}
                            </button>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
      {totalPaginas > 1 && (
        <nav className="inventory-paginacion" aria-label="Páginas de insumos">
          <button
            type="button"
            onClick={() => setPagina((actual) => actual - 1)}
            disabled={pagina === 1}
          >
            Anterior
          </button>
          <span>Página {pagina} de {totalPaginas}</span>
          <button
            type="button"
            onClick={() => setPagina((actual) => actual + 1)}
            disabled={pagina === totalPaginas}
          >
            Siguiente
          </button>
        </nav>
      )}
    </>
  )
}
