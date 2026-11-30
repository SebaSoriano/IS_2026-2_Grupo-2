import CampoFecha from '../fecha/CampoFecha.jsx'
import { ESTADOS_POSTULACION } from '../../data/estados.js'
import { ESTADOS_ABIERTOS, ESTADOS_CERRADOS } from './PostulacionFormato.js'

// Campos de filtro de Postulaciones (Estado, Desde, Hasta y Limpiar filtros).
// Usa las mismas clases que los filtros de Donaciones (historial-filtros__campo, donation-filtros__campos).
// oculto = true en la vista Voluntarios: los campos no se ven, pero guardan su lugar para que la
// cajita no cambie de alto al cambiar de vista (igual que en Estadísticas de Donaciones)
export default function PostulacionFiltros({ pestana, filtros, onCambiar, onLimpiar, versionFechas, oculto }) {
  // en cada pestaña solo se ofrecen los estados que pueden aparecer en ella
  const estados = pestana === 'revision' ? ESTADOS_ABIERTOS : ESTADOS_CERRADOS
  const hayFiltros = Object.values(filtros).some(Boolean)

  return (
    <div
      className={`donation-filtros__campos${oculto ? ' donation-filtros__campos--oculto' : ''}`}
      aria-hidden={oculto}
    >
      <label className="historial-filtros__campo postulacion-filtros__estado">
        Estado
        <select value={filtros.estado} onChange={(event) => onCambiar('estado', event.target.value)}>
          <option value="">Todos</option>
          {estados.map((estado) => (
            <option key={estado} value={estado}>{ESTADOS_POSTULACION[estado]}</option>
          ))}
        </select>
      </label>

      {/* fecha en que llegó la postulación. Mismo campo DD-MM-AAAA que Donaciones e Historial médico.
          La key cambia al limpiar, así se vacían aunque tuvieran una fecha escrita a medias */}
      <label className="historial-filtros__campo">
        Desde
        <CampoFecha
          key={`desde-${versionFechas}`}
          name="fecha_desde"
          value={filtros.fecha_desde}
          max={filtros.fecha_hasta || undefined}
          onChange={(event) => onCambiar('fecha_desde', event.target.value)}
        />
      </label>
      <label className="historial-filtros__campo">
        Hasta
        <CampoFecha
          key={`hasta-${versionFechas}`}
          name="fecha_hasta"
          value={filtros.fecha_hasta}
          min={filtros.fecha_desde || undefined}
          onChange={(event) => onCambiar('fecha_hasta', event.target.value)}
        />
      </label>

      {/* sin filtros queda invisible pero reserva su espacio (regla de DonationSection.css) */}
      <div className="historial-filtros__acciones">
        <button type="button" className="historial-filtros__limpiar" onClick={onLimpiar} disabled={!hayFiltros}>
          Limpiar filtros
        </button>
      </div>
    </div>
  )
}