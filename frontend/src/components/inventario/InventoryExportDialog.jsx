import { useEffect, useRef, useState } from 'react'

export default function InventoryExportDialog({
  isOpen,
  tiposInsumo,
  estados,
  exportando,
  error,
  onClose,
  onExport,
}) {
  const dialogRef = useRef(null)
  const [tipoInsumo, setTipoInsumo] = useState('')
  const [estado, setEstado] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  const closeDialog = () => {
    if (!exportando) onClose()
  }

  const submit = (event) => {
    event.preventDefault()
    onExport({ tipo_insumo: tipoInsumo, estado })
  }

  return (
    <dialog
      className="inventory-dialog"
      ref={dialogRef}
      aria-labelledby="inventory-export-title"
      aria-describedby="inventory-export-description"
      onCancel={(event) => {
        event.preventDefault()
        closeDialog()
      }}
      onClose={() => {
        if (isOpen) onClose()
      }}
    >
      <form className="inventory-form" onSubmit={submit}>
        <div className="inventory-dialog-header">
          <h2 id="inventory-export-title">Exportar registros</h2>
          <button
            className="inventory-dialog-close"
            type="button"
            aria-label="Cerrar"
            onClick={closeDialog}
            disabled={exportando}
          >
            ×
          </button>
        </div>
        <p id="inventory-export-description">
          El PDF incluirá todos los insumos activos que coincidan con el tipo y el estado
          seleccionados. Estos filtros son independientes de los filtros de la tabla.
        </p>
        <label className="inventory-form-field">
          Tipo de insumo
          <select
            value={tipoInsumo}
            onChange={(event) => setTipoInsumo(event.target.value)}
            disabled={exportando}
          >
            <option value="">Todos los tipos</option>
            {tiposInsumo.map((tipo) => (
              <option value={tipo} key={tipo}>{tipo}</option>
            ))}
          </select>
        </label>
        <label className="inventory-form-field">
          Estado del inventario
          <select
            value={estado}
            onChange={(event) => setEstado(event.target.value)}
            disabled={exportando}
          >
            <option value="">Todos los estados</option>
            {estados.map(({ clave, texto }) => (
              <option value={clave} key={clave}>{texto}</option>
            ))}
          </select>
        </label>
        {error && <p className="inventory-form-error" role="alert">{error}</p>}
        <div className="inventory-form-actions">
          <button
            className="inventory-form-cancel"
            type="button"
            onClick={closeDialog}
            disabled={exportando}
          >
            Cancelar
          </button>
          <button className="inventory-form-submit" type="submit" disabled={exportando}>
            {exportando ? 'Generando PDF...' : 'Exportar PDF'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
