import { useCallback, useEffect, useMemo, useState } from 'react'
import AdoptionSection from './components/adopciones/AdoptionSection.jsx'
import { inventoryActions } from './data/inventoryActions.js'
import { sections } from './data/sections.js'
import AnimalSection from './components/animales/AnimalSection.jsx'
import HistorialSection from './components/historialMedico/HistorialSection.jsx'
import InventorySection from './components/inventario/InventorySection.jsx'
import ScheduleSection from './schedule/ScheduleSection.jsx'
import VolunteerSection from './components/signup/VolunteerSection.jsx'
import DonationSection from './components/donaciones/DonationSection.jsx'
import SesionUsuario from './components/SesionUsuario.jsx'
import { usePermisos } from './sesion/sesion.js'
import PostulacionSection from './components/postulaciones/PostulacionSection.jsx'
import { ROLES } from './data/permisos.js'
// cada seccion usa su path si lo tiene (ej: horario en /intranet/horario), si no /<id>
const sectionPath = (section) => section.path ?? `/${section.id}`

// tambien reconoce subrutas, ej: /intranet/horario/asistencia sigue siendo la seccion horario
function getSectionFromPath(pathname, secciones) {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/'
  return secciones.find((section) => {
    const path = sectionPath(section)
    return normalizedPath === path || normalizedPath.startsWith(`${path}/`)
  })?.id
}

// acciones de inventario que cambian o borran un insumo que ya existe (el Voluntario no las ve).
// "Añadir Registro" no está aquí porque agregar lo pueden hacer todos los roles
const ACCIONES_QUE_EDITAN_INVENTARIO = ['Modificar Registro', 'Eliminar Registro']

