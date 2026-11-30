import { useEffect, useState } from 'react'
import { eliminarInsumo, getInsumos, terminarEnvase } from '../../services/api.js'
import { usePermisos } from '../../sesion/sesion.js'
import { nombreInsumo } from '../../utils/insumos.js'
import InventoryForm from './InventoryForm.jsx'
import InventoryDeleteDialog from './InventoryDeleteDialog.jsx'
import InventoryItemsTable from './InventoryItemsTable.jsx'
import InventoryMovimientos from './InventoryMovimientos.jsx'
import ConsumoDiarioForm from './ConsumoDiarioForm.jsx'
import InventoryConsumosDiarios from './InventoryConsumosDiarios.jsx'
import '../historialMedico/HistorialSection.css'
import './InventorySection.css'

export default function InventorySection({
  isCreateModalOpen,
  onCloseCreateModal,
  isEditModalOpen,
  onCloseEditModal,
  isDeleteModalOpen,
  onCloseDeleteModal,
  onSelectionCountChange,
  onExportadorChange,
}) {
  const [insumos, setInsumos] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [vista, setVista] = useState('insumos')
  const [isConsumptionFormOpen, setIsConsumptionFormOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  // "Se terminó" modifica el inventario, así que solo lo ven Admin y Veterinaria (igual que Modificar)
  const { puedeEditar } = usePermisos()
  // id del insumo cuyo "Se terminó" se está guardando (para desactivar ese botón mientras tanto)
  const [terminandoId, setTerminandoId] = useState(null)
  // cada vez que cambia este número se vuelve a crear InventoryMovimientos (por su key),
  // y al crearse pide de nuevo los movimientos: así aparece la salida recién anotada
  const [versionMovimientos, setVersionMovimientos] = useState(0)
  const [versionConsumos, setVersionConsumos] = useState(0)

  useEffect(() => {
    onSelectionCountChange(selectedIds.size)
  }, [onSelectionCountChange, selectedIds])

  useEffect(() => {
    let isCurrentRequest = true

    getInsumos()
      .then((data) => {
        if (!isCurrentRequest) return
        setInsumos(data)
        setStatus('success')
      })
      .catch((requestError) => {
        if (!isCurrentRequest) return
        setError(requestError.message)
        setStatus('error')
      })

    return () => {
      isCurrentRequest = false
    }
  }, [])

  const cambiarVista = (nuevaVista) => {
    if (nuevaVista === vista) return
    setSelectedIds(new Set())
    setVista(nuevaVista)
  }

  const toggleSelection = (id) => {
    setSelectedIds((currentIds) => {
      const nextIds = new Set(currentIds)
      if (nextIds.has(id)) {
        nextIds.delete(id)
      } else {
        nextIds.add(id)
      }
      return nextIds
    })
  }

  const selectedInsumo =
    selectedIds.size === 1
      ? insumos.find((insumo) => selectedIds.has(insumo.id)) ?? null
      : null
  const isEditingModalOpen = isEditModalOpen && selectedInsumo != null

  const addCreatedInsumo = (insumo) => {
    setInsumos((currentInsumos) => [...currentInsumos, insumo])
    setStatus('success')
    setError('')
    setSuccessMessage('El insumo se registró correctamente.')
  }

  const updateInsumo = (insumoActualizado, resultado = {}) => {
    setInsumos((currentInsumos) =>
      currentInsumos.map((insumo) =>
        insumo.id === insumoActualizado.id ? insumoActualizado : insumo,
      ),
    )
    setStatus('success')
    setError('')
    setSuccessMessage(
      resultado.stockSumado
        ? `Se sumaron ${resultado.cantidad} ${insumoActualizado.unidad_medida} al lote #${insumoActualizado.id}.`
        : 'El insumo se modificó correctamente.',
    )
  }

  const consumoDiarioGuardado = () => {
    setIsConsumptionFormOpen(false)
    setSelectedIds(new Set())
    setVista('consumos')
    setSuccessMessage('El consumo diario se registró correctamente.')
    setActionError('')
    setVersionMovimientos((version) => version + 1)
    setVersionConsumos((version) => version + 1)

    getInsumos()
      .then(setInsumos)
      .catch((requestError) => {
        setActionError(`El consumo se guardó, pero no se pudo actualizar el inventario: ${requestError.message}`)
      })
  }

  // Botón "Se terminó" de un insumo de tipo "estado": pide confirmación, avisa al backend
  // (que descuenta 1 envase y anota la salida) y reemplaza el insumo en la tabla por el actualizado.
  const marcarTerminado = async (insumo) => {
    const confirmado = window.confirm(
      `¿Se terminó un envase de "${nombreInsumo(insumo)}"?\n\nSe descontará 1 del inventario y quedará anotado como salida.`,
    )
    if (!confirmado) return

    setTerminandoId(insumo.id)
    setActionError('')
    setSuccessMessage('')
    try {
      const actualizado = await terminarEnvase(insumo.id)
      setInsumos((currentInsumos) =>
        currentInsumos.map((actual) => (actual.id === actualizado.id ? actualizado : actual)),
      )
      setVersionMovimientos((version) => version + 1)
      setSuccessMessage(
        actualizado.cantidad > 0
          ? `Envase terminado. Quedan ${actualizado.cantidad} sin abrir.`
          : 'Envase terminado. Era el último: el insumo quedó sin stock.',
      )
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setTerminandoId(null)
    }
  }

  const closeDeleteDialog = () => {
    if (isDeleting) return
    onCloseDeleteModal()
  }

  const deleteSelectedInsumos = async () => {
    const idsToDelete = [...selectedIds]
    if (idsToDelete.length === 0 || isDeleting) return

    setIsDeleting(true)
    setActionError('')
    setSuccessMessage('')

    try {
      const results = await Promise.allSettled(
        idsToDelete.map((id) => eliminarInsumo(id)),
      )
      const deletedIds = idsToDelete.filter(
        (_, index) => results[index].status === 'fulfilled',
      )
      const failedResults = results.filter(
        (result) => result.status === 'rejected',
      )

      if (deletedIds.length > 0) {
        // La API responde { dadoDeBaja: true } cuando el insumo tenía referencias y se dio de baja.
        const dadosDeBaja = results.filter(
          (result) => result.status === 'fulfilled' && result.value?.dadoDeBaja,
        ).length
        const eliminados = deletedIds.length - dadosDeBaja
        const deletedIdSet = new Set(deletedIds)
        setInsumos((currentInsumos) =>
          currentInsumos.filter((insumo) => !deletedIdSet.has(insumo.id)),
        )
        setSelectedIds((currentIds) =>
          new Set([...currentIds].filter((id) => !deletedIdSet.has(id))),
        )
        const partes = []
        if (eliminados > 0) {
          partes.push(eliminados === 1 ? '1 insumo eliminado' : `${eliminados} insumos eliminados`)
        }
        if (dadosDeBaja > 0) {
          partes.push(
            dadosDeBaja === 1
              ? '1 insumo dado de baja (tiene historial asociado, que se conserva)'
              : `${dadosDeBaja} insumos dados de baja (tienen historial asociado, que se conserva)`,
          )
        }
        setSuccessMessage(`${partes.join(' y ')}.`)
        if (dadosDeBaja > 0) setVersionMovimientos((version) => version + 1)
      }

      if (failedResults.length > 0) {
        const errorMessages = [
          ...new Set(failedResults.map((result) => result.reason.message)),
        ]
        setActionError(
          `No se pudieron eliminar ${failedResults.length} ${
            failedResults.length === 1 ? 'insumo' : 'insumos'
          }: ${errorMessages.join(' ')}`,
        )
      }
    } finally {
      setIsDeleting(false)
      onCloseDeleteModal()
    }
  }

  return (
    <div
      className="inventory-table-container"
      aria-busy={status === 'loading'}
    >
      {successMessage && (
        <p className="inventory-success" role="status">
          {successMessage}
        </p>
      )}
      {actionError && (
        <p className="inventory-error" role="alert">
          {actionError}
        </p>
      )}
      {status === 'loading' && <p role="status">Cargando insumos...</p>}
      {status === 'error' && (
        <p className="inventory-error" role="alert">
          No se pudieron cargar los insumos: {error}
        </p>
      )}
      {status === 'success' && (
        <>
          <div className="inventory-views" role="group" aria-label="Vistas de inventario">
            <button
              className="inventory-view-button"
              type="button"
              aria-pressed={vista === 'insumos'}
              onClick={() => cambiarVista('insumos')}
            >
              Insumos registrados
            </button>
            <button
              className="inventory-view-button"
              type="button"
              aria-pressed={vista === 'movimientos'}
              onClick={() => cambiarVista('movimientos')}
            >
              Movimientos de inventario
            </button>
            <button
              className="inventory-view-button"
              type="button"
              aria-pressed={vista === 'consumos'}
              onClick={() => cambiarVista('consumos')}
            >
              Consumos diarios
            </button>
            <button
              className="inventory-consumo-button"
              type="button"
              onClick={() => setIsConsumptionFormOpen(true)}
            >
              Registrar consumo diario
            </button>
          </div>
          <div hidden={vista !== 'insumos'}>
            <InventoryItemsTable
              insumos={insumos}
              selectedIds={selectedIds}
              onToggleSelection={toggleSelection}
              puedeEditar={puedeEditar}
              terminandoId={terminandoId}
              onMarcarTerminado={marcarTerminado}
              onExportadorChange={onExportadorChange}
            />
          </div>
          {vista === 'movimientos' && (
            <InventoryMovimientos key={versionMovimientos} />
          )}
          {vista === 'consumos' && (
            <InventoryConsumosDiarios key={versionConsumos} />
          )}
        </>
      )}
      {isConsumptionFormOpen && (
        <ConsumoDiarioForm
          isOpen
          onClose={() => setIsConsumptionFormOpen(false)}
          onSaved={consumoDiarioGuardado}
        />
      )}
      {(isCreateModalOpen || isEditingModalOpen) && (
        <InventoryForm
          key={
            isEditingModalOpen
              ? `edit-${selectedInsumo.id}`
              : 'create'
          }
          isOpen
          insumo={isEditingModalOpen ? selectedInsumo : null}
          insumos={insumos}
          onClose={isEditingModalOpen ? onCloseEditModal : onCloseCreateModal}
          onCreated={addCreatedInsumo}
          onUpdated={updateInsumo}
        />
      )}
      <InventoryDeleteDialog
        isOpen={isDeleteModalOpen}
        isDeleting={isDeleting}
        selectedCount={selectedIds.size}
        onClose={closeDeleteDialog}
        onConfirm={deleteSelectedInsumos}
      />
    </div>
  )
}