// usuario viene de RutaProtegida: { rut, nombre, correo, rol }
export default function InternalPage({ usuario }) {
  // "Añadir Registro" y "Exportar Registros" los ven todos los roles;
  // "Modificar Registro" y "Eliminar Registro" solo Admin y Veterinaria
  const { puedeEditar } = usePermisos()
  const esAdmin = usuario?.rol === ROLES.ADMIN
  const secciones = useMemo(
    () => sections.filter((section) => !section.soloAdmin || esAdmin),
    [esAdmin],
  )
  const accionesInventario = puedeEditar
    ? inventoryActions
    : inventoryActions.filter((action) => !ACCIONES_QUE_EDITAN_INVENTARIO.includes(action))
  const [activeSection, setActiveSection] = useState(
    () => getSectionFromPath(window.location.pathname, secciones) ?? 'adopcion',
  )
  const [isInventoryCreateOpen, setIsInventoryCreateOpen] = useState(false)
  const [isInventoryEditOpen, setIsInventoryEditOpen] = useState(false)
  const [isInventoryDeleteOpen, setIsInventoryDeleteOpen] = useState(false)
  const [selectedInventoryCount, setSelectedInventoryCount] = useState(0)
  const [exportadorInsumos, setExportadorInsumos] = useState(null)
  const [exportandoInsumos, setExportandoInsumos] = useState(false)

  const actualizarExportadorInsumos = useCallback((exportador, exportando) => {
    setExportadorInsumos(() => exportador)
    setExportandoInsumos(exportando)
  }, [])

  useEffect(() => {
    const syncSectionWithPath = () => {
      const sectionId = getSectionFromPath(window.location.pathname, secciones)
      if (sectionId) {
        setActiveSection(sectionId)
        if (sectionId !== 'inventario') {
          setSelectedInventoryCount(0)
          setIsInventoryDeleteOpen(false)
        }
        return
      }

      window.history.replaceState(null, '', '/adopcion')
      setActiveSection('adopcion')
      setSelectedInventoryCount(0)
      setIsInventoryDeleteOpen(false)
    }

    syncSectionWithPath()
    window.addEventListener('popstate', syncSectionWithPath)
    return () => window.removeEventListener('popstate', syncSectionWithPath)
  }, [secciones])

  const navigateToSection = (event, section) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    event.preventDefault()
    const path = sectionPath(section)
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path)
      // avisa del cambio de URL a las secciones que tienen vistas propias (ej: horario/asistencia)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
    setActiveSection(section.id)
    if (section.id !== 'inventario') {
      setSelectedInventoryCount(0)
      setIsInventoryDeleteOpen(false)
    }
  }

  return (
    <main>
      <header className="site-header">
        <div className="brand-row">
          <a className="brand" href="#inicio" aria-label="Stray Paws, inicio">
            <img className="brand-logo" src="/logo_straypaws.png" alt="Stray Paws" />
            <span className="brand-title">Stray Paws</span>
          </a>
          <SesionUsuario usuario={usuario} />
        </div>

        <nav className="section-nav" aria-label="Secciones principales">
          {secciones.map((section) => (
            <a
              className={`nav-link${activeSection === section.id ? ' is-active' : ''}`}
              href={sectionPath(section)}
              aria-current={activeSection === section.id ? 'page' : undefined}
              onClick={(event) => navigateToSection(event, section)}
              key={section.id}
            >
              {section.label}
            </a>
          ))}
        </nav>
      </header>

      {secciones.map((section) => (
        <section
          className={`section-area section-area--${section.id}`}
          aria-label={`Área de ${section.label}`}
          hidden={activeSection !== section.id}
          key={section.id}
        >
          {section.id === 'horario' && activeSection === 'horario' && <ScheduleSection />}
          {section.id === 'inventario' && (
            <div
              className={`area-actions area-actions--${section.id}`}
              role="group"
              aria-label={`Acciones de ${section.label.toLowerCase()}`}
            >
              {accionesInventario.map((action) => (
                  <button
                    className="area-action"
                    type="button"
                    key={action}
                    disabled={
                      section.id === 'inventario' &&
                      ((action === 'Modificar Registro' && selectedInventoryCount !== 1) ||
                        (action === 'Eliminar Registro' && selectedInventoryCount === 0) ||
                        (action === 'Exportar Registros' && (!exportadorInsumos || exportandoInsumos)))
                    }
                    onClick={
                      section.id !== 'inventario'
                        ? undefined
                        : action === 'Añadir Registro'
                          ? () => setIsInventoryCreateOpen(true)
                          : action === 'Modificar Registro'
                            ? () => setIsInventoryEditOpen(true)
                            : action === 'Eliminar Registro'
                              ? () => setIsInventoryDeleteOpen(true)
                              : action === 'Exportar Registros'
                                ? () => exportadorInsumos?.()
                                : undefined
                    }
                  >
                    {action === 'Exportar Registros' && exportandoInsumos
                      ? 'Exportando...'
                      : action}
                  </button>
                ))}
            </div>
          )}
          {section.id === 'adopcion' && activeSection === 'adopcion' && (
            <AdoptionSection />
          )}
          {section.id === 'animales' && activeSection === 'animales' && (
            <AnimalSection />
          )}
          {section.id === 'historial-medico' && activeSection === 'historial-medico' && (
            <HistorialSection />
          )}
          {section.id === 'voluntarios' && activeSection === 'voluntarios' && (
            <VolunteerSection />
          )}
          {section.id === 'inventario' && activeSection === 'inventario' && (
            <InventorySection
              isCreateModalOpen={isInventoryCreateOpen}
              onCloseCreateModal={() => setIsInventoryCreateOpen(false)}
              isEditModalOpen={isInventoryEditOpen}
              onCloseEditModal={() => setIsInventoryEditOpen(false)}
              isDeleteModalOpen={isInventoryDeleteOpen}
              onCloseDeleteModal={() => setIsInventoryDeleteOpen(false)}
              onSelectionCountChange={setSelectedInventoryCount}
              onExportadorChange={actualizarExportadorInsumos}
            />
          )}
          {section.id === 'donaciones' && activeSection === 'donaciones' && (
            <DonationSection />
          )}
          {section.id=== 'postulaciones'&&activeSection=== 'postulaciones' &&(
            <PostulacionSection/>
          )}
        </section>
      ))}
    </main>
  )
}